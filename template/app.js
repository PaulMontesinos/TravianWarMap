/* =====================================================================
 * The Eternal War — regional control map
 * Static single-file app. The dataset is deflate-compressed and embedded
 * as base64 in the page; there is no server call and no external asset.
 * ===================================================================== */
(function () {
  "use strict";

  var MAP_MIN = -200, MAP_MAX = 200;
  var D = null;              // decoded dataset
  var el = function (id) { return document.getElementById(id); };

  /* ---------------------------------------------------------------- *
   * 0. Language
   * ---------------------------------------------------------------- */

  var STR = {
    en: {
      title: "The Eternal War — regional control",
      map: "Map", tables: "Tables",
      searchPh: "Search a player, alliance or village…",
      searchAria: "Search a player, alliance or village",
      alliance: "Alliance", player: "Player", all: "All",
      modeAlly: "Alliances", modeCtrl: "Dominance",
      modeAllyTip: "One colour per controlling alliance",
      modeCtrlTip: "Shaded by how dominant the controller is",
      villages: "Villages", labels: "Labels", reset: "Reset",
      themeTip: "Light / dark theme", langTip: "Switch language",
      alliances: "Alliances", regions: "Regions", selection: "Selection",
      hideHint: "Click an alliance to hide or show it on the map.",
      shown: "shown", colon: ": ",
      colReg: "Reg.", colVpd: "VP/d", colPop: "Pop.", colVil: "Vil.",
      colRegion: "Region", colControl: "Control", colVp: "VP", colShare: "Share",
      allRegions: "All regions", allAlliances: "All alliances",
      vpDay: "VP/day", ancientPower: "Ancient power", controller: "Controller",
      contestedPop: "Contested pop.", population: "Population",
      players: "Players", avgPop: "Avg. pop./village",
      top5pop: "Top 5 alliances (population)",
      zoomIn: "Zoom in", zoomOut: "Zoom out", fitAll: "Fit whole map",
      noJs: "This map needs JavaScript to draw itself.",
      loadFail: "Could not load the map data: ",
      noDecompress: "This browser cannot decompress the dataset. Try a recent Chrome, Edge, Firefox or Safari.",
      dataOf: " · data of ",
      contested: "contested", empty: "empty",
      nobodyAbove: "nobody above 50%",
      ofContested: " of the contested population",
      held: " held", regionsLower: " regions",
      clickHint: "Click a region or a village on the map for details. ",
      panHint: "Scroll to zoom, drag to pan.",
      coordinates: "Coordinates", region: "Region",
      noRegion: "outside any region", capital: "capital",
      noAlliance: "no alliance",
      popShort: " pop.", across: " pop. across ",
      villageOne: " village", villageMany: " villages",
      showEvery: "Show every village of ",
      victoryPoints: "Victory points", perDay: " per day",
      totalPop: "Total population of the region: ",
      including: " · including ", notCounted: " pop. with no alliance (not counted)",
      regionsHeld: "Regions held", popRank: "Population rank",
      of: "of ", hide: "Hide ", show: "Show ",
      dominanceScale: "50% → 100% of the contested population",
      noRegionsFile: "The 87 region borders are not loaded: the map shows villages only, and regional control will appear once the regions file is supplied.",
      tribes: ["", "Romans", "Teutons", "Gauls", "Nature", "Natars",
               "Egyptians", "Huns", "Spartans", "Vikings"]
    },
    fr: {
      title: "The Eternal War — contrôle régional",
      map: "Carte", tables: "Tableaux",
      searchPh: "Chercher un joueur, une alliance, un village…",
      searchAria: "Chercher un joueur, une alliance ou un village",
      alliance: "Alliance", player: "Joueur", all: "Toutes",
      modeAlly: "Alliances", modeCtrl: "Dominance",
      modeAllyTip: "Une couleur par alliance contrôlante",
      modeCtrlTip: "Dégradé selon la dominance du contrôleur",
      villages: "Villages", labels: "Étiquettes", reset: "Réinitialiser",
      themeTip: "Thème clair / sombre", langTip: "Changer de langue",
      alliances: "Alliances", regions: "Régions", selection: "Sélection",
      hideHint: "Clique une alliance pour la masquer ou l'afficher sur la carte.",
      shown: "affichées", colon: "\u00a0: ",
      colReg: "Rég.", colVpd: "PV/j", colPop: "Pop.", colVil: "Vil.",
      colRegion: "Région", colControl: "Contrôle", colVp: "PV", colShare: "Part",
      allRegions: "Toutes les régions", allAlliances: "Toutes les alliances",
      vpDay: "PV/jour", ancientPower: "Ancien pouvoir", controller: "Contrôleur",
      contestedPop: "Pop. disputée", population: "Population",
      players: "Joueurs", avgPop: "Pop. moy./village",
      top5pop: "Top 5 des alliances (population)",
      zoomIn: "Zoom avant", zoomOut: "Zoom arrière", fitAll: "Vue complète",
      noJs: "Cette carte a besoin de JavaScript pour s'afficher.",
      loadFail: "Impossible de charger les données : ",
      noDecompress: "Ce navigateur ne sait pas décompresser les données. Essaie Chrome, Edge, Firefox ou Safari à jour.",
      dataOf: " · données du ",
      contested: "contestée", empty: "vide",
      nobodyAbove: "personne au-dessus de 50 %",
      ofContested: " de la population disputée",
      held: " contrôlées", regionsLower: " régions",
      clickHint: "Clique une région ou un village sur la carte pour le détail. ",
      panHint: "Molette pour zoomer, glisser pour déplacer.",
      coordinates: "Coordonnées", region: "Région",
      noRegion: "hors région", capital: "capitale",
      noAlliance: "sans alliance",
      popShort: " hab.", across: " hab. sur ",
      villageOne: " village", villageMany: " villages",
      showEvery: "Voir tous les villages de ",
      victoryPoints: "Points de victoire", perDay: " par jour",
      totalPop: "Population totale de la région : ",
      including: " · dont ", notCounted: " hab. sans alliance (hors décompte)",
      regionsHeld: "Régions contrôlées", popRank: "Rang population",
      of: "sur ", hide: "Masquer ", show: "Afficher ",
      dominanceScale: "50 % → 100 % de la population disputée",
      noRegionsFile: "Les frontières des 87 régions ne sont pas chargées : la carte n'affiche que les villages, le contrôle régional apparaîtra dès que le fichier des régions sera fourni.",
      tribes: ["", "Romains", "Teutons", "Gaulois", "Nature", "Natars",
               "Égyptiens", "Huns", "Spartiates", "Vikings"]
    }
  };

  /** The ancient power name in the current language. */
  function power(r) { return (L === "fr" && r.pwFr) ? r.pwFr : r.pw; }

  var L = "en";
  function t(k) { return (STR[L] && STR[L][k] !== undefined) ? STR[L][k] : STR.en[k]; }

  var nf = new Intl.NumberFormat("en-US");
  function pf(v) {
    var p = v * 100;
    var str = p >= 99.95 ? "100" : p.toFixed(1);
    return L === "fr" ? str.replace(".", ",") + " %" : str + "%";
  }

  function detectLang() {
    try {
      var saved = localStorage.getItem("ew-lang");
      if (saved === "fr" || saved === "en") return saved;
    } catch (e) { /* stockage indisponible : on retombe sur le navigateur */ }
    return /^fr/i.test(navigator.language || "") ? "fr" : "en";
  }

  /** Applies the current language to every element carrying a data-i18n hook. */
  function applyStatic() {
    document.documentElement.lang = L;
    document.title = t("title") + " — Travian";
    var set = function (attr, apply) {
      document.querySelectorAll("[" + attr + "]").forEach(function (e) {
        apply(e, t(e.getAttribute(attr)));
      });
    };
    set("data-i18n", function (e, v) { e.textContent = v; });
    // les libellés de tri sont rendus par le CSS (::after), rien à restaurer
    set("data-i18n-ph", function (e, v) { e.placeholder = v; });
    set("data-i18n-title", function (e, v) { e.title = v; });
    set("data-i18n-aria", function (e, v) { e.setAttribute("aria-label", v); });
    var lb = el("lang");
    if (lb) { lb.textContent = L === "fr" ? "FR" : "EN"; lb.title = t("langTip"); }
  }

  function setLang(l) {
    L = l;
    try { localStorage.setItem("ew-lang", l); } catch (e) { /* sans persistance */ }
    nf = new Intl.NumberFormat(l === "fr" ? "fr-FR" : "en-US");
    applyStatic();
    if (!D) return;
    el("hmeta").textContent = D.meta.server + t("dataOf") + D.meta.generated;
    fillSelects();
    renderPanel(); renderRegionTable(); renderAllianceTable(); renderLegend();
    if (document.body.classList.contains("tv")) renderTableView();
    draw();
  }

  /* ---------------------------------------------------------------- *
   * 1. Loading the embedded dataset
   * ---------------------------------------------------------------- */

  function b64ToBytes(b64) {
    var bin = atob(b64.replace(/\s+/g, ""));
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  async function inflateRaw(bytes) {
    if (typeof DecompressionStream !== "function") {
      throw new Error(t("noDecompress"));
    }
    var ds = new DecompressionStream("deflate-raw");
    var stream = new Blob([bytes]).stream().pipeThrough(ds);
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }

  async function load() {
    try {
      var packed = b64ToBytes(el("payload").textContent);
      var json = new TextDecoder().decode(await inflateRaw(packed));
      D = JSON.parse(json);
      boot();
    } catch (e) {
      var box = el("loaderr");
      box.hidden = false;
      box.textContent = t("loadFail") + (e && e.message ? e.message : e);
    }
  }

  /* ---------------------------------------------------------------- *
   * 2. State and indexes
   * ---------------------------------------------------------------- */

  var S = {
    mode: "ally",          // ally | ctrl
    visible: null,         // Set of alliances painted on the map (null = all)
    allyFilter: -1,
    playerFilter: -1,
    query: "",
    showVillages: true,
    showLabels: true,
    selRegion: -1,
    selVillage: -1,
    scale: 1, ox: 0, oy: 0
  };

  var tileIdx = null;       // (y+200)*401 + (x+200) -> village index + 1
  var regionGrid = null;    // (y+200)*401 + (x+200) -> region index + 1
  var matchMask = null;     // Uint8Array: village kept by the current filter
  var regionCentroids = [];
  var allyByName = {};

  /** Decodes the RLE grid: rows south to north, runs "index36.length36". */
  function decodeGrid(rle) {
    var g = new Int16Array(401 * 401);
    var rows = rle.split(";");
    for (var yi = 0; yi < rows.length; yi++) {
      var runs = rows[yi].split(","), x = 0;
      for (var k = 0; k < runs.length; k++) {
        var dot = runs[k].indexOf(".");
        var id = parseInt(runs[k].slice(0, dot), 36);
        var n = parseInt(runs[k].slice(dot + 1), 36);
        for (var j = 0; j < n; j++) g[yi * 401 + x + j] = id;
        x += n;
      }
    }
    return g;
  }

  function buildIndex() {
    var V = D.villages, n = V.x.length;
    tileIdx = new Int32Array(401 * 401);
    for (var i = 0; i < n; i++) {
      tileIdx[(V.y[i] + 200) * 401 + (V.x[i] + 200)] = i + 1;
    }
    matchMask = new Uint8Array(n);
    if (D.grid) regionGrid = decodeGrid(D.grid);
    D.alliances.forEach(function (a, i) { allyByName[a.n] = i; if (!a.dn) a.dn = a.n; });
    regionCentroids = (D.regions || []).map(function (r) {
      if (r.c) return r.c;
      var ring = r.g && r.g[0] ? r.g[0] : null;
      if (!ring) return [0, 0];
      var A = 0, cx = 0, cy = 0;
      for (var i = 0; i < ring.length; i += 2) {
        var x1 = ring[i], y1 = ring[i + 1];
        var j = (i + 2) % ring.length;
        var x2 = ring[j], y2 = ring[j + 1];
        var f = x1 * y2 - x2 * y1;
        A += f; cx += (x1 + x2) * f; cy += (y1 + y2) * f;
      }
      if (Math.abs(A) < 1e-9) return [ring[0], ring[1]];
      return [cx / (3 * A), cy / (3 * A)];
    });
  }

  function villageAt(x, y) {
    if (x < MAP_MIN || x > MAP_MAX || y < MAP_MIN || y > MAP_MAX) return -1;
    return tileIdx[(y + 200) * 401 + (x + 200)] - 1;
  }

  function nearestVillage(x, y, radius) {
    var best = -1, bestD = Infinity;
    var x0 = Math.round(x), y0 = Math.round(y);
    var r = Math.max(1, Math.ceil(radius));
    for (var dy = -r; dy <= r; dy++) {
      for (var dx = -r; dx <= r; dx++) {
        var i = villageAt(x0 + dx, y0 + dy);
        if (i < 0) continue;
        var d = (D.villages.x[i] - x) * (D.villages.x[i] - x) +
                (D.villages.y[i] - y) * (D.villages.y[i] - y);
        if (d < bestD) { bestD = d; best = i; }
      }
    }
    return bestD <= radius * radius ? best : -1;
  }

  /* ---------------------------------------------------------------- *
   * 3. Filters
   * ---------------------------------------------------------------- */

  function recomputeMatch() {
    var V = D.villages, n = V.x.length, q = S.query.toLowerCase();
    var hasFilter = S.allyFilter >= 0 || S.playerFilter >= 0 || q.length > 0;
    for (var i = 0; i < n; i++) {
      var ok = 1;
      if (S.playerFilter >= 0 && V.p[i] !== S.playerFilter) ok = 0;
      if (ok && S.allyFilter >= 0) {
        var pl = D.players[V.p[i]];
        if (!pl || pl.a !== S.allyFilter) ok = 0;
      }
      if (ok && q) {
        var pl2 = D.players[V.p[i]];
        var ally = pl2 && pl2.a >= 0 ? D.alliances[pl2.a].dn : "";
        if (V.n[i].toLowerCase().indexOf(q) < 0 &&
            (!pl2 || pl2.n.toLowerCase().indexOf(q) < 0) &&
            ally.toLowerCase().indexOf(q) < 0) ok = 0;
      }
      matchMask[i] = ok;
    }
    S.hasFilter = hasFilter;
  }

  /* ---------------------------------------------------------------- *
   * 4. Colours
   * ---------------------------------------------------------------- */

  var C = {};
  function readColors() {
    var cs = getComputedStyle(document.documentElement);
    ["surface-1", "plane", "text-primary", "text-secondary", "text-muted", "grid",
     "axis", "series-1", "series-2", "series-3", "series-4", "series-5", "series-6",
     "series-7", "series-8", "status-warning", "neutral-fill",
     "neutral-fill-2", "seq-100", "seq-200", "seq-300", "seq-400", "seq-500",
     "seq-600", "seq-700", "sea", "desert", "region-locked", "region-contested",
     "region-other", "region-border"].forEach(function (k) {
      C[k] = cs.getPropertyValue("--" + k).trim();
    });
    hatchCache = {};
    terrainLayer = null;
    C.seq = [C["seq-100"], C["seq-200"], C["seq-300"], C["seq-400"],
             C["seq-500"], C["seq-600"], C["seq-700"]];
    C.cat = [C["series-1"], C["series-2"], C["series-3"], C["series-4"],
             C["series-5"], C["series-6"], C["series-7"], C["series-8"]];
  }

  /* The eight categorical hues go, in the palette's fixed order, to the eight
     alliances holding the most regions. The key is the server's alliance id,
     never today's rank: hiding an alliance therefore never repaints the ones
     that remain, and a rename does not change a colour. */
  var allySlot = {};      // alliance index -> slot rank (0..n)
  var slotOrder = [];     // slot rank -> alliance index
  function assignSlots() {
    allySlot = {};
    slotOrder = D.alliances
      .map(function (a, i) { return { i: i, r: a.regions || 0, aid: a.aid || 0 }; })
      .filter(function (o) { return o.r > 0; })
      .sort(function (x, y) { return (y.r - x.r) || (x.aid - y.aid); })
      .map(function (o) { return o.i; });
    slotOrder.forEach(function (ai, k) { allySlot[ai] = k; });
    S.visible = new Set(slotOrder);
  }

  function isVisible(ai) { return !S.visible || S.visible.has(ai); }

  function toggleAlliance(ai) {
    if (allySlot[ai] === undefined) return;      // holds no region
    if (S.visible.has(ai)) S.visible.delete(ai);
    else S.visible.add(ai);
    renderLegend(); renderRegionTable(); renderAllianceTable(); draw();
  }

  /* Past eight alliances the palette has no distinguishable hue left to give:
     the next ones reuse the same eight hues with a 45° hatch. Texture is the
     documented secondary channel — it separates what hue alone no longer can. */
  function slotHue(k) { return C.cat[k % C.cat.length]; }
  function slotHatched(k) { return k >= C.cat.length; }

  function darken(hex, amount) {
    var h = hex.replace("#", "");
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16),
        b = parseInt(h.slice(4, 6), 16);
    var f = 1 - amount;
    return "rgb(" + Math.round(r * f) + "," + Math.round(g * f) + "," + Math.round(b * f) + ")";
  }

  var hatchCache = {};
  function hatchPattern(color) {
    if (hatchCache[color]) return hatchCache[color];
    var c = document.createElement("canvas");
    c.width = c.height = 6;
    var x = c.getContext("2d");
    x.fillStyle = color;
    x.fillRect(0, 0, 6, 6);
    x.strokeStyle = darken(color, 0.42);
    x.lineWidth = 2;
    x.beginPath();
    x.moveTo(-1, 5); x.lineTo(5, -1);
    x.moveTo(2, 8); x.lineTo(8, 2);
    x.stroke();
    hatchCache[color] = ctx.createPattern(c, "repeat");
    return hatchCache[color];
  }

  function slotPaint(k) {
    return slotHatched(k) ? hatchPattern(slotHue(k)) : slotHue(k);
  }

  /** Sequential ramp: how dominant the controller is (0.5 → 1.0). */
  function shareColor(share) {
    var t = Math.max(0, Math.min(1, (share - 0.5) / 0.5));
    var i = Math.min(C.seq.length - 1, 1 + Math.floor(t * (C.seq.length - 1.001)));
    return C.seq[i];
  }

  /** A region's paint: either a CSS colour or a hatch pattern. */
  function regionFill(r, ri) {
    if (r.settle === false) return C["region-locked"];   // region not unlocked yet
    if (r.ctrl < 0) return C["region-contested"];        // contested: white
    // hiding an alliance never repaints the others: it goes neutral and every
    // alliance still shown keeps the colour of its legend entry
    if (!isVisible(r.ctrl)) return C["region-other"];
    if (S.mode === "ctrl") return shareColor(r.share);
    var slot = allySlot[r.ctrl];
    return slot === undefined ? C["region-other"] : slotPaint(slot);
  }

  /* ---------------------------------------------------------------- *
   * 5. Map
   * ---------------------------------------------------------------- */

  var cv, ctx, W = 0, H = 0, dpr = 1;
  var terrainLayer = null;   // 401×401 canvas, one pixel per tile

  /** The sea as a one-pixel-per-tile image drawn over the regions: water is
      not territory, so it must never carry an alliance colour. */
  function buildTerrainLayer() {
    if (!D.terrain) return null;
    var c = document.createElement("canvas");
    c.width = 401; c.height = 401;
    var x = c.getContext("2d");
    var img = x.createImageData(401, 401);
    var px = img.data;
    var rgb = function (css) {
      var s = document.createElement("span");
      s.style.color = css;
      document.body.appendChild(s);
      var m = getComputedStyle(s).color.match(/\d+/g);
      s.remove();
      return m ? [+m[0], +m[1], +m[2]] : [0, 0, 0];
    };
    var col = [null, rgb(C["sea"])];   // 1 = sea; desert is playable territory
    var rows = D.terrain.split(";");
    for (var yi = 0; yi < rows.length; yi++) {
      var runs = rows[yi].split(","), xi = 0;
      var py = 400 - yi;                      // row 0 = y −200 = bottom of the image
      for (var k = 0; k < runs.length; k++) {
        var dot = runs[k].indexOf(".");
        var v = parseInt(runs[k].slice(0, dot), 36);
        var n = parseInt(runs[k].slice(dot + 1), 36);
        if (v) {
          var c3 = col[v];
          for (var j = 0; j < n; j++) {
            var o = (py * 401 + xi + j) * 4;
            px[o] = c3[0]; px[o + 1] = c3[1]; px[o + 2] = c3[2]; px[o + 3] = 255;
          }
        }
        xi += n;
      }
    }
    x.putImageData(img, 0, 0);
    return c;
  }

  function resize() {
    var wrap = el("mapwrap");
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = wrap.clientWidth; H = wrap.clientHeight;
    cv.width = Math.max(1, Math.round(W * dpr));
    cv.height = Math.max(1, Math.round(H * dpr));
    cv.style.width = W + "px";
    cv.style.height = H + "px";
    // until the reader has moved the view themselves, keep the whole map fitted:
    // the side panels settle after start-up and would otherwise leave it cropped
    if (S.userMoved) draw(); else fit();
  }

  function fit() {
    var pad = 16;
    S.scale = Math.min((W - pad * 2) / 401, (H - pad * 2) / 401);
    S.ox = W / 2; S.oy = H / 2;
    draw();
  }

  // world -> screen (game y grows northward, so it is flipped)
  function sx(x) { return S.ox + x * S.scale; }
  function sy(y) { return S.oy - y * S.scale; }
  function wx(px) { return (px - S.ox) / S.scale; }
  function wy(py) { return (S.oy - py) / S.scale; }

  function drawRing(ring) {
    ctx.moveTo(sx(ring[0]) - S.scale / 2, sy(ring[1]) + S.scale / 2);
    for (var i = 2; i < ring.length; i += 2) {
      ctx.lineTo(sx(ring[i]) - S.scale / 2, sy(ring[i + 1]) + S.scale / 2);
    }
    ctx.closePath();
  }

  function draw() {
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // fond de carte
    ctx.fillStyle = C["plane"];
    ctx.fillRect(sx(MAP_MIN) - S.scale / 2, sy(MAP_MAX) - S.scale / 2, 401 * S.scale, 401 * S.scale);

    var R = D.regions || [];

    // 1. region fills
    for (var i = 0; i < R.length; i++) {
      var r = R[i];
      if (!r.g || !r.g.length) continue;
      ctx.beginPath();
      for (var k = 0; k < r.g.length; k++) drawRing(r.g[k]);
      ctx.fillStyle = regionFill(r, i);
      ctx.fill();
    }

    // 2. terrain on top: the sea is not territory
    if (D.terrain) {
      if (!terrainLayer) terrainLayer = buildTerrainLayer();
      if (terrainLayer) {
        var sm = ctx.imageSmoothingEnabled;
        ctx.imageSmoothingEnabled = S.scale < 1;
        ctx.drawImage(terrainLayer,
          sx(MAP_MIN) - S.scale / 2, sy(MAP_MAX) - S.scale / 2,
          401 * S.scale, 401 * S.scale);
        ctx.imageSmoothingEnabled = sm;
      }
    }

    // 3. reference grid every 50 tiles
    ctx.strokeStyle = C["grid"];
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    for (var g = -200; g <= 200; g += 50) {
      ctx.moveTo(sx(g), sy(MAP_MAX)); ctx.lineTo(sx(g), sy(MAP_MIN));
      ctx.moveTo(sx(MAP_MIN), sy(g)); ctx.lineTo(sx(MAP_MAX), sy(g));
    }
    ctx.stroke();
    ctx.globalAlpha = 1;

    // 4. black region borders, drawn over the terrain
    for (var i2 = 0; i2 < R.length; i2++) {
      var r2 = R[i2];
      if (!r2.g || !r2.g.length) continue;
      ctx.beginPath();
      for (var k2 = 0; k2 < r2.g.length; k2++) drawRing(r2.g[k2]);
      if (i2 === S.selRegion) {
        ctx.lineWidth = 3;
        ctx.strokeStyle = C["region-border"];
        ctx.stroke();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = C["surface-1"];
        ctx.stroke();
      } else {
        ctx.lineWidth = 1;
        ctx.strokeStyle = C["region-border"];
        ctx.stroke();
      }
    }

    // villages
    if (S.showVillages) drawVillages();

    // region labels
    if (S.showLabels && R.length) drawRegionLabels();

    // selected village
    if (S.selVillage >= 0) {
      var V = D.villages, vi = S.selVillage;
      var px = sx(V.x[vi]), py = sy(V.y[vi]);
      var rr = Math.max(5, S.scale * 0.9);
      ctx.beginPath();
      ctx.arc(px, py, rr + 3, 0, Math.PI * 2);
      ctx.strokeStyle = C["surface-1"]; ctx.lineWidth = 4; ctx.stroke();
      ctx.strokeStyle = C["text-primary"]; ctx.lineWidth = 2; ctx.stroke();
    }
  }

  function drawVillages() {
    var V = D.villages, n = V.x.length;
    var s = Math.max(1.4, Math.min(9, S.scale * 0.72));
    var half = s / 2;
    var dim = S.hasFilter;

    // ordinary villages are squares, Natar villages triangles, same ink
    ctx.fillStyle = C["text-secondary"];
    if (dim) ctx.globalAlpha = 0.3;
    for (var i = 0; i < n; i++) {
      if (dim && matchMask[i]) continue;          // matches are drawn last
      var x = sx(V.x[i]), y = sy(V.y[i]);
      if (V.t[i] === 5) {
        var q = half + 0.6;
        ctx.beginPath();
        ctx.moveTo(x, y - q); ctx.lineTo(x + q, y + q * 0.8); ctx.lineTo(x - q, y + q * 0.8);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillRect(x - half, y - half, s, s);
      }
    }
    ctx.globalAlpha = 1;

    // villages matching the filter: outlined diamond, far more visible
    if (!dim) return;
    var q2 = Math.max(3, half + 1.6);
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = C["text-primary"];
    ctx.fillStyle = C["status-warning"];
    for (var j = 0; j < n; j++) {
      if (!matchMask[j]) continue;
      var jx = sx(V.x[j]), jy = sy(V.y[j]);
      ctx.beginPath();
      ctx.moveTo(jx, jy - q2); ctx.lineTo(jx + q2, jy);
      ctx.lineTo(jx, jy + q2); ctx.lineTo(jx - q2, jy);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    }
  }

  function drawRegionLabels() {
    var R = D.regions;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    var boxes = [];
    var tagFont = "600 " + (S.scale > 2.4 ? 13 : 11) +
                  "px system-ui, -apple-system, 'Segoe UI', sans-serif";

    // big regions place their label first: in a crowded area the small ones
    // give way, not the other way round
    var order = R.map(function (r, i) { return i; }).sort(function (a, b) {
      return (R[b].vil || 0) - (R[a].vil || 0);
    });

    var overlaps = function (box) {
      for (var b = 0; b < boxes.length; b++) {
        var o = boxes[b];
        if (box[0] < o[0] + o[2] && box[0] + box[2] > o[0] &&
            box[1] < o[1] + o[3] && box[1] + box[3] > o[1]) return true;
      }
      return false;
    };

    for (var k = 0; k < order.length; k++) {
      var i = order[k], r = R[i], c = regionCentroids[i];
      var px = sx(c[0]), py = sy(c[1]);
      if (px < -60 || px > W + 60 || py < -30 || py > H + 30) continue;

      // the region name only: which alliance holds it is read from the legend,
      // the regions table and the tooltip
      ctx.font = tagFont;
      var w = ctx.measureText(r.n).width;
      var box = [px - w / 2 - 4, py - 9, w + 8, 18];
      if (overlaps(box)) continue;

      boxes.push(box);
      ctx.fillStyle = C["surface-1"];
      ctx.globalAlpha = 0.8;
      ctx.fillRect(box[0], box[1], box[2], box[3]);
      ctx.globalAlpha = 1;
      ctx.fillStyle = C["text-primary"];
      ctx.fillText(r.n, px, py);
    }
  }

  /* ---------------------------------------------------------------- *
   * 6. Map interaction
   * ---------------------------------------------------------------- */

  function pointInRing(x, y, ring) {
    var inside = false;
    for (var i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
      var xi = ring[i], yi = ring[i + 1], xj = ring[j], yj = ring[j + 1];
      if ((yi > y) !== (yj > y)) {
        var xint = xi + (y - yi) * (xj - xi) / (yj - yi);
        if (x < xint) inside = !inside;
      }
    }
    return inside;
  }

  function regionAt(x, y) {
    if (regionGrid) {                       // exact, tile by tile
      var xi = Math.round(x), yi = Math.round(y);
      if (xi < MAP_MIN || xi > MAP_MAX || yi < MAP_MIN || yi > MAP_MAX) return -1;
      return regionGrid[(yi + 200) * 401 + (xi + 200)] - 1;
    }
    var R = D.regions || [];
    for (var i = 0; i < R.length; i++) {
      var g = R[i].g || [];
      for (var k = 0; k < g.length; k++) {
        if (pointInRing(x, y, g[k])) return i;
      }
    }
    return -1;
  }

  function bindMap() {
    cv = el("map");
    ctx = cv.getContext("2d");
    var drag = null;

    cv.addEventListener("pointerdown", function (e) {
      drag = { x: e.clientX, y: e.clientY, ox: S.ox, oy: S.oy, moved: 0 };
      cv.classList.add("drag");
      cv.setPointerCapture(e.pointerId);
    });

    cv.addEventListener("pointermove", function (e) {
      var rect = cv.getBoundingClientRect();
      if (drag) {
        var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        drag.moved += Math.abs(dx) + Math.abs(dy);
        if (drag.moved > 4) S.userMoved = true;
        S.ox = drag.ox + dx; S.oy = drag.oy + dy;
        draw();
        hideTip();
        return;
      }
      var mx = wx(e.clientX - rect.left), my = wy(e.clientY - rect.top);
      el("coords").textContent = "(" + Math.round(mx) + " | " + Math.round(my) + ")";
      hover(e.clientX - rect.left, e.clientY - rect.top, mx, my);
    });

    var end = function (e) {
      if (drag) {
        cv.classList.remove("drag");
        if (drag.moved < 4) {
          var rect = cv.getBoundingClientRect();
          click(wx(e.clientX - rect.left), wy(e.clientY - rect.top));
        }
        drag = null;
      }
    };
    cv.addEventListener("pointerup", end);
    cv.addEventListener("pointercancel", function () { drag = null; cv.classList.remove("drag"); });
    cv.addEventListener("pointerleave", hideTip);

    cv.addEventListener("wheel", function (e) {
      e.preventDefault();
      var rect = cv.getBoundingClientRect();
      var px = e.clientX - rect.left, py = e.clientY - rect.top;
      var bx = wx(px), by = wy(py);
      S.userMoved = true;
      var f = Math.exp(-e.deltaY * 0.0016);
      S.scale = Math.max(0.35, Math.min(26, S.scale * f));
      S.ox = px - bx * S.scale;
      S.oy = py + by * S.scale;
      draw();
    }, { passive: false });

    el("zin").onclick = function () { zoomBy(1.35); };
    el("zout").onclick = function () { zoomBy(1 / 1.35); };
    el("zfit").onclick = function () { S.userMoved = false; fit(); };
    window.addEventListener("resize", resize);
    // the side panels settle after the tables render, so watch the map box
    // itself rather than trusting a single measurement at start-up
    if (typeof ResizeObserver === "function") {
      new ResizeObserver(function () { resize(); }).observe(el("mapwrap"));
    }
  }

  function zoomBy(f) {
    S.userMoved = true;
    var bx = wx(W / 2), by = wy(H / 2);
    S.scale = Math.max(0.35, Math.min(26, S.scale * f));
    S.ox = W / 2 - bx * S.scale;
    S.oy = H / 2 + by * S.scale;
    draw();
  }

  var tipEl;
  function hideTip() { if (tipEl) tipEl.classList.remove("on"); }

  function hover(px, py, mx, my) {
    tipEl = tipEl || el("tip");
    var radius = Math.max(1.2, 12 / S.scale);   // hit area wider than the mark
    var vi = nearestVillage(mx, my, radius);
    var html;
    if (vi >= 0) {
      html = villageTipHTML(vi);
    } else {
      var ri = regionAt(mx, my);
      if (ri < 0) { hideTip(); return; }
      html = regionTipHTML(ri);
    }
    tipEl.replaceChildren.apply(tipEl, html);
    tipEl.classList.add("on");
    var w = tipEl.offsetWidth, h = tipEl.offsetHeight;
    tipEl.style.left = Math.min(W - w - 8, Math.max(8, px + 14)) + "px";
    tipEl.style.top = Math.min(H - h - 8, Math.max(8, py - h - 12)) + "px";
  }

  function line(parts) {
    var d = document.createElement("div");
    parts.forEach(function (p) {
      if (typeof p === "string") d.appendChild(document.createTextNode(p));
      else d.appendChild(p);
    });
    return d;
  }
  function span(text, cls) {
    var s = document.createElement("span");
    if (cls) s.className = cls;
    s.textContent = text;
    return s;
  }

  function villageTipHTML(i) {
    var V = D.villages, pl = D.players[V.p[i]];
    var ally = pl && pl.a >= 0 ? D.alliances[pl.a].dn : "—";
    var reg = V.r[i] >= 0 && D.regions[V.r[i]] ? D.regions[V.r[i]].n : "—";
    var tribes = t("tribes");
    var out = [
      line([span(V.n[i], "t")]),
      line([span(nf.format(V.pop[i]) + t("popShort"), "v"), span("  ·  ", "s"),
            span(tribes[V.t[i]] || "?", "s")]),
      line([span(t("player") + t("colon"), "s"), span(pl ? pl.n : "?")]),
      line([span(t("alliance") + t("colon"), "s"), span(ally)]),
      line([span(t("region") + t("colon"), "s"), span(reg)]),
      line([span("(" + V.x[i] + " | " + V.y[i] + ")" + (V.f[i] & 1 ? " · " + t("capital") : ""), "s")])
    ];
    return out;
  }

  function regionTipHTML(ri) {
    var r = D.regions[ri];
    var out = [line([span(r.n, "t")])];
    out.push(line([
      span(r.ctrl >= 0 ? D.alliances[r.ctrl].dn : t("contested"), "v"),
      span(r.ctrl >= 0 ? "  " + pf(r.share) : "  " + t("nobodyAbove"), "s")
    ]));
    out.push(line([span(nf.format(r.vp) + " " + t("vpDay") + " · " + (power(r) || "—"), "s")]));
    (r.top5 || []).forEach(function (t) {
      var d = document.createElement("div");
      var k = document.createElement("span");
      k.className = "k";
      k.style.background = D.alliances[t[0]] ? C["text-secondary"] : C["text-muted"];
      d.appendChild(k);
      d.appendChild(span(pf(t[2]) + "  ", "v"));
      d.appendChild(span(D.alliances[t[0]].dn + " (" + nf.format(t[1]) + t("popShort") + ")", "s"));
      out.push(d);
    });
    return out;
  }

  function click(mx, my) {
    var vi = nearestVillage(mx, my, Math.max(1.2, 12 / S.scale));
    if (vi >= 0) {
      S.selVillage = vi;
      S.selRegion = D.villages.r[vi];
    } else {
      S.selVillage = -1;
      S.selRegion = regionAt(mx, my);
    }
    renderPanel();
    renderRegionTable();
    draw();
  }

  /* ---------------------------------------------------------------- *
   * 7. Panels and tables
   * ---------------------------------------------------------------- */

  function tileHTML(k, v, n) {
    var d = document.createElement("div");
    d.className = "tile";
    d.appendChild(span(k, "k"));
    var vv = document.createElement("div"); vv.className = "v"; vv.textContent = v;
    d.appendChild(vv);
    if (n) { var nn = document.createElement("div"); nn.className = "n"; nn.textContent = n; d.appendChild(nn); }
    return d;
  }

  function renderPanel() {
    var p = el("panel");
    p.replaceChildren();

    if (S.selVillage >= 0) {
      var V = D.villages, i = S.selVillage, pl = D.players[V.p[i]];
      var ally = pl && pl.a >= 0 ? D.alliances[pl.a] : null;
      var h = document.createElement("div");
      h.appendChild(line([span(V.n[i], "t")]));
      p.appendChild(h);
      var meta = document.createElement("div");
      meta.className = "facts";
      meta.appendChild(line([span(t("population") + t("colon"), "s"),
        span(nf.format(V.pop[i]) + (V.f[i] & 1 ? " · " + t("capital") : ""))]));
      meta.appendChild(line([span(t("coordinates") + t("colon"), "s"),
        span("(" + V.x[i] + " | " + V.y[i] + ")")]));
      meta.appendChild(line([span(t("region") + t("colon"), "s"),
        span(V.r[i] >= 0 && D.regions[V.r[i]] ? D.regions[V.r[i]].n : t("noRegion"))]));
      meta.appendChild(line([span(t("player") + t("colon"), "s"), span(pl ? pl.n : "?")]));
      meta.appendChild(line([span(t("alliance") + t("colon"), "s"), span(ally ? ally.dn : t("noAlliance"))]));
      if (pl) {
        meta.appendChild(line([span(nf.format(pl.pop) + t("across") + pl.v +
          (pl.v > 1 ? t("villageMany") : t("villageOne")), "s")]));
      }
      p.appendChild(meta);
      var b = document.createElement("button");
      b.className = "ctl";
      b.style.marginTop = "10px";
      b.textContent = t("showEvery") + (pl ? pl.n : "");
      b.onclick = function () { el("playerSel").value = String(V.p[i]); onFilterChange(); };
      p.appendChild(b);
      return;
    }

    if (S.selRegion >= 0 && D.regions[S.selRegion]) {
      var r = D.regions[S.selRegion];
      p.appendChild(line([span(r.n, "t")]));
      // plain lines rather than stat tiles: the top-5 table below is what
      // deserves the vertical space
      var f2 = document.createElement("div");
      f2.className = "facts";
      var ctrlLine = document.createElement("div");
      ctrlLine.appendChild(span(t("colControl") + t("colon"), "s"));
      if (r.ctrl >= 0) {
        if (allySlot[r.ctrl] !== undefined) ctrlLine.appendChild(legendSwatch(allySlot[r.ctrl]));
        ctrlLine.appendChild(span(D.alliances[r.ctrl].dn, "v"));
        ctrlLine.appendChild(span(" · " + pf(r.share) + t("ofContested"), "s"));
      } else {
        ctrlLine.appendChild(span(t("contested"), "v"));
        ctrlLine.appendChild(span(" · " + t("nobodyAbove"), "s"));
      }
      f2.appendChild(ctrlLine);
      f2.appendChild(line([span(t("victoryPoints") + t("colon"), "s"),
        span(nf.format(r.vp) + t("perDay"))]));
      f2.appendChild(line([span(t("ancientPower") + t("colon"), "s"), span(power(r) || "—")]));
      p.appendChild(f2);
      var tbl = document.createElement("table");
      tbl.className = "data";
      tbl.style.marginTop = "10px";
      var th = document.createElement("thead");
      th.innerHTML = "<tr><th>Top 5</th><th class='num'>" + t("colPop") + "</th><th class='num'>" +
        t("colVil") + "</th><th class='num'>" + t("colShare") + "</th></tr>";
      tbl.appendChild(th);
      var tb = document.createElement("tbody");
      (r.top5 || []).forEach(function (t3) {
        var tr = document.createElement("tr");
        var td0 = document.createElement("td");
        td0.appendChild(document.createTextNode(D.alliances[t3[0]].dn));
        var bar = document.createElement("div"); bar.className = "bar";
        var fill = document.createElement("i"); fill.style.width = (t3[2] * 100) + "%";
        bar.appendChild(fill); td0.appendChild(bar);
        tr.appendChild(td0);
        [nf.format(t3[1]), String(t3[3]), pf(t3[2])].forEach(function (v) {
          var td = document.createElement("td"); td.className = "num"; td.textContent = v;
          tr.appendChild(td);
        });
        tr.onclick = function () { el("allySel").value = String(t3[0]); onFilterChange(); };
        tb.appendChild(tr);
      });
      tbl.appendChild(tb);
      p.appendChild(tbl);
      var note = document.createElement("p");
      note.className = "hint";
      note.textContent = t("totalPop") + nf.format(r.pop) +
        t("across") + r.vil + t("villageMany") +
        (r.popNA ? t("including") + nf.format(r.popNA) + t("notCounted") : "");
      p.appendChild(note);
      return;
    }

    // default: server-wide or filtered summary
    var t4 = document.createElement("div");
    t4.className = "tiles";
    if (S.allyFilter >= 0) {
      var a = D.alliances[S.allyFilter];
      t4.appendChild(tileHTML(t("regionsHeld"), String(a.regions || 0),
        nf.format(a.vpDay || 0) + " " + t("vpDay")));
      t4.appendChild(tileHTML(t("population"), nf.format(a.pop), a.v + t("villageMany")));
      t4.appendChild(tileHTML(t("players"), String(a.p), ""));
      t4.appendChild(tileHTML(t("popRank"), "#" + (S.allyFilter + 1),
        t("of") + D.alliances.length + " " + t("alliances")));
    } else {
      t4.appendChild(tileHTML(t("regions"), String((D.regions || []).length),
        nf.format(D.meta.controlled || 0) + t("held")));
      t4.appendChild(tileHTML(t("villages"), nf.format(D.meta.villages), ""));
      t4.appendChild(tileHTML(t("players"), nf.format(D.meta.players), ""));
      t4.appendChild(tileHTML(t("alliances"), nf.format(D.meta.alliances), ""));
    }
    p.appendChild(t4);
    var hint = document.createElement("p");
    hint.className = "hint";
    hint.textContent = t("clickHint") + t("panHint");
    p.appendChild(hint);
  }

  var sortR = { k: "name", dir: 1 };
  function renderRegionTable() {
    var tb = el("tblRegions").querySelector("tbody");
    tb.replaceChildren();
    var R = (D.regions || []).map(function (r, i) { return { r: r, i: i }; });
    R.sort(function (a, b) {
      var k = sortR.k, va, vb;
      if (k === "name") { va = a.r.n; vb = b.r.n; return sortR.dir * va.localeCompare(vb, "fr"); }
      if (k === "ctrl") {
        va = a.r.ctrl >= 0 ? D.alliances[a.r.ctrl].dn : "zzz";
        vb = b.r.ctrl >= 0 ? D.alliances[b.r.ctrl].dn : "zzz";
        return sortR.dir * va.localeCompare(vb, "fr");
      }
      va = k === "share" ? a.r.share : a.r.vp;
      vb = k === "share" ? b.r.share : b.r.vp;
      return sortR.dir * (va - vb);
    });
    el("rcount").textContent = R.length + t("regionsLower");
    R.forEach(function (o) {
      var tr = document.createElement("tr");
      if (o.i === S.selRegion) tr.className = "sel";
      var td1 = document.createElement("td");
      // pastille en CSS : regionFill peut renvoyer un motif canvas, inutilisable ici
      var sw;
      if (o.r.settle === false) { sw = document.createElement("span"); sw.className = "swatch"; sw.style.background = C["region-locked"]; }
      else if (o.r.ctrl < 0) { sw = document.createElement("span"); sw.className = "swatch"; sw.style.background = C["region-contested"]; }
      else if (!isVisible(o.r.ctrl)) {
        sw = document.createElement("span"); sw.className = "swatch";
        sw.style.background = C["region-other"];
      } else if (S.mode === "ctrl") {
        sw = document.createElement("span"); sw.className = "swatch";
        sw.style.background = shareColor(o.r.share);
      } else if (allySlot[o.r.ctrl] !== undefined) {
        sw = legendSwatch(allySlot[o.r.ctrl]);
      } else { sw = document.createElement("span"); sw.className = "swatch"; sw.style.background = C["region-other"]; }
      td1.appendChild(sw);
      td1.appendChild(document.createTextNode(o.r.n));
      tr.appendChild(td1);
      var td2 = document.createElement("td");
      td2.textContent = o.r.ctrl >= 0 ? D.alliances[o.r.ctrl].dn : t("contested");
      if (o.r.ctrl < 0) td2.style.color = "var(--text-muted)";
      tr.appendChild(td2);
      var td3 = document.createElement("td"); td3.className = "num";
      td3.textContent = pf(o.r.share);
      tr.appendChild(td3);
      var td4 = document.createElement("td"); td4.className = "num";
      td4.textContent = nf.format(o.r.vp);
      tr.appendChild(td4);
      tr.onclick = function () {
        S.selRegion = o.i; S.selVillage = -1;
        S.userMoved = true;
        var c = regionCentroids[o.i];
        S.scale = Math.max(S.scale, 3);
        S.ox = W / 2 - c[0] * S.scale;
        S.oy = H / 2 + c[1] * S.scale;
        renderPanel(); renderRegionTable(); draw();
      };
      tb.appendChild(tr);
    });
  }

  var sortA = { k: "vp", dir: -1 };
  function renderAllianceTable() {
    var tb = el("tblAlliances").querySelector("tbody");
    tb.replaceChildren();
    var A = D.alliances.map(function (a, i) { return { a: a, i: i }; });
    A.sort(function (x, y) {
      var k = sortA.k;
      if (k === "name") return sortA.dir * x.a.dn.localeCompare(y.a.dn, "fr");
      var map = { regions: "regions", vp: "vpDay", pop: "pop", villages: "v" };
      return sortA.dir * ((x.a[map[k]] || 0) - (y.a[map[k]] || 0));
    });
    A.slice(0, 60).forEach(function (o) {
      var tr = document.createElement("tr");
      if (o.i === S.allyFilter) tr.className = "sel";
      var td1 = document.createElement("td");
      if (allySlot[o.i] !== undefined) {
        td1.appendChild(legendSwatch(allySlot[o.i]));
        if (!isVisible(o.i)) tr.classList.add("off");
      }
      td1.appendChild(document.createTextNode(o.a.dn));
      tr.appendChild(td1);
      [o.a.regions || 0, o.a.vpDay || 0, o.a.pop].forEach(function (v) {
        var td = document.createElement("td"); td.className = "num";
        td.textContent = nf.format(v);
        tr.appendChild(td);
      });
      // clic sur la ligne : affiche ou masque l'alliance sur la carte
      tr.onclick = function () { toggleAlliance(o.i); };
      tb.appendChild(tr);
    });
  }

  /** Legend swatch: solid colour, or hatched for slots past the eighth. */
  function legendSwatch(k) {
    var sw = document.createElement("span");
    sw.className = "swatch" + (slotHatched(k) ? " hatch" : "");
    sw.style.backgroundColor = slotHue(k);
    return sw;
  }

  /** The alliances table doubles as the legend, so only the counter is kept. */
  function renderLegend() {
    var vc = el("visCount");
    if (vc) {
      vc.textContent = S.mode === "ally"
        ? (S.visible ? S.visible.size : slotOrder.length) + " / " + slotOrder.length + " " + t("shown")
        : "";
    }
    var vh = el("visHint");
    if (vh) vh.style.display = S.mode === "ally" ? "" : "none";
  }

  /* ---------------------------------------------------------------- *
   * 8. Table view (the accessible twin of the map)
   * ---------------------------------------------------------------- */

  function renderTableView() {
    var tb = el("tvRegions").querySelector("tbody");
    tb.replaceChildren();
    (D.regions || []).forEach(function (r) {
      var tr = document.createElement("tr");
      var cells = [
        r.n, nf.format(r.vp), power(r) || "—",
        r.ctrl >= 0 ? D.alliances[r.ctrl].dn : t("contested"),
        pf(r.share), nf.format(r.cpop), nf.format(r.vil),
        (r.top5 || []).map(function (t) {
          return D.alliances[t[0]].dn + " " + pf(t[2]);
        }).join(" · ")
      ];
      cells.forEach(function (c, i) {
        var td = document.createElement("td");
        if (i === 1 || i === 4 || i === 5 || i === 6) td.className = "num";
        td.textContent = c;
        tr.appendChild(td);
      });
      tb.appendChild(tr);
    });

    var tb2 = el("tvAlliances").querySelector("tbody");
    tb2.replaceChildren();
    D.alliances.forEach(function (a) {
      var tr = document.createElement("tr");
      [a.dn, nf.format(a.regions || 0), nf.format(a.vpDay || 0), nf.format(a.pop),
       nf.format(a.v), nf.format(a.p), nf.format(Math.round(a.pop / Math.max(1, a.v)))
      ].forEach(function (c, i) {
        var td = document.createElement("td");
        if (i > 0) td.className = "num";
        td.textContent = c;
        tr.appendChild(td);
      });
      tb2.appendChild(tr);
    });
  }

  /* ---------------------------------------------------------------- *
   * 9. Controls
   * ---------------------------------------------------------------- */

  function onFilterChange() {
    var prevAlly = S.allyFilter;
    S.allyFilter = el("allySel").value === "" ? -1 : parseInt(el("allySel").value, 10);
    S.playerFilter = el("playerSel").value === "" ? -1 : parseInt(el("playerSel").value, 10);
    S.query = el("search").value.trim();
    // picking an alliance in the dropdown shows that one alone; going back to
    // "All" brings every alliance back
    if (S.allyFilter !== prevAlly) {
      S.visible = S.allyFilter >= 0 ? new Set([S.allyFilter]) : new Set(slotOrder);
    }
    recomputeMatch();
    renderPanel(); renderRegionTable(); renderAllianceTable(); renderLegend();
    draw();
  }

  function bindControls() {
    var deb = null;
    el("search").addEventListener("input", function () {
      clearTimeout(deb);
      deb = setTimeout(onFilterChange, 140);
    });
    el("allySel").addEventListener("change", function () {
      // remplit la liste des joueurs de l'alliance choisie
      fillPlayers(el("allySel").value === "" ? -1 : parseInt(el("allySel").value, 10));
      onFilterChange();
    });
    el("playerSel").addEventListener("change", onFilterChange);

    el("reset").onclick = function () {
      el("search").value = ""; el("allySel").value = ""; fillPlayers(-1);
      el("playerSel").value = "";
      S.selRegion = -1; S.selVillage = -1;
      S.visible = new Set(slotOrder);
      onFilterChange(); S.userMoved = false; fit();
    };

    el("modeAlly").onclick = function () { setMode("ally"); };
    el("modeCtrl").onclick = function () { setMode("ctrl"); };

    el("btnVil").onclick = function () {
      S.showVillages = !S.showVillages;
      this.setAttribute("aria-pressed", String(S.showVillages));
      draw();
    };
    el("btnLbl").onclick = function () {
      S.showLabels = !S.showLabels;
      this.setAttribute("aria-pressed", String(S.showLabels));
      draw();
    };

    el("tabMap").onclick = function () { setTab(false); };
    el("tabTable").onclick = function () { setTab(true); };

    el("lang").onclick = function () { setLang(L === "fr" ? "en" : "fr"); };

    el("theme").onclick = function () {
      var cur = document.documentElement.getAttribute("data-theme");
      var next = cur === "dark" ? "light" : cur === "light" ? "" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      readColors(); renderLegend(); renderRegionTable(); draw();
    };

    document.querySelectorAll("#tblRegions th").forEach(function (th) {
      th.onclick = function () {
        var k = th.dataset.k;
        sortR.dir = sortR.k === k ? -sortR.dir : (k === "name" || k === "ctrl" ? 1 : -1);
        sortR.k = k;
        document.querySelectorAll("#tblRegions th").forEach(function (o) { o.removeAttribute("aria-sort"); });
        th.setAttribute("aria-sort", sortR.dir === 1 ? "ascending" : "descending");
        renderRegionTable();
      };
    });
    document.querySelectorAll("#tblAlliances th").forEach(function (th) {
      th.onclick = function () {
        var k = th.dataset.k;
        sortA.dir = sortA.k === k ? -sortA.dir : (k === "name" ? 1 : -1);
        sortA.k = k;
        document.querySelectorAll("#tblAlliances th").forEach(function (o) { o.removeAttribute("aria-sort"); });
        th.setAttribute("aria-sort", sortA.dir === 1 ? "ascending" : "descending");
        renderAllianceTable();
      };
    });
  }

  function setMode(m) {
    S.mode = m;
    el("modeAlly").setAttribute("aria-pressed", String(m === "ally"));
    el("modeCtrl").setAttribute("aria-pressed", String(m === "ctrl"));
    renderLegend(); renderRegionTable(); renderAllianceTable(); draw();
  }

  function setTab(table) {
    document.body.classList.toggle("tv", table);
    el("tabMap").setAttribute("aria-pressed", String(!table));
    el("tabTable").setAttribute("aria-pressed", String(table));
    if (table) renderTableView(); else resize();
  }

  function fillSelects() {
    var as = el("allySel");
    as.replaceChildren();
    var oa = document.createElement("option");
    oa.value = ""; oa.textContent = t("all");
    as.appendChild(oa);
    D.alliances.forEach(function (a, i) {
      var o = document.createElement("option");
      o.value = String(i);
      o.textContent = (a.dn || a.n) + " (" + a.v + " " + t("colVil") + ")";
      as.appendChild(o);
    });
    fillPlayers(-1);
  }

  function fillPlayers(allyIdx) {
    var ps = el("playerSel");
    ps.replaceChildren();
    var o0 = document.createElement("option");
    o0.value = ""; o0.textContent = t("all");
    ps.appendChild(o0);
    var list = D.players.map(function (p, i) { return { p: p, i: i }; });
    if (allyIdx >= 0) list = list.filter(function (o) { return o.p.a === allyIdx; });
    list.sort(function (a, b) { return b.p.pop - a.p.pop; });
    list.slice(0, 1500).forEach(function (o) {
      var op = document.createElement("option");
      op.value = String(o.i);
      op.textContent = o.p.n + " (" + o.p.v + ")";
      ps.appendChild(op);
    });
  }

  /* ---------------------------------------------------------------- *
   * 10. Start-up
   * ---------------------------------------------------------------- */

  function boot() {
    L = detectLang();
    nf = new Intl.NumberFormat(L === "fr" ? "fr-FR" : "en-US");
    applyStatic();
    readColors();
    buildIndex();
    assignSlots();
    el("hmeta").textContent = D.meta.server + t("dataOf") + D.meta.generated;
    fillSelects();
    bindMap();
    bindControls();
    recomputeMatch();
    resize();
    fit();
    renderPanel();
    renderRegionTable();
    renderAllianceTable();
    renderLegend();
    if (!D.regions || !D.regions.length) {
      var n = document.createElement("p");
      n.className = "notice warn";
      n.textContent = t("noRegionsFile");
      el("panel").prepend(n);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", load);
  } else {
    load();
  }
})();
