#!/usr/bin/env python3
"""
Builds the self-contained HTML map.

    python3 build.py --map map.sql --regions travian_regions_x2.json \
        --terrain travian_terrain_x2.json --out site/index.html

The dataset is deflate-compressed and embedded as base64 in the page, so the
result is one static file with no external asset and no server call.
Standard library only — nothing to pip install.
"""

from __future__ import annotations

import argparse
import base64
import datetime as dt
import json
import unicodedata
import zlib
from pathlib import Path

from travian_data import (
    CONTROL_THRESHOLD,
    TOP_N_ALLIANCES,
    Village,
    parse_map_sql,
)

HERE = Path(__file__).resolve().parent
TEMPLATE = HERE / "template"

# Cyrillic / Greek homoglyphs -> Latin, to spot two alliance tags that look
# identical but are distinct (e.g. "SPQR" and "SPQR" with a Cyrillic P)
CONFUSABLES = str.maketrans({
    "А": "A", "В": "B", "Е": "E", "К": "K", "М": "M", "Н": "H", "О": "O",
    "Р": "P", "С": "C", "Т": "T", "У": "Y", "Х": "X", "І": "I", "Ѕ": "S",
    "Ј": "J", "а": "a", "е": "e", "о": "o", "р": "p", "с": "c", "у": "y",
    "х": "x", "і": "i", "ј": "j",
    "Α": "A", "Β": "B", "Ε": "E", "Η": "H", "Ι": "I", "Κ": "K", "Μ": "M",
    "Ν": "N", "Ο": "O", "Ρ": "P", "Τ": "T", "Υ": "Y", "Χ": "X", "Ζ": "Z",
    "ο": "o", "α": "a", "ε": "e", "ι": "i", "ν": "v", "ρ": "p", "τ": "t",
})


def skeleton(name: str) -> str:
    """The "skeleton" of a tag, used to detect visual look-alikes."""
    s = unicodedata.normalize("NFKD", name.translate(CONFUSABLES))
    s = "".join(c for c in s if not unicodedata.combining(c))
    return s.casefold()


# --------------------------------------------------------------------------
# Regions: decoding the tile grid
# --------------------------------------------------------------------------


def load_region_grid(path: Path):
    """Returns (grid, regions) where grid[(y+200)*401 + (x+200)] = region_id."""
    data = json.loads(path.read_text(encoding="utf-8"))
    remap = data["grid_index_to_region_id"]
    grid = bytearray(401 * 401)
    rows = data["grid_rle"].split(";")
    if len(rows) != 401:
        raise ValueError(f"grid: {len(rows)} rows instead of 401")
    for yi, row in enumerate(rows):
        x = 0
        for run in row.split(","):
            idx_s, len_s = run.split(".")
            gid = int(idx_s, 36)
            n = int(len_s, 36)
            rid = remap[gid - 1] if gid > 0 else 0
            for k in range(n):
                grid[yi * 401 + x + k] = rid
            x += n
        if x != 401:
            raise ValueError(f"row {yi}: width {x} instead of 401")
    regions = {r["id"]: r for r in data["regions"]}
    return grid, regions, data


def load_terrain(path: Path) -> str:
    """RLE of the sea (0 land, 1 sea).

    The source file also marks desert, but desert is playable: it carries its
    alliance's colour like any other land, so it is folded into "land" here.
    Only the sea is not territory.
    """
    data = json.loads(path.read_text(encoding="utf-8"))
    rows = data["rle"].split(";")
    if len(rows) != 401:
        raise ValueError(f"terrain: {len(rows)} rows instead of 401")

    def to36(n: int) -> str:
        if n == 0:
            return "0"
        d = "0123456789abcdefghijklmnopqrstuvwxyz"
        s = ""
        while n:
            n, r = divmod(n, 36)
            s = d[r] + s
        return s

    out_rows = []
    for yi, row in enumerate(rows):
        runs: list[tuple[int, int]] = []
        total = 0
        for run in row.split(","):
            a, b = run.split(".")
            v = 1 if int(a, 36) == 1 else 0        # anything that is not sea is land
            n = int(b, 36)
            total += n
            if runs and runs[-1][0] == v:
                runs[-1] = (v, runs[-1][1] + n)
            else:
                runs.append((v, n))
        if total != 401:
            raise ValueError(f"terrain row {yi}: width {total} instead of 401")
        out_rows.append(",".join(f"{to36(v)}.{to36(n)}" for v, n in runs))
    return ";".join(out_rows)


