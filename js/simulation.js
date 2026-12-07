/* =========================================================
   ECO VILLAGE — Ecosystem Simulation Engine, Events & Saving
   ========================================================= */
(function (global) {
  "use strict";

  var Eco = (global.EcoVillage = global.EcoVillage || {});

  var PROGRESS_KEY = "eco_village_progress";
  var SAVE_KEY = "eco_village_save_v2";

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, Math.round(v)));
  }

  Eco.Simulation = {
    state: null,
    levelCfg: null,
    completedLevels: {},

    loadProgress: function () {
      try {
        var raw = localStorage.getItem(PROGRESS_KEY);
        if (raw) {
          var parsed = JSON.parse(raw);
          this.completedLevels = (parsed && typeof parsed === "object") ? parsed : {};
        }
      } catch (e) {
        this.completedLevels = {};
      }
    },

    saveProgress: function (levelId) {
      this.completedLevels[levelId] = true;
      try {
        localStorage.setItem(PROGRESS_KEY, JSON.stringify(this.completedLevels));
      } catch (e) {
        // Ignore storage errors under strict file:// privacy settings
      }
    },

    hasSavedGame: function () {
      try {
        return Boolean(localStorage.getItem(SAVE_KEY));
      } catch (e) {
        return false;
      }
    },

    saveGame: function () {
      if (!this.state || !this.levelCfg) return;
      if (this.state.status === "won" || this.state.status === "lost") return;
      try {
        var tileSnapshot = [];
        for (var r = 0; r < Eco.Map.rows; r++) {
          for (var c = 0; c < Eco.Map.cols; c++) {
            var t = Eco.Map.tiles[r][c];
            if (t.building) {
              tileSnapshot.push({
                col: c,
                row: r,
                terrain: t.terrain,
                builtDay: t.builtDay,
                building: {
                  type: t.building.type,
                  starter: Boolean(t.building.starter),
                  cropType: t.building.cropType,
                  growthStage: t.building.growthStage || 0,
                  compostDays: t.building.compostDays || 0
                }
              });
            }
          }
        }
        var payload = {
          version: 2,
          levelId: this.levelCfg.id,
          state: this.state,
          tiles: tileSnapshot
        };
        localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
      } catch (e) {
        // Ignore storage errors
      }
    },

    loadSavedGame: function () {
      try {
        var raw = localStorage.getItem(SAVE_KEY);
        if (!raw) return false;
        var data = JSON.parse(raw);
        if (!data || !data.levelId || !data.state) return false;

        this.startLevel(data.levelId, true);
        var savedState = data.state;
        // Safely migrate & fill defaults for any newly added fields
        for (var key in savedState) {
          if (savedState.hasOwnProperty(key)) {
            this.state[key] = savedState[key];
          }
        }
        this.state.status = "playing";
        this.state.policies = Object.assign(
          { rainwater: false, conservation: false, composting: false, batteryBank: false },
          this.state.policies || {}
        );
        this.state.unlockedPolicies = Object.assign({}, this.state.policies, this.state.unlockedPolicies || {});
        if (!this.state.activeEvent) {
          this.state.activeEvent = Object.assign({ daysLeft: 1 }, Eco.EVENTS.gentle_breeze);
        }

        // Clear and restore buildings cleanly
        for (var r = 0; r < Eco.Map.rows; r++) {
          for (var c = 0; c < Eco.Map.cols; c++) {
            Eco.Map.tiles[r][c].building = null;
            Eco.Map.tiles[r][c].builtDay = 0;
          }
        }
        if (Array.isArray(data.tiles)) {
          for (var i = 0; i < data.tiles.length; i++) {
            var snap = data.tiles[i];
            var tile = Eco.Map.getTile(snap.col, snap.row);
            if (tile && snap.building) {
              tile.terrain = Eco.TERRAIN.GRASS;
              tile.builtDay = snap.builtDay || 1;
              tile.building = {
                type: snap.building.type,
                starter: Boolean(snap.building.starter),
                cropType: snap.building.cropType || (snap.building.type === "farm" ? "wheat" : undefined),
                growthStage: typeof snap.building.growthStage === "number" ? snap.building.growthStage : 2,
                compostDays: snap.building.compostDays || 0
              };
            }
          }
        }

        this._recalcCapacities();
        Eco.Renderer.villagers = [];
        Eco.Renderer.wildlife = [];
        Eco.Renderer.syncVillagers(this.state.villagers);
        Eco.Renderer.syncWildlife(this.state.biodiversity);
        return true;
      } catch (e) {
        return false;
      }
    },

    clearSavedGame: function () {
      try {
        localStorage.removeItem(SAVE_KEY);
      } catch (e) {
        // Ignore
      }
    },

    startLevel: function (levelId, skipSave) {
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

      var startWaste = cfg.id === 1 ? 10 : (cfg.id === 2 ? 26 : 18);
      this.state = {
        levelId: cfg.id,
        day: 1,
        seasonIndex: 0,
        food: cfg.initial.food,
        water: cfg.initial.water,
        energy: cfg.initial.energy,
        nature: cfg.initial.nature,
        happiness: cfg.initial.happiness,
        pollution: cfg.initial.pollution,
        waste: startWaste,
        compost: 4,
        biodiversity: 64,
        villagers: cfg.initial.villagers,
        capacity: cfg.initial.capacity,
        waterCap: 90,
        batteryCap: 60,
        policies: {
          rainwater: false,
          conservation: false,
          composting: false,
          batteryBank: false
        },
        unlockedPolicies: {},
        activeEvent: Object.assign({ daysLeft: 1 }, Eco.EVENTS.gentle_breeze),
        criticalStreak: 0,
        lastCritReason: "",
        status: "playing",
        lastLog: "Day 1: Welcome to " + cfg.name + "! Balance resources, waste, water & biodiversity."
      };

      this._recalcCapacities();
      this.state.biodiversity = this._computeBiodiversityTarget();

      Eco.Renderer.villagers = [];
      Eco.Renderer.wildlife = [];
      Eco.Renderer.floatingTexts = [];
      Eco.Renderer.syncVillagers(this.state.villagers);
      Eco.Renderer.syncWildlife(this.state.biodiversity);

      if (!skipSave) this.saveGame();
      return this.state;
    },

    _recalcCapacities: function () {
      if (!this.state) return;
      var counts = Eco.Map.countBuildings();
      var pol = this.state.policies || {};
      this.state.waterCap = 90 + counts.well * 25 + (pol.rainwater ? Eco.POLICIES.rainwater.waterCapBonus : 0);
      this.state.batteryCap = 60 + (counts.solar + counts.turbine) * 15 + (pol.batteryBank ? Eco.POLICIES.batteryBank.batteryCapBonus : 0);
      this.state.water = clamp(this.state.water, 0, this.state.waterCap);
      this.state.energy = clamp(this.state.energy, 0, this.state.batteryCap);
    },

    _computeBiodiversityTarget: function () {
      var st = this.state;
      if (!st) return 60;
      var terrain = Eco.Map.countTerrain();
      var counts = Eco.Map.countBuildings();
      var orchards = 0;
      for (var r = 0; r < Eco.Map.rows; r++) {
        for (var c = 0; c < Eco.Map.cols; c++) {
          var b = Eco.Map.tiles[r][c].building;
          if (b && b.type === "farm" && b.cropType === "orchard") orchards++;
        }
      }

      // Base habitat richness from forests, trees, flowers, ponds & orchards
      var habitat =
        26 +
        Math.min(28, terrain.forest * 2) +
        Math.min(24, counts.tree * 4) +
        Math.min(12, terrain.flower * 1.5) +
        Math.min(10, terrain.pond * 4) +
        Math.min(10, orchards * 3);

      // Excessive dense concrete/buildings without greenery reduces biodiversity
      var builtCount = counts.house + counts.farm + counts.well + counts.solar + counts.turbine + counts.recycling;
      var crowdPenalty = Math.max(0, builtCount - 12 - counts.tree) * 1.5;
      var pollPenalty = Math.max(0, st.pollution - 18) * 0.45;
      var wastePenalty = Math.max(0, st.waste - 35) * 0.28;

      return clamp(habitat - crowdPenalty - pollPenalty - wastePenalty, 0, 100);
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

      this.state.food -= bCfg.cost.food || 0;
      this.state.water -= bCfg.cost.water || 0;
      this.state.energy -= bCfg.cost.energy || 0;

      var tile = Eco.Map.getTile(col, row);
      tile.building = {
        type: buildingId,
        starter: false,
        cropType: buildingId === "farm" ? "wheat" : undefined,
        growthStage: buildingId === "farm" ? 1 : 0,
        compostDays: 0
      };
      tile.builtDay = this.state.day;
      tile.buildAnim = 1.0;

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

      this._recalcCapacities();
      this.state.biodiversity = clamp(
        Math.round(this.state.biodiversity * 0.6 + this._computeBiodiversityTarget() * 0.4),
        0,
        100
      );

      Eco.Renderer.syncVillagers(this.state.villagers);
      Eco.Renderer.syncWildlife(this.state.biodiversity);

      var msg = "Built " + bCfg.name + "!";
      if (adj.labels.length > 0) {
        msg += " Bonus: " + adj.labels.join(", ");
      }
      this.state.lastLog = msg;
      Eco.Renderer.addFloatingText(col, row, "+" + bCfg.shortName, "#d8ffba");
      Eco.Renderer.spawnParticles(col, row, bCfg.id === "tree" ? "tree" : "build");

      this._checkVictory();
      this.saveGame();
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

      var rFood = Math.floor((bCfg.cost.food || 0) * 0.5);
      var rWater = Math.floor((bCfg.cost.water || 0) * 0.5);
      var rEnergy = Math.floor((bCfg.cost.energy || 0) * 0.5);
      this.state.food = clamp(this.state.food + rFood, 0, 999);
      this.state.water = clamp(this.state.water + rWater, 0, this.state.waterCap);
      this.state.energy = clamp(this.state.energy + rEnergy, 0, this.state.batteryCap);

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
      tile.buildAnim = 0;

      this._recalcCapacities();
      this.state.biodiversity = clamp(this._computeBiodiversityTarget(), 0, 100);
      Eco.Renderer.syncVillagers(this.state.villagers);
      Eco.Renderer.syncWildlife(this.state.biodiversity);
      this.state.lastLog = "Demolished " + bCfg.name + " (refunded 50% resources).";
      Eco.Renderer.addFloatingText(col, row, "Removed", "#ffd2b8");
      Eco.Renderer.spawnParticles(col, row, "demolish");
      this.saveGame();
      return { ok: true, message: this.state.lastLog };
    },

    setFarmCrop: function (col, row, cropId) {
      if (!this.state || this.state.status !== "playing") return { ok: false };
      var tile = Eco.Map.getTile(col, row);
      var crop = Eco.CROPS[cropId];
      if (!tile || !tile.building || tile.building.type !== "farm" || !crop) {
        return { ok: false, reason: "Select a Farm to change crops." };
      }
      if (tile.building.cropType === cropId) return { ok: true };
      tile.building.cropType = cropId;
      tile.building.growthStage = 0;
      tile.buildAnim = 0.6;
      this.state.lastLog = "Planted " + crop.name + " at Farm (" + (col + 1) + "," + (row + 1) + ").";
      Eco.Renderer.addFloatingText(col, row, crop.icon + " " + crop.name.split(" ")[1], "#e6ffba");
      this.saveGame();
      return { ok: true };
    },

    compostFarm: function (col, row) {
      if (!this.state || this.state.status !== "playing") return { ok: false };
      var tile = Eco.Map.getTile(col, row);
      if (!tile || !tile.building || tile.building.type !== "farm") {
        return { ok: false, reason: "Select a Farm to apply compost." };
      }
      if (this.state.compost < 2) {
        return { ok: false, reason: "Need 2 Compost (build a Recycling Hub or enable Compost Collective)." };
      }
      if (tile.building.compostDays >= 3) {
        return { ok: false, reason: "This Farm is already richly composted." };
      }
      this.state.compost -= 2;
      tile.building.compostDays = 3;
      this.state.nature = clamp(this.state.nature + 1, 0, 100);
      this.state.lastLog = "Applied organic Compost to Farm (+4 Food/day for 3 days)!";
      Eco.Renderer.addFloatingText(col, row, "+Compost!", "#ffeb99");
      Eco.Renderer.spawnParticles(col, row, "compost");
      this.saveGame();
      return { ok: true };
    },

    compostAllFarms: function () {
      if (!this.state || this.state.status !== "playing") return { ok: false, count: 0 };
      var count = 0;
      for (var r = 0; r < Eco.Map.rows; r++) {
        for (var c = 0; c < Eco.Map.cols; c++) {
          var b = Eco.Map.tiles[r][c].building;
          if (b && b.type === "farm" && (b.compostDays || 0) < 2 && this.state.compost >= 2) {
            this.state.compost -= 2;
            b.compostDays = 3;
            count++;
            Eco.Renderer.addFloatingText(c, r, "+Compost", "#ffeb99");
            Eco.Renderer.spawnParticles(c, r, "compost");
          }
        }
      }
      if (count > 0) {
        this.state.nature = clamp(this.state.nature + count, 0, 100);
        this.state.lastLog = "Fertilized " + count + " Farm(s) with rich organic Compost (+4 Food/day each)!";
        this.saveGame();
        return { ok: true, count: count };
      }
      return { ok: false, reason: "Need 2 Compost per unfertilized Farm." };
    },

    togglePolicy: function (policyId) {
      if (!this.state || this.state.status !== "playing") return { ok: false };
      var pCfg = Eco.POLICIES[policyId];
      if (!pCfg) return { ok: false };

      var active = Boolean(this.state.policies[policyId]);
      if (active) {
        this.state.policies[policyId] = false;
        this._recalcCapacities();
        this.state.lastLog = "Paused policy: " + pCfg.name + ".";
        this.saveGame();
        return { ok: true, enabled: false };
      }

      if (!this.state.unlockedPolicies[policyId]) {
        if (!this.canAfford(pCfg.cost)) {
          return { ok: false, reason: "Need more resources to start " + pCfg.name + "." };
        }
        this.state.food -= pCfg.cost.food || 0;
        this.state.water -= pCfg.cost.water || 0;
        this.state.energy -= pCfg.cost.energy || 0;
        this.state.unlockedPolicies[policyId] = true;
      }

      this.state.policies[policyId] = true;
      this._recalcCapacities();
      this.state.lastLog = "Activated " + pCfg.name + "!";
      this.saveGame();
      return { ok: true, enabled: true };
    },

    /**
     * Computes live daily production, consumption, and net deltas across all ecosystem systems.
     */
    getDailyBreakdown: function () {
      var st = this.state;
      var pol = st.policies || {};
      var ev = st.activeEvent || Eco.EVENTS.gentle_breeze;

      var prod = { food: 0, water: 0, energy: 0, pollution: 0, nature: 0, compost: 0, happyBonus: 0 };
      var wasteRemoved = 0;

      for (var r = 0; r < Eco.Map.rows; r++) {
        for (var c = 0; c < Eco.Map.cols; c++) {
          var tile = Eco.Map.tiles[r][c];
          if (!tile.building) continue;
          var b = tile.building;
          var bType = b.type;
          var bCfg = Eco.BUILDINGS[bType];
          var adj = Eco.Map.getAdjacencyBonus(c, r, bType);

          if (bType === "farm") {
            var crop = Eco.CROPS[b.cropType || "wheat"];
            var stageMult = b.growthStage === 0 ? 0.85 : (b.growthStage === 2 ? 1.1 : 1.0);
            var foodYield = Math.round(crop.food * stageMult) + (adj.food || 0) + (b.compostDays > 0 ? 4 : 0) + (ev.foodPerFarm || 0);
            if (st.water === 0) foodYield = Math.max(2, Math.floor(foodYield * 0.5));
            prod.food += foodYield;
            prod.water -= crop.waterCost;
            prod.nature += crop.nature;
          } else {
            prod.food += (bCfg.daily.food || 0) + (adj.food || 0);
            var wellWater = (bCfg.daily.water || 0) + (adj.water || 0);
            if (bType === "well" && ev.id === "drought") wellWater = Math.max(5, wellWater - 2);
            prod.water += wellWater;

            var eGen = bCfg.daily.energy || 0;
            if (bType === "solar" && eGen > 0) eGen = Math.round(eGen * ev.solarMult);
            if (bType === "turbine" && eGen > 0) eGen = Math.round(eGen * ev.windMult);
            prod.energy += eGen;

            prod.pollution += bCfg.daily.pollution || 0;
            prod.nature += bCfg.daily.nature || 0;
            prod.happyBonus += adj.happiness || 0;
          }

          if (bType === "recycling") {
            wasteRemoved += 13;
            prod.compost += 3;
          }
        }
      }

      // Apply village policies
      if (pol.rainwater) {
        prod.water += Eco.POLICIES.rainwater.waterBonus + (ev.id === "heavy_rain" ? Eco.POLICIES.rainwater.rainBonus : 0);
        prod.energy += Eco.POLICIES.rainwater.dailyEnergy;
      }
      if (pol.composting) {
        wasteRemoved += Eco.POLICIES.composting.wasteReduction;
        prod.compost += Eco.POLICIES.composting.compostGain;
        prod.energy += Eco.POLICIES.composting.dailyEnergy;
      }

      var rawVillagerWater = st.villagers * Eco.CONSUMPTION.waterPerVillager;
      var rawFarmWater = prod.water < 0 ? Math.abs(prod.water) : 0;
      if (pol.conservation) {
        rawVillagerWater = Math.max(1, Math.round(rawVillagerWater * (1 - Eco.POLICIES.conservation.waterSaveRate)));
        if (prod.water < 0) {
          prod.water = -Math.round(rawFarmWater * (1 - Eco.POLICIES.conservation.waterSaveRate));
        }
        prod.energy += Eco.POLICIES.conservation.dailyEnergy;
      }

      var cons = {
        food: st.villagers * Eco.CONSUMPTION.foodPerVillager,
        water: rawVillagerWater,
        energy: Math.ceil(st.villagers / 2) * Eco.CONSUMPTION.energyPerTwoVillagers
      };

      var wasteGen = Math.ceil(st.villagers / 2) * Eco.CONSUMPTION.wastePerTwoVillagers;
      var netWaste = wasteGen - wasteRemoved;

      var envPoll = ev.pollutionDelta || 0;
      if (st.waste >= 55) envPoll += st.waste >= 75 ? 3 : 2;
      if (st.pollution > 35) prod.nature -= 2;
      else if (st.pollution <= 15 && st.biodiversity >= 60) prod.nature += 1;

      prod.water += ev.waterDelta || 0;
      prod.nature += ev.natureDelta || 0;

      return {
        production: prod,
        consumption: cons,
        waste: { generated: wasteGen, removed: wasteRemoved, net: netWaste },
        compostGain: prod.compost,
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

    _pickNextEvent: function () {
      var st = this.state;
      var pool = ["gentle_breeze", "sunny_bloom", "strong_winds", "heavy_rain", "bountiful_harvest"];
      // Fairly introduce weather challenges after Day 2 (and avoid repeating drought/calm back to back)
      if (st.day >= 3 && !(st.levelId === 1 && st.day <= 3)) {
        if (!st.activeEvent || st.activeEvent.id !== "drought") pool.push("drought");
        if (!st.activeEvent || st.activeEvent.id !== "cloudy_calm") pool.push("cloudy_calm");
      }
      if (st.biodiversity >= 70) {
        pool.push("wildlife_return");
      }
      // Avoid exact repeat when possible
      var prevId = st.activeEvent ? st.activeEvent.id : "";
      var filtered = pool.filter(function (id) { return id !== prevId; });
      var chosenId = filtered[Math.floor(Math.random() * filtered.length)] || "gentle_breeze";
      var ev = Eco.EVENTS[chosenId];
      return Object.assign({ daysLeft: chosenId === "drought" || chosenId === "cloudy_calm" ? 1 : 2 }, ev);
    },

    advanceDay: function () {
      if (!this.state || this.state.status !== "playing") return null;

      var st = this.state;
      var prevPoll = st.pollution;
      var prevWaste = st.waste;
      var bd = this.getDailyBreakdown();

      this._recalcCapacities();
      st.day += 1;
      st.seasonIndex = Math.floor((st.day - 1) / 3) % Eco.SEASONS.length;

      st.food = clamp(st.food + bd.net.food, 0, 999);
      st.water = clamp(st.water + bd.net.water, 0, st.waterCap);
      st.energy = clamp(st.energy + bd.net.energy, 0, st.batteryCap);
      st.pollution = clamp(st.pollution + bd.net.pollution, 0, 100);
      st.nature = clamp(st.nature + bd.net.nature, 0, 100);
      st.waste = clamp(st.waste + bd.waste.net, 0, 100);
      st.compost = clamp(st.compost + bd.compostGain, 0, 99);

      // Advance Farm crop growth & compost timers
      for (var r = 0; r < Eco.Map.rows; r++) {
        for (var c = 0; c < Eco.Map.cols; c++) {
          var b = Eco.Map.tiles[r][c].building;
          if (b && b.type === "farm") {
            if (st.water > 0 && b.growthStage < 2) {
              b.growthStage += 1;
            }
            if (b.compostDays > 0) {
              b.compostDays -= 1;
            }
          }
        }
      }

      // Biodiversity drift toward habitat score
      var bioTarget = this._computeBiodiversityTarget();
      var bioDiff = bioTarget - st.biodiversity;
      st.biodiversity = clamp(st.biodiversity + (Math.abs(bioDiff) > 6 ? Math.sign(bioDiff) * 6 : bioDiff), 0, 100);

      // Villager happiness
      var counts = Eco.Map.countBuildings();
      var ev = st.activeEvent || Eco.EVENTS.gentle_breeze;
      var targetHappy = 70 + Math.min(12, counts.tree * 2) + Math.min(10, bd.happyBonus) + (ev.happyDelta || 0);
      if (st.nature >= 75) targetHappy += 4;
      if (st.biodiversity >= 75) targetHappy += 4;
      if (st.pollution > 25) targetHappy -= Math.round((st.pollution - 25) * 0.45);
      if (st.waste >= 60) targetHappy -= Math.round((st.waste - 55) * 0.35);
      if (st.food === 0) targetHappy -= 24;
      if (st.water === 0) targetHappy -= 24;
      if (st.energy === 0) targetHappy -= 14;
      if (st.food >= 20 && st.water >= 20 && st.energy >= 10) targetHappy += 4;
      targetHappy = clamp(targetHappy, 0, 100);

      var diff = targetHappy - st.happiness;
      var step = Math.abs(diff) > 12 ? Math.sign(diff) * 12 : diff;
      st.happiness = clamp(st.happiness + step, 0, 100);

      // Natural population growth when housing & basics are healthy
      var popGrew = 0;
      if (st.villagers < st.capacity && st.food >= 10 && st.water >= 10 && st.happiness >= 50) {
        popGrew = Math.min(2, st.capacity - st.villagers);
        st.villagers += popGrew;
      }

      // Rotate natural event
      var eventChanged = false;
      if (!st.activeEvent || st.activeEvent.daysLeft <= 1) {
        st.activeEvent = this._pickNextEvent();
        eventChanged = true;
      } else {
        st.activeEvent.daysLeft -= 1;
      }

      Eco.Renderer.syncVillagers(st.villagers);
      Eco.Renderer.syncWildlife(st.biodiversity);
      Eco.Renderer.triggerDayFlash();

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
        this.clearSavedGame();
        return { outcome: "lost", reason: st.lastCritReason + " for 2 consecutive days." };
      }

      // Highlight resolved problems or new events
      var note = "";
      if (prevPoll > 25 && st.pollution <= 20) {
        note = "Air cleared! Pollution is healthy again.";
      } else if (prevWaste >= 55 && st.waste < 45) {
        note = "Waste backlog cleared!";
      } else if (eventChanged) {
        note = st.activeEvent.icon + " " + st.activeEvent.name + "!";
      }

      var parts = [
        "Day " + st.day + ":",
        "Food " + (bd.net.food >= 0 ? "+" : "") + bd.net.food,
        "Water " + (bd.net.water >= 0 ? "+" : "") + bd.net.water,
        "Energy " + (bd.net.energy >= 0 ? "+" : "") + bd.net.energy
      ];
      if (popGrew > 0) parts.push("+" + popGrew + " Villager(s)");
      if (note) parts.push(note);
      if (critIssues.length > 0) parts.push("URGENT: " + critIssues[0] + "!");
      st.lastLog = parts.join(" • ");

      if (this._checkVictory()) {
        this.clearSavedGame();
        return { outcome: "won" };
      }

      this.saveGame();
      return { outcome: "continue", breakdown: bd, eventChanged: eventChanged, resolvedNote: note };
    },

    getEcoScore: function () {
      var st = this.state;
      if (!st) return 0;
      return Math.round(
        (st.nature * 0.25) +
        (st.biodiversity * 0.25) +
        (st.happiness * 0.2) +
        ((100 - st.pollution) * 0.15) +
        ((100 - st.waste) * 0.15)
      );
    },

    getEcosystemOverview: function () {
      var st = this.state;
      if (!st) return [];
      var bd = this.getDailyBreakdown();
      var pol = st.policies || {};

      var waterPct = Math.round((st.water / Math.max(1, st.waterCap)) * 100);
      var energyPct = Math.round((st.energy / Math.max(1, st.batteryCap)) * 100);
      var foodPct = Math.min(100, Math.round((st.food / Math.max(20, st.villagers * 3)) * 100));

      return [
        {
          id: "water",
          icon: "💧",
          label: "Water Health",
          valueText: st.water + "/" + st.waterCap + " (" + (bd.net.water >= 0 ? "+" : "") + bd.net.water + "/d)",
          pct: waterPct,
          status: st.water <= 12 ? "crit" : (bd.net.water < 0 || st.water <= 24 ? "warn" : "good"),
          explanation:
            (pol.rainwater ? "Rainwater Harvesting active. " : "") +
            (pol.conservation ? "Conservation saves 25% water. " : "") +
            (bd.net.water >= 0 ? "Wells & rainfall keep water storage replenished." : "Farms & villagers use more water than wells supply — add a Well or Conservation.")
        },
        {
          id: "energy",
          icon: "⚡",
          label: "Renewable Energy",
          valueText: st.energy + "/" + st.batteryCap + " (" + (bd.net.energy >= 0 ? "+" : "") + bd.net.energy + "/d)",
          pct: energyPct,
          status: st.energy === 0 ? "crit" : (bd.net.energy < 0 || st.energy <= 8 ? "warn" : "good"),
          explanation:
            (st.activeEvent && st.activeEvent.solarMult !== 1 ? "Weather affects Solar (" + Math.round(st.activeEvent.solarMult * 100) + "%). " : "") +
            (bd.net.energy >= 0 ? "Solar & Wind meet village demand with surplus stored in batteries." : "Demand exceeds clean generation — build Solar Panels or Wind Turbines.")
        },
        {
          id: "food",
          icon: "🌾",
          label: "Food Availability",
          valueText: st.food + " (" + (bd.net.food >= 0 ? "+" : "") + bd.net.food + "/d)",
          pct: foodPct,
          status: st.food === 0 ? "crit" : (bd.net.food < 0 || st.food <= 14 ? "warn" : "good"),
          explanation:
            bd.net.food >= 0
              ? "Farms feed all " + st.villagers + " villagers with surplus food for growth."
              : "Population consumes more than farms grow — plant Garden Veggies, apply Compost, or build a Farm."
        },
        {
          id: "waste",
          icon: "🗑",
          label: "Waste Management",
          valueText: st.waste + "/100 (" + st.compost + " Compost)",
          pct: 100 - st.waste,
          status: st.waste >= 70 ? "crit" : (st.waste >= 45 ? "warn" : "good"),
          explanation:
            bd.waste.net <= 0
              ? "Recycling & Composting keep streets clean and turn waste into farm Compost."
              : "Waste is accumulating (" + (bd.waste.net >= 0 ? "+" : "") + bd.waste.net + "/d) and adds pollution above 55 — build a Recycling Hub or enable Compost Collective."
        },
        {
          id: "pollution",
          icon: "💨",
          label: "Air & Pollution",
          valueText: st.pollution + "/100 (" + (bd.net.pollution >= 0 ? "+" : "") + bd.net.pollution + "/d)",
          pct: 100 - st.pollution,
          status: st.pollution >= 70 ? "crit" : (st.pollution >= 35 ? "warn" : "good"),
          explanation:
            bd.net.pollution <= 0
              ? "Trees & Recycling actively scrub emissions and keep the air crisp."
              : "Houses & waste buildup add smog — plant Trees or build a Recycling Hub."
        },
        {
          id: "biodiversity",
          icon: "🦋",
          label: "Biodiversity & Wildlife",
          valueText: st.biodiversity + "/100",
          pct: st.biodiversity,
          status: st.biodiversity < 40 ? "crit" : (st.biodiversity < 65 ? "warn" : "good"),
          explanation:
            st.biodiversity >= 70
              ? "Rich forests, ponds, flowers & Berry Orchards sustain thriving birds, ducks, and bunnies."
              : "Plant Sapling Trees or Berry Orchards and keep pollution low to welcome more wildlife."
        },
        {
          id: "nature",
          icon: "🌿",
          label: "Nature Score",
          valueText: st.nature + "/100 (" + (bd.net.nature >= 0 ? "+" : "") + bd.net.nature + "/d)",
          pct: st.nature,
          status: st.nature <= 35 ? "crit" : (st.nature < 60 ? "warn" : "good"),
          explanation:
            st.pollution > 35
              ? "High pollution is harming soil and foliage (-2 Nature/day)."
              : "Healthy forests, clean air, and composting nurture the valley."
        },
        {
          id: "happiness",
          icon: "😊",
          label: "Villager Happiness",
          valueText: st.happiness + "/100",
          pct: st.happiness,
          status: st.happiness <= 35 ? "crit" : (st.happiness < 65 ? "warn" : "good"),
          explanation:
            st.happiness >= 70
              ? "Well-fed villagers enjoy green scenery, clean air, and thriving wildlife."
              : "Low essentials, high pollution, or waste buildup reduce villager morale."
        }
      ];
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
      this.clearSavedGame();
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
      if (st.waste >= 65) warns.push("High Waste");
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
      if (bd.net.food >= 0 && bd.net.water >= 0 && bd.net.energy >= 0 && st.pollution <= 25 && st.waste <= 35) {
        return {
          level: "healthy",
          text: "Ecosystem balanced (" + this.getEcoScore() + "% Eco Score) and thriving!"
        };
      }
      return {
        level: "healthy",
        text: "Village steady (" + this.getEcoScore() + "% Eco Score). Open Ecosystem panel for insights."
      };
    }
  };
})(window);
