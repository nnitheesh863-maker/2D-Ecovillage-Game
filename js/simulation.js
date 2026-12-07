/* =========================================================
   ECO VILLAGE — Core Simulation Engine & Balance Logic
   ========================================================= */
(function (global) {
  "use strict";

  var Eco = (global.EcoVillage = global.EcoVillage || {});

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, Math.round(v)));
  }

  Eco.Simulation = {
    state: null,
    levelCfg: null,
    completedLevels: {},

    loadProgress: function () {
      try {
        var raw = localStorage.getItem("eco_village_progress");
        if (raw) {
          this.completedLevels = JSON.parse(raw) || {};
        }
      } catch (e) {
        this.completedLevels = {};
      }
    },

    saveProgress: function (levelId) {
      this.completedLevels[levelId] = true;
      try {
        localStorage.setItem("eco_village_progress", JSON.stringify(this.completedLevels));
      } catch (e) {
        // Ignore storage errors under strict file:// privacy settings
      }
    },

    startLevel: function (levelId) {
      var cfg = null;
      for (var i = 0; i < Eco.LEVELS.length; i++) {
        if (Eco.LEVELS[i].id === levelId) {
          cfg = Eco.LEVELS[i];
          break;
        }
      }
      if (!cfg) cfg = Eco.LEVELS[0];
      this.levelCfg = cfg;

      Eco.Map.createForLevel(cfg);

      this.state = {
        levelId: cfg.id,
        day: 1,
        food: cfg.initial.food,
        water: cfg.initial.water,
        energy: cfg.initial.energy,
        nature: cfg.initial.nature,
        happiness: cfg.initial.happiness,
        pollution: cfg.initial.pollution,
        villagers: cfg.initial.villagers,
        capacity: cfg.initial.capacity,
        criticalStreak: 0,
        lastCritReason: "",
        status: "playing", // "playing" | "paused" | "won" | "lost"
        lastLog: "Day 1: Welcome to " + cfg.name + "! Build sustainably and watch your daily net output."
      };

      Eco.Renderer.villagers = [];
      Eco.Renderer.floatingTexts = [];
      Eco.Renderer.syncVillagers(this.state.villagers);
      return this.state;
    },

    canAfford: function (cost) {
      if (!this.state || !cost) return false;
      return (
        this.state.food >= (cost.food || 0) &&
        this.state.water >= (cost.water || 0) &&
        this.state.energy >= (cost.energy || 0)
      );
    },

    placeBuilding: function (col, row, buildingId) {
      if (!this.state || this.state.status !== "playing") {
        return { ok: false, reason: "Game is not active." };
      }
      var bCfg = Eco.BUILDINGS[buildingId];
      if (!bCfg) return { ok: false, reason: "Unknown building." };

      if (!Eco.Map.canBuildAt(col, row)) {
        return { ok: false, reason: "Cannot build on this tile." };
      }
      if (!this.canAfford(bCfg.cost)) {
        return { ok: false, reason: "Not enough resources for " + bCfg.name + "." };
      }

      // Deduct build cost
      this.state.food -= bCfg.cost.food || 0;
      this.state.water -= bCfg.cost.water || 0;
      this.state.energy -= bCfg.cost.energy || 0;

      // Place on tile
      var tile = Eco.Map.getTile(col, row);
      tile.building = { type: buildingId, starter: false };
      tile.builtDay = this.state.day;

      // Immediate effects
      var adj = Eco.Map.getAdjacencyBonus(col, row, buildingId);
      if (bCfg.immediate.capacity) {
        this.state.capacity += bCfg.immediate.capacity;
      }
      if (bCfg.immediate.villagers) {
        var added = Math.min(bCfg.immediate.villagers, Math.max(0, this.state.capacity - this.state.villagers));
        this.state.villagers += added;
      }
      if (bCfg.immediate.nature) {
        this.state.nature = clamp(this.state.nature + bCfg.immediate.nature, 0, 100);
      }
      var hapGain = (bCfg.immediate.happiness || 0) + (adj.happiness || 0);
      if (hapGain) {
        this.state.happiness = clamp(this.state.happiness + hapGain, 0, 100);
      }

      Eco.Renderer.syncVillagers(this.state.villagers);

      var msg = "Built " + bCfg.name + "!";
      if (adj.labels.length > 0) {
        msg += " Bonus: " + adj.labels.join(", ");
      }
      this.state.lastLog = msg;
      Eco.Renderer.addFloatingText(col, row, "+" + bCfg.shortName, "#d8ffba");

      this._checkVictory();
      return { ok: true, message: msg, bonus: adj };
    },

    demolishAt: function (col, row) {
      if (!this.state || this.state.status !== "playing") {
        return { ok: false, reason: "Game is not active." };
      }
      var tile = Eco.Map.getTile(col, row);
      if (!tile || !tile.building) {
        return { ok: false, reason: "No building on this tile." };
      }
      var bType = tile.building.type;
      var bCfg = Eco.BUILDINGS[bType];

      // Refund 50% of cost
      var rFood = Math.floor((bCfg.cost.food || 0) * 0.5);
      var rWater = Math.floor((bCfg.cost.water || 0) * 0.5);
      var rEnergy = Math.floor((bCfg.cost.energy || 0) * 0.5);
      this.state.food = clamp(this.state.food + rFood, 0, 999);
      this.state.water = clamp(this.state.water + rWater, 0, 999);
      this.state.energy = clamp(this.state.energy + rEnergy, 0, 999);

      if (bType === "house") {
        this.state.capacity = Math.max(0, this.state.capacity - bCfg.immediate.capacity);
        if (this.state.villagers > this.state.capacity) {
          this.state.villagers = this.state.capacity;
        }
      }
      if (bType === "tree") {
        this.state.nature = clamp(this.state.nature - 4, 0, 100);
      }

      tile.building = null;
      tile.builtDay = 0;

      Eco.Renderer.syncVillagers(this.state.villagers);
      this.state.lastLog = "Demolished " + bCfg.name + " (refunded 50% resources).";
      Eco.Renderer.addFloatingText(col, row, "Removed", "#ffd2b8");
      return { ok: true, message: this.state.lastLog };
    },

    /**
     * Computes live daily production, consumption, and net deltas.
     */
    getDailyBreakdown: function () {
      var st = this.state;
      var prod = { food: 0, water: 0, energy: 0, pollution: 0, nature: 0, happyBonus: 0 };

      for (var r = 0; r < Eco.Map.rows; r++) {
        for (var c = 0; c < Eco.Map.cols; c++) {
          var tile = Eco.Map.tiles[r][c];
          if (!tile.building) continue;
          var bType = tile.building.type;
          var bCfg = Eco.BUILDINGS[bType];
          var adj = Eco.Map.getAdjacencyBonus(c, r, bType);

          prod.food += (bCfg.daily.food || 0) + (adj.food || 0);
          prod.water += (bCfg.daily.water || 0) + (adj.water || 0);
          prod.energy += bCfg.daily.energy || 0;
          prod.pollution += bCfg.daily.pollution || 0;
          prod.nature += bCfg.daily.nature || 0;
          prod.happyBonus += adj.happiness || 0;
        }
      }

      var cons = {
        food: st.villagers * Eco.CONSUMPTION.foodPerVillager,
        water: st.villagers * Eco.CONSUMPTION.waterPerVillager,
        energy: Math.ceil(st.villagers / 2) * Eco.CONSUMPTION.energyPerTwoVillagers
      };

      // Natural ambient pollution drift & forest absorption
      var envPoll = 0;
      if (st.pollution > 35) {
        prod.nature -= 2;
      } else if (st.pollution <= 15) {
        prod.nature += 1;
      }

      return {
        production: prod,
        consumption: cons,
        net: {
          food: prod.food - cons.food,
          water: prod.water - cons.water,
          energy: prod.energy - cons.energy,
          pollution: prod.pollution + envPoll,
          nature: prod.nature
        },
        happyBonus: prod.happyBonus
      };
    },

    advanceDay: function () {
      if (!this.state || this.state.status !== "playing") return null;

      var st = this.state;
      var bd = this.getDailyBreakdown();

      st.day += 1;
      st.food = clamp(st.food + bd.net.food, 0, 999);
      st.water = clamp(st.water + bd.net.water, 0, 999);
      st.energy = clamp(st.energy + bd.net.energy, 0, 999);
      st.pollution = clamp(st.pollution + bd.net.pollution, 0, 100);
      st.nature = clamp(st.nature + bd.net.nature, 0, 100);

      // Update villager happiness toward equilibrium
      var counts = Eco.Map.countBuildings();
      var targetHappy = 70 + Math.min(12, counts.tree * 2) + Math.min(10, bd.happyBonus);
      if (st.nature >= 75) targetHappy += 5;
      if (st.pollution > 25) targetHappy -= Math.round((st.pollution - 25) * 0.45);
      if (st.food === 0) targetHappy -= 24;
      if (st.water === 0) targetHappy -= 24;
      if (st.energy === 0) targetHappy -= 14;
      if (st.food >= 20 && st.water >= 20 && st.energy >= 10) targetHappy += 4;
      targetHappy = clamp(targetHappy, 0, 100);

      // Smoothly move happiness toward target (+-12 max step per day)
      var diff = targetHappy - st.happiness;
      var step = Math.abs(diff) > 12 ? Math.sign(diff) * 12 : diff;
      st.happiness = clamp(st.happiness + step, 0, 100);

      // Natural population growth when housing & basics are healthy
      var popGrew = 0;
      if (st.villagers < st.capacity && st.food >= 10 && st.water >= 10 && st.happiness >= 50) {
        popGrew = Math.min(2, st.capacity - st.villagers);
        st.villagers += popGrew;
      }

      Eco.Renderer.syncVillagers(st.villagers);
      Eco.Renderer.triggerDayFlash();

      // Floating summary near top-center of map
      Eco.Renderer.addFloatingText(
        6,
        2,
        "Day " + st.day + (popGrew > 0 ? " (+" + popGrew + " Villagers)" : ""),
        "#fff7c4"
      );

      // Check critical crisis / Game Over
      var critIssues = [];
      if (st.food === 0) critIssues.push("Food supply is completely empty");
      if (st.water === 0) critIssues.push("Water supply is completely dry");
      if (st.pollution >= 100) critIssues.push("Pollution reached lethal smog levels (100)");
      if (st.happiness === 0) critIssues.push("Villager happiness collapsed to 0");

      if (critIssues.length > 0) {
        st.criticalStreak += 1;
        st.lastCritReason = critIssues[0];
      } else {
        st.criticalStreak = 0;
        st.lastCritReason = "";
      }

      if (st.criticalStreak >= 2) {
        st.status = "lost";
        st.lastLog = "Collapse: " + st.lastCritReason + " for 2 consecutive days.";
        return { outcome: "lost", reason: st.lastCritReason + " for 2 consecutive days." };
      }

      // Summary log line
      var parts = [
        "Day " + st.day + ":",
        "Food " + (bd.net.food >= 0 ? "+" : "") + bd.net.food,
        "Water " + (bd.net.water >= 0 ? "+" : "") + bd.net.water,
        "Energy " + (bd.net.energy >= 0 ? "+" : "") + bd.net.energy
      ];
      if (popGrew > 0) parts.push("+" + popGrew + " new villager(s)!");
      if (critIssues.length > 0) parts.push("URGENT: " + critIssues[0] + "!");
      st.lastLog = parts.join(" • ");

      if (this._checkVictory()) {
        return { outcome: "won" };
      }

      return { outcome: "continue", breakdown: bd };
    },

    evaluateObjectives: function () {
      if (!this.state || !this.levelCfg) return [];
      var counts = Eco.Map.countBuildings();
      var bd = this.getDailyBreakdown();
      var out = [];
      for (var i = 0; i < this.levelCfg.objectives.length; i++) {
        var obj = this.levelCfg.objectives[i];
        var res = obj.check(this.state, counts, bd.net);
        out.push({
          id: obj.id,
          label: obj.label,
          current: res.current,
          target: res.target,
          done: Boolean(res.done)
        });
      }
      return out;
    },

    _checkVictory: function () {
      if (!this.state || this.state.status !== "playing") return false;
      if (this.state.criticalStreak > 0) return false;
      var objs = this.evaluateObjectives();
      for (var i = 0; i < objs.length; i++) {
        if (!objs[i].done) return false;
      }
      this.state.status = "won";
      this.saveProgress(this.levelCfg.id);
      return true;
    },

    getHealthStatus: function () {
      var st = this.state;
      if (!st) return { level: "healthy", text: "Ready." };

      if (st.criticalStreak > 0) {
        return {
          level: "crit",
          text: "CRITICAL: " + st.lastCritReason + "! Fix before Next Day or village collapses!"
        };
      }

      var warns = [];
      if (st.food <= 12) warns.push("Low Food");
      if (st.water <= 12) warns.push("Low Water");
      if (st.energy <= 6) warns.push("Low Energy");
      if (st.pollution >= 65) warns.push("High Pollution");
      if (st.nature <= 35) warns.push("Low Nature");
      if (st.happiness <= 40) warns.push("Low Happiness");
      if (st.villagers >= st.capacity) warns.push("Housing Full (" + st.villagers + "/" + st.capacity + ") — build a Cottage House");

      if (warns.length > 0) {
        return {
          level: "warn",
          text: "Caution: " + warns.join(", ") + "."
        };
      }

      var bd = this.getDailyBreakdown();
      if (bd.net.food >= 0 && bd.net.water >= 0 && bd.net.energy >= 0 && st.pollution <= 25) {
        return {
          level: "healthy",
          text: "Village is balanced and thriving sustainably."
        };
      }
      return {
        level: "healthy",
        text: "Village steady. Keep balancing daily output & nature."
      };
    }
  };
})(window);
