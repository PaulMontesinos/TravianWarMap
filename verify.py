#!/usr/bin/env python3
"""
Compares the regional control computed from map.sql with the official figures
read from the game's own 87 /region/<id> pages.

    python3 verify.py --map map.sql --regions travian_regions_x2.json
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

from build import compute, load_region_grid
from travian_data import parse_map_sql


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--map", default="map.sql")
    ap.add_argument("--regions", default="travian_regions_x2.json")
    ap.add_argument("--tol-pop", type=float, default=0.02,
                    help="tolerated relative gap on population (default 2%%)")
    args = ap.parse_args()

    villages = parse_map_sql(args.map)
    grid, regions, raw = load_region_grid(Path(args.regions))
    res = compute(villages, grid, regions)
    ally = res["alliances"]

    official = {r["id"]: r for r in raw["regions"]}

    ok_ctrl = ok_lead = 0
    n_checked = 0
    problems: list[str] = []
    pop_dev: list[float] = []

    for rec in res["regions"]:
        off = official.get(rec["id"])
        if not off or not off.get("official_top5"):
            continue
        n_checked += 1
        off_rows = sorted(off["official_top5"], key=lambda r: r["rank"])
        mine = rec["top5"]

        # 1. the leader
        off_lead = off_rows[0]["alliance"] if off_rows else None
        my_lead = ally[mine[0][0]]["n"] if mine else None
        if off_lead == my_lead:
            ok_lead += 1
        else:
            problems.append(
                f"region {rec['id']:>2} {rec['n']:<20} official leader {off_lead!r} "
                f"vs computed {my_lead!r}")

        # 2. the controller (>50%)
        off_ctrl = None
        if off_rows and off_rows[0]["control"] is not None and off_rows[0]["control"] > 50:
            off_ctrl = off_rows[0]["alliance"]
        my_ctrl = ally[rec["ctrl"]]["n"] if rec["ctrl"] >= 0 else None
        if off_ctrl == my_ctrl:
            ok_ctrl += 1
        else:
            problems.append(
                f"region {rec['id']:>2} {rec['n']:<20} official control {off_ctrl!r} "
                f"vs computed {my_ctrl!r}")

        # 3. top-5 populations
        off_map = {r["alliance"]: r for r in off_rows}
        for idx, pop, share, vil in mine:
            name = ally[idx]["n"]
            o = off_map.get(name)
            if not o or not o["pop"]:
                continue
            dev = abs(pop - o["pop"]) / o["pop"]
            pop_dev.append(dev)
            if dev > args.tol_pop:
                problems.append(
                    f"region {rec['id']:>2} {rec['n']:<20} {name:<10} "
                    f"official pop {o['pop']} vs computed {pop} ({dev:.1%})")
            if o["villages"] and vil != o["villages"]:
                problems.append(
                    f"region {rec['id']:>2} {rec['n']:<20} {name:<10} "
                    f"official villages {o['villages']} vs computed {vil}")

    print(f"regions compared        : {n_checked}")
    print(f"same leader             : {ok_lead}/{n_checked}")
    print(f"same controller         : {ok_ctrl}/{n_checked}")
    if pop_dev:
        pop_dev.sort()
        print(f"population gap          : median {pop_dev[len(pop_dev)//2]:.2%} · "
              f"max {pop_dev[-1]:.2%} · {len(pop_dev)} comparisons")
    print(f"discrepancies           : {len(problems)}")
    for p in problems[:40]:
        print("   " + p)
    if len(problems) > 40:
        print(f"   … and {len(problems) - 40} more")

    # coverage
    unassigned = sum(1 for v in villages if not v.region)
    print()
    print(f"villages with no region : {unassigned}")
    print(f"villages total          : {len(villages)}")
    tiles = sum(1 for b in grid if b)
    print(f"tiles with a region     : {tiles} / {401 * 401}")


if __name__ == "__main__":
    main()