def region_of(grid: bytearray, x: int, y: int) -> int:
    if x < -200 or x > 200 or y < -200 or y > 200:
        return 0
    return grid[(y + 200) * 401 + (x + 200)]


# --------------------------------------------------------------------------
# Outlines: tracing polygons from the grid
# --------------------------------------------------------------------------


def trace_polygons(grid: bytearray, rid: int) -> list[list[float]]:
    """A region's outlines, in game coordinates (tile edges).

    Walks the edges between tiles that belong / do not belong to the region,
    then drops the collinear points.
    """
    inside = lambda x, y: region_of(grid, x, y) == rid  # noqa: E731

    # directed edges (x0,y0) -> (x1,y1) on the corner grid.
    # corner (cx, cy) = south-west corner of tile (cx, cy)
    edges: dict[tuple[float, float], list[tuple[float, float]]] = {}

    def add(p0, p1):
        edges.setdefault(p0, []).append(p1)

    for y in range(-200, 201):
        for x in range(-200, 201):
            if not inside(x, y):
                continue
            x0, y0 = x - 0.5, y - 0.5
            x1, y1 = x + 0.5, y + 0.5
            if not inside(x, y - 1):
                add((x0, y0), (x1, y0))       # south edge, heading east
            if not inside(x + 1, y):
                add((x1, y0), (x1, y1))       # east edge, heading north
            if not inside(x, y + 1):
                add((x1, y1), (x0, y1))       # north edge, heading west
            if not inside(x - 1, y):
                add((x0, y1), (x0, y0))       # west edge, heading south

    rings: list[list[float]] = []
    while edges:
        start = next(iter(edges))
        ring: list[tuple[float, float]] = [start]
        cur = start
        while True:
            nxts = edges.get(cur)
            if not nxts:
                break
            nxt = nxts.pop()
            if not nxts:
                del edges[cur]
            ring.append(nxt)
            cur = nxt
            if cur == start:
                break
        if len(ring) < 4:
            continue
        if ring[-1] == ring[0]:
            ring.pop()          # closed ring: drop the duplicated last point
        # drop collinear points
        simp: list[tuple[float, float]] = []
        n = len(ring)
        for i in range(n):
            p, c, q = ring[(i - 1) % n], ring[i], ring[(i + 1) % n]
            if (c[0] - p[0]) * (q[1] - c[1]) != (c[1] - p[1]) * (q[0] - c[0]):
                simp.append(c)
        if len(simp) >= 3:
            flat: list[float] = []
            for px, py in simp:
                flat.append(round(px, 1))
                flat.append(round(py, 1))
            rings.append(flat)
    rings.sort(key=len, reverse=True)
    return rings


# --------------------------------------------------------------------------
# Regional control (the official rule)
# --------------------------------------------------------------------------


