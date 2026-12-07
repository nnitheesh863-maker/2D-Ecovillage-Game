/* =========================================================
   ECO VILLAGE — Map Grid, Terrain & Adjacency Bonus Logic
   ========================================================= */
(function (global) {
  "use strict";

  var Eco = (global.EcoVillage = global.EcoVillage || {});

  Eco.Map = {
    cols: Eco.GRID_COLS,
    rows: Eco.GRID_ROWS,
    tiles: [],

    /**
     * Generates the 2D tile grid for a given level configuration.
     */
    createForLevel: function (levelCfg) {
      this.cols = Eco.GRID_COLS;
      this.rows = Eco.GRID_ROWS;
      this.tiles = [];

      for (var r = 0; r < this.rows; r++) {
        var rowArr = [];
        for (var c = 0; c < this.cols; c++) {
          // Deterministic subtle grass variation seed
          var variant = ((c * 7 + r * 13) % 5);
          rowArr.push({
            col: c,
            row: r,
            terrain: Eco.TERRAIN.GRASS,
            variant: variant,
            building: null, // { type, starter, cropType?, growthStage?, compostDays? }
            builtDay: 0,
            buildAnim: 0
          });
        }
        this.tiles.push(rowArr);
      }

      // River winding vertically down the valley (2 tiles wide at bends for lush look)
      for (var rr = 0; rr < this.rows; rr++) {
        var rc = levelCfg.riverColumns[rr];
        if (this.inBounds(rc, rr)) {
          this.tiles[rr][rc].terrain = Eco.TERRAIN.RIVER;
        }
        if (rr > 0 && levelCfg.riverColumns[rr] !== levelCfg.riverColumns[rr - 1]) {
          // Connect diagonal bend cleanly
          var prevC = levelCfg.riverColumns[rr - 1];
          if (this.inBounds(prevC, rr)) {
            this.tiles[rr][prevC].terrain = Eco.TERRAIN.RIVER;
          }
        }
      }

      // Ponds
      this._applyList(levelCfg.pondTiles, Eco.TERRAIN.POND);
      // Paths
      this._applyList(levelCfg.pathTiles, Eco.TERRAIN.PATH);
      // Forests
      this._applyList(levelCfg.forestTiles, Eco.TERRAIN.FOREST);
      // Rocks
      this._applyList(levelCfg.rockTiles, Eco.TERRAIN.ROCK);
      // Flowers
      this._applyList(levelCfg.flowerTiles, Eco.TERRAIN.FLOWER);

      // Starter buildings
      for (var i = 0; i < levelCfg.starterBuildings.length; i++) {
        var sb = levelCfg.starterBuildings[i];
        var sc = sb[0];
        var sr = sb[1];
        var stype = sb[2];
        if (this.inBounds(sc, sr)) {
          this.tiles[sr][sc].terrain = Eco.TERRAIN.GRASS;
          this.tiles[sr][sc].building = {
            type: stype,
            starter: true,
            cropType: stype === "farm" ? "wheat" : undefined,
            growthStage: stype === "farm" ? 2 : 0,
            compostDays: 0
          };
          this.tiles[sr][sc].builtDay = 1;
        }
      }

      return this.tiles;
    },

    _applyList: function (coords, terrainType) {
      if (!coords) return;
      for (var i = 0; i < coords.length; i++) {
        var c = coords[i][0];
        var r = coords[i][1];
        if (this.inBounds(c, r) && this.tiles[r][c].terrain !== Eco.TERRAIN.RIVER) {
          this.tiles[r][c].terrain = terrainType;
        }
      }
    },

    inBounds: function (c, r) {
      return c >= 0 && c < this.cols && r >= 0 && r < this.rows;
    },

    getTile: function (c, r) {
      if (!this.inBounds(c, r)) return null;
      return this.tiles[r][c];
    },

    getNeighbors: function (c, r) {
      var dirs = [
        [0, -1],
        [1, 0],
        [0, 1],
        [-1, 0]
      ];
      var out = [];
      for (var i = 0; i < dirs.length; i++) {
        var t = this.getTile(c + dirs[i][0], r + dirs[i][1]);
        if (t) out.push(t);
      }
      return out;
    },

    canBuildAt: function (c, r) {
      var tile = this.getTile(c, r);
      if (!tile) return false;
      if (tile.building) return false;
      var tInfo = Eco.TERRAIN_INFO[tile.terrain];
      return Boolean(tInfo && tInfo.buildable);
    },

    /**
     * Computes adjacency bonuses for a building type at (col, row).
     */
    getAdjacencyBonus: function (c, r, buildingType) {
      var neighbors = this.getNeighbors(c, r);
      var bonus = {
        food: 0,
        water: 0,
        happiness: 0,
        labels: []
      };

      var nearRiver = false;
      var nearPond = false;
      var nearWell = false;
      var nearNature = false;

      for (var i = 0; i < neighbors.length; i++) {
        var n = neighbors[i];
        if (n.terrain === Eco.TERRAIN.RIVER) nearRiver = true;
        if (n.terrain === Eco.TERRAIN.POND) nearPond = true;
        if (n.building && n.building.type === "well") nearWell = true;
        if (
          n.terrain === Eco.TERRAIN.FOREST ||
          n.terrain === Eco.TERRAIN.FLOWER ||
          n.terrain === Eco.TERRAIN.POND ||
          (n.building && (n.building.type === "tree" || (n.building.type === "farm" && n.building.cropType === "orchard")))
        ) {
          nearNature = true;
        }
      }

      if (buildingType === "farm" && (nearRiver || nearPond || nearWell)) {
        bonus.food = 3;
        bonus.labels.push("+3 Food (Irrigation)");
      }
      if (buildingType === "well" && (nearRiver || nearPond)) {
        bonus.water = nearRiver ? 3 : 2;
        bonus.labels.push("+" + bonus.water + " Water (" + (nearRiver ? "Riverbank" : "Spring Pond") + ")");
      }
      if (buildingType === "house" && nearNature) {
        bonus.happiness = 2;
        bonus.labels.push("+2 Happy (Scenic Greenery)");
      }

      return bonus;
    },

    countBuildings: function () {
      var counts = {
        house: 0,
        farm: 0,
        well: 0,
        solar: 0,
        turbine: 0,
        recycling: 0,
        tree: 0
      };
      for (var r = 0; r < this.rows; r++) {
        for (var c = 0; c < this.cols; c++) {
          var b = this.tiles[r][c].building;
          if (b && counts.hasOwnProperty(b.type)) {
            counts[b.type]++;
          }
        }
      }
      return counts;
    },

    countTerrain: function () {
      var counts = { grass: 0, river: 0, pond: 0, path: 0, forest: 0, flower: 0, rock: 0 };
      for (var r = 0; r < this.rows; r++) {
        for (var c = 0; c < this.cols; c++) {
          var t = this.tiles[r][c].terrain;
          if (counts.hasOwnProperty(t)) counts[t]++;
        }
      }
      return counts;
    },

    getBridgePositions: function () {
      var bridges = [];
      for (var r = 0; r < this.rows; r++) {
        for (var c = 1; c < this.cols - 1; c++) {
          var t = this.tiles[r][c];
          if (t.terrain !== Eco.TERRAIN.RIVER) continue;
          var w1 = this.getTile(c - 1, r);
          var w2 = this.getTile(c - 1, r - 1);
          var w3 = this.getTile(c - 1, r + 1);
          var e1 = this.getTile(c + 1, r);
          var e2 = this.getTile(c + 1, r - 1);
          var e3 = this.getTile(c + 1, r + 1);
          var hasWest = (w1 && w1.terrain === Eco.TERRAIN.PATH) || (w2 && w2.terrain === Eco.TERRAIN.PATH) || (w3 && w3.terrain === Eco.TERRAIN.PATH);
          var hasEast = (e1 && e1.terrain === Eco.TERRAIN.PATH) || (e2 && e2.terrain === Eco.TERRAIN.PATH) || (e3 && e3.terrain === Eco.TERRAIN.PATH);
          if (hasWest && hasEast) {
            bridges.push({ col: c, row: r });
          }
        }
      }
      return bridges;
    },

    countBuiltBuildings: function () {
      var total = 0;
      for (var r = 0; r < this.rows; r++) {
        for (var c = 0; c < this.cols; c++) {
          if (this.tiles[r][c].building) total++;
        }
      }
      return total;
    },

    getWalkableVillagerSpots: function () {
      var spots = [];
      for (var r = 0; r < this.rows; r++) {
        for (var c = 0; c < this.cols; c++) {
          var t = this.tiles[r][c];
          if (t.terrain === Eco.TERRAIN.PATH || (t.building && t.building.type === "house")) {
            spots.push({ col: c, row: r });
          }
        }
      }
      return spots;
    }
  };
})(window);
