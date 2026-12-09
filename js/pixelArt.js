/* =========================================================
   ECO VILLAGE — Illustrated Cartoon 2D Canvas Renderer
   Smooth organic shapes, soft gradients, clean outlines,
   and expressive top-down storybook visuals.
   ========================================================= */
(function (global) {
  "use strict";

  var Eco = (global.EcoVillage = global.EcoVillage || {});

  var SPRITE_SIZE = 96; // 2x supersampled sprite resolution for crisp cartoon lines
  var INK = "#3f2b1d";

  function makeOffscreen(size) {
    var c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    var g = c.getContext("2d");
    g.imageSmoothingEnabled = true;
    g.lineCap = "round";
    g.lineJoin = "round";
    return c;
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    var rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  function fillStroke(ctx, fill, stroke, lineWidth) {
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth || 3;
      ctx.stroke();
    }
  }

  function drawCartoonCloud(ctx, cx, cy, w, h, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha !== undefined ? alpha : 1;
    ctx.fillStyle = "#fffdf6";
    ctx.beginPath();
    ctx.arc(cx - w * 0.22, cy + h * 0.1, h * 0.42, 0, Math.PI * 2);
    ctx.arc(cx, cy - h * 0.12, h * 0.52, 0, Math.PI * 2);
    ctx.arc(cx + w * 0.24, cy + h * 0.08, h * 0.4, 0, Math.PI * 2);
    ctx.ellipse(cx, cy + h * 0.22, w * 0.46, h * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  Eco.Renderer = {
    sprites: {},
    grassVariants: [],
    forestVariants: [],
    flowerVariants: [],
    floatingTexts: [],
    particles: [],
    seasonParticles: [],
    villagers: [],
    butterflies: [],
    wildlife: [],
    raindrops: [],
    clouds: [],
    dayFlash: 0,

    init: function () {
      this._buildTerrainSprites();
      this._buildBuildingSprites();
      this._initAmbient();
    },

    _initAmbient: function () {
      this.clouds = [
        { x: 60, y: 55, w: 96, speed: 9 },
        { x: 340, y: 185, w: 118, speed: 6 },
        { x: 560, y: 360, w: 88, speed: 7.5 },
        { x: 210, y: 540, w: 104, speed: 8.2 }
      ];
      this.butterflies = [
        { x: 190, y: 175, phase: 0.4, color: "#ffdf70" },
        { x: 460, y: 310, phase: 2.1, color: "#8ee1ff" },
        { x: 280, y: 470, phase: 4.3, color: "#ffb8cc" },
        { x: 520, y: 540, phase: 1.2, color: "#d4ff9e" }
      ];
      this.raindrops = [];
      for (var r = 0; r < 55; r++) {
        this.raindrops.push({
          x: Math.random() * 740,
          y: Math.random() * 740,
          len: 10 + Math.random() * 10,
          speed: 260 + Math.random() * 110
        });
      }
      this.seasonParticles = [];
      for (var sp = 0; sp < 26; sp++) {
        this.seasonParticles.push({
          x: Math.random() * 740,
          y: Math.random() * 740,
          vx: 10 + Math.random() * 18,
          vy: 14 + Math.random() * 16,
          size: 2.2 + Math.random() * 2.4,
          phase: Math.random() * Math.PI * 2
        });
      }
      this.particles = [];
    },

    spawnParticles: function (col, row, kind) {
      var cx = (col + 0.5) * Eco.TILE_PX;
      var cy = (row + 0.5) * Eco.TILE_PX;
      var count = kind === "demolish" ? 12 : 14;
      var palettes = {
        build: ["#fff3b0", "#b8f29b", "#ffffff", "#f5d76e"],
        tree: ["#6bd164", "#a9eb8f", "#ffdf8c", "#4ea353"],
        compost: ["#ffdf6b", "#9fe870", "#fff7c9"],
        demolish: ["#d4b48c", "#a37b56", "#e8d7bc", "#f29d8f"]
      };
      var colors = palettes[kind] || palettes.build;
      for (var i = 0; i < count; i++) {
        var ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
        var spd = 24 + Math.random() * 44;
        this.particles.push({
          x: cx + (Math.random() - 0.5) * 10,
          y: cy + (Math.random() - 0.5) * 10,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 14,
          size: 2.2 + Math.random() * 2.8,
          color: colors[i % colors.length],
          shape: kind === "tree" || (kind === "build" && i % 3 === 0) ? "leaf" : "circle",
          life: 0.65 + Math.random() * 0.4,
          maxLife: 1.0
        });
      }
    },

    syncWildlife: function (biodiversity) {
      var bio = typeof biodiversity === "number" ? biodiversity : 60;
      var targetCount = Math.max(2, Math.min(11, Math.round(bio / 10)));
      var forestSpots = [];
      var pondSpots = [];
      for (var r = 0; r < Eco.Map.rows; r++) {
        for (var c = 0; c < Eco.Map.cols; c++) {
          var t = Eco.Map.tiles[r][c];
          if (t.terrain === Eco.TERRAIN.FOREST || t.terrain === Eco.TERRAIN.FLOWER || (t.building && t.building.type === "tree")) {
            forestSpots.push({ col: c, row: r });
          } else if (t.terrain === Eco.TERRAIN.POND || t.terrain === Eco.TERRAIN.RIVER) {
            pondSpots.push({ col: c, row: r });
          }
        }
      }
      if (!forestSpots.length) forestSpots.push({ col: 1, row: 1 });
      if (!pondSpots.length) pondSpots.push({ col: 9, row: 5 });

      while (this.wildlife.length < targetCount) {
        var idx = this.wildlife.length;
        var kind = idx % 5 === 0 ? "bird" : (idx % 5 === 1 && pondSpots.length ? "duck" : (idx % 5 === 2 ? "bunny" : (idx % 5 === 3 ? "deer" : "squirrel")));
        var spot = kind === "duck" ? pondSpots[idx % pondSpots.length] : forestSpots[idx % forestSpots.length];
        this.wildlife.push({
          kind: kind,
          x: (spot.col + 0.5) * Eco.TILE_PX,
          y: (spot.row + 0.5) * Eco.TILE_PX,
          ox: (spot.col + 0.5) * Eco.TILE_PX,
          oy: (spot.row + 0.5) * Eco.TILE_PX,
          phase: idx * 1.4 + Math.random()
        });
      }
      if (this.wildlife.length > targetCount) {
        this.wildlife.length = targetCount;
      }
    },

    syncVillagers: function (count) {
      var target = Math.max(2, Math.min(18, Math.round(count / 2)));
      var spots = Eco.Map.getWalkableVillagerSpots();
      if (!spots.length) spots = [{ col: 3, row: 4 }];

      var outfits = ["#e06d58", "#4e96cf", "#eba83a", "#9374c4", "#499e63"];
      while (this.villagers.length < target) {
        var s = spots[this.villagers.length % spots.length];
        var next = spots[(this.villagers.length + 2) % spots.length];
        this.villagers.push({
          x: (s.col + 0.5) * Eco.TILE_PX,
          y: (s.row + 0.5) * Eco.TILE_PX,
          tx: (next.col + 0.5) * Eco.TILE_PX,
          ty: (next.row + 0.5) * Eco.TILE_PX,
          color: outfits[this.villagers.length % outfits.length],
          wait: Math.random() * 1.5,
          phase: Math.random() * 6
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
        color: color || "#fffef5",
        life: 1.5,
        maxLife: 1.5
      });
    },

    triggerDayFlash: function () {
      this.dayFlash = 1.0;
    },

    _buildTerrainSprites: function () {
      var S = SPRITE_SIZE;
      var grassPalettes = [
        ["#8cc874", "#78b562"],
        ["#86c36f", "#73b05d"],
        ["#91cc79", "#7cb866"],
        ["#88c571", "#71ad5c"],
        ["#8ec976", "#76b260"]
      ];
      this.grassVariants = [];

      for (var v = 0; v < 5; v++) {
        var c = makeOffscreen(S);
        var g = c.getContext("2d");
        var grad = g.createLinearGradient(0, 0, S, S);
        grad.addColorStop(0, grassPalettes[v][0]);
        grad.addColorStop(1, grassPalettes[v][1]);
        g.fillStyle = grad;
        g.fillRect(0, 0, S, S);

        // Soft sunlit meadow patch
        g.fillStyle = "rgba(225, 248, 175, 0.16)";
        g.beginPath();
        g.ellipse(26 + v * 9, 28 + v * 7, 18, 12, 0.3, 0, Math.PI * 2);
        g.fill();

        // Organic curved grass tufts
        g.strokeStyle = "#5b9449";
        g.lineWidth = 2.6;
        var tx = 18 + ((v * 17) % 48);
        var ty = 24 + ((v * 23) % 46);
        g.beginPath();
        g.moveTo(tx, ty);
        g.quadraticCurveTo(tx - 4, ty - 9, tx - 8, ty - 11);
        g.moveTo(tx, ty);
        g.quadraticCurveTo(tx + 3, ty - 10, tx + 7, ty - 12);
        g.stroke();

        var tx2 = 58 - ((v * 11) % 34);
        var ty2 = 72 - ((v * 13) % 32);
        g.beginPath();
        g.moveTo(tx2, ty2);
        g.quadraticCurveTo(tx2 - 3, ty2 - 7, tx2 - 6, ty2 - 9);
        g.moveTo(tx2, ty2);
        g.quadraticCurveTo(tx2 + 4, ty2 - 8, tx2 + 6, ty2 - 9);
        g.stroke();

        // Tiny 3-leaf clover & pebble micro-detail
        var cx = 24 + ((v * 19) % 44);
        var cy = 62 - ((v * 7) % 24);
        g.fillStyle = "#569648";
        g.beginPath();
        g.arc(cx - 2, cy, 2.1, 0, Math.PI * 2);
        g.arc(cx + 2, cy, 2.1, 0, Math.PI * 2);
        g.arc(cx, cy - 2.4, 2.1, 0, Math.PI * 2);
        g.fill();

        this.grassVariants.push(c);
      }

      // Path tile (rounded warm sandy stepping stones)
      var cp = makeOffscreen(S);
      var gp = cp.getContext("2d");
      gp.drawImage(this.grassVariants[0], 0, 0);
      var pathGrad = gp.createLinearGradient(0, 12, 0, S - 12);
      pathGrad.addColorStop(0, "#ead3a8");
      pathGrad.addColorStop(1, "#d1b27e");
      roundRectPath(gp, 6, 8, S - 12, S - 16, 22);
      fillStroke(gp, pathGrad, "#a98757", 2.5);
      // Smooth rounded stepping stones
      var stones = [
        [28, 34, 13, 9, "#f3e2bf"],
        [62, 32, 11, 8, "#dfc393"],
        [46, 58, 15, 10, "#f0dcba"],
        [72, 64, 9, 7, "#dfc393"]
      ];
      for (var s = 0; s < stones.length; s++) {
        gp.beginPath();
        gp.ellipse(stones[s][0], stones[s][1], stones[s][2], stones[s][3], 0.15 * s, 0, Math.PI * 2);
        fillStroke(gp, stones[s][4], "#b3905f", 1.8);
      }
      // Small warm border pebbles along stepping path
      var pebbles = [[16, 20], [78, 22], [18, 72], [78, 74]];
      for (var pb = 0; pb < pebbles.length; pb++) {
        gp.fillStyle = "#c9ab78";
        gp.beginPath();
        gp.arc(pebbles[pb][0], pebbles[pb][1], 2.4, 0, Math.PI * 2);
        gp.fill();
      }
      this.sprites.path = cp;

      // Wildflower Patch variations
      var flowerSchemes = [
        [["#fff8d6", "#f0a932"], ["#ffd6e0", "#e35b7c"], ["#d2f0ff", "#4c9ed4"], ["#fff5c4", "#ee9e2b"]],
        [["#e9d8ff", "#8c5cd6"], ["#fff6cf", "#e8a135"], ["#ffdce8", "#df6185"], ["#d9f5d0", "#61ab56"]],
        [["#ffd9c2", "#e86e43"], ["#d6f2ff", "#499ad1"], ["#fff7cc", "#ebb038"], ["#ffe2ee", "#d95b7a"]]
      ];
      this.flowerVariants = [];
      for (var fv = 0; fv < flowerSchemes.length; fv++) {
        var cf = makeOffscreen(S);
        var gf = cf.getContext("2d");
        var scheme = flowerSchemes[fv];
        var coords = [[24, 28], [66, 26], [34, 68], [70, 66]];
        for (var i = 0; i < coords.length; i++) {
          var bx = coords[i][0];
          var by = coords[i][1];
          gf.fillStyle = "#549144";
          gf.beginPath();
          gf.ellipse(bx - 6, by + 6, 5, 3, -0.4, 0, Math.PI * 2);
          gf.ellipse(bx + 6, by + 6, 5, 3, 0.4, 0, Math.PI * 2);
          gf.fill();
          for (var p = 0; p < 5; p++) {
            var ang = (p * Math.PI * 2) / 5;
            gf.beginPath();
            gf.arc(bx + Math.cos(ang) * 6, by + Math.sin(ang) * 6, 4.4, 0, Math.PI * 2);
            fillStroke(gf, scheme[i][0], "#634532", 1.5);
          }
          gf.beginPath();
          gf.arc(bx, by, 3.8, 0, Math.PI * 2);
          fillStroke(gf, scheme[i][1], "#634532", 1.5);
        }
        this.flowerVariants.push(cf);
      }
      this.sprites.flower = this.flowerVariants[0];

      // Pond icon sprite (for Inspector)
      var cpo = makeOffscreen(S);
      var gpo = cpo.getContext("2d");
      var poGrad = gpo.createRadialGradient(44, 42, 6, 48, 48, 36);
      poGrad.addColorStop(0, "#8ce0f7");
      poGrad.addColorStop(1, "#3d97c7");
      gpo.beginPath();
      gpo.ellipse(48, 48, 36, 28, 0, 0, Math.PI * 2);
      fillStroke(gpo, poGrad, "#d9c99b", 5);
      gpo.fillStyle = "#5ca652";
      gpo.beginPath();
      gpo.arc(36, 44, 8, 0.3, Math.PI * 1.9);
      gpo.lineTo(36, 44);
      gpo.closePath();
      gpo.fill();
      gpo.fillStyle = "#ffb8cc";
      gpo.beginPath();
      gpo.arc(37, 42, 3.5, 0, Math.PI * 2);
      gpo.fill();
      this.sprites.pond = cpo;

      // Rock tile (smooth rounded cartoon mossy boulders)
      var cr = makeOffscreen(S);
      var gr = cr.getContext("2d");
      // Ground shadow
      gr.fillStyle = "rgba(38, 68, 35, 0.28)";
      gr.beginPath();
      gr.ellipse(48, 72, 32, 11, 0, 0, Math.PI * 2);
      gr.fill();
      // Main boulder
      var rockGrad = gr.createRadialGradient(38, 40, 6, 46, 54, 34);
      rockGrad.addColorStop(0, "#c3bbb0");
      rockGrad.addColorStop(1, "#7b736b");
      gr.beginPath();
      gr.moveTo(20, 62);
      gr.bezierCurveTo(16, 36, 36, 22, 54, 26);
      gr.bezierCurveTo(72, 30, 78, 52, 72, 66);
      gr.quadraticCurveTo(46, 74, 20, 62);
      fillStroke(gr, rockGrad, INK, 3.2);
      // Secondary pebble
      gr.beginPath();
      gr.ellipse(72, 64, 11, 8, -0.2, 0, Math.PI * 2);
      fillStroke(gr, "#958d84", INK, 2.4);
      // Highlight & moss
      gr.fillStyle = "rgba(255,255,255,0.35)";
      gr.beginPath();
      gr.ellipse(38, 38, 9, 5, -0.4, 0, Math.PI * 2);
      gr.fill();
      gr.beginPath();
      gr.ellipse(58, 58, 12, 8, 0.2, 0, Math.PI * 2);
      fillStroke(gr, "#69a85a", "#355e33", 2);
      // Golden lichen flecks
      gr.fillStyle = "rgba(235, 222, 130, 0.72)";
      gr.beginPath();
      gr.arc(32, 52, 2.3, 0, Math.PI * 2);
      gr.arc(46, 34, 1.8, 0, Math.PI * 2);
      gr.arc(54, 46, 2.0, 0, Math.PI * 2);
      gr.fill();
      this.sprites.rock = cr;

      // Ancient Woods variations (Oak, Pine & Birch mixes)
      this.forestVariants = [];
      for (var wv = 0; wv < 3; wv++) {
        var cfor = makeOffscreen(S);
        var gfor = cfor.getContext("2d");
        if (wv === 0) {
          this._drawCartoonTree(gfor, 32, 46, 0.85, "#23542b", "#377a40", "#5aa65b");
          this._drawPineTree(gfor, 64, 58, 0.88);
          this._drawCartoonTree(gfor, 45, 68, 0.78, "#295f32", "#3e8647", "#67b364");
        } else if (wv === 1) {
          this._drawPineTree(gfor, 32, 48, 0.92);
          this._drawCartoonTree(gfor, 62, 54, 0.82, "#2f6b36", "#4fa153", "#84cf76");
          this._drawCartoonTree(gfor, 46, 68, 0.76, "#23542b", "#377a40", "#5aa65b");
        } else {
          this._drawCartoonTree(gfor, 32, 48, 0.8, "#2c6131", "#4b964e", "#8ad176");
          this._drawCartoonTree(gfor, 62, 56, 0.84, "#23542b", "#377a40", "#5aa65b");
          this._drawPineTree(gfor, 48, 70, 0.86);
        }
        this.forestVariants.push(cfor);
      }
      this.sprites.forest = this.forestVariants[0];
    },

    _drawPineTree: function (g, cx, baseY, scale) {
      g.save();
      g.translate(cx, baseY);
      g.scale(scale, scale);
      g.fillStyle = "rgba(25, 52, 26, 0.28)";
      g.beginPath();
      g.ellipse(0, 12, 18, 6.5, 0, 0, Math.PI * 2);
      g.fill();
      roundRectPath(g, -4, -4, 8, 16, 3);
      fillStroke(g, "#6b4730", INK, 2.5);
      var tiers = [
        [0, -10, 20, "#245934"],
        [0, -23, 16, "#2e7040"],
        [0, -35, 12, "#3f8c51"]
      ];
      for (var t = 0; t < tiers.length; t++) {
        var ty = tiers[t][1];
        var hw = tiers[t][2];
        g.beginPath();
        g.moveTo(0, ty - 18);
        g.quadraticCurveTo(hw * 0.55, ty - 6, hw, ty + 4);
        g.quadraticCurveTo(0, ty + 9, -hw, ty + 4);
        g.quadraticCurveTo(-hw * 0.55, ty - 6, 0, ty - 18);
        fillStroke(g, tiers[t][3], "#1e3d24", 2.5);
        g.fillStyle = "rgba(195, 245, 175, 0.22)";
        g.beginPath();
        g.ellipse(-hw * 0.22, ty - 4, hw * 0.26, 2.4, -0.35, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
    },

    _drawCartoonTree: function (g, cx, baseY, scale, dark, mid, light) {
      g.save();
      g.translate(cx, baseY);
      g.scale(scale, scale);

      // Soft ground shadow
      g.fillStyle = "rgba(28, 56, 28, 0.28)";
      g.beginPath();
      g.ellipse(0, 12, 22, 8, 0, 0, Math.PI * 2);
      g.fill();

      // Curved trunk
      var trunkGrad = g.createLinearGradient(-8, -8, 8, 12);
      trunkGrad.addColorStop(0, "#8f6246");
      trunkGrad.addColorStop(1, "#5c3b27");
      g.beginPath();
      g.moveTo(-7, 12);
      g.quadraticCurveTo(-5, 0, -5, -12);
      g.lineTo(5, -12);
      g.quadraticCurveTo(5, 0, 7, 12);
      g.closePath();
      fillStroke(g, trunkGrad, INK, 2.8);
      // Warm bark highlight stroke
      g.strokeStyle = "rgba(225, 185, 145, 0.45)";
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(-2, 8);
      g.lineTo(-2, -6);
      g.stroke();

      // Plump scalloped foliage crown
      var crownGrad = g.createRadialGradient(-8, -32, 4, 0, -22, 28);
      crownGrad.addColorStop(0, light);
      crownGrad.addColorStop(0.55, mid);
      crownGrad.addColorStop(1, dark);

      g.beginPath();
      g.arc(-13, -18, 14, 0, Math.PI * 2);
      g.arc(13, -18, 14, 0, Math.PI * 2);
      g.arc(-9, -31, 14, 0, Math.PI * 2);
      g.arc(9, -31, 14, 0, Math.PI * 2);
      g.arc(0, -37, 15, 0, Math.PI * 2);
      g.arc(0, -18, 16, 0, Math.PI * 2);
      fillStroke(g, crownGrad, "#234224", 3);

      // Sunlit leaf shine
      g.fillStyle = "rgba(220, 250, 180, 0.42)";
      g.beginPath();
      g.ellipse(-8, -36, 9, 5, -0.4, 0, Math.PI * 2);
      g.fill();
      g.restore();
    },

    _buildBuildingSprites: function () {
      var S = SPRITE_SIZE;

      // 1. COTTAGE HOUSE
      var ch = makeOffscreen(S);
      var gh = ch.getContext("2d");
      gh.fillStyle = "rgba(32, 58, 32, 0.25)";
      gh.beginPath();
      gh.ellipse(48, 80, 34, 10, 0, 0, Math.PI * 2);
      gh.fill();

      // Stone chimney
      roundRectPath(gh, 62, 12, 12, 26, 4);
      fillStroke(gh, "#9b8779", INK, 2.8);

      // Cream cottage walls
      var wallGrad = gh.createLinearGradient(0, 42, 0, 80);
      wallGrad.addColorStop(0, "#fff6df");
      wallGrad.addColorStop(1, "#ebd7b2");
      roundRectPath(gh, 18, 42, 60, 38, 8);
      fillStroke(gh, wallGrad, INK, 3);

      // Arched wooden door
      gh.beginPath();
      gh.moveTo(29, 80);
      gh.lineTo(29, 59);
      gh.arc(37, 59, 8, Math.PI, 0);
      gh.lineTo(45, 80);
      gh.closePath();
      fillStroke(gh, "#85563b", INK, 2.5);
      gh.fillStyle = "#f7cf63";
      gh.beginPath();
      gh.arc(41, 68, 2.2, 0, Math.PI * 2);
      gh.fill();

      // Glowing round-corner window + flower box
      roundRectPath(gh, 53, 52, 16, 14, 4);
      fillStroke(gh, "#ffe68f", INK, 2.4);
      gh.strokeStyle = INK;
      gh.lineWidth = 1.8;
      gh.beginPath();
      gh.moveTo(61, 52);
      gh.lineTo(61, 66);
      gh.moveTo(53, 59);
      gh.lineTo(69, 59);
      gh.stroke();
      roundRectPath(gh, 51, 65, 20, 6, 3);
      fillStroke(gh, "#609c55", INK, 2);
      gh.fillStyle = "#ff7a96";
      gh.beginPath();
      gh.arc(57, 65, 2.6, 0, Math.PI * 2);
      gh.arc(65, 65, 2.6, 0, Math.PI * 2);
      gh.fill();

      // Cozy curved terracotta roof
      var roofGrad = gh.createLinearGradient(0, 14, 0, 48);
      roofGrad.addColorStop(0, "#de7859");
      roofGrad.addColorStop(1, "#b45238");
      gh.beginPath();
      gh.moveTo(10, 45);
      gh.quadraticCurveTo(48, 12, 48, 14);
      gh.quadraticCurveTo(48, 12, 86, 45);
      gh.quadraticCurveTo(84, 51, 78, 49);
      gh.lineTo(18, 49);
      gh.quadraticCurveTo(12, 51, 10, 45);
      gh.closePath();
      fillStroke(gh, roofGrad, INK, 3);
      this.sprites.house = ch;

      // 2. ECO FARM
      var cf = makeOffscreen(S);
      var gf = cf.getContext("2d");
      // Wooden fenced garden plot
      var soilGrad = gf.createLinearGradient(0, 14, 0, 82);
      soilGrad.addColorStop(0, "#8f6343");
      soilGrad.addColorStop(1, "#6b472e");
      roundRectPath(gf, 10, 14, 76, 68, 14);
      fillStroke(gf, soilGrad, "#523522", 3);

      // Curved soil mounds & lush cartoon crops
      for (var row = 0; row < 3; row++) {
        var ry = 29 + row * 19;
        roundRectPath(gf, 16, ry, 64, 10, 5);
        fillStroke(gf, "#5b3b25", "#432a19", 1.8);
        for (var cx = 24; cx <= 72; cx += 12) {
          if (row === 1) {
            // Golden wheat tufts
            gf.strokeStyle = "#f2c855";
            gf.lineWidth = 3;
            gf.beginPath();
            gf.moveTo(cx, ry + 3);
            gf.quadraticCurveTo(cx - 3, ry - 7, cx - 5, ry - 9);
            gf.moveTo(cx, ry + 3);
            gf.quadraticCurveTo(cx + 3, ry - 7, cx + 5, ry - 9);
            gf.stroke();
          } else {
            // Plump leafy greens
            gf.beginPath();
            gf.arc(cx, ry - 1, 6, 0, Math.PI * 2);
            fillStroke(gf, "#67bd5d", "#2c612a", 2);
            gf.fillStyle = "#a2e286";
            gf.beginPath();
            gf.arc(cx - 1.5, ry - 2.5, 2.2, 0, Math.PI * 2);
            gf.fill();
          }
        }
      }
      // Corner wooden fence posts
      var posts = [[10, 12], [78, 12], [10, 74], [78, 74]];
      for (var fp = 0; fp < posts.length; fp++) {
        roundRectPath(gf, posts[fp][0], posts[fp][1], 8, 10, 3);
        fillStroke(gf, "#cfa26e", INK, 2);
      }
      this.sprites.farm = cf;

      // 3. WATER WELL
      var cw = makeOffscreen(S);
      var gw = cw.getContext("2d");
      gw.fillStyle = "rgba(32, 58, 32, 0.25)";
      gw.beginPath();
      gw.ellipse(48, 78, 28, 9, 0, 0, Math.PI * 2);
      gw.fill();
      // Stone well rim
      gw.beginPath();
      gw.ellipse(48, 63, 24, 15, 0, 0, Math.PI * 2);
      fillStroke(gw, "#a1988e", INK, 3);
      // Shimmering water pool inside
      var poolGrad = gw.createRadialGradient(45, 58, 2, 48, 61, 16);
      poolGrad.addColorStop(0, "#9be5ff");
      poolGrad.addColorStop(1, "#3b92c7");
      gw.beginPath();
      gw.ellipse(48, 60, 16, 9, 0, 0, Math.PI * 2);
      fillStroke(gw, poolGrad, "#286187", 2);
      // Timber posts
      roundRectPath(gw, 27, 26, 6, 30, 3);
      fillStroke(gw, "#7e5339", INK, 2.4);
      roundRectPath(gw, 63, 26, 6, 30, 3);
      fillStroke(gw, "#7e5339", INK, 2.4);
      // Hanging bucket
      gw.strokeStyle = INK;
      gw.lineWidth = 2.4;
      gw.beginPath();
      gw.moveTo(48, 28);
      gw.lineTo(48, 45);
      gw.stroke();
      roundRectPath(gw, 42, 43, 12, 10, 3);
      fillStroke(gw, "#a8744e", INK, 2);
      // Shingled roof cap
      var wRoof = gw.createLinearGradient(0, 12, 0, 32);
      wRoof.addColorStop(0, "#c87853");
      wRoof.addColorStop(1, "#9b5233");
      gw.beginPath();
      gw.moveTo(20, 31);
      gw.quadraticCurveTo(48, 8, 76, 31);
      gw.closePath();
      fillStroke(gw, wRoof, INK, 3);
      this.sprites.well = cw;

      // 4. SOLAR PANEL
      var cs = makeOffscreen(S);
      var gs = cs.getContext("2d");
      gs.fillStyle = "rgba(32, 58, 32, 0.22)";
      gs.beginPath();
      gs.ellipse(48, 79, 26, 8, 0, 0, Math.PI * 2);
      gs.fill();
      // Pedestal
      roundRectPath(gs, 43, 56, 10, 22, 4);
      fillStroke(gs, "#8f9aa1", INK, 2.5);
      roundRectPath(gs, 32, 74, 32, 7, 3.5);
      fillStroke(gs, "#707a80", INK, 2.5);
      // Glossy angled panel
      gs.save();
      gs.translate(48, 41);
      gs.transform(1, 0, -0.18, 1, 0, 0);
      roundRectPath(gs, -30, -21, 60, 40, 8);
      fillStroke(gs, "#eef5f8", INK, 3);
      var pvGrad = gs.createLinearGradient(-25, -16, 25, 16);
      pvGrad.addColorStop(0, "#4eb0eb");
      pvGrad.addColorStop(1, "#225c99");
      roundRectPath(gs, -25, -16, 50, 30, 5);
      fillStroke(gs, pvGrad, "#1a426e", 2);
      // Grid lines
      gs.strokeStyle = "rgba(195, 238, 255, 0.6)";
      gs.lineWidth = 1.8;
      gs.beginPath();
      gs.moveTo(-8, -16); gs.lineTo(-8, 14);
      gs.moveTo(9, -16); gs.lineTo(9, 14);
      gs.moveTo(-25, -1); gs.lineTo(25, -1);
      gs.stroke();
      gs.restore();
      this.sprites.solar = cs;

      // 5. WIND TURBINE (Base + full icon)
      var ct = makeOffscreen(S);
      var gt = ct.getContext("2d");
      gt.fillStyle = "rgba(32, 58, 32, 0.22)";
      gt.beginPath();
      gt.ellipse(48, 82, 20, 7, 0, 0, Math.PI * 2);
      gt.fill();
      var twGrad = gt.createLinearGradient(42, 0, 54, 0);
      twGrad.addColorStop(0, "#ffffff");
      twGrad.addColorStop(1, "#cfd9cc");
      gt.beginPath();
      gt.moveTo(41, 81);
      gt.lineTo(45, 27);
      gt.lineTo(51, 27);
      gt.lineTo(55, 81);
      gt.closePath();
      fillStroke(gt, twGrad, INK, 2.8);
      gt.beginPath();
      gt.arc(48, 27, 6, 0, Math.PI * 2);
      fillStroke(gt, "#fffdf6", INK, 2.5);
      this.sprites.turbineBase = ct;

      var cti = makeOffscreen(S);
      var gti = cti.getContext("2d");
      gti.drawImage(ct, 0, 0);
      this._drawCartoonBlades(gti, 48, 27, 0.4, 24);
      this.sprites.turbine = cti;

      // 6. RECYCLING HUB
      var cre = makeOffscreen(S);
      var gre = cre.getContext("2d");
      gre.fillStyle = "rgba(32, 58, 32, 0.24)";
      gre.beginPath();
      gre.ellipse(48, 80, 34, 10, 0, 0, Math.PI * 2);
      gre.fill();
      roundRectPath(gre, 16, 40, 64, 38, 10);
      fillStroke(gre, "#fbf1d8", INK, 3);
      // Curved sage roof
      var ecoRoof = gre.createLinearGradient(0, 16, 0, 44);
      ecoRoof.addColorStop(0, "#75bd73");
      ecoRoof.addColorStop(1, "#438749");
      roundRectPath(gre, 10, 20, 76, 24, 12);
      fillStroke(gre, ecoRoof, INK, 3);
      // Leaf badge on roof
      gre.beginPath();
      gre.moveTo(48, 25);
      gre.quadraticCurveTo(59, 27, 53, 37);
      gre.quadraticCurveTo(42, 36, 48, 25);
      fillStroke(gre, "#e8ffd6", "#2c6131", 1.8);
      // 3 colorful rounded sorting bins
      var bins = [[23, "#4ba0df"], [42, "#56b562"], [61, "#eba93f"]];
      for (var bi = 0; bi < bins.length; bi++) {
        roundRectPath(gre, bins[bi][0], 54, 13, 21, 4);
        fillStroke(gre, bins[bi][1], INK, 2.2);
        roundRectPath(gre, bins[bi][0] - 1, 51, 15, 5, 2.5);
        fillStroke(gre, "#ffffff", INK, 1.8);
      }
      this.sprites.recycling = cre;

      // 7. SAPLING TREE
      var ctr = makeOffscreen(S);
      var gtr = ctr.getContext("2d");
      this._drawCartoonTree(gtr, 48, 72, 1.12, "#2f6b36", "#4da350", "#82cf78");
      this.sprites.tree = ctr;
    },

    _drawCartoonBlades: function (ctx, cx, cy, angle, len) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      for (var b = 0; b < 3; b++) {
        ctx.rotate((Math.PI * 2) / 3);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(5, -len * 0.45, 2, -len);
        ctx.quadraticCurveTo(-4, -len * 0.65, 0, 0);
        fillStroke(ctx, "#ffffff", INK, 2);
      }
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      fillStroke(ctx, "#f5ebd4", INK, 2);
      ctx.fillStyle = "#c4b698";
      ctx.beginPath();
      ctx.arc(0, 0, 1.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    },

    drawBuildingIcon: function (canvas, buildingId) {
      if (!canvas) return;
      var ctx = canvas.getContext("2d");
      ctx.imageSmoothingEnabled = true;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      var spr = this.sprites[buildingId];
      if (spr) {
        ctx.drawImage(spr, 0, 0, canvas.width, canvas.height);
      }
    },

    drawTerrainIcon: function (canvas, terrainId) {
      if (!canvas) return;
      var ctx = canvas.getContext("2d");
      ctx.imageSmoothingEnabled = true;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (terrainId === "river") {
        var rg = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
        rg.addColorStop(0, "#7fd0f7");
        rg.addColorStop(1, "#429ad1");
        ctx.fillStyle = rg;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.strokeStyle = "rgba(255,255,255,0.75)";
        ctx.lineWidth = 2.4;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(5, 11);
        ctx.quadraticCurveTo(14, 7, 23, 12);
        ctx.moveTo(8, 22);
        ctx.quadraticCurveTo(18, 18, 27, 23);
        ctx.stroke();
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
      ctx.imageSmoothingEnabled = true;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      var cols = Eco.Map.cols;
      var rows = Eco.Map.rows;
      var m = Eco.WORLD_MARGIN || 0;
      var gridW = cols * Eco.TILE_PX;
      var gridH = rows * Eco.TILE_PX;

      this._drawOuterLandscapeFrame(ctx, canvas.width, canvas.height, m, gridW, gridH, timeSec);
      this._updateAndDrawClouds(ctx, dt, canvas.width);

      // The grid remains the buildable world, while its ground reads as one meadow.
      ctx.save();
      ctx.beginPath();
      roundRectPath(ctx, m, m, gridW, gridH, 12);
      ctx.clip();
      ctx.translate(m, m);

      this._drawMeadowLayers(ctx, gridW, gridH);
      ctx.restore();

      // A single, gently curving stream replaces the old block-by-block river.
      this._drawRiver(ctx, timeSec, m, gridW, gridH);

      ctx.save();
      ctx.beginPath();
      roundRectPath(ctx, m, m, gridW, gridH, 12);
      ctx.clip();
      ctx.translate(m, m);
      this._drawPonds(ctx, timeSec);
      this._drawVillagePaths(ctx);
      this._drawBridges(ctx);
      // Cozy wooden valley signpost near center footpath
      var spx = 4 * Eco.TILE_PX + 6;
      var spy = 6 * Eco.TILE_PX + 6;
      ctx.fillStyle = "#6e472d";
      ctx.fillRect(spx + 4, spy + 4, 2.5, 10);
      roundRectPath(ctx, spx, spy, 11, 5.5, 2);
      fillStroke(ctx, "#e6bd82", INK, 1.3);

      for (var terrainRow = 0; terrainRow < rows; terrainRow++) {
        for (var terrainCol = 0; terrainCol < cols; terrainCol++) {
          var terrainTile = Eco.Map.tiles[terrainRow][terrainCol];
          var terrainX = terrainCol * Eco.TILE_PX;
          var terrainY = terrainRow * Eco.TILE_PX;
          if (
            terrainTile.terrain !== Eco.TERRAIN.GRASS &&
            terrainTile.terrain !== Eco.TERRAIN.RIVER &&
            terrainTile.terrain !== Eco.TERRAIN.POND &&
            terrainTile.terrain !== Eco.TERRAIN.PATH
          ) {
            var tSpr = this.sprites[terrainTile.terrain] || this.grassVariants[0];
            if (terrainTile.terrain === Eco.TERRAIN.FOREST && this.forestVariants.length) {
              tSpr = this.forestVariants[(terrainCol * 3 + terrainRow) % this.forestVariants.length];
            } else if (terrainTile.terrain === Eco.TERRAIN.FLOWER && this.flowerVariants.length) {
              tSpr = this.flowerVariants[(terrainCol + terrainRow * 2) % this.flowerVariants.length];
            }
            var swayX = terrainTile.terrain === Eco.TERRAIN.FLOWER ? Math.sin(timeSec * 1.9 + terrainCol + terrainRow) * 0.8 : 0;
            ctx.drawImage(tSpr, terrainX + swayX, terrainY, Eco.TILE_PX, Eco.TILE_PX);
          }
          if (activeTool && activeTool !== "inspect") {
            ctx.strokeStyle = "rgba(38, 74, 38, 0.12)";
            ctx.lineWidth = 1;
            ctx.strokeRect(terrainX + 0.5, terrainY + 0.5, Eco.TILE_PX - 1, Eco.TILE_PX - 1);
          }
          if (terrainTile.building) {
            this._drawBuildingOnTile(ctx, terrainTile, terrainX, terrainY, terrainCol, terrainRow, timeSec, dt, gameState);
          }
        }
      }

      this._updateAndDrawVillagers(ctx, dt, timeSec, gameState);
      this._updateAndDrawWildlife(ctx, dt, timeSec, gameState);
      this._drawButterflies(ctx, timeSec);

      if (hoverTile && Eco.Map.inBounds(hoverTile.col, hoverTile.row)) {
        this._drawHoverOverlay(ctx, hoverTile.col, hoverTile.row, activeTool);
      }

      if (selectedTile && Eco.Map.inBounds(selectedTile.col, selectedTile.row)) {
        var sx = selectedTile.col * Eco.TILE_PX;
        var sy = selectedTile.row * Eco.TILE_PX;
        var selAlpha = 0.72 + Math.sin(timeSec * 4.5) * 0.25;
        ctx.strokeStyle = "rgba(255, 249, 210, " + selAlpha.toFixed(2) + ")";
        ctx.lineWidth = 3;
        roundRectPath(ctx, sx + 3, sy + 3, Eco.TILE_PX - 6, Eco.TILE_PX - 6, 8);
        ctx.stroke();
      }

      this._updateAndDrawParticles(ctx, dt);
      this._updateAndDrawFloatingTexts(ctx, dt);
      ctx.restore();

      this._drawWeatherAndSeason(ctx, canvas.width, canvas.height, dt, timeSec, gameState);

      if (gameState && gameState.pollution > 35) {
        var alpha = Math.min(0.28, ((gameState.pollution - 35) / 65) * 0.28);
        ctx.fillStyle = "rgba(115, 102, 78, " + alpha.toFixed(3) + ")";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        if (gameState.pollution > 50) {
          for (var sm = 0; sm < 3; sm++) {
            var smx = ((timeSec * 14 + sm * 240) % (canvas.width + 120)) - 60;
            var smy = 140 + sm * 180;
            ctx.fillStyle = "rgba(125, 114, 96, 0.14)";
            ctx.beginPath();
            ctx.ellipse(smx, smy, 70, 22, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      if (this.dayFlash > 0) {
        this.dayFlash = Math.max(0, this.dayFlash - dt * 1.8);
        ctx.fillStyle = "rgba(255, 246, 204, " + (this.dayFlash * 0.35).toFixed(3) + ")";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
    },

    _drawMeadowLayers: function (ctx, w, h) {
      var ground = ctx.createLinearGradient(0, 0, w * 0.86, h);
      ground.addColorStop(0, "#91c971");
      ground.addColorStop(0.48, "#7fba64");
      ground.addColorStop(1, "#70a95b");
      ctx.fillStyle = ground;
      ctx.fillRect(0, 0, w, h);

      var sun = ctx.createRadialGradient(w * 0.34, h * 0.28, 12, w * 0.38, h * 0.34, w * 0.86);
      sun.addColorStop(0, "rgba(235, 250, 178, 0.16)");
      sun.addColorStop(1, "rgba(235, 250, 178, 0)");
      ctx.fillStyle = sun;
      ctx.fillRect(0, 0, w, h);

      var shade = ctx.createRadialGradient(w * 0.82, h * 0.78, 20, w * 0.78, h * 0.7, w * 0.68);
      shade.addColorStop(0, "rgba(38, 98, 53, 0.10)");
      shade.addColorStop(1, "rgba(38, 98, 53, 0)");
      ctx.fillStyle = shade;
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      ctx.strokeStyle = "rgba(229, 248, 177, 0.11)";
      ctx.lineWidth = 17;
      ctx.beginPath();
      ctx.moveTo(-20, h * 0.28);
      ctx.bezierCurveTo(w * 0.22, h * 0.18, w * 0.45, h * 0.42, w * 0.7, h * 0.31);
      ctx.bezierCurveTo(w * 0.86, h * 0.24, w * 0.92, h * 0.33, w + 20, h * 0.27);
      ctx.moveTo(-20, h * 0.77);
      ctx.bezierCurveTo(w * 0.25, h * 0.66, w * 0.43, h * 0.86, w * 0.67, h * 0.76);
      ctx.bezierCurveTo(w * 0.84, h * 0.69, w * 0.93, h * 0.8, w + 20, h * 0.73);
      ctx.stroke();
      ctx.restore();

      ctx.save();
      for (var i = 0; i < 118; i++) {
        var x = (i * 97 + 37) % w;
        var y = (i * 223 + 53) % h;
        var lean = Math.sin(i * 1.73) * 2.5;
        ctx.strokeStyle = i % 4 === 0 ? "rgba(235, 248, 185, 0.32)" : "rgba(47, 105, 54, 0.24)";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + lean, y - 4, x + lean + 2, y - 6);
        ctx.moveTo(x + 2, y);
        ctx.quadraticCurveTo(x + lean + 4, y - 3, x + lean + 6, y - 5);
        ctx.stroke();
      }
      // Soft scattered micro-blossoms in the valley meadow
      for (var d = 0; d < 28; d++) {
        var dx = (d * 173 + 29) % w;
        var dy = (d * 131 + 41) % h;
        ctx.fillStyle = d % 3 === 0 ? "rgba(255, 244, 178, 0.55)" : (d % 2 ? "rgba(255, 206, 224, 0.5)" : "rgba(255, 255, 255, 0.48)");
        ctx.beginPath();
        ctx.arc(dx, dy, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    },

    _villagePathPoint: function (col, row) {
      var tileSize = Eco.TILE_PX;
      return {
        x: (col + 0.5) * tileSize + Math.sin(row * 0.8 + col * 0.37) * 4,
        y: (row + 0.5) * tileSize + Math.sin(col * 0.8 + row * 0.37) * 4
      };
    },

    _drawVillagePaths: function (ctx) {
      var pairs = [];
      for (var r = 0; r < Eco.Map.rows; r++) {
        for (var c = 0; c < Eco.Map.cols; c++) {
          var tile = Eco.Map.tiles[r][c];
          if (tile.terrain !== Eco.TERRAIN.PATH) continue;
          var point = this._villagePathPoint(c, r);
          if (c + 1 < Eco.Map.cols && Eco.Map.tiles[r][c + 1].terrain === Eco.TERRAIN.PATH) {
            var right = this._villagePathPoint(c + 1, r);
            pairs.push([point.x, point.y, right.x, right.y]);
          }
          if (r + 1 < Eco.Map.rows && Eco.Map.tiles[r + 1][c].terrain === Eco.TERRAIN.PATH) {
            var below = this._villagePathPoint(c, r + 1);
            pairs.push([point.x, point.y, below.x, below.y]);
          }
        }
      }

      var layers = [
        { color: "rgba(115, 82, 47, 0.42)", width: 23 },
        { color: "#c5a36d", width: 18 },
        { color: "#ead4a6", width: 12 }
      ];
      for (var layer = 0; layer < layers.length; layer++) {
        ctx.strokeStyle = layers[layer].color;
        ctx.lineWidth = layers[layer].width;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        for (var i = 0; i < pairs.length; i++) {
          var p = pairs[i];
          var dx = p[2] - p[0];
          var dy = p[3] - p[1];
          var curve = ((i % 3) - 1) * 6;
          ctx.moveTo(p[0], p[1]);
          ctx.quadraticCurveTo((p[0] + p[2]) / 2 - (dy / Eco.TILE_PX) * curve, (p[1] + p[3]) / 2 + (dx / Eco.TILE_PX) * curve, p[2], p[3]);
        }
        ctx.stroke();
      }
    },

    _drawRiver: function (ctx, timeSec, margin, gridW, gridH) {
      var level = Eco.Simulation.levelCfg;
      if (!level || !level.riverColumns || !level.riverColumns.length) return;

      var tileSize = Eco.TILE_PX;
      var points = [{
        x: margin + (level.riverColumns[0] + 0.5) * tileSize,
        y: 0
      }];
      for (var r = 0; r < level.riverColumns.length; r++) {
        points.push({
          x: margin + (level.riverColumns[r] + 0.5) * tileSize,
          y: margin + (r + 0.5) * tileSize
        });
      }
      points.push({
        x: margin + (level.riverColumns[level.riverColumns.length - 1] + 0.5) * tileSize,
        y: margin + gridH + margin
      });

      var drawStream = function () {
        ctx.beginPath();
        ctx.moveTo(points[0].x, points[0].y);
        for (var i = 1; i < points.length - 1; i++) {
          var midX = (points[i].x + points[i + 1].x) / 2;
          var midY = (points[i].y + points[i + 1].y) / 2;
          ctx.quadraticCurveTo(points[i].x, points[i].y, midX, midY);
        }
        ctx.lineTo(points[points.length - 1].x, points[points.length - 1].y);
      };

      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      drawStream();
      ctx.strokeStyle = "rgba(61, 93, 52, 0.22)";
      ctx.lineWidth = 49;
      ctx.stroke();
      drawStream();
      ctx.strokeStyle = "#d9c99b";
      ctx.lineWidth = 44;
      ctx.stroke();
      drawStream();
      ctx.strokeStyle = "#b5d39a";
      ctx.lineWidth = 39;
      ctx.stroke();
      drawStream();
      var water = ctx.createLinearGradient(margin, 0, margin + gridW, 0);
      water.addColorStop(0, "#4eacd1");
      water.addColorStop(0.48, "#83d1e5");
      water.addColorStop(1, "#3c98c5");
      ctx.strokeStyle = water;
      ctx.lineWidth = 33;
      ctx.stroke();

      // Smooth shoreline pebbles along riverbanks
      for (var pRow = 1; pRow < level.riverColumns.length; pRow += 3) {
        var pColX = margin + (level.riverColumns[pRow] + 0.5) * tileSize;
        var pRowY = margin + (pRow + 0.3) * tileSize;
        ctx.fillStyle = "#b5aa94";
        ctx.beginPath();
        ctx.arc(pColX - 20, pRowY, 2.5, 0, Math.PI * 2);
        ctx.arc(pColX + 20, pRowY + 10, 2.1, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.strokeStyle = "rgba(225, 251, 255, 0.45)";
      ctx.lineWidth = 2;
      for (var row = 1; row < level.riverColumns.length - 1; row += 2) {
        var shift = Math.sin(timeSec * 1.7 + row * 0.9) * 5;
        var rippleX = margin + (level.riverColumns[row] + 0.5) * tileSize;
        var rippleY = margin + (row + 0.5) * tileSize;
        ctx.beginPath();
        ctx.moveTo(rippleX - 8 + shift, rippleY);
        ctx.quadraticCurveTo(rippleX + shift, rippleY - 3, rippleX + 9 + shift, rippleY);
        ctx.stroke();
        if (Math.sin(timeSec * 3.1 + row) > 0.45) {
          ctx.fillStyle = "rgba(255, 255, 240, 0.8)";
          ctx.beginPath();
          ctx.arc(rippleX - shift * 0.6, rippleY - 8, 1.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // Subtle silver fish darting beneath the crystal river
      var fishProgress = (timeSec * 0.14) % 1;
      var fIdx = Math.min(points.length - 2, Math.floor(fishProgress * (points.length - 1)));
      var fT = (fishProgress * (points.length - 1)) - fIdx;
      var fx = points[fIdx].x + (points[fIdx + 1].x - points[fIdx].x) * fT + Math.sin(timeSec * 5) * 2;
      var fy = points[fIdx].y + (points[fIdx + 1].y - points[fIdx].y) * fT;
      ctx.fillStyle = "rgba(28, 92, 128, 0.42)";
      ctx.beginPath();
      ctx.ellipse(fx, fy, 2.2, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    },

    _drawOuterLandscapeFrame: function (ctx, w, h, m, gridW, gridH, timeSec) {
      var bg = ctx.createLinearGradient(0, 0, w * 0.85, h);
      bg.addColorStop(0, "#a9d77d");
      bg.addColorStop(0.44, "#83bf68");
      bg.addColorStop(1, "#679f58");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Soft northern horizon sky & distant misty mountain silhouettes
      var skyBand = ctx.createLinearGradient(0, 0, 0, m + 16);
      skyBand.addColorStop(0, "rgba(170, 224, 246, 0.88)");
      skyBand.addColorStop(1, "rgba(170, 224, 246, 0)");
      ctx.fillStyle = skyBand;
      ctx.fillRect(0, 0, w, m + 16);

      // Gentle sunbeam glow in top-left corner
      var beamGrad = ctx.createRadialGradient(w * 0.08, 0, 4, w * 0.08, 0, w * 0.38);
      beamGrad.addColorStop(0, "rgba(255, 249, 198, 0.36)");
      beamGrad.addColorStop(1, "rgba(255, 249, 198, 0)");
      ctx.fillStyle = beamGrad;
      ctx.fillRect(0, 0, w * 0.5, m + 40);

      ctx.fillStyle = "rgba(130, 174, 189, 0.55)";
      ctx.beginPath();
      ctx.moveTo(0, m * 0.85);
      ctx.quadraticCurveTo(w * 0.14, m * 0.08, w * 0.28, m * 0.72);
      ctx.quadraticCurveTo(w * 0.44, m * 0.14, w * 0.58, m * 0.68);
      ctx.quadraticCurveTo(w * 0.76, m * 0.06, w * 0.9, m * 0.7);
      ctx.lineTo(w, m * 0.5);
      ctx.lineTo(w, m + 10);
      ctx.lineTo(0, m + 10);
      ctx.closePath();
      ctx.fill();

      // Distant evergreen silhouettes along the ridge
      ctx.fillStyle = "rgba(74, 126, 86, 0.35)";
      for (var rx = 18; rx < w - 18; rx += 22) {
        var rh = 7 + ((rx * 7) % 6);
        ctx.beginPath();
        ctx.moveTo(rx, m * 0.66 - rh);
        ctx.lineTo(rx + 6, m * 0.72);
        ctx.lineTo(rx - 6, m * 0.72);
        ctx.closePath();
        ctx.fill();
      }

      // Layered, rolling meadow shapes continue behind the playable valley.
      ctx.fillStyle = "rgba(220, 244, 166, 0.28)";
      ctx.beginPath();
      ctx.ellipse(w * 0.17, h * 0.16, w * 0.34, h * 0.17, -0.12, 0, Math.PI * 2);
      ctx.ellipse(w * 0.83, h * 0.82, w * 0.39, h * 0.2, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(47, 115, 61, 0.12)";
      ctx.beginPath();
      ctx.ellipse(w * 0.91, h * 0.2, w * 0.25, h * 0.14, 0.15, 0, Math.PI * 2);
      ctx.ellipse(w * 0.08, h * 0.78, w * 0.28, h * 0.16, -0.15, 0, Math.PI * 2);
      ctx.fill();

      // Diverse trees and shrubs framing the borders
      var edgeTrees = [
        [m * 0.48, m * 0.8, "#2d6937", "#438b48", "#69b65f", false],
        [w - m * 0.48, h - m * 0.78, "#2d6937", "#438b48", "#69b65f", true],
        [w - m * 0.48, m * 0.76, "#285f34", "#3c8042", "#61a957", true],
        [m * 0.48, h - m * 0.76, "#285f34", "#3c8042", "#61a957", false],
        [m * 0.46, h * 0.46, "#295f32", "#418846", "#6bb862", true],
        [w - m * 0.46, h * 0.38, "#295f32", "#418846", "#6bb862", false],
        [m * 0.48, h * 0.26, "#2d6937", "#438b48", "#69b65f", false],
        [w - m * 0.48, h * 0.72, "#285f34", "#3c8042", "#61a957", true]
      ];
      for (var ti = 0; ti < edgeTrees.length; ti++) {
        if (edgeTrees[ti][5]) {
          this._drawPineTree(ctx, edgeTrees[ti][0], edgeTrees[ti][1], 0.45);
        } else {
          this._drawCartoonTree(ctx, edgeTrees[ti][0], edgeTrees[ti][1], 0.42, edgeTrees[ti][2], edgeTrees[ti][3], edgeTrees[ti][4]);
        }
      }

      // Cozy corner shrubbery & pebble accents around the valley border
      var shrubs = [
        [w * 0.38, h - m * 0.48], [w * 0.56, h - m * 0.45],
        [w * 0.42, m * 0.52], [m * 0.48, h * 0.68], [w - m * 0.48, h * 0.22]
      ];
      for (var sb = 0; sb < shrubs.length; sb++) {
        var sx = shrubs[sb][0];
        var sy = shrubs[sb][1];
        ctx.fillStyle = "#4d9148";
        ctx.beginPath();
        ctx.arc(sx - 4, sy + 1, 5, 0, Math.PI * 2);
        ctx.arc(sx + 4, sy + 1, 4.5, 0, Math.PI * 2);
        ctx.arc(sx, sy - 2, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Floating golden pollen motes in the outer border
      for (var pm = 0; pm < 12; pm++) {
        var mx = ((timeSec * 8 + pm * 79) % w);
        var my = ((pm * 137 + Math.sin(timeSec * 1.4 + pm) * 14) % h);
        if (mx > m && mx < w - m && my > m && my < h - m) continue;
        ctx.fillStyle = "rgba(255, 246, 178, 0.55)";
        ctx.beginPath();
        ctx.arc(mx, my, 1.7, 0, Math.PI * 2);
        ctx.fill();
      }

      var flowerSpots = [
        [w * 0.24, m * 0.5], [w * 0.68, m * 0.48], [m * 0.48, h * 0.34],
        [w - m * 0.48, h * 0.63], [w * 0.29, h - m * 0.5], [w * 0.73, h - m * 0.48]
      ];
      for (var fi = 0; fi < flowerSpots.length; fi++) {
        var fx = flowerSpots[fi][0];
        var fy = flowerSpots[fi][1];
        var sway = Math.sin(timeSec * 1.2 + fi) * 1.2;
        ctx.fillStyle = "rgba(53, 105, 50, 0.22)";
        ctx.beginPath();
        ctx.ellipse(fx, fy + 3, 7, 2.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = fi % 2 ? "#fff3c1" : "#f4a8bd";
        ctx.strokeStyle = "#6b5838";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(fx - 3 + sway, fy, 2.4, 0, Math.PI * 2);
        ctx.arc(fx + 3 + sway, fy + 1, 2.4, 0, Math.PI * 2);
        ctx.arc(fx + sway, fy - 3, 2.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#e9ab3e";
        ctx.beginPath();
        ctx.arc(fx + sway, fy, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }

      // A soft shadow and double line clearly frame, rather than isolate, the village.
      roundRectPath(ctx, m - 5, m - 5, gridW + 10, gridH + 10, 16);
      fillStroke(ctx, null, "rgba(47, 87, 43, 0.55)", 7);
      roundRectPath(ctx, m - 1, m - 1, gridW + 2, gridH + 2, 13);
      fillStroke(ctx, null, "#e5d6a9", 3);
      roundRectPath(ctx, m + 3, m + 3, gridW - 6, gridH - 6, 10);
      fillStroke(ctx, null, "rgba(54, 110, 58, 0.34)", 2);
    },

    _drawPonds: function (ctx, timeSec) {
      var visited = {};
      for (var r = 0; r < Eco.Map.rows; r++) {
        for (var c = 0; c < Eco.Map.cols; c++) {
          var key = c + "," + r;
          if (visited[key] || Eco.Map.tiles[r][c].terrain !== Eco.TERRAIN.POND) continue;
          var right = Eco.Map.getTile(c + 1, r);
          var down = Eco.Map.getTile(c, r + 1);
          var cx = (c + 0.5) * Eco.TILE_PX;
          var cy = (r + 0.5) * Eco.TILE_PX;
          var rx = Eco.TILE_PX * 0.44;
          var ry = Eco.TILE_PX * 0.38;

          if (right && right.terrain === Eco.TERRAIN.POND) {
            visited[(c + 1) + "," + r] = true;
            cx = (c + 1) * Eco.TILE_PX;
            rx = Eco.TILE_PX * 0.88;
            ry = Eco.TILE_PX * 0.42;
          } else if (down && down.terrain === Eco.TERRAIN.POND) {
            visited[c + "," + (r + 1)] = true;
            cy = (r + 1) * Eco.TILE_PX;
            rx = Eco.TILE_PX * 0.42;
            ry = Eco.TILE_PX * 0.86;
          }
          visited[key] = true;

          ctx.save();
          // Soft mossy & sandy shore
          ctx.beginPath();
          ctx.ellipse(cx, cy + 2, rx + 6, ry + 5, 0, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(45, 86, 44, 0.25)";
          ctx.fill();
          ctx.beginPath();
          ctx.ellipse(cx, cy, rx + 4, ry + 4, 0, 0, Math.PI * 2);
          ctx.fillStyle = "#d9c99b";
          ctx.fill();

          // Tranquil pond water
          var pg = ctx.createRadialGradient(cx - rx * 0.25, cy - ry * 0.2, 4, cx, cy, Math.max(rx, ry));
          pg.addColorStop(0, "#91e3f7");
          pg.addColorStop(1, "#3b96c6");
          ctx.beginPath();
          ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
          fillStroke(ctx, pg, "#316e96", 1.8);

          // Lily pads & lotus bloom
          var padX = cx - rx * 0.35;
          var padY = cy + ry * 0.1;
          ctx.fillStyle = "#5ba650";
          ctx.beginPath();
          ctx.arc(padX, padY, 6, 0.35, Math.PI * 1.9);
          ctx.lineTo(padX, padY);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = "#ffbfd3";
          ctx.beginPath();
          ctx.arc(padX + 1, padY - 1, 2.5, 0, Math.PI * 2);
          ctx.fill();

          // Swaying cattail reeds on pond edge
          var reedSway = Math.sin(timeSec * 1.8 + c) * 1.4;
          ctx.strokeStyle = "#3f7a38";
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(cx - rx + 2, cy - ry * 0.4);
          ctx.lineTo(cx - rx + reedSway, cy - ry * 0.4 - 9);
          ctx.moveTo(cx - rx + 6, cy - ry * 0.55);
          ctx.lineTo(cx - rx + 5 + reedSway, cy - ry * 0.55 - 7);
          ctx.stroke();
          ctx.fillStyle = "#7a4e32";
          ctx.beginPath();
          ctx.ellipse(cx - rx + reedSway, cy - ry * 0.4 - 8, 1.5, 2.8, 0, 0, Math.PI * 2);
          ctx.fill();

          // Animated shimmer
          var sh = Math.sin(timeSec * 1.9 + c) * 3;
          ctx.strokeStyle = "rgba(235, 252, 255, 0.65)";
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(cx + sh, cy - ry * 0.3);
          ctx.quadraticCurveTo(cx + 8 + sh, cy - ry * 0.35, cx + 16 + sh, cy - ry * 0.3);
          ctx.stroke();
          var ringR = 3 + ((timeSec * 4 + c) % 6);
          ctx.strokeStyle = "rgba(235, 252, 255, " + (0.45 - ringR / 18).toFixed(2) + ")";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.ellipse(cx + rx * 0.25, cy + ry * 0.2, ringR, ringR * 0.5, 0, 0, Math.PI * 2);
          ctx.stroke();
          // Tiny pond frog resting on lily pad
          ctx.fillStyle = "#74cf59";
          ctx.strokeStyle = "#285722";
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.arc(padX - 2, padY + 1, 2.1, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }
    },

    _drawBridges: function (ctx) {
      var bridges = Eco.Map.getBridgePositions();
      for (var i = 0; i < bridges.length; i++) {
        var b = bridges[i];
        var bx = b.col * Eco.TILE_PX;
        var by = (b.row + 0.5) * Eco.TILE_PX;
        ctx.save();
        // Water shadow
        ctx.fillStyle = "rgba(28, 52, 68, 0.32)";
        roundRectPath(ctx, bx - 4, by - 9, Eco.TILE_PX + 8, 22, 5);
        ctx.fill();
        // Timber bridge deck
        roundRectPath(ctx, bx - 4, by - 12, Eco.TILE_PX + 8, 22, 5);
        fillStroke(ctx, "#b57d50", INK, 2.2);
        ctx.fillStyle = "rgba(255, 232, 198, 0.24)";
        ctx.fillRect(bx - 2, by - 10, Eco.TILE_PX + 4, 4);
        // Individual planks
        ctx.strokeStyle = "#7a4f30";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (var px = bx + 2; px < bx + Eco.TILE_PX; px += 8) {
          ctx.moveTo(px, by - 11);
          ctx.lineTo(px, by + 9);
        }
        ctx.stroke();
        // Top & bottom handrails
        roundRectPath(ctx, bx - 5, by - 14, Eco.TILE_PX + 10, 4, 2);
        fillStroke(ctx, "#d9a977", INK, 1.8);
        roundRectPath(ctx, bx - 5, by + 8, Eco.TILE_PX + 10, 4, 2);
        fillStroke(ctx, "#d9a977", INK, 1.8);
        ctx.fillStyle = "#5c3b24";
        ctx.beginPath();
        ctx.arc(bx - 2, by - 12, 1.6, 0, Math.PI * 2);
        ctx.arc(bx + Eco.TILE_PX + 2, by - 12, 1.6, 0, Math.PI * 2);
        ctx.arc(bx - 2, by + 10, 1.6, 0, Math.PI * 2);
        ctx.arc(bx + Eco.TILE_PX + 2, by + 10, 1.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    },

    _drawFarmDynamic: function (ctx, b, x, y, timeSec) {
      // Base soil & wooden fence frame
      var pad = 4;
      var w = Eco.TILE_PX - pad * 2;
      ctx.save();
      ctx.fillStyle = "rgba(32, 58, 32, 0.2)";
      roundRectPath(ctx, x + pad, y + pad + 2, w, w, 7);
      ctx.fill();
      roundRectPath(ctx, x + pad, y + pad, w, w, 7);
      fillStroke(ctx, "#7c5438", "#4d321f", 2);
      // Corner wooden fence posts
      var fPosts = [[x + 4, y + 4], [x + Eco.TILE_PX - 8, y + 4], [x + 4, y + Eco.TILE_PX - 8], [x + Eco.TILE_PX - 8, y + Eco.TILE_PX - 8]];
      for (var fp = 0; fp < fPosts.length; fp++) {
        ctx.fillStyle = "#cfa26e";
        ctx.fillRect(fPosts[fp][0], fPosts[fp][1], 4, 4);
      }

      var crop = b.cropType || "wheat";
      var stage = typeof b.growthStage === "number" ? b.growthStage : 2;
      var sway = Math.sin(timeSec * 2 + x * 0.05) * 1.1;

      for (var row = 0; row < 3; row++) {
        var ry = y + 12 + row * 10;
        roundRectPath(ctx, x + 8, ry, Eco.TILE_PX - 16, 5, 2.5);
        ctx.fillStyle = b.compostDays > 0 ? "#4e331f" : "#5e3e26";
        ctx.fill();

        for (var cx = x + 12; cx <= x + Eco.TILE_PX - 12; cx += 8) {
          if (stage === 0) {
            // Tiny green sprouts
            ctx.fillStyle = "#89d472";
            ctx.beginPath();
            ctx.arc(cx, ry + 1, 2, 0, Math.PI * 2);
            ctx.fill();
          } else if (crop === "wheat") {
            ctx.strokeStyle = stage === 2 ? "#f2c94c" : "#6fc25d";
            ctx.lineWidth = stage === 2 ? 2.2 : 1.8;
            ctx.beginPath();
            ctx.moveTo(cx, ry + 2);
            ctx.quadraticCurveTo(cx + sway, ry - 4, cx + sway * 1.3, ry - (stage === 2 ? 6 : 4));
            ctx.stroke();
          } else if (crop === "veggies") {
            ctx.beginPath();
            ctx.arc(cx, ry, stage === 2 ? 3.6 : 2.6, 0, Math.PI * 2);
            fillStroke(ctx, stage === 2 ? "#59b856" : "#80ce6b", "#2a5d29", 1.3);
            if (stage === 2 && (cx + row) % 2 === 0) {
              ctx.fillStyle = "#f28c38";
              ctx.beginPath();
              ctx.arc(cx + 1.5, ry + 1, 1.7, 0, Math.PI * 2);
              ctx.fill();
            }
          } else {
            // Orchard berry bushes
            ctx.beginPath();
            ctx.arc(cx, ry - 0.5, stage === 2 ? 4 : 2.8, 0, Math.PI * 2);
            fillStroke(ctx, "#469449", "#245227", 1.3);
            if (stage === 2) {
              ctx.fillStyle = "#e84a6f";
              ctx.beginPath();
              ctx.arc(cx - 1, ry - 1.5, 1.3, 0, Math.PI * 2);
              ctx.arc(cx + 1.5, ry + 0.5, 1.2, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
      }

      // Composted fertile gold rim indicator
      if (b.compostDays > 0) {
        ctx.fillStyle = "#ffdf70";
        ctx.beginPath();
        ctx.arc(x + Eco.TILE_PX - 9, y + 9, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#8a5a14";
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      // Tiny wooden garden sign / mini scarecrow on harvest-ready farms
      if (stage === 2) {
        ctx.fillStyle = "#c9925a";
        ctx.fillRect(x + 8, y + 7, 2.2, 7);
        ctx.fillStyle = "#f2d28b";
        ctx.fillRect(x + 6, y + 6, 6, 3.2);
      }
      ctx.restore();
    },

    _drawBuildingOnTile: function (ctx, tile, x, y, c, r, timeSec, dt, gameState) {
      var b = tile.building;
      var type = b.type;

      ctx.save();
      if (tile.buildAnim && tile.buildAnim > 0) {
        tile.buildAnim = Math.max(0, tile.buildAnim - dt * 3.8);
        var t = 1 - tile.buildAnim;
        ctx.strokeStyle = "rgba(255, 244, 168, " + ((1 - t) * 0.85).toFixed(2) + ")";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(x + Eco.TILE_PX * 0.5, y + Eco.TILE_PX * 0.5, 10 + t * 18, 0, Math.PI * 2);
        ctx.stroke();
        var scale = 0.55 + 0.45 * t + Math.sin(t * Math.PI) * 0.16;
        var cx = x + Eco.TILE_PX * 0.5;
        var cy = y + Eco.TILE_PX * 0.5;
        ctx.translate(cx, cy);
        ctx.scale(scale, scale);
        ctx.translate(-cx, -cy);
      }

      if (type === "farm") {
        this._drawFarmDynamic(ctx, b, x, y, timeSec);
        // Subtle water sparkle when irrigated by nearby River, Pond, or Well
        var farmAdj = Eco.Map.getAdjacencyBonus(c, r, "farm");
        if (farmAdj.food > 0) {
          var dropY = y + 10 + ((timeSec * 14 + c) % 10);
          ctx.fillStyle = "rgba(130, 224, 255, 0.8)";
          ctx.beginPath();
          ctx.arc(x + 12, dropY, 1.8, 0, Math.PI * 2);
          ctx.arc(x + 36, dropY - 3, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
        if (b.cropType === "orchard") {
          var px = x + 24 + Math.sin(timeSec * 3.1 + c) * 10;
          var py = y + 20 + Math.cos(timeSec * 2.4 + r) * 6;
          ctx.fillStyle = "#ffe57a";
          ctx.beginPath();
          ctx.arc(px, py, 1.6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
        return;
      }

      if (type === "turbine") {
        ctx.fillStyle = "rgba(28, 56, 28, 0.16)";
        ctx.beginPath();
        ctx.ellipse(x + 26, y + 41, 10 + Math.sin(timeSec * 2.4 + c) * 2, 3.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.drawImage(this.sprites.turbineBase, x, y, Eco.TILE_PX, Eco.TILE_PX);
        var evId = gameState && gameState.activeEvent ? gameState.activeEvent.id : "";
        var speedMult = evId === "strong_winds" ? 1.85 : (evId === "cloudy_calm" ? 0.5 : 1);
        this._drawCartoonBlades(ctx, x + Eco.TILE_PX * 0.5, y + Eco.TILE_PX * 0.28, timeSec * 2.4 * speedMult + c * 0.7, 13);
        ctx.restore();
        return;
      }

      if (type === "tree") {
        var sway = Math.sin(timeSec * 2.1 + c + r) * 1.4;
        ctx.drawImage(this.sprites.tree, x + sway, y, Eco.TILE_PX, Eco.TILE_PX);
        var sIdx = gameState ? (gameState.seasonIndex || 0) : 0;
        if (sIdx === 0) {
          // Spring cherry/apple blossoms
          ctx.fillStyle = "#ffbfd3";
          ctx.beginPath();
          ctx.arc(x + 17 + sway, y + 18, 2.1, 0, Math.PI * 2);
          ctx.arc(x + 28 + sway, y + 14, 1.9, 0, Math.PI * 2);
          ctx.arc(x + 24 + sway, y + 24, 1.8, 0, Math.PI * 2);
          ctx.fill();
        } else if (sIdx === 2) {
          // Autumn amber canopy highlights
          ctx.fillStyle = "rgba(245, 168, 56, 0.55)";
          ctx.beginPath();
          ctx.arc(x + 21 + sway, y + 17, 7, 0, Math.PI * 2);
          ctx.arc(x + 29 + sway, y + 21, 5.5, 0, Math.PI * 2);
          ctx.fill();
        } else if (sIdx === 3) {
          // Winter frost tips
          ctx.fillStyle = "rgba(242, 250, 255, 0.72)";
          ctx.beginPath();
          ctx.ellipse(x + 24 + sway, y + 12, 8, 3.2, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
        return;
      }

      var spr = this.sprites[type];
      if (spr) {
        ctx.drawImage(spr, x, y, Eco.TILE_PX, Eco.TILE_PX);
      }

      // Rainwater barrel badge beside Wells when Rainwater Harvesting is active
      if (type === "well" && gameState && gameState.policies && gameState.policies.rainwater) {
        roundRectPath(ctx, x + 33, y + 28, 9, 12, 3);
        fillStroke(ctx, "#52a9db", INK, 1.5);
      }
      if (type === "well" && Math.sin(timeSec * 2.8 + r) > 0.3) {
        ctx.strokeStyle = "rgba(232, 252, 255, 0.75)";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(x + 24, y + 30, 3.2, 0.3, 2.2);
        ctx.stroke();
      }
      if (type === "well") {
        var ropeSway = Math.sin(timeSec * 1.7 + c) * 1.2;
        ctx.fillStyle = "#ffd980";
        ctx.beginPath();
        ctx.arc(x + 24 + ropeSway, y + 23, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Compost bin beside Recycling Hub when Composting policy is active
      if (type === "recycling" && gameState && gameState.policies && gameState.policies.composting) {
        roundRectPath(ctx, x + 34, y + 29, 10, 10, 2.5);
        fillStroke(ctx, "#87bd5c", INK, 1.5);
      }
      if (type === "recycling") {
        var pulseR = 0.55 + Math.sin(timeSec * 3.2 + c) * 0.35;
        ctx.fillStyle = "rgba(148, 245, 130, " + pulseR.toFixed(2) + ")";
        ctx.beginPath();
        ctx.arc(x + 24, y + 16, 2.1, 0, Math.PI * 2);
        ctx.fill();
        var leafRise = (timeSec * 9 + r) % 10;
        ctx.fillStyle = "rgba(195, 255, 170, " + (0.75 - leafRise / 14).toFixed(2) + ")";
        ctx.beginPath();
        ctx.arc(x + 32, y + 15 - leafRise, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Warm cozy window light halo on cottages
      if (type === "house") {
        var glowA = 0.22 + Math.sin(timeSec * 2.2 + c) * 0.06;
        var wGlow = ctx.createRadialGradient(x + 30, y + 30, 2, x + 30, y + 30, 14);
        wGlow.addColorStop(0, "rgba(255, 235, 130, " + glowA.toFixed(2) + ")");
        wGlow.addColorStop(1, "rgba(255, 235, 130, 0)");
        ctx.fillStyle = wGlow;
        ctx.beginPath();
        ctx.arc(x + 30, y + 30, 14, 0, Math.PI * 2);
        ctx.fill();
      }

      // Soft round cartoon chimney smoke puffs (layered)
      if (type === "house") {
        if (gameState && gameState.happiness >= 70) {
          var blm = Math.sin(timeSec * 3 + c) * 0.8;
          ctx.fillStyle = "#ff8fb1";
          ctx.beginPath();
          ctx.arc(x + 28 + blm, y + 32, 1.4, 0, Math.PI * 2);
          ctx.arc(x + 33 + blm, y + 32, 1.4, 0, Math.PI * 2);
          ctx.fill();
        }
        for (var sp = 0; sp < 2; sp++) {
          var puff = (timeSec * 0.85 + c * 0.9 + r + sp * 1.0) % 2;
          var alpha = (1 - puff / 2) * 0.68;
          ctx.fillStyle = "rgba(255, 252, 244, " + alpha.toFixed(2) + ")";
          ctx.beginPath();
          ctx.arc(x + 34 + Math.sin(timeSec * 2 + c + sp) * 2.5, y + 6 - puff * 10, 2.5 + puff * 1.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (type === "solar") {
        ctx.fillStyle = Math.sin(timeSec * 4 + c) > 0 ? "#7dff8a" : "#3cc454";
        ctx.beginPath();
        ctx.arc(x + 33, y + 29, 1.6, 0, Math.PI * 2);
        ctx.fill();
      }

      // Glossy diagonal glint on solar panels
      if (type === "solar" && Math.sin(timeSec * 2.4 + c) > 0.7) {
        ctx.strokeStyle = "rgba(255, 255, 255, 0.75)";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(x + 15, y + 25);
        ctx.lineTo(x + 26, y + 14);
        ctx.stroke();
      }
      ctx.restore();
    },

    _updateAndDrawWildlife: function (ctx, dt, timeSec, gameState) {
      if (!this.wildlife.length) return;
      for (var i = 0; i < this.wildlife.length; i++) {
        var w = this.wildlife[i];
        if (w.kind === "bird") {
          var bx = ((timeSec * 22 + w.phase * 90) % (Eco.Map.cols * Eco.TILE_PX + 40)) - 20;
          var by = w.oy + Math.sin(timeSec * 2.4 + w.phase) * 18;
          var flap = Math.sin(timeSec * 8.5 + w.phase) * 2.5;
          ctx.strokeStyle = "#3f3328";
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(bx - 5, by - flap);
          ctx.quadraticCurveTo(bx - 2, by - 4, bx, by);
          ctx.quadraticCurveTo(bx + 2, by - 4, bx + 5, by - flap);
          ctx.stroke();
        } else if (w.kind === "duck") {
          var dx = w.ox + Math.sin(timeSec * 0.9 + w.phase) * 10;
          var dy = w.oy + Math.cos(timeSec * 0.7 + w.phase) * 5;
          ctx.fillStyle = "#fff8dc";
          ctx.strokeStyle = INK;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.ellipse(dx, dy, 4.2, 2.8, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(dx + 3, dy - 2, 2.2, 0, Math.PI * 2);
          ctx.fillStyle = "#4d9158";
          ctx.fill();
          ctx.stroke();
        } else if (w.kind === "deer") {
          // Gentle woodland deer grazing near forest tiles
          var drx = w.ox + Math.sin(timeSec * 0.45 + w.phase) * 9;
          var dry = w.oy + Math.cos(timeSec * 0.35 + w.phase) * 5;
          var nod = Math.sin(timeSec * 2.2 + w.phase) * 1.4;
          ctx.fillStyle = "rgba(35, 62, 35, 0.22)";
          ctx.beginPath();
          ctx.ellipse(drx, dry + 4.5, 5.5, 2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#c98b56";
          ctx.strokeStyle = INK;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.ellipse(drx, dry + 1, 5, 3.2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(drx + 4.2, dry - 2.6 + nod, 2.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.strokeStyle = "#7a5330";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(drx + 4, dry - 4.8 + nod);
          ctx.lineTo(drx + 3, dry - 7.5 + nod);
          ctx.moveTo(drx + 5, dry - 4.8 + nod);
          ctx.lineTo(drx + 6.5, dry - 7.5 + nod);
          ctx.stroke();
        } else if (w.kind === "squirrel") {
          var sqx = w.ox + Math.sin(timeSec * 1.4 + w.phase) * 11;
          var sqy = w.oy + Math.cos(timeSec * 1.2 + w.phase) * 6 - Math.abs(Math.sin(timeSec * 5 + w.phase)) * 2;
          ctx.fillStyle = "#b86b3a";
          ctx.strokeStyle = INK;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.ellipse(sqx - 3, sqy - 2, 2.8, 3.8, -0.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.ellipse(sqx + 1, sqy + 1, 3.2, 2.4, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else {
          // Hopping meadow bunny
          var hop = Math.abs(Math.sin(timeSec * 3.2 + w.phase)) * 3;
          var rx = w.ox + Math.sin(timeSec * 0.6 + w.phase) * 16;
          var ry = w.oy + Math.cos(timeSec * 0.5 + w.phase) * 8 - hop;
          ctx.fillStyle = "rgba(35, 62, 35, 0.2)";
          ctx.beginPath();
          ctx.ellipse(rx, ry + hop + 3, 3.8, 1.6, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#f7ebd9";
          ctx.strokeStyle = INK;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.ellipse(rx, ry, 3.6, 2.8, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // Tiny bunny ears
          ctx.beginPath();
          ctx.ellipse(rx - 1, ry - 4.2, 1, 2.6, -0.2, 0, Math.PI * 2);
          ctx.ellipse(rx + 1.4, ry - 4.2, 1, 2.6, 0.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
    },

    _drawWeatherAndSeason: function (ctx, w, h, dt, timeSec, gameState) {
      if (!gameState) return;
      var season = Eco.SEASONS[gameState.seasonIndex || 0];
      if (season && season.tint) {
        ctx.fillStyle = season.tint;
        ctx.fillRect(0, 0, w, h);
      }

      // Seasonal drifting ambient particles (blossoms, fireflies, autumn leaves, snowflakes)
      var sIdx = gameState.seasonIndex || 0;
      if (this.seasonParticles && this.seasonParticles.length) {
        for (var sp = 0; sp < this.seasonParticles.length; sp++) {
          var pt = this.seasonParticles[sp];
          pt.x = (pt.x + pt.vx * dt) % (w + 20);
          pt.y = (pt.y + pt.vy * dt) % (h + 20);
          var sx = pt.x + Math.sin(timeSec * 1.8 + pt.phase) * 8;
          var sy = pt.y;
          ctx.save();
          if (sIdx === 0) {
            ctx.fillStyle = sp % 2 ? "rgba(255, 205, 224, 0.72)" : "rgba(255, 248, 220, 0.72)";
            ctx.translate(sx, sy);
            ctx.rotate(timeSec * 1.4 + pt.phase);
            ctx.beginPath();
            ctx.ellipse(0, 0, pt.size * 1.2, pt.size * 0.65, 0, 0, Math.PI * 2);
            ctx.fill();
          } else if (sIdx === 1) {
            var glow = 0.25 + Math.abs(Math.sin(timeSec * 2.4 + pt.phase)) * 0.55;
            ctx.fillStyle = "rgba(255, 245, 160, " + glow.toFixed(2) + ")";
            ctx.beginPath();
            ctx.arc(sx, sy, pt.size * 0.85, 0, Math.PI * 2);
            ctx.fill();
          } else if (sIdx === 2) {
            ctx.fillStyle = sp % 2 ? "rgba(235, 146, 62, 0.78)" : "rgba(214, 92, 62, 0.72)";
            ctx.translate(sx, sy);
            ctx.rotate(timeSec * 1.9 + pt.phase);
            ctx.beginPath();
            ctx.ellipse(0, 0, pt.size * 1.4, pt.size * 0.75, 0, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillStyle = "rgba(255, 255, 255, 0.78)";
            ctx.beginPath();
            ctx.arc(sx, sy, pt.size * 0.9, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
      }

      var evId = gameState.activeEvent ? gameState.activeEvent.id : "";
      if (evId === "heavy_rain") {
        ctx.fillStyle = "rgba(70, 108, 138, 0.14)";
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = "rgba(205, 238, 255, 0.55)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (var i = 0; i < this.raindrops.length; i++) {
          var rd = this.raindrops[i];
          rd.y += rd.speed * dt;
          rd.x -= rd.speed * 0.22 * dt;
          if (rd.y > h) rd.y = -15;
          if (rd.x < -15) rd.x = w + 10;
          ctx.moveTo(rd.x, rd.y);
          ctx.lineTo(rd.x - 3, rd.y + rd.len);
        }
        ctx.stroke();
        for (var rs = 0; rs < 6; rs++) {
          var spX = ((rs * 137 + timeSec * 40) % w);
          var spY = ((rs * 193 + 60) % h);
          var spR = (timeSec * 8 + rs) % 5;
          ctx.strokeStyle = "rgba(215, 245, 255, " + (0.45 - spR / 12).toFixed(2) + ")";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.ellipse(spX, spY, spR * 1.5, spR * 0.6, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (evId === "strong_winds") {
        ctx.strokeStyle = "rgba(255, 255, 255, 0.28)";
        ctx.lineWidth = 2;
        for (var g = 0; g < 4; g++) {
          var gx = ((timeSec * 140 + g * 190) % (w + 160)) - 80;
          var gy = 110 + g * 165 + Math.sin(timeSec * 2 + g) * 12;
          ctx.beginPath();
          ctx.moveTo(gx, gy);
          ctx.quadraticCurveTo(gx + 34, gy - 8, gx + 68, gy);
          ctx.stroke();
        }
      } else if (evId === "drought") {
        ctx.fillStyle = "rgba(245, 190, 95, 0.10)";
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = "rgba(255, 232, 165, 0.22)";
        ctx.lineWidth = 1.6;
        for (var hw = 0; hw < 3; hw++) {
          var hy = h * (0.25 + hw * 0.25) + Math.sin(timeSec * 2 + hw) * 4;
          ctx.beginPath();
          ctx.moveTo(w * 0.15, hy);
          ctx.quadraticCurveTo(w * 0.5, hy - 7, w * 0.85, hy);
          ctx.stroke();
        }
      } else if (evId === "sunny_bloom") {
        var sg = ctx.createRadialGradient(w * 0.12, h * 0.1, 10, w * 0.12, h * 0.1, w * 0.55);
        sg.addColorStop(0, "rgba(255, 246, 175, 0.16)");
        sg.addColorStop(1, "rgba(255, 246, 175, 0)");
        ctx.fillStyle = sg;
        ctx.fillRect(0, 0, w, h);
        ctx.save();
        ctx.fillStyle = "rgba(255, 248, 195, 0.08)";
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(w * 0.45, h);
        ctx.lineTo(w * 0.65, h);
        ctx.lineTo(w * 0.15, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    },

    _drawHoverOverlay: function (ctx, c, r, activeTool) {
      var x = c * Eco.TILE_PX;
      var y = r * Eco.TILE_PX;
      var tile = Eco.Map.getTile(c, r);

      if (activeTool && Eco.BUILDINGS[activeTool]) {
        var canBuild = Eco.Map.canBuildAt(c, r);
        var bCfg = Eco.BUILDINGS[activeTool];
        var affordable = Eco.Simulation.canAfford(bCfg.cost);
        var ok = canBuild && affordable;

        roundRectPath(ctx, x + 2, y + 2, Eco.TILE_PX - 4, Eco.TILE_PX - 4, 9);
        ctx.fillStyle = ok ? "rgba(130, 235, 145, 0.35)" : "rgba(240, 95, 85, 0.35)";
        ctx.fill();

        ctx.save();
        ctx.globalAlpha = ok ? 0.85 : 0.45;
        ctx.drawImage(this.sprites[activeTool], x, y, Eco.TILE_PX, Eco.TILE_PX);
        ctx.restore();

        ctx.strokeStyle = ok ? "#e3ffcb" : "#ff9b94";
        ctx.lineWidth = 3;
        roundRectPath(ctx, x + 2, y + 2, Eco.TILE_PX - 4, Eco.TILE_PX - 4, 9);
        ctx.stroke();

        // Draw glowing adjacency bonus links to nearby River / Pond / Well / Greenery
        if (ok && (activeTool === "farm" || activeTool === "well" || activeTool === "house")) {
          var neighbors = Eco.Map.getNeighbors(c, r);
          var cx0 = x + Eco.TILE_PX * 0.5;
          var cy0 = y + Eco.TILE_PX * 0.5;
          for (var ni = 0; ni < neighbors.length; ni++) {
            var nb = neighbors[ni];
            var match = false;
            if (activeTool === "farm" && (nb.terrain === Eco.TERRAIN.RIVER || nb.terrain === Eco.TERRAIN.POND || (nb.building && nb.building.type === "well"))) {
              match = true;
            } else if (activeTool === "well" && (nb.terrain === Eco.TERRAIN.RIVER || nb.terrain === Eco.TERRAIN.POND)) {
              match = true;
            } else if (activeTool === "house" && (nb.terrain === Eco.TERRAIN.FOREST || nb.terrain === Eco.TERRAIN.FLOWER || nb.terrain === Eco.TERRAIN.POND || (nb.building && nb.building.type === "tree"))) {
              match = true;
            }
            if (match) {
              var ncx = (nb.col + 0.5) * Eco.TILE_PX;
              var ncy = (nb.row + 0.5) * Eco.TILE_PX;
              ctx.save();
              ctx.setLineDash([4, 3]);
              ctx.strokeStyle = "#fff3a6";
              ctx.lineWidth = 2.2;
              ctx.beginPath();
              ctx.moveTo(cx0, cy0);
              ctx.lineTo(ncx, ncy);
              ctx.stroke();
              ctx.setLineDash([]);
              ctx.fillStyle = "#ffe470";
              ctx.beginPath();
              ctx.arc((cx0 + ncx) * 0.5, (cy0 + ncy) * 0.5, 4, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            }
          }
        }
      } else if (activeTool === "demolish") {
        var hasB = Boolean(tile && tile.building);
        roundRectPath(ctx, x + 2, y + 2, Eco.TILE_PX - 4, Eco.TILE_PX - 4, 9);
        ctx.fillStyle = hasB ? "rgba(235, 105, 85, 0.36)" : "rgba(255,255,255,0.16)";
        ctx.fill();
        ctx.strokeStyle = hasB ? "#ff9285" : "#efe4c8";
        ctx.lineWidth = 2.5;
        ctx.stroke();
      } else {
        roundRectPath(ctx, x + 2, y + 2, Eco.TILE_PX - 4, Eco.TILE_PX - 4, 9);
        ctx.strokeStyle = "rgba(255, 250, 224, 0.9)";
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
    },

    _updateAndDrawVillagers: function (ctx, dt, timeSec, gameState) {
      var spots = Eco.Map.getWalkableVillagerSpots();
      var happyMode = gameState && gameState.happiness >= 75;
      for (var i = 0; i < this.villagers.length; i++) {
        var v = this.villagers[i];
        var walking = false;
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
            walking = true;
            var speed = 22;
            v.x += (dx / dist) * speed * dt;
            v.y += (dy / dist) * speed * dt;
          }
        }

        // Cute rounded cartoon villager with subtle bounce
        var bob = walking ? Math.abs(Math.sin(timeSec * 10 + v.phase)) * 1.8 : 0;
        var vx = v.x;
        var vy = v.y - bob;

        ctx.fillStyle = "rgba(30, 56, 30, 0.28)";
        ctx.beginPath();
        ctx.ellipse(v.x, v.y + 5, 4.5, 2.2, 0, 0, Math.PI * 2);
        ctx.fill();

        // Tunic body
        ctx.beginPath();
        ctx.arc(vx, vy + 1, 4.2, 0, Math.PI * 2);
        fillStroke(ctx, v.color, INK, 1.4);

        // Round head & hair cap
        ctx.beginPath();
        ctx.arc(vx, vy - 4.2, 3.8, 0, Math.PI * 2);
        fillStroke(ctx, "#fde0c2", INK, 1.4);
        ctx.fillStyle = "#3b281c";
        ctx.beginPath();
        ctx.arc(vx - 1.2, vy - 3.9, 0.65, 0, Math.PI * 2);
        ctx.arc(vx + 1.2, vy - 3.9, 0.65, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#523524";
        ctx.beginPath();
        ctx.arc(vx, vy - 5.2, 3.6, Math.PI, 0);
        ctx.fill();
        // Alternating cozy straw sunhat
        if (i % 3 === 0) {
          ctx.fillStyle = "#f2cf72";
          ctx.strokeStyle = INK;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.ellipse(vx, vy - 6.8, 5.4, 1.8, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        // Subtle joyful sparkle above villagers when village is thriving
        if (happyMode && Math.sin(timeSec * 1.6 + v.phase * 2.1) > 0.92) {
          ctx.fillStyle = "#ff85a2";
          ctx.beginPath();
          ctx.arc(vx - 1.5, vy - 12, 1.6, 0, Math.PI * 2);
          ctx.arc(vx + 1.5, vy - 12, 1.6, 0, Math.PI * 2);
          ctx.lineTo(vx, vy - 9.5);
          ctx.fill();
        }
      }
    },

    _drawButterflies: function (ctx, timeSec) {
      for (var i = 0; i < this.butterflies.length; i++) {
        var b = this.butterflies[i];
        var bx = b.x + Math.sin(timeSec * 0.9 + b.phase) * 34;
        var by = b.y + Math.cos(timeSec * 1.3 + b.phase) * 20;
        var prevX = b.x + Math.sin((timeSec - 0.25) * 0.9 + b.phase) * 34;
        var prevY = b.y + Math.cos((timeSec - 0.25) * 1.3 + b.phase) * 20;
        ctx.fillStyle = "rgba(255, 250, 205, 0.45)";
        ctx.beginPath();
        ctx.arc(prevX, prevY, 1.3, 0, Math.PI * 2);
        ctx.fill();
        var wing = 2.2 + Math.abs(Math.sin(timeSec * 10 + b.phase)) * 2;
        ctx.fillStyle = b.color;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(bx - wing * 0.7, by, wing, 2, -0.3, 0, Math.PI * 2);
        ctx.ellipse(bx + wing * 0.7, by, wing, 2, 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    },

    _updateAndDrawClouds: function (ctx, dt, canvasW) {
      for (var i = 0; i < this.clouds.length; i++) {
        var c = this.clouds[i];
        c.x += c.speed * dt;
        if (c.x > canvasW + 60) c.x = -c.w - 40;
        ctx.fillStyle = "rgba(28, 62, 34, 0.06)";
        ctx.beginPath();
        ctx.ellipse(c.x + 8, c.y + 24, c.w * 0.42, 11, 0, 0, Math.PI * 2);
        ctx.fill();
        drawCartoonCloud(ctx, c.x, c.y, c.w, 34, 0.16);
      }
    },

    _updateAndDrawParticles: function (ctx, dt) {
      if (!this.particles || !this.particles.length) return;
      for (var i = this.particles.length - 1; i >= 0; i--) {
        var p = this.particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          this.particles.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 42 * dt;
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life / 0.45));
        ctx.fillStyle = p.color;
        if (p.shape === "leaf") {
          ctx.translate(p.x, p.y);
          ctx.rotate(p.life * 6);
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size * 1.3, p.size * 0.7, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    },

    _updateAndDrawFloatingTexts: function (ctx, dt) {
      ctx.font = "800 13px 'Nunito', 'Trebuchet MS', sans-serif";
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
        ctx.lineWidth = 3.2;
        ctx.strokeStyle = "#2b1d14";
        ctx.strokeText(ft.text, ft.x, ft.y);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.globalAlpha = 1;
      }
      ctx.textAlign = "left";
    },

    /**
     * Renders the animated miniature Eco Village diorama on the loading screen.
     */
    renderLoadingDecor: function (canvas, progress, timeSec) {
      if (!canvas) return;
      var ctx = canvas.getContext("2d");
      ctx.imageSmoothingEnabled = true;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      var w = canvas.width;
      var h = canvas.height;
      var pct = Math.max(0, Math.min(1, progress || 0));

      ctx.clearRect(0, 0, w, h);

      // Sky gradient
      var sky = ctx.createLinearGradient(0, 0, 0, h * 0.75);
      sky.addColorStop(0, "#76c5ee");
      sky.addColorStop(0.6, "#c6ecfa");
      sky.addColorStop(1, "#fdf2c9");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Rising morning sun
      var sunY = h * (0.48 - pct * 0.22);
      var sunX = w * 0.22;
      var sg = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 56);
      sg.addColorStop(0, "rgba(255, 252, 214, 0.98)");
      sg.addColorStop(0.4, "rgba(255, 229, 138, 0.52)");
      sg.addColorStop(1, "rgba(255, 229, 138, 0)");
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 56, 0, Math.PI * 2);
      ctx.fill();

      // Drifting clouds
      drawCartoonCloud(ctx, ((timeSec * 22 + 60) % (w + 120)) - 60, h * 0.22, 68, 24, 0.82);
      drawCartoonCloud(ctx, ((timeSec * 15 + 240) % (w + 120)) - 60, h * 0.3, 54, 20, 0.65);

      // Distant hills
      ctx.fillStyle = "#8ebb9e";
      ctx.beginPath();
      ctx.moveTo(0, h * 0.66);
      ctx.quadraticCurveTo(w * 0.25, h * 0.42, w * 0.52, h * 0.62);
      ctx.quadraticCurveTo(w * 0.78, h * 0.44, w, h * 0.62);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();

      // Meadow foreground
      var meadow = ctx.createLinearGradient(0, h * 0.58, 0, h);
      meadow.addColorStop(0, "#91cc76");
      meadow.addColorStop(1, "#579651");
      ctx.fillStyle = meadow;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.66);
      ctx.bezierCurveTo(w * 0.3, h * 0.58, w * 0.65, h * 0.72, w, h * 0.62);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();

      // Distant pine silhouettes on loading hills
      ctx.fillStyle = "rgba(62, 118, 74, 0.38)";
      for (var lp = 24; lp < w - 24; lp += 34) {
        ctx.beginPath();
        ctx.moveTo(lp, h * 0.56);
        ctx.lineTo(lp + 7, h * 0.64);
        ctx.lineTo(lp - 7, h * 0.64);
        ctx.closePath();
        ctx.fill();
      }

      // Sparkling creek
      ctx.strokeStyle = "#d9c897";
      ctx.lineWidth = 20;
      ctx.beginPath();
      ctx.moveTo(w * 0.74, h * 0.64);
      ctx.quadraticCurveTo(w * 0.66, h * 0.82, w * 0.78, h);
      ctx.stroke();
      ctx.strokeStyle = "#6bc7e3";
      ctx.lineWidth = 14;
      ctx.stroke();
      ctx.strokeStyle = "rgba(235, 252, 255, 0.7)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(w * 0.7 + Math.sin(timeSec * 3) * 3, h * 0.78);
      ctx.lineTo(w * 0.74 + Math.sin(timeSec * 3) * 3, h * 0.78);
      ctx.stroke();

      // Village sprites appearing & tree growing with loading progress
      if (this.sprites.turbineBase) {
        ctx.drawImage(this.sprites.turbineBase, w * 0.14, h * 0.38, 44, 54);
        this._drawCartoonBlades(ctx, w * 0.14 + 22, h * 0.38 + 15, timeSec * 2.2, 13);
      }
      if (this.sprites.house) {
        ctx.drawImage(this.sprites.house, w * 0.3, h * 0.48, 52, 52);
        var puff = (timeSec * 1.1) % 1.5;
        ctx.fillStyle = "rgba(255, 252, 244, " + ((1 - puff / 1.5) * 0.7).toFixed(2) + ")";
        ctx.beginPath();
        ctx.arc(w * 0.3 + 37 + Math.sin(timeSec * 3) * 2, h * 0.48 + 4 - puff * 10, 2.5 + puff * 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
      if (this.sprites.solar) {
        ctx.drawImage(this.sprites.solar, w * 0.56, h * 0.54, 38, 38);
      }
      // Sprouting sapling tree scaling up smoothly with progress
      var treeScale = 0.25 + pct * 0.65;
      this._drawCartoonTree(ctx, w * 0.48, h * 0.78, treeScale, "#285f34", "#438b48", "#6fd16a");

      // Tiny butterfly fluttering over loading meadow
      var lbx = w * 0.62 + Math.sin(timeSec * 2.2) * 14;
      var lby = h * 0.72 + Math.cos(timeSec * 3) * 5;
      ctx.fillStyle = "#ffdf70";
      ctx.beginPath();
      ctx.arc(lbx - 2, lby, 2.2, 0, Math.PI * 2);
      ctx.arc(lbx + 2, lby, 2.2, 0, Math.PI * 2);
      ctx.fill();

      // Soaring birds
      for (var b = 0; b < 3; b++) {
        var bx = ((timeSec * 26 + b * 120) % (w + 40)) - 20;
        var by = h * (0.2 + b * 0.06) + Math.sin(timeSec * 3 + b) * 3;
        ctx.strokeStyle = "rgba(48, 78, 70, 0.7)";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(bx - 5, by);
        ctx.quadraticCurveTo(bx - 2, by - 4, bx, by);
        ctx.quadraticCurveTo(bx + 2, by - 4, bx + 5, by);
        ctx.stroke();
      }
    },

    /**
     * Renders the illustrated cartoon menu backdrop and emblem.
     */
    renderMenuDecor: function (bgCanvas, emblemCanvas, timeSec) {
      if (emblemCanvas && !emblemCanvas.dataset.drawn) {
        var ectx = emblemCanvas.getContext("2d");
        ectx.imageSmoothingEnabled = true;
        ectx.clearRect(0, 0, 64, 64);
        var badge = ectx.createLinearGradient(0, 0, 64, 64);
        badge.addColorStop(0, "#a9d77c");
        badge.addColorStop(1, "#478451");
        ectx.fillStyle = badge;
        ectx.beginPath();
        ectx.arc(32, 32, 30, 0, Math.PI * 2);
        ectx.fill();
        ectx.strokeStyle = "#f4d98e";
        ectx.lineWidth = 2;
        ectx.stroke();
        ectx.fillStyle = "rgba(255, 250, 210, 0.25)";
        ectx.beginPath();
        ectx.ellipse(24, 18, 14, 7, -0.45, 0, Math.PI * 2);
        ectx.fill();
        if (this.sprites.tree && this.sprites.house) {
          ectx.drawImage(this.sprites.tree, 2, 12, 38, 42);
          ectx.drawImage(this.sprites.house, 24, 19, 34, 34);
        }
        emblemCanvas.dataset.drawn = "1";
      }
      if (bgCanvas) {
        var bctx = bgCanvas.getContext("2d");
        bctx.imageSmoothingEnabled = true;
        bctx.lineCap = "round";
        bctx.lineJoin = "round";
        var w = bgCanvas.width;
        var h = bgCanvas.height;

        bctx.clearRect(0, 0, w, h);

        // 1. Soft sky gradient & warm sunlit horizon
        var skyGrad = bctx.createLinearGradient(0, 0, 0, h * 0.65);
        skyGrad.addColorStop(0, "#68b8e6");
        skyGrad.addColorStop(0.55, "#bde7f4");
        skyGrad.addColorStop(1, "#fbf0c5");
        bctx.fillStyle = skyGrad;
        bctx.fillRect(0, 0, w, h);

        // Warm morning sun with soft atmospheric glow & subtle sunbeams
        var sunX = w * 0.21;
        var sunY = h * 0.19;
        bctx.save();
        bctx.translate(sunX, sunY);
        bctx.rotate(timeSec * 0.04);
        for (var ray = 0; ray < 8; ray++) {
          bctx.rotate(Math.PI / 4);
          bctx.fillStyle = "rgba(255, 245, 185, 0.08)";
          bctx.beginPath();
          bctx.moveTo(0, 0);
          bctx.lineTo(-14, -155);
          bctx.lineTo(14, -155);
          bctx.closePath();
          bctx.fill();
        }
        bctx.restore();

        var sunGrad = bctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 120);
        sunGrad.addColorStop(0, "rgba(255, 252, 214, 0.96)");
        sunGrad.addColorStop(0.28, "rgba(255, 232, 148, 0.62)");
        sunGrad.addColorStop(0.65, "rgba(255, 224, 138, 0.18)");
        sunGrad.addColorStop(1, "rgba(255, 221, 130, 0)");
        bctx.fillStyle = sunGrad;
        bctx.beginPath();
        bctx.arc(sunX, sunY, 120, 0, Math.PI * 2);
        bctx.fill();

        // 2. Drifting cartoon clouds & gentle eco hot-air balloon across the sky
        var cx1 = ((timeSec * 10 + 90) % (w + 240)) - 120;
        var cx2 = ((timeSec * 6.5 + 420) % (w + 260)) - 130;
        var cx3 = ((timeSec * 8 + 730) % (w + 220)) - 110;
        drawCartoonCloud(bctx, cx1, h * 0.14, 135, 50, 0.78);
        drawCartoonCloud(bctx, cx2, h * 0.22, 110, 42, 0.62);
        drawCartoonCloud(bctx, cx3, h * 0.12, 95, 36, 0.56);

        var balX = w * 0.84 + Math.sin(timeSec * 0.32) * 24;
        var balY = h * 0.16 + Math.cos(timeSec * 0.65) * 7;
        bctx.save();
        bctx.strokeStyle = "#5c422c";
        bctx.lineWidth = 1.2;
        bctx.beginPath();
        bctx.moveTo(balX - 5, balY + 9);
        bctx.lineTo(balX - 3, balY + 17);
        bctx.moveTo(balX + 5, balY + 9);
        bctx.lineTo(balX + 3, balY + 17);
        bctx.stroke();
        roundRectPath(bctx, balX - 4, balY + 17, 8, 6, 2);
        fillStroke(bctx, "#a67046", "#3f2b1d", 1.4);
        bctx.beginPath();
        bctx.ellipse(balX, balY, 12, 14, 0, 0, Math.PI * 2);
        fillStroke(bctx, "#66b872", "#3f2b1d", 1.8);
        bctx.beginPath();
        bctx.ellipse(balX, balY, 5.5, 13.5, 0, 0, Math.PI * 2);
        bctx.fillStyle = "#f4cf6a";
        bctx.fill();
        bctx.restore();

        // 3. Distant atmospheric mountains (2 layered ranges)
        bctx.fillStyle = "#95bed2";
        bctx.beginPath();
        bctx.moveTo(0, h * 0.5);
        bctx.quadraticCurveTo(w * 0.12, h * 0.24, w * 0.25, h * 0.44);
        bctx.quadraticCurveTo(w * 0.39, h * 0.22, w * 0.53, h * 0.43);
        bctx.quadraticCurveTo(w * 0.68, h * 0.21, w * 0.82, h * 0.41);
        bctx.quadraticCurveTo(w * 0.92, h * 0.29, w, h * 0.44);
        bctx.lineTo(w, h);
        bctx.lineTo(0, h);
        bctx.closePath();
        bctx.fill();

        // Sunlit mountain ridge highlights
        bctx.fillStyle = "rgba(232, 246, 252, 0.26)";
        bctx.beginPath();
        bctx.moveTo(w * 0.12, h * 0.37);
        bctx.quadraticCurveTo(w * 0.19, h * 0.34, w * 0.25, h * 0.44);
        bctx.lineTo(w * 0.17, h * 0.46);
        bctx.closePath();
        bctx.fill();

        bctx.fillStyle = "#7eab93";
        bctx.beginPath();
        bctx.moveTo(0, h * 0.55);
        bctx.quadraticCurveTo(w * 0.17, h * 0.39, w * 0.34, h * 0.53);
        bctx.quadraticCurveTo(w * 0.5, h * 0.62, w * 0.67, h * 0.46);
        bctx.quadraticCurveTo(w * 0.84, h * 0.36, w, h * 0.52);
        bctx.lineTo(w, h);
        bctx.lineTo(0, h);
        bctx.closePath();
        bctx.fill();

        // 4. Rolling green meadow valley hills (framing left, center & right)
        var backHill = bctx.createLinearGradient(0, h * 0.44, 0, h);
        backHill.addColorStop(0, "#97ce7c");
        backHill.addColorStop(1, "#66a359");
        bctx.fillStyle = backHill;
        bctx.beginPath();
        bctx.moveTo(0, h * 0.53);
        bctx.bezierCurveTo(w * 0.18, h * 0.43, w * 0.34, h * 0.58, w * 0.5, h * 0.54);
        bctx.bezierCurveTo(w * 0.66, h * 0.49, w * 0.83, h * 0.42, w, h * 0.53);
        bctx.lineTo(w, h);
        bctx.lineTo(0, h);
        bctx.closePath();
        bctx.fill();

        var frontHill = bctx.createLinearGradient(0, h * 0.55, 0, h);
        frontHill.addColorStop(0, "#83bf6d");
        frontHill.addColorStop(0.55, "#6aa85b");
        frontHill.addColorStop(1, "#4e8949");
        bctx.fillStyle = frontHill;
        bctx.beginPath();
        bctx.moveTo(0, h * 0.62);
        bctx.bezierCurveTo(w * 0.2, h * 0.54, w * 0.36, h * 0.67, w * 0.52, h * 0.65);
        bctx.bezierCurveTo(w * 0.72, h * 0.62, w * 0.85, h * 0.54, w, h * 0.62);
        bctx.lineTo(w, h);
        bctx.lineTo(0, h);
        bctx.closePath();
        bctx.fill();

        // 5. Flowing river & pond curving along the right valley flank
        var traceRiver = function () {
          bctx.beginPath();
          bctx.moveTo(w * 0.72, h * 0.47);
          bctx.bezierCurveTo(w * 0.68, h * 0.58, w * 0.84, h * 0.65, w * 0.77, h * 0.78);
          bctx.bezierCurveTo(w * 0.72, h * 0.88, w * 0.83, h * 0.94, w * 0.78, h);
        };
        traceRiver();
        bctx.strokeStyle = "rgba(44, 86, 52, 0.25)";
        bctx.lineWidth = 56;
        bctx.stroke();
        traceRiver();
        bctx.strokeStyle = "#ded09f";
        bctx.lineWidth = 48;
        bctx.stroke();
        traceRiver();
        var stream = bctx.createLinearGradient(w * 0.68, 0, w * 0.85, 0);
        stream.addColorStop(0, "#469fc4");
        stream.addColorStop(0.5, "#82d5e8");
        stream.addColorStop(1, "#3b92bd");
        bctx.strokeStyle = stream;
        bctx.lineWidth = 36;
        bctx.stroke();

        // Tranquil lily pond on lower-right bank
        var pondX = w * 0.86;
        var pondY = h * 0.84;
        bctx.beginPath();
        bctx.ellipse(pondX, pondY, 44, 22, -0.1, 0, Math.PI * 2);
        fillStroke(bctx, "#6bc7e3", "#ded09f", 5);
        bctx.fillStyle = "#5ba650";
        bctx.beginPath();
        bctx.arc(pondX - 14, pondY + 2, 7, 0.3, Math.PI * 1.9);
        bctx.lineTo(pondX - 14, pondY + 2);
        bctx.fill();
        bctx.fillStyle = "#ffbfd3";
        bctx.beginPath();
        bctx.arc(pondX - 13, pondY, 3, 0, Math.PI * 2);
        bctx.fill();

        // Animated river ripples
        for (var ripple = 0; ripple < 4; ripple++) {
          var ry = h * (0.56 + ripple * 0.1);
          var rx = w * (0.74 + Math.sin(timeSec * 0.8 + ripple * 1.4) * 0.025);
          bctx.strokeStyle = "rgba(235, 252, 255, 0.6)";
          bctx.lineWidth = 2.2;
          bctx.beginPath();
          bctx.moveTo(rx - 14, ry);
          bctx.quadraticCurveTo(rx, ry - 4, rx + 14, ry);
          bctx.stroke();
        }

        // 6. Winding village pathways + wooden footbridge on the right stream
        bctx.beginPath();
        bctx.moveTo(w * 0.04, h * 0.88);
        bctx.bezierCurveTo(w * 0.14, h * 0.78, w * 0.24, h * 0.82, w * 0.34, h * 0.92);
        bctx.moveTo(w * 0.65, h * 0.79);
        bctx.bezierCurveTo(w * 0.73, h * 0.74, w * 0.84, h * 0.71, w * 0.96, h * 0.74);
        bctx.strokeStyle = "rgba(70, 91, 48, 0.24)";
        bctx.lineWidth = 20;
        bctx.stroke();
        bctx.strokeStyle = "#e3c896";
        bctx.lineWidth = 14;
        bctx.stroke();

        // Arched wooden bridge over the river
        bctx.save();
        bctx.translate(w * 0.77, h * 0.735);
        bctx.rotate(-0.14);
        roundRectPath(bctx, -34, -8, 68, 16, 5);
        fillStroke(bctx, "#a8724a", "#4e3522", 2.4);
        bctx.strokeStyle = "rgba(255, 236, 196, 0.78)";
        bctx.lineWidth = 1.6;
        bctx.beginPath();
        for (var bp = -24; bp <= 24; bp += 12) {
          bctx.moveTo(bp, -6);
          bctx.lineTo(bp, 6);
        }
        bctx.stroke();
        bctx.restore();

        // 7. Symmetrical Eco Village clusters framing left & right sides around center menu
        if (this.sprites.house && this.sprites.tree && this.sprites.turbineBase) {
          // Left hillside village (Cottages, Wind Turbine, Farm, Solar, Well & Trees)
          this._drawPineTree(bctx, w * 0.05, h * 0.63, 0.95);
          this._drawCartoonTree(bctx, w * 0.11, h * 0.66, 0.9, "#23542b", "#377a40", "#5aa65b");
          bctx.drawImage(this.sprites.turbineBase, w * 0.16, h * 0.44, 72, 92);
          this._drawCartoonBlades(bctx, w * 0.1975, h * 0.487, timeSec * 1.45, 23);

          bctx.drawImage(this.sprites.solar, w * 0.24, h * 0.61, 56, 56);
          if (Math.sin(timeSec * 2.2) > 0.65) {
            bctx.strokeStyle = "rgba(255, 255, 255, 0.78)";
            bctx.lineWidth = 2.4;
            bctx.beginPath();
            bctx.moveTo(w * 0.24 + 18, h * 0.61 + 29);
            bctx.lineTo(w * 0.24 + 31, h * 0.61 + 16);
            bctx.stroke();
          }
          bctx.drawImage(this.sprites.house, w * 0.08, h * 0.68, 86, 86);
          bctx.drawImage(this.sprites.farm, w * 0.18, h * 0.72, 76, 76);
          bctx.drawImage(this.sprites.well, w * 0.26, h * 0.77, 64, 64);
          this._drawCartoonTree(bctx, w * 0.04, h * 0.84, 1.1, "#1f4925", "#35733c", "#5ca85a");
          this._drawPineTree(bctx, w * 0.29, h * 0.87, 0.88);

          // Chimney smoke puffs rising from both menu cottages
          for (var mp = 0; mp < 2; mp++) {
            var mPuff = (timeSec * 0.75 + mp * 0.9) % 2;
            var mAlpha = (1 - mPuff / 2) * 0.65;
            bctx.fillStyle = "rgba(255, 252, 244, " + mAlpha.toFixed(2) + ")";
            bctx.beginPath();
            bctx.arc(w * 0.08 + 60 + Math.sin(timeSec * 2 + mp) * 3, h * 0.68 + 8 - mPuff * 16, 4 + mPuff * 2.4, 0, Math.PI * 2);
            bctx.arc(w * 0.82 + 58 + Math.cos(timeSec * 2 + mp) * 3, h * 0.6 + 8 - mPuff * 16, 3.8 + mPuff * 2.2, 0, Math.PI * 2);
            bctx.fill();
          }

          // Right riverbank village (Cottages, Recycling Hub, Garden, Trees)
          this._drawPineTree(bctx, w * 0.94, h * 0.6, 0.95);
          this._drawCartoonTree(bctx, w * 0.88, h * 0.63, 0.86, "#285f34", "#438b48", "#6db862");
          bctx.drawImage(this.sprites.house, w * 0.82, h * 0.6, 82, 82);
          bctx.drawImage(this.sprites.recycling, w * 0.69, h * 0.62, 70, 70);
          bctx.drawImage(this.sprites.house, w * 0.72, h * 0.79, 76, 76);
          bctx.drawImage(this.sprites.farm, w * 0.89, h * 0.72, 72, 72);
          this._drawCartoonTree(bctx, w * 0.95, h * 0.85, 1.08, "#23542b", "#377a40", "#5aa65b");
        }

        // Spinning wooden waterwheel beside the riverbank
        bctx.save();
        bctx.translate(w * 0.7, h * 0.56);
        bctx.rotate(timeSec * 0.9);
        bctx.strokeStyle = "#6e472d";
        bctx.lineWidth = 2.2;
        bctx.beginPath();
        bctx.arc(0, 0, 11, 0, Math.PI * 2);
        bctx.stroke();
        for (var ww = 0; ww < 4; ww++) {
          bctx.rotate(Math.PI / 2);
          bctx.beginPath();
          bctx.moveTo(-11, 0);
          bctx.lineTo(11, 0);
          bctx.stroke();
        }
        bctx.restore();

        // Duck swimming in menu pond & wooden signpost along path
        var mdx = pondX + 8 + Math.sin(timeSec * 1.1) * 9;
        var mdy = pondY - 2 + Math.cos(timeSec * 0.9) * 3;
        bctx.fillStyle = "#fff8dc";
        bctx.strokeStyle = INK;
        bctx.lineWidth = 1.2;
        bctx.beginPath();
        bctx.ellipse(mdx, mdy, 5, 3.2, 0, 0, Math.PI * 2);
        bctx.fill();
        bctx.stroke();
        bctx.beginPath();
        bctx.arc(mdx + 4, mdy - 2.4, 2.6, 0, Math.PI * 2);
        bctx.fillStyle = "#4d9158";
        bctx.fill();
        bctx.stroke();

        // Fluttering butterflies over menu meadow
        var mBflies = [[w * 0.15, h * 0.88, "#ffdf70", 0.3], [w * 0.86, h * 0.9, "#ffb8cc", 2.0]];
        for (var mb = 0; mb < mBflies.length; mb++) {
          var mbx = mBflies[mb][0] + Math.sin(timeSec * 1.1 + mBflies[mb][3]) * 24;
          var mby = mBflies[mb][1] + Math.cos(timeSec * 1.5 + mBflies[mb][3]) * 10;
          var mwing = 3 + Math.abs(Math.sin(timeSec * 10 + mb)) * 2.5;
          bctx.fillStyle = mBflies[mb][2];
          bctx.strokeStyle = INK;
          bctx.lineWidth = 1;
          bctx.beginPath();
          bctx.ellipse(mbx - mwing * 0.7, mby, mwing, 2.4, -0.3, 0, Math.PI * 2);
          bctx.ellipse(mbx + mwing * 0.7, mby, mwing, 2.4, 0.3, 0, Math.PI * 2);
          bctx.fill();
          bctx.stroke();
        }

        // 8. Living details: soaring birds, fluttering butterflies & drifting leaves
        for (var bird = 0; bird < 5; bird++) {
          var bx = ((timeSec * (16 + bird * 3) + bird * 210 + 40) % (w + 60)) - 30;
          var by = h * (0.16 + (bird % 3) * 0.055) + Math.sin(timeSec * 2 + bird) * 5;
          bctx.strokeStyle = "rgba(48, 78, 70, 0.72)";
          bctx.lineWidth = 2;
          bctx.beginPath();
          bctx.moveTo(bx - 7, by);
          bctx.quadraticCurveTo(bx - 3, by - 6, bx, by);
          bctx.quadraticCurveTo(bx + 3, by - 6, bx + 7, by);
          bctx.stroke();
        }

        // Drifting leaves & flower petals in the breeze
        for (var lf = 0; lf < 10; lf++) {
          var lx = ((timeSec * (24 + (lf % 3) * 8) + lf * 115) % (w + 40)) - 20;
          var ly = h * (0.48 + ((lf * 17) % 42) / 100) + Math.sin(timeSec * 1.8 + lf) * 14;
          bctx.save();
          bctx.translate(lx, ly);
          bctx.rotate(timeSec * 1.4 + lf);
          bctx.fillStyle = lf % 3 === 0 ? "#ffd4e2" : (lf % 2 ? "#b4e88e" : "#ffe79c");
          bctx.beginPath();
          bctx.ellipse(0, 0, 4.2, 2.2, 0, 0, Math.PI * 2);
          bctx.fill();
          bctx.restore();
        }

        // Soft golden fireflies over foreground menu meadow
        for (var ff = 0; ff < 8; ff++) {
          var ffx = w * (0.08 + (ff * 0.12)) + Math.sin(timeSec * 1.4 + ff) * 12;
          var ffy = h * (0.72 + (ff % 3) * 0.08) + Math.cos(timeSec * 1.8 + ff) * 6;
          var ffa = 0.35 + Math.abs(Math.sin(timeSec * 2.5 + ff)) * 0.55;
          bctx.fillStyle = "rgba(255, 245, 165, " + ffa.toFixed(2) + ")";
          bctx.beginPath();
          bctx.arc(ffx, ffy, 2.2, 0, Math.PI * 2);
          bctx.fill();
        }

        // Foreground meadow wildflowers
        for (var bloom = 0; bloom < 36; bloom++) {
          var fx = (bloom * 127 + 23) % w;
          var fy = h * (0.68 + ((bloom * 19) % 29) / 100);
          bctx.fillStyle = bloom % 3 === 0 ? "#fff4c2" : (bloom % 2 ? "#f8b3c6" : "#b8ebff");
          bctx.beginPath();
          bctx.arc(fx, fy, bloom % 4 === 0 ? 3.1 : 2.1, 0, Math.PI * 2);
          bctx.fill();
        }
      }
    }
  };
})(window);
