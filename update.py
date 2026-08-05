#!/usr/bin/env python3
"""
Local rebuild: download today's map.sql and regenerate the site.

    python3 update.py

The GitHub Actions workflow does exactly this every day, so you only need this
script if you want to rebuild on your own machine. Standard library only.
"""

from __future__ import annotations

import argparse
import datetime as dt
import os
import subprocess
import sys
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
DEFAULT_SERVER = "cw.x2.international.travian.com"
UA = "eternal-war-map (static site generator)"


def download(server: str, dest: Path) -> int:
    url = f"https://{server}/map.sql"
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=120) as r:
        data = r.read()
    if len(data) < 50_000 or b"x_world" not in data[:5000]:
        raise SystemExit(f"unexpected response from {url} ({len(data)} bytes)")
    dest.write_bytes(data)
    return len(data)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--server", default=DEFAULT_SERVER)
    ap.add_argument("--regions", default="travian_regions_x2.json")
    ap.add_argument("--terrain", default="travian_terrain_x2.json")
    ap.add_argument("--out", default="site/index.html")
    ap.add_argument("--keep-history", action="store_true",
                    help="keep a dated copy of each map.sql")
    args = ap.parse_args()

    os.chdir(HERE)
    today = dt.date.today()

    sql = HERE / "map.sql"
    size = download(args.server, sql)
    print(f"-> map.sql downloaded from {args.server} ({size / 1048576:.2f} MB)")
    if args.keep_history:
        hist = HERE / "history"
        hist.mkdir(exist_ok=True)
        (hist / f"map_{today}.sql").write_bytes(sql.read_bytes())

    subprocess.run(
        [sys.executable, str(HERE / "build.py"),
         "--map", str(sql), "--regions", args.regions, "--terrain", args.terrain,
         "--out", args.out, "--server", args.server, "--date", today.isoformat()],
        check=True,
    )


if __name__ == "__main__":
    main()
