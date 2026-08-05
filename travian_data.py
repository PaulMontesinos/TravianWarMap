"""
Parsing and aggregation of Travian's map.sql (regions gameworld).

map.sql format (16 columns):
  id, x, y, tribe, village_id, village_name, player_id, player_name,
  alliance_id, alliance_name, population, region, is_capital, is_city,
  harbour, victory_points

On cw.x2.international.travian.com the `region` column is NULL, so the regions
come from a separate file and the tile assignment is done here.
"""

from __future__ import annotations

import json
import re
from dataclasses import dataclass, field
from typing import Iterable

MAP_MIN = -200
MAP_MAX = 200
MAP_SIZE = MAP_MAX - MAP_MIN + 1  # 401

TRIBES = {
    1: "Romans",
    2: "Teutons",
    3: "Gauls",
    4: "Nature",
    5: "Natars",
    6: "Egyptians",
    7: "Huns",
    8: "Spartans",
    9: "Vikings",
}

_INSERT_RE = re.compile(r"INSERT INTO `?x_world`? VALUES \((.*)\);\s*$")


def _split_values(inner: str) -> list[str]:
    """Splits an SQL VALUES list, respecting quoted strings."""
    out: list[str] = []
    cur: list[str] = []
    in_quote = False
    i = 0
    n = len(inner)
    while i < n:
        c = inner[i]
        if in_quote:
            if c == "\\" and i + 1 < n:
                nxt = inner[i + 1]
                cur.append({"n": "\n", "r": "\r", "t": "\t", "0": "\0"}.get(nxt, nxt))
                i += 2
                continue
            if c == "'":
                if i + 1 < n and inner[i + 1] == "'":
                    cur.append("'")
                    i += 2
                    continue
                in_quote = False
                i += 1
                continue
            cur.append(c)
            i += 1
            continue
        if c == "'":
            in_quote = True
            i += 1
            continue
        if c == ",":
            out.append("".join(cur).strip())
            cur = []
            i += 1
            continue
        cur.append(c)
        i += 1
    out.append("".join(cur).strip())
    return out


def _to_int(raw: str, default: int = 0) -> int:
    raw = raw.strip()
    if not raw or raw.upper() == "NULL":
        return default
    try:
        return int(raw)
    except ValueError:
        return default


def _to_bool(raw: str) -> bool:
    return raw.strip().upper() in ("TRUE", "1")


def _to_opt(raw: str) -> str | None:
    raw = raw.strip()
    if not raw or raw.upper() == "NULL":
        return None
    return raw


@dataclass
class Village:
    field_id: int
    x: int
    y: int
    tribe: int
    village_id: int
    name: str
    player_id: int
    player: str
    alliance_id: int
    alliance: str
    population: int
    region: str | None
    is_capital: bool
    is_city: bool
    harbour: str | None
    victory_points: int


def parse_map_sql(path: str) -> list[Village]:
    villages: list[Village] = []
    with open(path, encoding="utf-8", errors="replace") as fh:
        for lineno, line in enumerate(fh, 1):
            line = line.strip()
            if not line:
                continue
            m = _INSERT_RE.match(line)
            if not m:
                if line.upper().startswith("INSERT"):
                    raise ValueError(f"unrecognised line {lineno}: {line[:120]}")
                continue
            v = _split_values(m.group(1))
            if len(v) < 13:
                raise ValueError(f"line {lineno}: {len(v)} columns, expected >= 13")
            villages.append(
                Village(
                    field_id=_to_int(v[0]),
                    x=_to_int(v[1]),
                    y=_to_int(v[2]),
                    tribe=_to_int(v[3]),
                    village_id=_to_int(v[4]),
                    name=v[5],
                    player_id=_to_int(v[6]),
                    player=v[7],
                    alliance_id=_to_int(v[8]),
                    alliance=v[9],
                    population=_to_int(v[10]),
                    region=_to_opt(v[11]),
                    is_capital=_to_bool(v[12]),
                    is_city=_to_bool(v[13]) if len(v) > 13 else False,
                    harbour=_to_opt(v[14]) if len(v) > 14 else None,
                    victory_points=_to_int(v[15]) if len(v) > 15 else 0,
                )
            )
    if not villages:
        raise ValueError(f"no village found in {path}")
    return villages


# --------------------------------------------------------------------------
# Regions
# --------------------------------------------------------------------------


@dataclass
class Region:
    key: str
    name: str
    victory_points: float = 0.0
    power: str | None = None
    polygon: list[tuple[float, float]] = field(default_factory=list)
    tiles: set[tuple[int, int]] | None = None
    center: tuple[float, float] | None = None


def load_regions(path: str) -> list[Region]:
    """Loads regions.json.

    Two shapes are accepted:
      {"regions":[{"key","name","vp","power","polygon":[[x,y],...]}]}
      {"regions":[{"key","name","vp","power","tiles":[[x,y],...]}]}
    """
    with open(path, encoding="utf-8") as fh:
        raw = json.load(fh)
    items = raw["regions"] if isinstance(raw, dict) else raw
    regions: list[Region] = []
    for i, it in enumerate(items):
        key = str(it.get("key") or it.get("id") or it.get("name") or i)
        poly = [(float(p[0]), float(p[1])) for p in (it.get("polygon") or [])]
        tiles = it.get("tiles")
        regions.append(
            Region(
                key=key,
                name=str(it.get("name") or key),
                victory_points=float(it.get("vp") or it.get("victory_points") or 0),
                power=it.get("power"),
                polygon=poly,
                tiles={(int(t[0]), int(t[1])) for t in tiles} if tiles else None,
                center=tuple(it["center"]) if it.get("center") else None,
            )
        )
    return regions


