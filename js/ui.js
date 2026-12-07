/* =========================================================
   ECO VILLAGE — DOM UI Controller
   ========================================================= */
(function (global) {
  "use strict";

  var Eco = (global.EcoVillage = global.EcoVillage || {});

  function $(id) {
    return document.getElementById(id);
  }

  Eco.UI = {
    els: {},
    buildButtons: {},

    init: function () {
      this.els = {
        screenLoading: $("screen-loading"),
        screenMenu: $("screen-menu"),
        screenLevels: $("screen-levels"),
        screenGuide: $("screen-guide"),
        screenGame: $("screen-game"),
        screenPause: $("screen-pause"),
        screenWin: $("screen-win"),
        screenGameOver: $("screen-gameover"),
        screenConfirm: $("screen-confirm"),
        screenEcosystem: $("screen-ecosystem"),

        btnContinueGame: $("btn-continue-game"),
        confirmTitle: $("confirm-title"),
        confirmDesc: $("confirm-desc"),

        levelCards: $("level-cards-container"),
        buildingMenu: $("building-menu"),
        objectivesList: $("objectives-list"),
        objSummaryBadge: $("obj-summary-badge"),
        inspectorBody: $("inspector-body"),
        btnDemolishSelected: $("btn-demolish-selected"),
        btnToolDemolish: $("btn-tool-demolish"),

        hudLevelBadge: $("hud-level-badge"),
        hudLevelName: $("hud-level-name"),
        hudDayCounter: $("hud-day-counter"),

        valFood: $("val-food"),
        deltaFood: $("delta-food"),
        valWater: $("val-water"),
        deltaWater: $("delta-water"),
        valEnergy: $("val-energy"),
        deltaEnergy: $("delta-energy"),
        valNature: $("val-nature"),
        deltaNature: $("delta-nature"),
        meterNature: $("meter-nature"),
        valHappiness: $("val-happiness"),
        deltaHappiness: $("delta-happiness"),
        meterHappiness: $("meter-happiness"),
        valPollution: $("val-pollution"),
        deltaPollution: $("delta-pollution"),
        meterPollution: $("meter-pollution"),
        valWaste: $("val-waste"),
        deltaWaste: $("delta-waste"),
        meterWaste: $("meter-waste"),
        valBiodiversity: $("val-biodiversity"),
        meterBiodiversity: $("meter-biodiversity"),
        valVillagers: $("val-villagers"),
        valCapacity: $("val-capacity"),
        meterVillagers: $("meter-villagers"),
        housingFullBadge: $("housing-full-badge"),
        hudEcoScore: $("hud-eco-score"),

        statusBanner: $("status-banner"),
        statusBannerText: $("status-banner-text"),
        eventPill: $("event-pill"),
        eventPillText: $("event-pill-text"),
        eventToast: $("event-toast"),
        activeToolName: $("active-tool-name"),
        btnClearTool: $("btn-clear-tool"),
        dailyLog: $("daily-log"),
        hoverTooltip: $("hover-tooltip"),

        ecoModalScore: $("eco-modal-score"),
        ecoCompostCount: $("eco-compost-count"),
        ecoEventBanner: $("eco-event-banner"),
        ecoOverviewGrid: $("eco-overview-grid"),
        ecoPoliciesGrid: $("eco-policies-grid"),

        winTitle: $("win-title"),
        winDesc: $("win-desc"),
        winStats: $("win-stats"),
        btnNextLevel: $("btn-next-level"),

        gameOverReason: $("gameover-reason"),
        gameOverStats: $("gameover-stats"),

        btnMenuSound: $("btn-menu-sound"),
        btnGameSound: $("btn-game-sound"),
        menuVolumeSlider: $("menu-volume-slider"),
        gameVolumeSlider: $("game-volume-slider")
      };

      this.renderBuildingMenu();
    },

    showOverlay: function (name) {
      var overlays = ["screenLoading", "screenMenu", "screenLevels", "screenGuide", "screenPause", "screenWin", "screenGameOver", "screenConfirm", "screenEcosystem"];
      for (var i = 0; i < overlays.length; i++) {
        if (this.els[overlays[i]]) {
          this.els[overlays[i]].classList.remove("active");
        }
      }

      if (name === "loading") {
        this.els.screenGame.classList.add("hidden");
        if (this.els.screenLoading) this.els.screenLoading.classList.add("active");
      } else if (name === "menu") {
        this.updateMenuContinue();
        this.els.screenGame.classList.add("hidden");
        this.els.screenMenu.classList.add("active");
      } else if (name === "levels") {
        this.renderLevelSelect();
        this.els.screenLevels.classList.add("active");
      } else if (name === "guide") {
        this.els.screenGuide.classList.add("active");
      } else if (name === "game") {
        this.els.screenGame.classList.remove("hidden");
      } else if (name === "pause") {
        this.els.screenGame.classList.remove("hidden");
        this.els.screenPause.classList.add("active");
      } else if (name === "win") {
        this.els.screenGame.classList.remove("hidden");
        this.els.screenWin.classList.add("active");
      } else if (name === "gameover") {
        this.els.screenGame.classList.remove("hidden");
        this.els.screenGameOver.classList.add("active");
      } else if (name === "confirm") {
        this.els.screenGame.classList.remove("hidden");
        this.els.screenConfirm.classList.add("active");
      } else if (name === "ecosystem") {
        this.els.screenGame.classList.remove("hidden");
        this.renderEcosystemModal();
        this.els.screenEcosystem.classList.add("active");
      }
    },

    updateMenuContinue: function () {
      if (!this.els.btnContinueGame) return;
      this.els.btnContinueGame.classList.toggle("hidden", !Eco.Simulation.hasSavedGame());
    },

    showEventToast: function (msg) {
      if (!this.els.eventToast || !msg) return;
      this.els.eventToast.textContent = msg;
      this.els.eventToast.classList.remove("hidden");
      clearTimeout(this._toastTimer);
      var self = this;
      this._toastTimer = setTimeout(function () {
        self.els.eventToast.classList.add("hidden");
      }, 3400);
    },

    showConfirmDemolish: function (buildingName) {
      this.els.confirmTitle.textContent = "Demolish " + buildingName + "?";
      this.els.confirmDesc.textContent =
        "This " + buildingName + " is an original starter building. Demolishing it refunds 50% of its build cost" +
        (buildingName === "Cottage House" ? " and lowers housing capacity." : ".");
      this.showOverlay("confirm");
    },

    updateSoundButtons: function (enabled, volume01) {
      var activeSound = enabled && (volume01 === undefined || volume01 > 0);
      this.els.btnMenuSound.textContent = activeSound ? "🔊 Sound: ON" : "🔇 Sound: OFF";
      this.els.btnGameSound.textContent = activeSound ? "🔊" : "🔇";
      if (volume01 !== undefined) {
        var pct = Math.round(volume01 * 100);
        if (this.els.menuVolumeSlider) this.els.menuVolumeSlider.value = pct;
        if (this.els.gameVolumeSlider) this.els.gameVolumeSlider.value = pct;
      }
    },

    renderLevelSelect: function () {
      var container = this.els.levelCards;
      container.innerHTML = "";
      var completed = Eco.Simulation.completedLevels || {};

      for (var i = 0; i < Eco.LEVELS.length; i++) {
        var lvl = Eco.LEVELS[i];
        var card = document.createElement("div");
        card.className = "level-card";

        var goalsHtml = "";
        for (var j = 0; j < lvl.objectives.length; j++) {
          goalsHtml += "<li>" + lvl.objectives[j].label + "</li>";
        }

        var doneBadge = completed[lvl.id]
          ? '<span class="level-status-pill">★ Completed</span>'
          : '<span class="level-status-pill" style="color:#8d6751;">Ready to Play</span>';

        card.innerHTML =
          '<div class="level-card-top">' +
            '<span class="level-num-tag">LEVEL ' + lvl.id + "</span>" +
            '<span class="level-diff-tag">' + lvl.difficulty + "</span>" +
          "</div>" +
          "<h3>" + lvl.name + "</h3>" +
          "<p>" + lvl.subtitle + "</p>" +
          '<ul class="level-goal-preview">' + goalsHtml + "</ul>" +
          '<div class="level-card-top">' +
            doneBadge +
            '<button class="pixel-btn pixel-btn-primary pixel-btn-sm" data-play-level="' + lvl.id + '" type="button">Play Level</button>' +
          "</div>";

        container.appendChild(card);
      }
    },

    renderBuildingMenu: function () {
      var grid = this.els.buildingMenu;
      grid.innerHTML = "";
      this.buildButtons = {};

      for (var i = 0; i < Eco.BUILDING_ORDER.length; i++) {
        var id = Eco.BUILDING_ORDER[i];
        var b = Eco.BUILDINGS[id];

        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "build-btn";
        btn.dataset.building = id;
        btn.title = b.desc;

        var costParts = [];
        if (b.cost.food) costParts.push("🌾" + b.cost.food);
        if (b.cost.water) costParts.push("💧" + b.cost.water);
        if (b.cost.energy) costParts.push("⚡" + b.cost.energy);

        btn.innerHTML =
          '<div class="build-btn-head">' +
            '<canvas width="32" height="32"></canvas>' +
            "<div>" +
              '<div class="build-name">' + b.shortName + "</div>" +
              '<div class="build-key">Key [' + b.hotkey + "]</div>" +
            "</div>" +
          "</div>" +
          '<div class="build-cost">Cost: ' + costParts.join(" ") + "</div>" +
          '<div class="build-effect">' + b.effectSummary + "</div>";

        var iconCanvas = btn.querySelector("canvas");
        Eco.Renderer.drawBuildingIcon(iconCanvas, id);

        grid.appendChild(btn);
        this.buildButtons[id] = btn;
      }

      // 8th symmetrical slot: Inspect Tile tool
      var inspBtn = document.createElement("button");
      inspBtn.type = "button";
      inspBtn.className = "build-btn build-btn-inspect";
      inspBtn.dataset.tool = "inspect";
      inspBtn.title = "Inspect any tile, crop, or adjacency bonus (Esc)";
      inspBtn.innerHTML =
        '<div class="build-btn-head">' +
          '<span class="build-inspect-icon" aria-hidden="true">🔍</span>' +
          "<div>" +
            '<div class="build-name">Inspect</div>' +
            '<div class="build-key">Key [Esc]</div>' +
          "</div>" +
        "</div>" +
        '<div class="build-cost">Free Tool</div>' +
        '<div class="build-effect">View tile info &amp; crops</div>';
      grid.appendChild(inspBtn);
      this.inspectButton = inspBtn;
    },

    refreshAll: function (activeTool, selectedTile) {
      var st = Eco.Simulation.state;
      var cfg = Eco.Simulation.levelCfg;
      if (!st || !cfg) return;

      this.els.hudLevelBadge.textContent = "LVL " + cfg.id;
      this.els.hudLevelName.textContent = cfg.name;
      this.els.hudDayCounter.textContent = "Day " + st.day;

      var bd = Eco.Simulation.getDailyBreakdown();

      this._setResource("food", st.food, bd.net.food, st.food <= 12, st.food === 0);
      this._setResource("water", st.water, bd.net.water, st.water <= 12, st.water === 0);
      this._setResource("energy", st.energy, bd.net.energy, st.energy <= 6, st.energy === 0);

      this.els.valNature.textContent = st.nature;
      this._setMeter(this.els.meterNature, st.nature, 100);
      this._setPillState("nature", st.nature <= 35, st.nature <= 15);
      this.els.deltaNature.textContent = (bd.net.nature >= 0 ? "+" : "") + bd.net.nature + "/d";
      this.els.deltaNature.className = bd.net.nature >= 0 ? "pos" : "neg";

      this.els.valHappiness.textContent = st.happiness;
      this._setMeter(this.els.meterHappiness, st.happiness, 100);
      this._setPillState("happiness", st.happiness <= 40, st.happiness <= 15);

      this.els.valPollution.textContent = st.pollution;
      this._setMeter(this.els.meterPollution, st.pollution, 100);
      this._setPillState("pollution", st.pollution >= 65, st.pollution >= 90);
      this.els.deltaPollution.textContent = (bd.net.pollution >= 0 ? "+" : "") + bd.net.pollution + "/d";
      this.els.deltaPollution.className = bd.net.pollution <= 0 ? "pos" : "neg";

      this.els.valWaste.textContent = st.waste;
      this._setMeter(this.els.meterWaste, st.waste, 100);
      this._setPillState("waste", st.waste >= 50, st.waste >= 80);
      this.els.deltaWaste.textContent = (bd.waste.net >= 0 ? "+" : "") + bd.waste.net + "/d";
      this.els.deltaWaste.className = bd.waste.net <= 0 ? "pos" : "neg";

      this.els.valBiodiversity.textContent = st.biodiversity;
      this._setMeter(this.els.meterBiodiversity, st.biodiversity, 100);
      this._setPillState("biodiversity", st.biodiversity < 45, st.biodiversity < 25);

      var ecoScoreVal = Eco.Simulation.getEcoScore();
      this.els.hudEcoScore.textContent = ecoScoreVal + "%";
      var ecoBtn = $("btn-ecosystem");
      if (ecoBtn) ecoBtn.title = "Ecosystem Overview & Policies (" + ecoScoreVal + "% Health) — Press E";

      var season = Eco.SEASONS[st.seasonIndex || 0];
      var ev = st.activeEvent || Eco.EVENTS.gentle_breeze;
      this.els.eventPillText.textContent = season.icon + " " + season.name + " • " + ev.icon + " " + ev.name;
      this.els.eventPill.title = ev.desc;

      this.els.valVillagers.textContent = st.villagers;
      this.els.valCapacity.textContent = "/" + st.capacity;
      this._setMeter(this.els.meterVillagers, st.villagers, st.capacity);
      var housingFull = st.villagers >= st.capacity;
      this.els.housingFullBadge.classList.toggle("hidden", !housingFull);
      this._setPillState("villagers", housingFull, false);

      // Health / Warning Banner
      var health = Eco.Simulation.getHealthStatus();
      this.els.statusBanner.className = "status-banner status-" + health.level;
      this.els.statusBannerText.textContent = health.text;

      // Daily log
      this.els.dailyLog.textContent = st.lastLog;

      // Active tool indicator & build affordability
      this.updateToolUI(activeTool);
      this.updateBuildAffordability();
      this.renderObjectives();
      this.renderInspector(selectedTile);
      if (this.els.screenEcosystem.classList.contains("active")) {
        this.renderEcosystemModal();
      }
    },

    renderEcosystemModal: function () {
      var st = Eco.Simulation.state;
      if (!st) return;
      var score = Eco.Simulation.getEcoScore();
      this.els.ecoModalScore.textContent = score + "% Eco Health";
      this.els.ecoCompostCount.textContent = st.compost;

      var season = Eco.SEASONS[st.seasonIndex || 0];
      var ev = st.activeEvent || Eco.EVENTS.gentle_breeze;
      this.els.ecoEventBanner.innerHTML =
        "<strong>" + season.icon + " " + season.name + " • " + ev.icon + " " + ev.name + ":</strong> " + ev.desc;

      var items = Eco.Simulation.getEcosystemOverview();
      var html = "";
      for (var i = 0; i < items.length; i++) {
        var it = items[i];
        html +=
          '<div class="eco-card status-' + it.status + '">' +
            '<div class="eco-card-top">' +
              "<span>" + it.icon + " " + it.label + "</span>" +
              '<span class="eco-card-val">' + it.valueText + "</span>" +
            "</div>" +
            '<div class="eco-card-bar"><div class="eco-card-bar-fill" style="width:' + Math.max(0, Math.min(100, it.pct)) + '%"></div></div>' +
            '<p class="eco-card-desc">' + it.explanation + "</p>" +
          "</div>";
      }
      this.els.ecoOverviewGrid.innerHTML = html;

      var polHtml = "";
      for (var p = 0; p < Eco.POLICY_ORDER.length; p++) {
        var pId = Eco.POLICY_ORDER[p];
        var pol = Eco.POLICIES[pId];
        var isOn = Boolean(st.policies[pId]);
        var unlocked = Boolean(st.unlockedPolicies[pId]);
        var costParts = [];
        if (pol.cost.food) costParts.push("🌾" + pol.cost.food);
        if (pol.cost.water) costParts.push("💧" + pol.cost.water);
        if (pol.cost.energy) costParts.push("⚡" + pol.cost.energy);
        var costText = unlocked ? "Unlocked" : "Setup: " + costParts.join(" ");

        polHtml +=
          '<div class="policy-card' + (isOn ? " active" : "") + '">' +
            '<div class="policy-card-head">' +
              "<span>" + pol.icon + " " + pol.name + "</span>" +
              '<button class="pixel-btn pixel-btn-xs ' + (isOn ? "pixel-btn-primary" : "pixel-btn-cream") + '" data-toggle-policy="' + pId + '" type="button">' +
                (isOn ? "ON" : "Enable") +
              "</button>" +
            "</div>" +
            "<p>" + pol.desc + "</p>" +
            '<div class="policy-card-foot">' +
              "<span>" + costText + "</span>" +
              "<span>" + (pol.dailyEnergy ? pol.dailyEnergy + " ⚡/d" : "0 upkeep") + "</span>" +
            "</div>" +
          "</div>";
      }
      this.els.ecoPoliciesGrid.innerHTML = polHtml;
    },

    _setResource: function (key, value, delta, warn, crit) {
      var capKey = key.charAt(0).toUpperCase() + key.slice(1);
      this.els["val" + capKey].textContent = value;
      var dEl = this.els["delta" + capKey];
      dEl.textContent = (delta >= 0 ? "+" : "") + delta + "/d";
      dEl.className = delta >= 0 ? "pos" : "neg";
      this._setPillState(key, warn, crit);
    },

    _setMeter: function (meter, value, max) {
      if (!meter) return;
      var cap = Math.max(0, Number(max) || 0);
      var current = Math.max(0, Number(value) || 0);
      var pct = cap > 0 ? Math.min(100, (current / cap) * 100) : 0;
      meter.style.width = pct + "%";
      var track = meter.parentNode;
      track.setAttribute("aria-valuemax", cap);
      track.setAttribute("aria-valuenow", current);
    },

    _setPillState: function (resKey, warn, crit) {
      var pill = document.querySelector('.res-pill[data-res="' + resKey + '"]');
      if (!pill) return;
      pill.classList.remove("state-warn", "state-crit");
      if (crit) pill.classList.add("state-crit");
      else if (warn) pill.classList.add("state-warn");
    },

    updateToolUI: function (activeTool) {
      for (var id in this.buildButtons) {
        if (this.buildButtons.hasOwnProperty(id)) {
          this.buildButtons[id].classList.toggle("selected", activeTool === id);
        }
      }
      if (this.inspectButton) {
        this.inspectButton.classList.toggle("selected", !activeTool || activeTool === "inspect");
      }
      this.els.btnToolDemolish.classList.toggle("btn-active-demolish", activeTool === "demolish");

      if (activeTool && Eco.BUILDINGS[activeTool]) {
        this.els.activeToolName.textContent = "Build " + Eco.BUILDINGS[activeTool].shortName;
        this.els.btnClearTool.classList.remove("hidden");
      } else if (activeTool === "demolish") {
        this.els.activeToolName.textContent = "Demolish";
        this.els.btnClearTool.classList.remove("hidden");
      } else {
        this.els.activeToolName.textContent = "Inspect Tile";
        this.els.btnClearTool.classList.add("hidden");
      }
    },

    updateBuildAffordability: function () {
      for (var id in this.buildButtons) {
        if (this.buildButtons.hasOwnProperty(id)) {
          var can = Eco.Simulation.canAfford(Eco.BUILDINGS[id].cost);
          this.buildButtons[id].classList.toggle("unaffordable", !can);
        }
      }
    },

    renderObjectives: function () {
      var objs = Eco.Simulation.evaluateObjectives();
      var list = this.els.objectivesList;
      list.innerHTML = "";
      var doneCount = 0;

      for (var i = 0; i < objs.length; i++) {
        var o = objs[i];
        if (o.done) doneCount++;
        var pct = Math.max(0, Math.min(100, Math.round((o.current / Math.max(1, o.target)) * 100)));

        var li = document.createElement("li");
        li.className = "obj-item" + (o.done ? " done" : "");
        li.innerHTML =
          '<div class="obj-top">' +
            "<span>" + (o.done ? "✅ " : "⬜ ") + o.label + "</span>" +
            "<span>" + o.current + "/" + o.target + "</span>" +
          "</div>" +
          '<div class="obj-progress-track">' +
            '<div class="obj-progress-fill" style="width:' + pct + '%"></div>' +
          "</div>";
        list.appendChild(li);
      }
      this.els.objSummaryBadge.textContent = doneCount + "/" + objs.length;
    },

    renderInspector: function (selectedTile) {
      var body = this.els.inspectorBody;
      var demBtn = this.els.btnDemolishSelected;

      if (!selectedTile) {
        demBtn.classList.add("hidden");
        body.innerHTML =
          '<p class="inspector-placeholder">' +
          "Click any map tile to inspect terrain, adjacency bonuses, or building output." +
          "</p>";
        return;
      }

      var tile = Eco.Map.getTile(selectedTile.col, selectedTile.row);
      if (!tile) return;

      if (tile.building) {
        var b = Eco.BUILDINGS[tile.building.type];
        var adj = Eco.Map.getAdjacencyBonus(tile.col, tile.row, tile.building.type);
        demBtn.classList.remove("hidden");

        var tagsHtml = '<span class="insp-tag">' + b.effectSummary + "</span>";
        if (tile.building.starter) {
          tagsHtml += '<span class="insp-tag">Starter Building</span>';
        }
        for (var i = 0; i < adj.labels.length; i++) {
          tagsHtml += '<span class="insp-tag bonus">★ ' + adj.labels[i] + "</span>";
        }

        var farmHtml = "";
        if (b.id === "farm") {
          var crop = Eco.CROPS[tile.building.cropType || "wheat"];
          var stages = ["Sprouting", "Growing", "Harvest Ready"];
          var stageLabel = stages[tile.building.growthStage || 0];
          var cropBtns = "";
          for (var ci = 0; ci < Eco.CROP_ORDER.length; ci++) {
            var cid = Eco.CROP_ORDER[ci];
            var cObj = Eco.CROPS[cid];
            cropBtns +=
              '<button class="crop-btn' + (crop.id === cid ? " active" : "") + '" data-set-crop="' + cid + '" type="button" title="' + cObj.name + ": " + cObj.desc + '">' +
              cObj.icon + " " + cObj.name.split(" ")[1] +
              "</button>";
          }
          var compText = tile.building.compostDays > 0
            ? "Composted (" + tile.building.compostDays + "d left)"
            : "♻ Compost (+4 Food, cost 2)";
          farmHtml =
            '<div class="insp-farm-controls">' +
              '<div class="insp-sub">Stage: <strong>' + stageLabel + "</strong> • Crop: <strong>" + crop.name + "</strong></div>" +
              '<div class="insp-crop-row">' + cropBtns + "</div>" +
              '<button class="compost-btn" data-compost-farm="1" type="button"' +
                (tile.building.compostDays >= 3 || Eco.Simulation.state.compost < 2 ? " disabled" : "") +
              ">" + compText + "</button>" +
            "</div>";
        }

        body.innerHTML =
          '<div class="insp-header">' +
            '<div class="insp-icon-box"><canvas id="insp-canvas" width="32" height="32"></canvas></div>' +
            "<div>" +
              '<div class="insp-title">' + b.name + "</div>" +
              '<div class="insp-sub">Tile (' + (tile.col + 1) + ", " + (tile.row + 1) + ") • Built Day " + tile.builtDay + "</div>" +
            "</div>" +
          "</div>" +
          "<div>" + b.desc + "</div>" +
          '<div class="insp-tags">' + tagsHtml + "</div>" +
          farmHtml;

        Eco.Renderer.drawBuildingIcon($("insp-canvas"), b.id);
      } else {
        demBtn.classList.add("hidden");
        var tInfo = Eco.TERRAIN_INFO[tile.terrain];
        body.innerHTML =
          '<div class="insp-header">' +
            '<div class="insp-icon-box"><canvas id="insp-canvas" width="32" height="32"></canvas></div>' +
            "<div>" +
              '<div class="insp-title">' + tInfo.name + "</div>" +
              '<div class="insp-sub">Tile (' + (tile.col + 1) + ", " + (tile.row + 1) + ") • " + (tInfo.buildable ? "Buildable" : "Protected") + "</div>" +
            "</div>" +
          "</div>" +
          "<div>" + tInfo.desc + "</div>";

        Eco.Renderer.drawTerrainIcon($("insp-canvas"), tile.terrain);
      }
    },

    updateHoverTooltip: function (hoverTile, clientX, clientY, wrapperRect, activeTool) {
      var tt = this.els.hoverTooltip;
      if (!hoverTile || !Eco.Map.inBounds(hoverTile.col, hoverTile.row)) {
        tt.classList.add("hidden");
        return;
      }

      var tile = Eco.Map.getTile(hoverTile.col, hoverTile.row);
      var html = "";

      if (activeTool && Eco.BUILDINGS[activeTool]) {
        var b = Eco.BUILDINGS[activeTool];
        var canBuild = Eco.Map.canBuildAt(tile.col, tile.row);
        var affordable = Eco.Simulation.canAfford(b.cost);
        html = "<strong>" + b.name + "</strong><br/>";
        if (!canBuild) {
          html += '<span class="tt-bad">Cannot build on ' + Eco.TERRAIN_INFO[tile.terrain].name + (tile.building ? " (Occupied)" : "") + "</span>";
        } else if (!affordable) {
          html += '<span class="tt-bad">Insufficient resources</span>';
        } else {
          var adj = Eco.Map.getAdjacencyBonus(tile.col, tile.row, activeTool);
          html += "Click to build (" + b.effectSummary + ")";
          if (adj.labels.length > 0) {
            html += '<br/><span class="tt-bonus">★ ' + adj.labels.join(", ") + "</span>";
          }
        }
      } else if (activeTool === "demolish") {
        if (tile.building) {
          html = "<strong>Demolish " + Eco.BUILDINGS[tile.building.type].shortName + "</strong><br/>Click to remove &amp; refund 50%";
        } else {
          html = "No building here";
        }
      } else {
        if (tile.building) {
          var bt = Eco.BUILDINGS[tile.building.type];
          html = "<strong>" + bt.name + "</strong><br/>" + bt.effectSummary;
        } else {
          html = "<strong>" + Eco.TERRAIN_INFO[tile.terrain].name + "</strong>";
        }
      }

      tt.innerHTML = html;
      tt.classList.remove("hidden");

      var left = clientX - wrapperRect.left + 14;
      var top = clientY - wrapperRect.top + 14;
      if (left + 210 > wrapperRect.width) left = Math.max(8, left - 220);
      if (top + 75 > wrapperRect.height) top = Math.max(8, top - 80);

      tt.style.left = left + "px";
      tt.style.top = top + "px";
    },

    showVictory: function () {
      var st = Eco.Simulation.state;
      var cfg = Eco.Simulation.levelCfg;
      this.els.winTitle.textContent = "Level " + cfg.id + " Complete!";
      this.els.winDesc.textContent =
        cfg.id === Eco.LEVELS.length
          ? "Incredible! You transformed Eco Paradise into a beacon of sustainability!"
          : "Wonderful stewardship! " + cfg.name + " is thriving in balance with nature.";

      this.els.winStats.innerHTML =
        '<div class="stat-chip">Days Taken<strong>' + st.day + "</strong></div>" +
        '<div class="stat-chip">Villagers<strong>' + st.villagers + "</strong></div>" +
        '<div class="stat-chip">Nature Score<strong>' + st.nature + "/100</strong></div>" +
        '<div class="stat-chip">Pollution<strong>' + st.pollution + "/100</strong></div>";

      var hasNext = cfg.id < Eco.LEVELS.length;
      this.els.btnNextLevel.classList.toggle("hidden", !hasNext);
      this.showOverlay("win");
    },

    showGameOver: function (reason) {
      var st = Eco.Simulation.state;
      this.els.gameOverReason.textContent = reason || "Essential village resources remained critically depleted.";
      this.els.gameOverStats.innerHTML =
        '<div class="stat-chip">Days Survived<strong>' + st.day + "</strong></div>" +
        '<div class="stat-chip">Villagers<strong>' + st.villagers + "</strong></div>" +
        '<div class="stat-chip">Food / Water<strong>' + st.food + " / " + st.water + "</strong></div>" +
        '<div class="stat-chip">Pollution<strong>' + st.pollution + "/100</strong></div>";
      this.showOverlay("gameover");
    }
  };
})(window);
