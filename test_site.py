#!/usr/bin/env python3
"""Automated check of the generated site: rendering, filters, selection, tables."""

import json
import sys

from playwright.sync_api import sync_playwright


def run(path: str, shots: str = "/tmp") -> int:
    errs: list[str] = []
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page(viewport={"width": 1500, "height": 900})
        pg.on("console", lambda m: errs.append(f"[{m.type}] {m.text}") if m.type == "error" else None)
        pg.on("pageerror", lambda e: errs.append(f"[pageerror] {e}"))
        pg.goto(f"file://{path}")
        pg.wait_for_function("document.querySelectorAll('#tblRegions tbody tr').length > 0",
                             timeout=30000)
        pg.wait_for_timeout(1000)
        bad_ok = pg.evaluate("document.getElementById('loaderr').hidden")

        data = pg.evaluate("""() => {
          const t = document.querySelectorAll('#tblRegions tbody tr').length;
          const a = document.querySelectorAll('#tblAlliances tbody tr').length;
          const opts = document.querySelectorAll('#allySel option').length;
          const cv = document.getElementById('map');
          return { regionRows: t, allyRows: a, allyOptions: opts,
                   canvas: [cv.width, cv.height], hmeta: document.getElementById('hmeta').textContent };
        }""")
        pg.screenshot(path=f"{shots}/01_carte.png")

        # zoom sur une région via le tableau
        pg.click("#tblRegions tbody tr:first-child")
        pg.wait_for_timeout(500)
        panel = pg.inner_text("#panel")
        pg.screenshot(path=f"{shots}/02_region.png")

        # filtre alliance
        first_ally = pg.evaluate("document.querySelectorAll('#allySel option')[1].value")
        pg.select_option("#allySel", first_ally)
        pg.wait_for_timeout(700)
        pg.screenshot(path=f"{shots}/03_filtre_alliance.png")
        legend = pg.inner_text("#visCount")

        # filtre joueur : ses villages doivent ressortir
        pg.select_option("#allySel", "")
        pg.wait_for_timeout(300)
        big = pg.evaluate("""() => {
          const o = [...document.querySelectorAll('#playerSel option')].slice(1, 40);
          return o.sort((a,b) => parseInt(b.textContent.match(/\\((\\d+)\\)/)[1]) -
                                 parseInt(a.textContent.match(/\\((\\d+)\\)/)[1]))[0].value; }""")
        pg.select_option("#playerSel", big)
        pg.wait_for_timeout(700)
        pg.screenshot(path=f"{shots}/07_filtre_joueur.png")

        # sélection multiple : on masque deux alliances par la légende,
        # une troisième par le tableau, puis on vérifie le compteur
        pg.select_option("#playerSel", "")
        pg.wait_for_timeout(300)
        before = pg.inner_text("#visCount")
        pg.click("#tblAlliances tbody tr:nth-child(1)")
        pg.click("#tblAlliances tbody tr:nth-child(2)")
        pg.click("#tblAlliances tbody tr:nth-child(3)")
        pg.wait_for_timeout(600)
        after = pg.inner_text("#visCount")
        pg.screenshot(path=f"{shots}/04_selection.png")
        pg.click("#tblAlliances tbody tr:nth-child(1)")
        pg.wait_for_timeout(400)
        retoggled = pg.inner_text("#visCount")

        # vue tableaux
        pg.click("#tabTable")
        pg.wait_for_timeout(600)
        tv = pg.evaluate("""() => ({
          regions: document.querySelectorAll('#tvRegions tbody tr').length,
          alliances: document.querySelectorAll('#tvAlliances tbody tr').length })""")
        pg.screenshot(path=f"{shots}/05_tableaux.png", full_page=False)

        # thème sombre
        pg.click("#tabMap")
        pg.click("#theme")
        pg.wait_for_timeout(500)
        pg.screenshot(path=f"{shots}/06_sombre.png")

        b.close()

    print(json.dumps({"loadedWithoutError": bad_ok, **data, "tableView": tv,
                      "visCount": {"avant": before, "apres": after, "rebascule": retoggled},
                      "panelSnippet": panel[:160].replace("\n", " | "),
                      "legend": legend[:100], "consoleErrors": errs}, ensure_ascii=False, indent=2))
    return 1 if errs else 0


if __name__ == "__main__":
    sys.exit(run(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else "/tmp"))