def compute(villages: list[Village], grid: bytearray, regions: dict):
    for v in villages:
        v.region = region_of(grid, v.x, v.y) or None

    players: dict[str, dict] = {}
    alliances: dict[str, dict] = {}
    for v in villages:
        p = players.setdefault(v.player, {"n": v.player, "a": v.alliance, "pop": 0, "v": 0})
        p["pop"] += v.population
        p["v"] += 1
        if v.tribe == 5:
            continue
        if v.alliance:
            a = alliances.setdefault(
                v.alliance,
                {"n": v.alliance, "aid": v.alliance_id, "pop": 0, "v": 0, "players": set()},
            )
            a["pop"] += v.population
            a["v"] += 1
            a["players"].add(v.player)

    ally_list = sorted(alliances.values(), key=lambda a: (-a["pop"], a["n"]))
    ally_idx = {a["n"]: i for i, a in enumerate(ally_list)}
    skel_count: dict[str, int] = {}
    for a in ally_list:
        skel_count[skeleton(a["n"])] = skel_count.get(skeleton(a["n"]), 0) + 1
    for a in ally_list:
        a["p"] = len(a.pop("players"))
        a["regions"] = 0
        a["vpDay"] = 0
        # two tags that look the same: append the server id to tell them apart
        if skel_count[skeleton(a["n"])] > 1:
            a["dn"] = f"{a['n']} #{a['aid']}"

    player_list = sorted(players.values(), key=lambda p: (-p["pop"], p["n"]))
    player_idx = {p["n"]: i for i, p in enumerate(player_list)}
    for p in player_list:
        p["a"] = ally_idx.get(p["a"], -1)

    # aggregate per region
    reg_out = []
    reg_pos = {}
    for rid in sorted(regions):
        reg_pos[rid] = len(reg_out)
        meta = regions[rid]
        reg_out.append(
            {
                "id": rid,
                "n": meta["name"],
                "vp": meta.get("vp") or 0,
                "pw": meta.get("power"),
                "pwFr": meta.get("power_fr") or meta.get("power"),
                "settle": bool(meta.get("settleable")),
                "_pop": {},
                "_vil": {},
                "pop": 0,
                "popNA": 0,
                "vil": 0,
                "nat": 0,
            }
        )

    for v in villages:
        if not v.region:
            continue
        rec = reg_out[reg_pos[v.region]]
        rec["vil"] += 1
        if v.tribe == 5:
            rec["nat"] += 1
            continue
        rec["pop"] += v.population
        if v.alliance:
            rec["_pop"][v.alliance] = rec["_pop"].get(v.alliance, 0) + v.population
            rec["_vil"][v.alliance] = rec["_vil"].get(v.alliance, 0) + 1
        else:
            rec["popNA"] += v.population

    controlled = 0
    for rec in reg_out:
        ranked = sorted(rec.pop("_pop").items(), key=lambda kv: (-kv[1], kv[0]))
        vils = rec.pop("_vil")
        top = ranked[:TOP_N_ALLIANCES]
        cpop = sum(p for _, p in top)
        rec["cpop"] = cpop
        rec["top5"] = [
            [ally_idx[a], p, round(p / cpop, 6) if cpop else 0.0, vils.get(a, 0)]
            for a, p in top
        ]
        if rec["top5"] and rec["top5"][0][2] > CONTROL_THRESHOLD:
            rec["ctrl"] = rec["top5"][0][0]
            rec["share"] = rec["top5"][0][2]
            controlled += 1
            ally_list[rec["ctrl"]]["regions"] += 1
            ally_list[rec["ctrl"]]["vpDay"] += rec["vp"]
        else:
            rec["ctrl"] = -1
            rec["share"] = rec["top5"][0][2] if rec["top5"] else 0.0

    # columnar village arrays
    V = {"x": [], "y": [], "t": [], "pop": [], "n": [], "p": [], "r": [], "f": []}
    for v in villages:
        V["x"].append(v.x)
        V["y"].append(v.y)
        V["t"].append(v.tribe)
        V["pop"].append(v.population)
        V["n"].append(v.name)
        V["p"].append(player_idx[v.player])
        V["r"].append(reg_pos[v.region] if v.region else -1)
        V["f"].append((1 if v.is_capital else 0) | (2 if v.is_city else 0))

    # compact region-per-tile grid, as array index + 1 (0 = none)
    def to36(n: int) -> str:
        if n == 0:
            return "0"
        d = "0123456789abcdefghijklmnopqrstuvwxyz"
        s = ""
        while n:
            n, r = divmod(n, 36)
            s = d[r] + s
        return s

    rows = []
    for yi in range(401):
        runs = []
        cur = None
        ln = 0
        for xi in range(401):
            rid = grid[yi * 401 + xi]
            idx = (reg_pos[rid] + 1) if rid in reg_pos else 0
            if idx == cur:
                ln += 1
                continue
            if cur is not None:
                runs.append(f"{to36(cur)}.{to36(ln)}")
            cur = idx
            ln = 1
        runs.append(f"{to36(cur)}.{to36(ln)}")
        rows.append(",".join(runs))

    return {
        "villages": V,
        "players": player_list,
        "alliances": ally_list,
        "regions": reg_out,
        "controlled": controlled,
        "grid": ";".join(rows),
    }


