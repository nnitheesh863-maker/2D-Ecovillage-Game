/* =========================================================
   ECO VILLAGE — Cozy Pixel-Art Sprite & Canvas Renderer
   All graphics rendered procedurally on 16x16 pixel grids.
   ========================================================= */
(function (global) {
  "use strict";

  var Eco = (global.EcoVillage = global.EcoVillage || {});

  var P = 3; // 16 * 3 = 48px per tile

  function px(ctx, x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x * P, y * P, (w || 1) * P, (h || 1) * P);
  }

  function makeOffscreen(size) {
    var c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    var g = c.getContext("2d");
    g.imageSmoothingEnabled = false;
    return c;
  }

  Eco.Renderer = {
    sprites: {},
    grassVariants: [],
    floatingTexts: [],
    villagers: [],
    butterflies: [],
    clouds: [],
    dayFlash: 0,

    init: function () {
      this._buildTerrainSprites();
      this._buildBuildingSprites();
      this._initAmbient();
    },

    _initAmbient: function () {
      this.clouds = [
        { x: 40, y: 35, w: 84, speed: 9 },
        { x: 310, y: 120, w: 105, speed: 6 },
        { x: 520, y: 240, w: 76, speed: 7.5 }
      ];
      this.butterflies = [
        { x: 180, y: 160, phase: 0.4, color: "#ffe382" },
        { x: 420, y: 280, phase: 2.1, color: "#9de2ff" },
        { x: 260, y: 360, phase: 4.3, color: "#ffd2d9" }
      ];
    },

    syncVillagers: function (count) {
      var target = Math.max(2, Math.min(18, Math.round(count / 2)));
      var spots = Eco.Map.getWalkableVillagerSpots();
      if (!spots.length) spots = [{ col: 3, row: 4 }];

      var outfits = ["#d97059", "#5b9bc9", "#e0a943", "#8b6fb8", "#509662"];
      while (this.villagers.length < target) {
        var s = spots[this.villagers.length % spots.length];
        var next = spots[(this.villagers.length + 2) % spots.length];
        this.villagers.push({
          x: (s.col + 0.5) * Eco.TILE_PX,
          y: (s.row + 0.5) * Eco.TILE_PX,
          tx: (next.col + 0.5) * Eco.TILE_PX,
          ty: (next.row + 0.5) * Eco.TILE_PX,
          color: outfits[this.villagers.length % outfits.length],
          wait: Math.random() * 1.5
        });
      }
      if (this.villagers.length > target) {
        this.villagers.length = target;
      }
    },

    addFloatingText: function (col, row, text, color) {
      this.floatingTexts.push({
        x: (col + 0.5) * Eco.TILE_PX,
        y: (row + 0.2) * Eco.TILE_PX,
        text: text,
        color: color || "#fffdf5",
        life: 1.5,
        maxLife: 1.5
      });
    },

    triggerDayFlash: function () {
      this.dayFlash = 1.0;
    },

    _buildTerrainSprites: function () {
      var S = 16 * P;
      var grassColors = ["#7db16c", "#78ac67", "#82b670", "#76aa66", "#7fb36e"];
      this.grassVariants = [];

      for (var v = 0; v < 5; v++) {
        var c = makeOffscreen(S);
        var g = c.getContext("2d");
        px(g, 0, 0, 16, 16, grassColors[v]);
        // Subtle grass tufts
        px(g, (2 + v * 3) % 13, (3 + v * 2) % 13, 1, 1, "#6b9d5b");
        px(g, (3 + v * 3) % 13, (2 + v * 2) % 13, 1, 1, "#94c481");
        px(g, (9 + v * 2) % 14, (10 + v * 3) % 14, 1, 1, "#6b9d5b");
        px(g, (11 + v) % 14, (6 + v * 4) % 14, 1, 1, "#94c481");
        this.grassVariants.push(c);
      }

      // Path tile
      var cp = makeOffscreen(S);
      var gp = cp.getContext("2d");
      px(gp, 0, 0, 16, 16, "#7db16c");
      px(gp, 1, 1, 14, 14, "#cbb286");
      px(gp, 0, 2, 16, 12, "#cbb286");
      px(gp, 2, 0, 12, 16, "#cbb286");
      px(gp, 3, 4, 3, 2, "#baa073");
      px(gp, 9, 3, 3, 2, "#d8c39b");
      px(gp, 5, 10, 4, 2, "#baa073");
      px(gp, 11, 11, 2, 2, "#d8c39b");
      this.sprites.path = cp;

      // Flowers tile
      var cf = makeOffscreen(S);
      var gf = cf.getContext("2d");
      gf.drawImage(this.grassVariants[0], 0, 0);
      var blossoms = [
        [3, 4, "#fff6cf", "#e3a73b"],
        [10, 3, "#ffd4dc", "#d95b72"],
        [6, 10, "#cbeeff", "#5da3cf"],
        [12, 11, "#fff6cf", "#e3a73b"]
      ];
      for (var i = 0; i < blossoms.length; i++) {
        var bx = blossoms[i][0];
        var by = blossoms[i][1];
        px(gf, bx, by + 1, 1, 1, "#4e8042");
        px(gf, bx - 1, by, 3, 1, blossoms[i][2]);
        px(gf, bx, by - 1, 1, 3, blossoms[i][2]);
        px(gf, bx, by, 1, 1, blossoms[i][3]);
      }
      this.sprites.flower = cf;

      // Rock tile
      var cr = makeOffscreen(S);
      var gr = cr.getContext("2d");
      gr.drawImage(this.grassVariants[1], 0, 0);
      px(gr, 3, 11, 10, 2, "#59844c"); // shadow
      px(gr, 3, 6, 9, 6, "#857d75");
      px(gr, 4, 4, 6, 3, "#9c948b");
      px(gr, 5, 5, 4, 1, "#b4aca3");
      px(gr, 9, 8, 4, 4, "#726a63");
      px(gr, 4, 9, 2, 2, "#5e8f50"); // moss
      px(gr, 10, 7, 2, 1, "#5e8f50");
      this.sprites.rock = cr;

      // Forest tile (ancient dense trees)
      var cfor = makeOffscreen(S);
      var gfor = cfor.getContext("2d");
      gfor.drawImage(this.grassVariants[2], 0, 0);
      this._drawTreeShape(gfor, 0, -1, "#264f2c", "#35683b", "#4e8a52");
      this._drawTreeShape(gfor, 5, 2, "#1f4224", "#2e5c34", "#437847");
      this.sprites.forest = cfor;
    },

    _drawTreeShape: function (g, ox, oy, dark, mid, light) {
      px(g, 5 + ox, 11 + oy, 2, 4, "#61412f"); // trunk
      px(g, 4 + ox, 14 + oy, 4, 1, "#4d7843"); // shadow
      px(g, 2 + ox, 6 + oy, 8, 6, dark);
      px(g, 3 + ox, 4 + oy, 6, 7, mid);
      px(g, 4 + ox, 3 + oy, 4, 4, light);
      px(g, 4 + ox, 4 + oy, 2, 2, "#79b372");
    },

    _buildBuildingSprites: function () {
      var S = 16 * P;

      // 1. HOUSE
      var ch = makeOffscreen(S);
      var gh = ch.getContext("2d");
      px(gh, 2, 13, 12, 2, "rgba(35,62,39,0.28)");
      px(gh, 11, 2, 2, 4, "#7a5b4a"); // chimney
      px(gh, 2, 6, 12, 8, "#f5e7c9"); // cream walls
      px(gh, 2, 12, 12, 2, "#d8c4a0"); // base trim
      // Roof
      px(gh, 1, 5, 14, 2, "#a8563f");
      px(gh, 2, 3, 12, 2, "#be654b");
      px(gh, 4, 2, 8, 1, "#cf765b");
      px(gh, 1, 6, 14, 1, "#7d3d2c"); // eave shadow
      // Door & window
      px(gh, 4, 9, 3, 5, "#6b4733");
      px(gh, 6, 11, 1, 1, "#f2c65a"); // doorknob
      px(gh, 9, 8, 3, 3, "#ffe48f"); // warm glowing window
      px(gh, 9, 8, 3, 1, "#6b4733");
      px(gh, 10, 8, 1, 3, "#6b4733");
      px(gh, 9, 11, 3, 1, "#4e8a50"); // flower box
      px(gh, 10, 10, 1, 1, "#f2748b");
      this.sprites.house = ch;

      // 2. FARM
      var cf = makeOffscreen(S);
      var gf = cf.getContext("2d");
      px(gf, 1, 2, 14, 12, "#7d583e"); // tilled soil
      px(gf, 1, 1, 14, 1, "#a68059"); // top fence
      px(gf, 1, 14, 14, 1, "#a68059");
      // Soil rows & crops
      for (var row = 0; row < 3; row++) {
        var ry = 3 + row * 4;
        px(gf, 2, ry + 1, 12, 2, "#61422c");
        for (var cx = 2; cx <= 12; cx += 2) {
          px(gf, cx, ry, 1, 2, "#498744");
          px(gf, cx, ry - 1, 1, 1, row === 1 ? "#f2c85c" : "#7cc265");
        }
      }
      this.sprites.farm = cf;

      // 3. WATER WELL
      var cw = makeOffscreen(S);
      var gw = cw.getContext("2d");
      px(gw, 3, 13, 10, 2, "rgba(35,62,39,0.28)");
      px(gw, 4, 8, 8, 6, "#8c857d"); // stone base
      px(gw, 5, 9, 6, 3, "#4f9fd1"); // water inside
      px(gw, 6, 10, 2, 1, "#9ce2ff"); // water glint
      px(gw, 4, 12, 8, 2, "#716a62");
      // Posts & roof
      px(gw, 4, 4, 1, 5, "#6b4733");
      px(gw, 11, 4, 1, 5, "#6b4733");
      px(gw, 3, 3, 10, 2, "#9c5e3f");
      px(gw, 5, 2, 6, 1, "#b87350");
      px(gw, 7, 5, 2, 3, "#5a3c2b"); // rope/bucket
      this.sprites.well = cw;

      // 4. SOLAR PANEL
      var cs = makeOffscreen(S);
      var gs = cs.getContext("2d");
      px(gs, 3, 13, 10, 2, "rgba(35,62,39,0.25)");
      px(gs, 7, 10, 2, 4, "#6b7378"); // stand
      px(gs, 5, 13, 6, 1, "#52585c");
      // Angled panel frame
      px(gs, 2, 4, 12, 7, "#dce6eb");
      px(gs, 3, 5, 10, 5, "#2b6aa3");
      // Grid cells
      px(gs, 6, 5, 1, 5, "#59a3db");
      px(gs, 10, 5, 1, 5, "#59a3db");
      px(gs, 3, 7, 10, 1, "#59a3db");
      px(gs, 4, 5, 2, 1, "#a6e1ff"); // glint
      this.sprites.solar = cs;

      // 5. WIND TURBINE (tower base; rotor drawn animated!)
      var ct = makeOffscreen(S);
      var gt = ct.getContext("2d");
      px(gt, 5, 13, 6, 2, "rgba(35,62,39,0.25)");
      px(gt, 6, 13, 4, 1, "#828c87");
      px(gt, 7, 5, 2, 9, "#eef2e6");
      px(gt, 8, 6, 1, 8, "#cfd8cc");
      px(gt, 7, 4, 2, 2, "#ffffff"); // hub
      this.sprites.turbineBase = ct;

      // Full static turbine icon (for UI cards)
      var cti = makeOffscreen(S);
      var gti = cti.getContext("2d");
      gti.drawImage(ct, 0, 0);
      px(gti, 7, 0, 2, 5, "#ffffff");
      px(gti, 2, 6, 5, 2, "#f5f7f0");
      px(gti, 9, 6, 5, 2, "#dce3d8");
      this.sprites.turbine = cti;

      // 6. RECYCLING HUB
      var cre = makeOffscreen(S);
      var gre = cre.getContext("2d");
      px(gre, 2, 13, 12, 2, "rgba(35,62,39,0.28)");
      px(gre, 2, 6, 12, 8, "#f0e6cf"); // cream walls
      px(gre, 1, 4, 14, 3, "#4b8551"); // sage-forest roof
      px(gre, 3, 3, 10, 1, "#69a66d");
      // Leaf emblem on roof
      px(gre, 7, 4, 2, 2, "#d8f5c4");
      // 3 sorting bins
      px(gre, 3, 10, 2, 4, "#4b97cf"); // blue
      px(gre, 7, 10, 2, 4, "#4fa35a"); // green
      px(gre, 11, 10, 2, 4, "#e0a543"); // amber
      px(gre, 3, 9, 2, 1, "#2f5f85");
      px(gre, 7, 9, 2, 1, "#336939");
      px(gre, 11, 9, 2, 1, "#9c6d21");
      this.sprites.recycling = cre;

      // 7. SAPLING / PLANTED TREE
      var ctr = makeOffscreen(S);
      var gtr = ctr.getContext("2d");
      this._drawTreeShape(gtr, 2, 0, "#356e3a", "#4b914e", "#6bb567");
      this.sprites.tree = ctr;
    },

    drawBuildingIcon: function (canvas, buildingId) {
      if (!canvas) return;
      var ctx = canvas.getContext("2d");
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      var spr = this.sprites[buildingId];
      if (spr) {
        ctx.drawImage(spr, 0, 0, canvas.width, canvas.height);
      }
    },

    drawTerrainIcon: function (canvas, terrainId) {
      if (!canvas) return;
      var ctx = canvas.getContext("2d");
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (terrainId === "river") {
        ctx.fillStyle = "#5aaad9";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = "#9cd9fa";
        ctx.fillRect(6, 10, 10, 3);
        ctx.fillRect(18, 22, 12, 3);
        return;
      }
      if (terrainId === "grass") {
        ctx.drawImage(this.grassVariants[0], 0, 0, canvas.width, canvas.height);
        return;
      }
      var spr = this.sprites[terrainId];
      if (spr) {
        ctx.drawImage(spr, 0, 0, canvas.width, canvas.height);
      }
    },

    renderWorld: function (canvas, dt, timeSec, gameState, hoverTile, selectedTile, activeTool) {
      var ctx = canvas.getContext("2d");
      ctx.imageSmoothingEnabled = false;
      var cols = Eco.Map.cols;
      var rows = Eco.Map.rows;

      // Draw terrain & buildings row by row
      for (var r = 0; r < rows; r++) {
        for (var c = 0; c < cols; c++) {
          var tile = Eco.Map.tiles[r][c];
          var x = c * Eco.TILE_PX;
          var y = r * Eco.TILE_PX;

          // Base terrain
          if (tile.terrain === Eco.TERRAIN.GRASS) {
            ctx.drawImage(this.grassVariants[tile.variant], x, y);
          } else if (tile.terrain === Eco.TERRAIN.RIVER) {
            this._drawRiverTile(ctx, c, r, x, y, timeSec);
          } else {
            ctx.drawImage(this.sprites[tile.terrain] || this.grassVariants[0], x, y);
          }

          // Subtle pixel grid line for buildable clarity
          if (activeTool && activeTool !== "inspect") {
            ctx.strokeStyle = "rgba(34, 62, 39, 0.14)";
            ctx.lineWidth = 1;
            ctx.strokeRect(x + 0.5, y + 0.5, Eco.TILE_PX - 1, Eco.TILE_PX - 1);
          }

          // Building
          if (tile.building) {
            this._drawBuildingOnTile(ctx, tile.building.type, x, y, c, r, timeSec);
          }
        }
      }

      // Villagers walking gently
      this._updateAndDrawVillagers(ctx, dt);

      // Butterflies fluttering
      this._drawButterflies(ctx, timeSec);

      // Hover & placement preview
      if (hoverTile && Eco.Map.inBounds(hoverTile.col, hoverTile.row)) {
        this._drawHoverOverlay(ctx, hoverTile.col, hoverTile.row, activeTool, gameState);
      }

      // Selected inspector ring
      if (selectedTile && Eco.Map.inBounds(selectedTile.col, selectedTile.row)) {
        var sx = selectedTile.col * Eco.TILE_PX;
        var sy = selectedTile.row * Eco.TILE_PX;
        ctx.strokeStyle = "#fff7d6";
        ctx.lineWidth = 3;
        ctx.strokeRect(sx + 2, sy + 2, Eco.TILE_PX - 4, Eco.TILE_PX - 4);
      }

      // Soft drifting cloud shadows
      this._updateAndDrawClouds(ctx, dt, canvas.width);

      // Pollution haze tint if pollution is high
      if (gameState && gameState.pollution > 35) {
        var alpha = Math.min(0.32, ((gameState.pollution - 35) / 65) * 0.32);
        ctx.fillStyle = "rgba(110, 98, 76, " + alpha.toFixed(3) + ")";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }

      // Floating feedback texts
      this._updateAndDrawFloatingTexts(ctx, dt);

      // Day transition dawn shimmer
      if (this.dayFlash > 0) {
        this.dayFlash = Math.max(0, this.dayFlash - dt * 1.8);
        ctx.fillStyle = "rgba(255, 245, 200, " + (this.dayFlash * 0.35).toFixed(3) + ")";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
    },

    _drawRiverTile: function (ctx, c, r, x, y, timeSec) {
      // Water base
      ctx.fillStyle = "#5aaad9";
      ctx.fillRect(x, y, Eco.TILE_PX, Eco.TILE_PX);

      // Animated pixel wave bands
      var waveShift = Math.floor(timeSec * 3 + r) % 4;
      ctx.fillStyle = "#77c2eb";
      ctx.fillRect(x + ((4 + waveShift * 3) % 30), y + 10, 12, 3);
      ctx.fillRect(x + ((18 - waveShift * 2 + 30) % 30), y + 28, 14, 3);
      ctx.fillStyle = "#b5e7ff";
      ctx.fillRect(x + ((8 + waveShift * 4) % 34), y + 19, 6, 3);

      // Sandy-grass shoreline auto-tiling against non-river neighbors
      var up = Eco.Map.getTile(c, r - 1);
      var down = Eco.Map.getTile(c, r + 1);
      var left = Eco.Map.getTile(c - 1, r);
      var right = Eco.Map.getTile(c + 1, r);

      ctx.fillStyle = "#c9b98c";
      if (!up || up.terrain !== Eco.TERRAIN.RIVER) ctx.fillRect(x, y, Eco.TILE_PX, 4);
      if (!down || down.terrain !== Eco.TERRAIN.RIVER) ctx.fillRect(x, y + Eco.TILE_PX - 4, Eco.TILE_PX, 4);
      if (!left || left.terrain !== Eco.TERRAIN.RIVER) ctx.fillRect(x, y, 4, Eco.TILE_PX);
      if (!right || right.terrain !== Eco.TERRAIN.RIVER) ctx.fillRect(x + Eco.TILE_PX - 4, y, 4, Eco.TILE_PX);
    },

    _drawBuildingOnTile: function (ctx, type, x, y, c, r, timeSec) {
      if (type === "turbine") {
        ctx.drawImage(this.sprites.turbineBase, x, y);
        // Animated rotating 3-blade rotor centered on hub (x+24, y+14)
        var cx = x + 8 * P;
        var cy = y + 4.5 * P;
        var angle = timeSec * 2.4 + c * 0.7;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(angle);
        for (var b = 0; b < 3; b++) {
          ctx.rotate((Math.PI * 2) / 3);
          ctx.fillStyle = "#f9fbf5";
          ctx.fillRect(-1.5, -16, 3, 15);
          ctx.fillStyle = "#c7d3c5";
          ctx.fillRect(0.5, -15, 1.5, 13);
        }
        ctx.restore();
        ctx.fillStyle = "#6b7378";
        ctx.fillRect(cx - 2, cy - 2, 4, 4);
        return;
      }

      if (type === "tree") {
        var sway = Math.sin(timeSec * 2 + c + r) * 1.2;
        ctx.drawImage(this.sprites.tree, x + sway, y);
        return;
      }

      var spr = this.sprites[type];
      if (spr) {
        ctx.drawImage(spr, x, y);
      }

      // Cozy chimney smoke puff for cottages
      if (type === "house") {
        var puff = (timeSec * 1.2 + c * 0.9 + r) % 2;
        var alpha = 1 - puff / 2;
        ctx.fillStyle = "rgba(255, 252, 240, " + (alpha * 0.7).toFixed(2) + ")";
        ctx.fillRect(x + 11 * P + Math.sin(timeSec * 2 + c) * 2, y + 2 * P - puff * 8, 5, 5);
      }

      // Sun glint on solar panels
      if (type === "solar" && Math.sin(timeSec * 2.5 + c) > 0.75) {
        ctx.fillStyle = "rgba(255,255,255,0.65)";
        ctx.fillRect(x + 5 * P, y + 5 * P, 6, 3);
      }
    },

    _drawHoverOverlay: function (ctx, c, r, activeTool, gameState) {
      var x = c * Eco.TILE_PX;
      var y = r * Eco.TILE_PX;
      var tile = Eco.Map.getTile(c, r);

      if (activeTool && Eco.BUILDINGS[activeTool]) {
        var canBuild = Eco.Map.canBuildAt(c, r);
        var bCfg = Eco.BUILDINGS[activeTool];
        var affordable = Eco.Simulation.canAfford(bCfg.cost);
        var ok = canBuild && affordable;

        ctx.fillStyle = ok ? "rgba(130, 230, 140, 0.35)" : "rgba(235, 95, 85, 0.35)";
        ctx.fillRect(x, y, Eco.TILE_PX, Eco.TILE_PX);

        ctx.save();
        ctx.globalAlpha = ok ? 0.85 : 0.45;
        ctx.drawImage(this.sprites[activeTool], x, y);
        ctx.restore();

        ctx.strokeStyle = ok ? "#d8ffba" : "#ff9b94";
        ctx.lineWidth = 3;
        ctx.strokeRect(x + 1.5, y + 1.5, Eco.TILE_PX - 3, Eco.TILE_PX - 3);
      } else if (activeTool === "demolish") {
        var hasB = Boolean(tile && tile.building);
        ctx.fillStyle = hasB ? "rgba(235, 110, 90, 0.36)" : "rgba(255,255,255,0.14)";
        ctx.fillRect(x, y, Eco.TILE_PX, Eco.TILE_PX);
        ctx.strokeStyle = hasB ? "#ff8b7a" : "#e2d3b3";
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 1, y + 1, Eco.TILE_PX - 2, Eco.TILE_PX - 2);
      } else {
        ctx.strokeStyle = "rgba(255, 250, 220, 0.85)";
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 1, y + 1, Eco.TILE_PX - 2, Eco.TILE_PX - 2);
      }
    },

    _updateAndDrawVillagers: function (ctx, dt) {
      var spots = Eco.Map.getWalkableVillagerSpots();
      for (var i = 0; i < this.villagers.length; i++) {
        var v = this.villagers[i];
        if (v.wait > 0) {
          v.wait -= dt;
        } else {
          var dx = v.tx - v.x;
          var dy = v.ty - v.y;
          var dist = Math.hypot(dx, dy);
          if (dist < 2 && spots.length > 0) {
            var next = spots[Math.floor(Math.random() * spots.length)];
            v.tx = (next.col + 0.3 + Math.random() * 0.4) * Eco.TILE_PX;
            v.ty = (next.row + 0.3 + Math.random() * 0.4) * Eco.TILE_PX;
            v.wait = 0.6 + Math.random() * 1.4;
          } else if (dist > 0) {
            var speed = 22;
            v.x += (dx / dist) * speed * dt;
            v.y += (dy / dist) * speed * dt;
          }
        }

        // Tiny cozy pixel villager (6x9 px)
        var vx = Math.round(v.x) - 3;
        var vy = Math.round(v.y) - 6;
        ctx.fillStyle = "rgba(34, 62, 39, 0.3)";
        ctx.fillRect(vx, vy + 7, 6, 2);
        ctx.fillStyle = v.color; // tunic
        ctx.fillRect(vx + 1, vy + 3, 4, 4);
        ctx.fillStyle = "#f7d5b4"; // head
        ctx.fillRect(vx + 1, vy, 4, 3);
        ctx.fillStyle = "#432d21"; // hair
        ctx.fillRect(vx + 1, vy, 4, 1);
      }
    },

    _drawButterflies: function (ctx, timeSec) {
      for (var i = 0; i < this.butterflies.length; i++) {
        var b = this.butterflies[i];
        var bx = b.x + Math.sin(timeSec * 0.9 + b.phase) * 34;
        var by = b.y + Math.cos(timeSec * 1.3 + b.phase) * 20;
        var flap = Math.sin(timeSec * 12 + b.phase) > 0 ? 2 : 1;
        ctx.fillStyle = b.color;
        ctx.fillRect(Math.round(bx) - flap, Math.round(by), flap * 2 + 1, 2);
      }
    },

    _updateAndDrawClouds: function (ctx, dt, canvasW) {
      ctx.fillStyle = "rgba(255, 252, 238, 0.14)";
      for (var i = 0; i < this.clouds.length; i++) {
        var c = this.clouds[i];
        c.x += c.speed * dt;
        if (c.x > canvasW + 40) c.x = -c.w - 30;
        ctx.fillRect(Math.round(c.x), c.y, c.w, 24);
        ctx.fillRect(Math.round(c.x) + 14, c.y - 10, c.w - 28, 10);
      }
    },

    _updateAndDrawFloatingTexts: function (ctx, dt) {
      ctx.font = "bold 12px 'Courier New', monospace";
      ctx.textAlign = "center";
      for (var i = this.floatingTexts.length - 1; i >= 0; i--) {
        var ft = this.floatingTexts[i];
        ft.life -= dt;
        ft.y -= 24 * dt;
        if (ft.life <= 0) {
          this.floatingTexts.splice(i, 1);
          continue;
        }
        var alpha = Math.min(1, ft.life / 0.6);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = "#2b1d14";
        ctx.fillText(ft.text, Math.round(ft.x) + 1, Math.round(ft.y) + 1);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, Math.round(ft.x), Math.round(ft.y));
        ctx.globalAlpha = 1;
      }
      ctx.textAlign = "left";
    },

    /**
     * Renders the cozy pixel-art menu backdrop and emblem.
     */
    renderMenuDecor: function (bgCanvas, emblemCanvas, timeSec) {
      if (emblemCanvas && !emblemCanvas.dataset.drawn) {
        var ectx = emblemCanvas.getContext("2d");
        ectx.imageSmoothingEnabled = false;
        ectx.clearRect(0, 0, 64, 64);
        if (this.sprites.tree && this.sprites.house) {
          ectx.drawImage(this.sprites.tree, -2, 8, 36, 36);
          ectx.drawImage(this.sprites.house, 20, 14, 40, 40);
        }
        emblemCanvas.dataset.drawn = "1";
      }
      if (bgCanvas) {
        var bctx = bgCanvas.getContext("2d");
        bctx.imageSmoothingEnabled = false;
        var w = bgCanvas.width;
        var h = bgCanvas.height;
        // Sky
        bctx.fillStyle = "#8bcbe9";
        bctx.fillRect(0, 0, w, 130);
        // Sun
        bctx.fillStyle = "#fff1a8";
        bctx.fillRect(58, 28, 28, 28);
        // Rolling hills
        bctx.fillStyle = "#91b885";
        bctx.fillRect(0, 118, w, 40);
        bctx.fillStyle = "#76a26c";
        bctx.fillRect(0, 142, w, 130);
        // Drifting pixel clouds
        var cx1 = ((timeSec * 12) % (w + 100)) - 60;
        var cx2 = ((timeSec * 8 + 200) % (w + 100)) - 60;
        bctx.fillStyle = "#faf6ea";
        bctx.fillRect(Math.round(cx1), 36, 52, 14);
        bctx.fillRect(Math.round(cx1) + 10, 26, 32, 10);
        bctx.fillRect(Math.round(cx2), 64, 44, 12);
        bctx.fillRect(Math.round(cx2) + 8, 56, 26, 8);
        // Little pixel cottages & trees in the meadow
        if (this.sprites.house && this.sprites.tree) {
          bctx.drawImage(this.sprites.tree, 30, 150, 48, 48);
          bctx.drawImage(this.sprites.house, 78, 156, 48, 48);
          bctx.drawImage(this.sprites.tree, 355, 145, 48, 48);
          bctx.drawImage(this.sprites.turbine, 405, 132, 48, 48);
        }
      }
    }
  };
})(window);
