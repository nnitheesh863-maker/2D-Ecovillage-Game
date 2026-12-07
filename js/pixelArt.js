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
      this.sprites.path = cp;

      // Wildflower Patch (plump cartoon blossoms)
      var cf = makeOffscreen(S);
      var gf = cf.getContext("2d");
      var blossoms = [
        [24, 28, "#fff8d6", "#f0a932"],
        [66, 26, "#ffd6e0", "#e35b7c"],
        [34, 68, "#d2f0ff", "#4c9ed4"],
        [70, 66, "#fff5c4", "#ee9e2b"]
      ];
      for (var i = 0; i < blossoms.length; i++) {
        var bx = blossoms[i][0];
        var by = blossoms[i][1];
        // Tiny leaves
        gf.fillStyle = "#549144";
        gf.beginPath();
        gf.ellipse(bx - 6, by + 6, 5, 3, -0.4, 0, Math.PI * 2);
        gf.ellipse(bx + 6, by + 6, 5, 3, 0.4, 0, Math.PI * 2);
        gf.fill();
        // 5 rounded petals
        for (var p = 0; p < 5; p++) {
          var ang = (p * Math.PI * 2) / 5;
          gf.beginPath();
          gf.arc(bx + Math.cos(ang) * 6, by + Math.sin(ang) * 6, 4.4, 0, Math.PI * 2);
          fillStroke(gf, blossoms[i][2], "#634532", 1.5);
        }
        gf.beginPath();
        gf.arc(bx, by, 3.8, 0, Math.PI * 2);
        fillStroke(gf, blossoms[i][3], "#634532", 1.5);
      }
      this.sprites.flower = cf;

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
      // Highlight & moss
      gr.fillStyle = "rgba(255,255,255,0.35)";
      gr.beginPath();
      gr.ellipse(38, 38, 9, 5, -0.4, 0, Math.PI * 2);
      gr.fill();
      gr.beginPath();
      gr.ellipse(58, 58, 12, 8, 0.2, 0, Math.PI * 2);
      fillStroke(gr, "#69a85a", "#355e33", 2);
      this.sprites.rock = cr;

      // Ancient Woods (layered scalloped cartoon tree cluster)
      var cfor = makeOffscreen(S);
      var gfor = cfor.getContext("2d");
      this._drawCartoonTree(gfor, 32, 46, 0.85, "#23542b", "#377a40", "#5aa65b");
      this._drawCartoonTree(gfor, 62, 56, 0.82, "#1d4623", "#2d6834", "#4b914d");
      this._drawCartoonTree(gfor, 46, 66, 0.78, "#295f32", "#3e8647", "#67b364");
      this.sprites.forest = cfor;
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
      this._drawVillagePaths(ctx);

      for (var terrainRow = 0; terrainRow < rows; terrainRow++) {
        for (var terrainCol = 0; terrainCol < cols; terrainCol++) {
          var terrainTile = Eco.Map.tiles[terrainRow][terrainCol];
          var terrainX = terrainCol * Eco.TILE_PX;
          var terrainY = terrainRow * Eco.TILE_PX;
          if (
            terrainTile.terrain !== Eco.TERRAIN.GRASS &&
            terrainTile.terrain !== Eco.TERRAIN.RIVER &&
            terrainTile.terrain !== Eco.TERRAIN.PATH
          ) {
            ctx.drawImage(
              this.sprites[terrainTile.terrain] || this.grassVariants[0],
              terrainX,
              terrainY,
              Eco.TILE_PX,
              Eco.TILE_PX
            );
          }
          if (activeTool && activeTool !== "inspect") {
            ctx.strokeStyle = "rgba(38, 74, 38, 0.12)";
            ctx.lineWidth = 1;
            ctx.strokeRect(terrainX + 0.5, terrainY + 0.5, Eco.TILE_PX - 1, Eco.TILE_PX - 1);
          }
          if (terrainTile.building) {
            this._drawBuildingOnTile(ctx, terrainTile.building.type, terrainX, terrainY, terrainCol, terrainRow, timeSec);
          }
        }
      }

      this._updateAndDrawVillagers(ctx, dt, timeSec);
      this._drawButterflies(ctx, timeSec);

      if (hoverTile && Eco.Map.inBounds(hoverTile.col, hoverTile.row)) {
        this._drawHoverOverlay(ctx, hoverTile.col, hoverTile.row, activeTool);
      }

      if (selectedTile && Eco.Map.inBounds(selectedTile.col, selectedTile.row)) {
        var sx = selectedTile.col * Eco.TILE_PX;
        var sy = selectedTile.row * Eco.TILE_PX;
        ctx.strokeStyle = "#fff9dc";
        ctx.lineWidth = 3;
        roundRectPath(ctx, sx + 3, sy + 3, Eco.TILE_PX - 6, Eco.TILE_PX - 6, 8);
        ctx.stroke();
      }

      this._updateAndDrawFloatingTexts(ctx, dt);
      ctx.restore();

      if (gameState && gameState.pollution > 35) {
        var alpha = Math.min(0.28, ((gameState.pollution - 35) / 65) * 0.28);
        ctx.fillStyle = "rgba(115, 102, 78, " + alpha.toFixed(3) + ")";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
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
      }
      ctx.restore();
    },

    _drawOuterLandscapeFrame: function (ctx, w, h, m, gridW, gridH, timeSec) {
      var bg = ctx.createLinearGradient(0, 0, w * 0.85, h);
      bg.addColorStop(0, "#a9d77d");
      bg.addColorStop(0.44, "#83bf68");
      bg.addColorStop(1, "#679f58");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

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

      // Small trees and flowering edges make the map boundary part of the landscape.
      var edgeTrees = [
        [m * 0.48, m * 0.78, "#2d6937", "#438b48", "#69b65f"],
        [w - m * 0.48, h - m * 0.78, "#2d6937", "#438b48", "#69b65f"],
        [w - m * 0.48, m * 0.76, "#285f34", "#3c8042", "#61a957"],
        [m * 0.48, h - m * 0.76, "#285f34", "#3c8042", "#61a957"]
      ];
      for (var ti = 0; ti < edgeTrees.length; ti++) {
        this._drawCartoonTree(ctx, edgeTrees[ti][0], edgeTrees[ti][1], 0.42, edgeTrees[ti][2], edgeTrees[ti][3], edgeTrees[ti][4]);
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

    _drawBuildingOnTile: function (ctx, type, x, y, c, r, timeSec) {
      if (type === "turbine") {
        ctx.drawImage(this.sprites.turbineBase, x, y, Eco.TILE_PX, Eco.TILE_PX);
        this._drawCartoonBlades(ctx, x + Eco.TILE_PX * 0.5, y + Eco.TILE_PX * 0.28, timeSec * 2.4 + c * 0.7, 13);
        return;
      }

      if (type === "tree") {
        var sway = Math.sin(timeSec * 2.1 + c + r) * 1.4;
        ctx.drawImage(this.sprites.tree, x + sway, y, Eco.TILE_PX, Eco.TILE_PX);
        return;
      }

      var spr = this.sprites[type];
      if (spr) {
        ctx.drawImage(spr, x, y, Eco.TILE_PX, Eco.TILE_PX);
      }

      // Soft round cartoon chimney smoke puff
      if (type === "house") {
        var puff = (timeSec * 0.9 + c * 0.9 + r) % 2;
        var alpha = (1 - puff / 2) * 0.72;
        ctx.fillStyle = "rgba(255, 252, 244, " + alpha.toFixed(2) + ")";
        ctx.beginPath();
        ctx.arc(x + 34 + Math.sin(timeSec * 2 + c) * 2.5, y + 6 - puff * 9, 2.8 + puff * 1.6, 0, Math.PI * 2);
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

    _updateAndDrawVillagers: function (ctx, dt, timeSec) {
      var spots = Eco.Map.getWalkableVillagerSpots();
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

        ctx.fillStyle = "#523524";
        ctx.beginPath();
        ctx.arc(vx, vy - 5.2, 3.6, Math.PI, 0);
        ctx.fill();
      }
    },

    _drawButterflies: function (ctx, timeSec) {
      for (var i = 0; i < this.butterflies.length; i++) {
        var b = this.butterflies[i];
        var bx = b.x + Math.sin(timeSec * 0.9 + b.phase) * 34;
        var by = b.y + Math.cos(timeSec * 1.3 + b.phase) * 20;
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
        drawCartoonCloud(ctx, c.x, c.y, c.w, 34, 0.16);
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
        if (this.sprites.tree && this.sprites.house) {
          ectx.drawImage(this.sprites.tree, 2, 12, 38, 42);
          ectx.drawImage(this.sprites.house, 24, 19, 34, 34);
        }
        emblemCanvas.dataset.drawn = "1";
      }
      if (bgCanvas) {
        var bctx = bgCanvas.getContext("2d");
        bctx.imageSmoothingEnabled = true;
        var w = bgCanvas.width;
        var h = bgCanvas.height;

        bctx.clearRect(0, 0, w, h);
        var skyGrad = bctx.createLinearGradient(0, 0, 0, h * 0.67);
        skyGrad.addColorStop(0, "#71bce4");
        skyGrad.addColorStop(0.62, "#c8e9ef");
        skyGrad.addColorStop(1, "#f5e9bb");
        bctx.fillStyle = skyGrad;
        bctx.fillRect(0, 0, w, h);

        var sunGrad = bctx.createRadialGradient(w * 0.79, h * 0.2, 4, w * 0.79, h * 0.2, 56);
        sunGrad.addColorStop(0, "rgba(255, 250, 203, 0.92)");
        sunGrad.addColorStop(0.34, "rgba(255, 225, 133, 0.58)");
        sunGrad.addColorStop(1, "rgba(255, 221, 130, 0)");
        bctx.fillStyle = sunGrad;
        bctx.beginPath();
        bctx.arc(w * 0.79, h * 0.2, 56, 0, Math.PI * 2);
        bctx.fill();

        var cx1 = ((timeSec * 5 + 60) % (w + 150)) - 75;
        var cx2 = ((timeSec * 3.2 + 250) % (w + 180)) - 90;
        drawCartoonCloud(bctx, cx1, 43, 82, 32, 0.68);
        drawCartoonCloud(bctx, cx2, 79, 58, 24, 0.48);

        // Distant ridges build a soft sense of depth behind the village.
        bctx.fillStyle = "#9bbfa0";
        bctx.beginPath();
        bctx.moveTo(0, h * 0.54);
        bctx.quadraticCurveTo(w * 0.19, h * 0.32, w * 0.39, h * 0.51);
        bctx.quadraticCurveTo(w * 0.6, h * 0.69, w * 0.81, h * 0.44);
        bctx.quadraticCurveTo(w * 0.92, h * 0.34, w, h * 0.48);
        bctx.lineTo(w, h);
        bctx.lineTo(0, h);
        bctx.closePath();
        bctx.fill();

        var hillGrad = bctx.createLinearGradient(0, h * 0.46, 0, h);
        hillGrad.addColorStop(0, "#8bc277");
        hillGrad.addColorStop(0.52, "#72ad62");
        hillGrad.addColorStop(1, "#578f50");
        bctx.fillStyle = hillGrad;
        bctx.beginPath();
        bctx.moveTo(0, h * 0.59);
        bctx.bezierCurveTo(w * 0.17, h * 0.48, w * 0.28, h * 0.64, w * 0.48, h * 0.58);
        bctx.bezierCurveTo(w * 0.68, h * 0.5, w * 0.82, h * 0.53, w, h * 0.57);
        bctx.lineTo(w, h);
        bctx.lineTo(0, h);
        bctx.closePath();
        bctx.fill();

        // A winding stream ties the hills, bridge and foreground together.
        var traceRiver = function () {
          bctx.beginPath();
          bctx.moveTo(w * 0.64, h * 0.43);
          bctx.bezierCurveTo(w * 0.59, h * 0.54, w * 0.75, h * 0.59, w * 0.7, h * 0.7);
          bctx.bezierCurveTo(w * 0.64, h * 0.82, w * 0.79, h * 0.88, w * 0.73, h);
        };
        traceRiver();
        bctx.lineCap = "round";
        bctx.lineJoin = "round";
        bctx.strokeStyle = "rgba(52, 93, 61, 0.28)";
        bctx.lineWidth = 33;
        bctx.stroke();
        traceRiver();
        bctx.strokeStyle = "#d9c690";
        bctx.lineWidth = 28;
        bctx.stroke();
        traceRiver();
        bctx.strokeStyle = "#b5d294";
        bctx.lineWidth = 23;
        bctx.stroke();
        traceRiver();
        var stream = bctx.createLinearGradient(w * 0.59, 0, w * 0.76, 0);
        stream.addColorStop(0, "#4a9fc1");
        stream.addColorStop(0.5, "#83d0df");
        stream.addColorStop(1, "#438fb8");
        bctx.strokeStyle = stream;
        bctx.lineWidth = 19;
        bctx.stroke();

        for (var ripple = 0; ripple < 3; ripple++) {
          var ry = h * (0.55 + ripple * 0.12);
          var rx = w * (0.66 + Math.sin(timeSec * 0.6 + ripple) * 0.025);
          bctx.strokeStyle = "rgba(236, 252, 245, 0.58)";
          bctx.lineWidth = 1.4;
          bctx.beginPath();
          bctx.moveTo(rx - 8, ry);
          bctx.quadraticCurveTo(rx, ry - 2, rx + 8, ry);
          bctx.stroke();
        }

        // Soft footpath and a little timber crossing.
        bctx.beginPath();
        bctx.moveTo(w * 0.31, h);
        bctx.bezierCurveTo(w * 0.38, h * 0.83, w * 0.43, h * 0.79, w * 0.52, h * 0.72);
        bctx.strokeStyle = "rgba(70, 91, 48, 0.24)";
        bctx.lineWidth = 13;
        bctx.stroke();
        bctx.strokeStyle = "#dfc18d";
        bctx.lineWidth = 9;
        bctx.stroke();
        bctx.save();
        bctx.translate(w * 0.685, h * 0.68);
        bctx.rotate(-0.2);
        roundRectPath(bctx, -24, -4, 48, 8, 3);
        fillStroke(bctx, "#9a6845", "#5a4330", 1.8);
        bctx.strokeStyle = "rgba(255, 232, 182, 0.8)";
        bctx.lineWidth = 1;
        bctx.beginPath();
        bctx.moveTo(-16, -3);
        bctx.lineTo(-16, 3);
        bctx.moveTo(-5, -3);
        bctx.lineTo(-5, 3);
        bctx.moveTo(6, -3);
        bctx.lineTo(6, 3);
        bctx.moveTo(17, -3);
        bctx.lineTo(17, 3);
        bctx.stroke();
        bctx.restore();

        // Trees and homes sit at varied depths instead of forming a flat banner.
        if (this.sprites.house && this.sprites.tree && this.sprites.turbineBase) {
          this._drawCartoonTree(bctx, w * 0.1, h * 0.77, 0.82, "#23542b", "#377a40", "#5aa65b");
          this._drawCartoonTree(bctx, w * 0.47, h * 0.66, 0.66, "#285f34", "#438b48", "#6db862");
          this._drawCartoonTree(bctx, w * 0.91, h * 0.79, 1.05, "#1d4623", "#326f39", "#5ca75a");
          this._drawCartoonTree(bctx, w * 0.82, h * 0.69, 0.72, "#295f32", "#438b48", "#6db862");
          bctx.drawImage(this.sprites.house, w * 0.73, h * 0.55, 55, 55);
          bctx.drawImage(this.sprites.house, w * 0.29, h * 0.59, 42, 42);
          bctx.drawImage(this.sprites.farm, w * 0.51, h * 0.62, 43, 43);
          bctx.drawImage(this.sprites.turbineBase, w * 0.38, h * 0.35, 42, 54);
          this._drawCartoonBlades(bctx, w * 0.405, h * 0.38, timeSec * 1.25, 14);
        }

        // Tiny birds and flower glints add calm movement to the distant field.
        for (var bird = 0; bird < 3; bird++) {
          var bx = (timeSec * (8 + bird * 2) + bird * 145 + 35) % (w + 24) - 12;
          var by = h * (0.25 + bird * 0.055) + Math.sin(timeSec * 1.8 + bird) * 3;
          bctx.strokeStyle = "rgba(55, 87, 79, 0.68)";
          bctx.lineWidth = 1.4;
          bctx.beginPath();
          bctx.moveTo(bx - 4, by);
          bctx.quadraticCurveTo(bx, by - 4, bx + 4, by);
          bctx.stroke();
        }

        for (var bloom = 0; bloom < 24; bloom++) {
          var fx = (bloom * 83 + 17) % w;
          var fy = h * (0.73 + ((bloom * 19) % 25) / 100);
          bctx.fillStyle = bloom % 3 === 0 ? "#fff0bc" : (bloom % 2 ? "#f5b1c2" : "#e6a84d");
          bctx.beginPath();
          bctx.arc(fx, fy, bloom % 4 === 0 ? 1.8 : 1.25, 0, Math.PI * 2);
          bctx.fill();
        }
      }
    }
  };
})(window);