def _point_in_polygon(x: float, y: float, poly: list[tuple[float, float]]) -> bool:
    inside = False
    n = len(poly)
    for i in range(n):
        x1, y1 = poly[i]
        x2, y2 = poly[(i + 1) % n]
        if (y1 > y) != (y2 > y):
            xint = x1 + (y - y1) * (x2 - x1) / (y2 - y1)
            if x < xint:
                inside = not inside
    return inside


def assign_regions(villages: Iterable[Village], regions: list[Region]) -> dict[str, int]:
    """Assigns a region to every village. Returns the count per region."""
    counts: dict[str, int] = {r.key: 0 for r in regions}
    counts["__none__"] = 0

    tile_lookup: dict[tuple[int, int], str] = {}
    for r in regions:
        if r.tiles:
            for t in r.tiles:
                tile_lookup[t] = r.key

    poly_regions = [r for r in regions if r.polygon]
    bboxes = []
    for r in poly_regions:
        xs = [p[0] for p in r.polygon]
        ys = [p[1] for p in r.polygon]
        bboxes.append((min(xs), max(xs), min(ys), max(ys)))

    for v in villages:
        key = tile_lookup.get((v.x, v.y))
        if key is None:
            for r, (x0, x1, y0, y1) in zip(poly_regions, bboxes):
                if x0 <= v.x <= x1 and y0 <= v.y <= y1 and _point_in_polygon(
                    v.x, v.y, r.polygon
                ):
                    key = r.key
                    break
        v.region = key
        counts[key if key else "__none__"] = counts.get(key if key else "__none__", 0) + 1
    return counts


# --------------------------------------------------------------------------
# Regional control - Travian's official rule
# --------------------------------------------------------------------------

TOP_N_ALLIANCES = 5
CONTROL_THRESHOLD = 0.5


def region_control(
    villages: Iterable[Village],
    regions: list[Region],
) -> dict[str, dict]:
    """Computes the control of every region.

    The official rule: an alliance controls a region when it holds more than
    50% of the regional population, counting only the five alliances with the
    most population there. Villages with no alliance, and Natar villages, are
    excluded from the total.
    """
    per_region: dict[str, dict] = {}
    for r in regions:
        per_region[r.key] = {
            "key": r.key,
            "name": r.name,
            "vp": r.victory_points,
            "power": r.power,
            "pop_by_alliance": {},
            "vil_by_alliance": {},
            "pop_total": 0,
            "pop_no_alliance": 0,
            "villages": 0,
            "natar_villages": 0,
        }

    for v in villages:
        if not v.region or v.region not in per_region:
            continue
        rec = per_region[v.region]
        rec["villages"] += 1
        if v.tribe == 5:  # Natars are out of the contest
            rec["natar_villages"] += 1
            continue
        rec["pop_total"] += v.population
        if v.alliance:
            rec["pop_by_alliance"][v.alliance] = (
                rec["pop_by_alliance"].get(v.alliance, 0) + v.population
            )
            rec["vil_by_alliance"][v.alliance] = (
                rec["vil_by_alliance"].get(v.alliance, 0) + 1
            )
        else:
            rec["pop_no_alliance"] += v.population

    for rec in per_region.values():
        ranked = sorted(
            rec["pop_by_alliance"].items(), key=lambda kv: (-kv[1], kv[0])
        )
        top = ranked[:TOP_N_ALLIANCES]
        contest_pop = sum(p for _, p in top)
        rec["top5"] = [
            {
                "alliance": a,
                "pop": p,
                "villages": rec["vil_by_alliance"].get(a, 0),
                "share": (p / contest_pop) if contest_pop else 0.0,
            }
            for a, p in top
        ]
        rec["contest_pop"] = contest_pop
        leader = rec["top5"][0] if rec["top5"] else None
        if leader and leader["share"] > CONTROL_THRESHOLD:
            rec["controller"] = leader["alliance"]
            rec["controller_share"] = leader["share"]
        else:
            rec["controller"] = None
            rec["controller_share"] = leader["share"] if leader else 0.0
        del rec["vil_by_alliance"]
        del rec["pop_by_alliance"]
    return per_region


def summarise(villages: list[Village]) -> dict:
    players: dict[str, dict] = {}
    alliances: dict[str, dict] = {}
    for v in villages:
        if v.tribe == 5:
            continue
        p = players.setdefault(
            v.player, {"name": v.player, "alliance": v.alliance, "pop": 0, "villages": 0}
        )
        p["pop"] += v.population
        p["villages"] += 1
        if v.alliance:
            a = alliances.setdefault(
                v.alliance, {"name": v.alliance, "pop": 0, "villages": 0, "players": set()}
            )
            a["pop"] += v.population
            a["villages"] += 1
            a["players"].add(v.player)
    for a in alliances.values():
        a["players"] = len(a["players"])
    return {"players": players, "alliances": alliances}