# --------------------------------------------------------------------------
# Payload
# --------------------------------------------------------------------------


def pack_payload(data: dict) -> tuple[str, int, int]:
    """Compact JSON -> raw deflate -> base64, ready to inline in the page."""
    raw = json.dumps(data, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    comp = zlib.compressobj(9, zlib.DEFLATED, -15)
    packed = comp.compress(raw) + comp.flush()
    return base64.b64encode(packed).decode(), len(raw), len(packed)


# --------------------------------------------------------------------------
# Assemblage
# --------------------------------------------------------------------------


def build(args) -> None:
    villages = parse_map_sql(args.map)
    grid, regions, rawreg = load_region_grid(Path(args.regions)) if args.regions else (None, {}, {})

    if grid is None:
        print("!! no regions file: the map will be built without regions")
        result = compute(villages, bytearray(401 * 401), {})
    else:
        result = compute(villages, grid, regions)
        for rec in result["regions"]:
            rec["g"] = trace_polygons(grid, rec["id"])

    day = dt.date.fromisoformat(args.date) if args.date else dt.date.today()

    dataset = {
        "meta": {
            "server": args.server,
            "generated": day.isoformat(),
            "villages": len(villages),
            "players": sum(1 for p in result["players"] if p["n"] != "Natars"),
            "alliances": len(result["alliances"]),
            "controlled": result["controlled"],
            "regions": len(result["regions"]),
        },
        "villages": result["villages"],
        "players": result["players"],
        "alliances": result["alliances"],
        "regions": result["regions"],
        "grid": result["grid"],
        "terrain": load_terrain(Path(args.terrain)) if args.terrain and Path(args.terrain).exists() else None,
    }

    payload, raw_len, packed_len = pack_payload(dataset)

    html = (TEMPLATE / "index.html").read_text(encoding="utf-8")
    css = (TEMPLATE / "app.css").read_text(encoding="utf-8")
    js = (TEMPLATE / "app.js").read_text(encoding="utf-8")
    html = html.replace("/*__CSS__*/", css)
    html = html.replace("/*__JS__*/", js)
    html = html.replace("/*__PAYLOAD__*/", payload)

    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(html, encoding="utf-8")

    print(f"-> {out}  ({out.stat().st_size / 1048576:.2f} MB)")
    print(f"   dataset: {raw_len / 1048576:.2f} MB of JSON -> {packed_len / 1024:.0f} KB compressed")
    print(f"   {len(villages)} villages · {len(result['players'])} players · "
          f"{len(result['alliances'])} alliances · {len(result['regions'])} regions, "
          f"{result['controlled']} of them held")


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--map", default="map.sql")
    ap.add_argument("--regions", default="travian_regions_x2.json")
    ap.add_argument("--terrain", default="travian_terrain_x2.json")
    ap.add_argument("--out", default="site/index.html")
    ap.add_argument("--date")
    ap.add_argument("--server", default="cw.x2.international.travian.com")
    args = ap.parse_args()
    build(args)


if __name__ == "__main__":
    main()
