# The Eternal War — regional control map

An interactive map of the Travian *Community Week x2 — The Eternal War*
gameworld: the 87 regions of the Ancient Europe map, every village on the
server, and who controls what under the game's own rule.

Live site: **[https://paulmontesinos.github.io/TravianWarMap/](https://paulmontesinos.github.io/TravianWarMap/)**

The site is one static HTML file. It rebuilds itself every day from the
official `map.sql` dump and publishes to GitHub Pages — nothing to run by hand.

## What it shows

**Two ways to colour the regions**

- **Alliances** — one colour per controlling alliance. Fourteen alliances hold
  at least one region: the top eight take the eight palette hues, the next six
  reuse those hues with a 45° hatch, because past eight colours two hues stop
  being reliably distinguishable — especially for a colour-blind reader. The
  colour ↔ alliance mapping is keyed on the server's alliance id, so it never
  shifts with a filter, a rename, or a new day.
- **Dominance** — a blue ramp by how dominant the controller is, from 50% to
  100%. Useful to spot the regions that are about to flip.

**Showing and hiding alliances** — the alliances table in the left panel doubles
as the legend. Clicking a row hides that alliance: its regions go neutral and
the counter reads `13 / 14 shown`. Click again to bring it back. No limit, and
hiding one alliance never repaints the others. The table is sorted by victory
points per day by default; the regions table is alphabetical. Every column
header sorts.

**Reading the map**

- The **sea** is light blue. Those tiles are not territory, so they never carry
  an alliance colour. Deserts are playable and are coloured normally.
- **Region borders** are black, drawn over the terrain.
- A region **not yet unlocked** is grey — currently only Caralis, Sardinia.
- A **contested** region — nobody above 50% — is white.
- Map labels carry the **region name** only. Which alliance holds it is read
  from the alliances table, the regions table and the tooltip.
- Villages are squares, **Natar villages are triangles**, in the same ink.

**Filters** — free search (player, alliance, village name), an alliance picker
and a player picker (the player list narrows to the chosen alliance). Matching
villages become **gold outlined diamonds**; the rest stay in recessive grey
rather than disappearing, so you keep the context.

**Details** — click a village for its card (population, tribe, player,
alliance, region, capital), click a region for its full control table: top five
alliances, population, villages, share of the contested population.

**Tables view** — the accessible twin of the map: all 87 regions and all 59
alliances as sortable tables, readable without relying on colour. Light and
dark themes, following the system setting or the ◐ toggle.

**English and French** — the interface picks its language from the browser and
can be switched with the EN/FR button; the choice is remembered. Ancient power
names come from the game in both languages, so the same region reads
"Rivals great confusion I" in English and "Cachette d'Odin I" in French.

## The control rule

It is the game's own: an alliance controls a region when it holds **more than
50% of the regional population, counting only the five alliances with the most
population there**. Villages with no alliance and Natar villages are excluded
from the total. The game additionally requires holding that threshold for 24
consecutive hours before awarding victory points — the site shows the state of
the dump, not the countdown.

## Repository layout

| Path | Role |
|---|---|
| `.github/workflows/build.yml` | daily build: download, rebuild, publish to Pages |
| `build.py` | generates the single-file site (parsing, control, borders, packing) |
| `travian_data.py` | reads `map.sql` and computes regional control |
| `verify.py` | compares the computation against the game's published numbers |
| `test_site.py` | Playwright smoke test of the generated page |
| `template/` | the site's sources (HTML, CSS, JS), re-inlined at every build |
| `travian_regions_x2.json` | the 87 regions: tile-by-tile grid, names, VP/day, ancient powers |
| `travian_terrain_x2.json` | tile-by-tile terrain, read off the game's minimap |

`map.sql` and `site/` are generated and deliberately not committed.

## Building it yourself

Python 3.9+ and nothing else — `build.py` uses only the standard library.

```bash
curl -o map.sql https://cw.x2.international.travian.com/map.sql
python3 build.py --map map.sql --out site/index.html
```

Open `site/index.html` in any browser. To check the result against the game's
live figures:

```bash
python3 verify.py --map map.sql --regions travian_regions_x2.json
```

To run the browser smoke test (needs `pip install playwright && playwright install chromium`):

```bash
python3 test_site.py "$PWD/site/index.html"
```

## Where the region data comes from

Travian's `map.sql` does **not** contain the regions: the `region` column is
empty on this gameworld, and there is no "Ancient City" or "Regional Capital"
village to anchor anything on. The borders were read from the game itself:

- `POST /api/v1/map/position` with `zoomLevel: 3` returns 961 tiles per call,
  each carrying its region name. 169 calls cover all 160,801 tiles of the
  401×401 map. Coverage obtained: 100%, exactly 87 regions.
- `GET /region/<id>/overview`, for `id` 1 to 87, gives the official name, the
  ancient power, the victory points per day and the control table. The 87 pages
  were read twice, once per game language, to get the ancient power names in
  both English and French; the reconstruction was checked against the game's
  own strings for all 87 regions.
- `GET /map/minimap.jpg` is exactly **401×401 pixels**, one pixel per tile.
  Solid blue marks the sea. The raw mask is noisy — JPEG artefacts, plus the
  minimap draws villages as coloured dots — so it is cleaned with a 3×3
  neighbourhood vote, and any tile holding a village is forced back to land.
  Result: 54,390 sea tiles.

These borders and this terrain are fixed for the whole life of the gameworld,
so the daily build never re-reads them. A different gameworld would need the
survey redone.

Worth noting: the regions are **not** Voronoi cells. Classifying each tile by
its nearest region centroid puts 21.3% of them in the wrong region, and region
sizes run from 254 to 12,188 tiles. The outlines in this repository are traced
tile by tile from the grid, not approximated.

## How accurate is it

`map.sql` is a snapshot regenerated once a day by Travian, so the figures are
the dump's, not the current second's. Measured on 5 August 2026 against all 87
region pages read live:

- top-5 population: **+3.7% median** in game versus the dump — the growth
  accumulated since it was generated;
- villages per region per alliance: **median difference 0**, total +4 across
  the 85 comparable regions, which is what confirms the geometry is right;
- 74 of 85 regions show the same leader. Of the 11 others, 9 are explained by
  an alliance rename (`~WR~`, 248 villages in the dump, now called `-TB-` in
  game) and 2 by conquests after the dump.

Alliance tags come from the dump, so a rename takes up to a day to show. Two
alliances whose tags look identical but are technically distinct — `SPQR` with
a Latin P and `SРQR` with a Cyrillic Р — are displayed with their server id:
`SPQR #79` and `SРQR #6`.

## Data source and licence

Village data comes from the public daily dump Travian publishes at
`https://cw.x2.international.travian.com/map.sql`. This is an unofficial
fan-made tool, not affiliated with or endorsed by Travian Games GmbH.
