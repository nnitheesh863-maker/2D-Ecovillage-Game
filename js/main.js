/* =========================================================
   ECO VILLAGE — Main Entry Point, Loop & Input Controller
   ========================================================= */
(function (global) {
  "use strict";

  var Eco = (global.EcoVillage = global.EcoVillage || {});

  function $(id) {
    return document.getElementById(id);
  }

  var App = {
    canvas: null,
    wrapper: null,
    loadingCanvas: null,
    menuBgCanvas: null,
    menuEmblemCanvas: null,
    activeTool: "inspect", // "inspect" | "demolish" | buildingId
    hoverTile: null,
    selectedTile: null,
    currentScreen: "loading",
    loadingProgress: 0,
    loadingStartTime: 0,
    loadingFinished: false,
    guideReturnScreen: "menu",
    levelsReturnScreen: "menu",
    pendingDemolish: null,
    lastFrameTime: 0,

    init: function () {
      Eco.Simulation.loadProgress();
      Eco.Renderer.init();
      Eco.UI.init();

      this.canvas = $("village-canvas");
      this.wrapper = $("canvas-wrapper");
      this.loadingCanvas = $("loading-canvas");
      this.menuBgCanvas = $("menu-bg-canvas");
      this.menuEmblemCanvas = $("menu-emblem-canvas");

      this.canvas.width = Eco.GRID_COLS * Eco.TILE_PX + Eco.WORLD_MARGIN * 2;
      this.canvas.height = Eco.GRID_ROWS * Eco.TILE_PX + Eco.WORLD_MARGIN * 2;

      this._bindEvents();
      Eco.UI.updateSoundButtons(Eco.Audio.enabled, Eco.Audio.volume);
      this._startLoadingSequence();

      this.lastFrameTime = performance.now();
      requestAnimationFrame(this._loop.bind(this));
    },

    _startLoadingSequence: function () {
      this.loadingProgress = 0;
      this.loadingFinished = false;
      this.loadingStartTime = performance.now();
      this._showScreen("loading");
      var tips = Eco.LOADING_TIPS || [
        "Tip: Place Farms next to the River or Wells for +3 bonus Food!"
      ];
      var tipEl = $("loading-tip");
      if (tipEl) {
        tipEl.textContent = tips[Math.floor(Math.random() * tips.length)];
      }
    },

    _finishLoading: function () {
      if (this.loadingFinished) return;
      this.loadingFinished = true;
      this.loadingProgress = 1;
      var fill = $("loading-progress-fill");
      var pctEl = $("loading-pct");
      var statusEl = $("loading-status");
      if (fill) fill.style.width = "100%";
      if (pctEl) pctEl.textContent = "100%";
      if (statusEl) statusEl.textContent = "Your Eco Village is ready!";
      var self = this;
      setTimeout(function () {
        if (self.currentScreen === "loading") {
          self._showScreen("menu");
        }
      }, 220);
    },

    fitCanvasToWrapper: function () {
      if (!this.wrapper || !this.canvas) return;
      var style = global.getComputedStyle ? global.getComputedStyle(this.wrapper) : null;
      var padX = style ? (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0) : 12;
      var padY = style ? (parseFloat(style.paddingTop) || 0) + (parseFloat(style.paddingBottom) || 0) : 12;
      var availW = Math.max(120, this.wrapper.clientWidth - padX);
      var availH = Math.max(120, this.wrapper.clientHeight - padY);
      var size = Math.floor(Math.min(availW, availH));
      if (size > 0) {
        this.canvas.style.width = size + "px";
        this.canvas.style.height = size + "px";
      }
    },

    _showScreen: function (screenName) {
      if (screenName !== "game") {
        this.hoverTile = null;
      }
      this.currentScreen = screenName;
      Eco.UI.showOverlay(screenName);
    },

    startLevel: function (levelId) {
      Eco.Simulation.startLevel(levelId);
      this.activeTool = "inspect";
      this.hoverTile = null;
      this.selectedTile = null;
      this.pendingDemolish = null;
      this._showScreen("game");
      Eco.UI.refreshAll(this.activeTool, this.selectedTile);
      var self = this;
      requestAnimationFrame(function () {
        self.fitCanvasToWrapper();
      });
    },

    setTool: function (tool) {
      if (this.activeTool === tool && tool !== "inspect") {
        this.activeTool = "inspect";
      } else {
        this.activeTool = tool;
      }
      Eco.UI.updateToolUI(this.activeTool);
      Eco.Audio.playClick();
    },

    _bindEvents: function () {
      var self = this;

      var skipBtn = $("btn-loading-skip");
      if (skipBtn) {
        skipBtn.addEventListener("click", function () {
          Eco.Audio.unlockAndStart();
          Eco.Audio.playClick();
          self.loadingFinished = true;
          self._showScreen("menu");
        });
      }

      // Main Menu
      $("btn-continue-game").addEventListener("click", function () {
        Eco.Audio.playClick();
        if (Eco.Simulation.loadSavedGame()) {
          self.activeTool = "inspect";
          self.hoverTile = null;
          self.selectedTile = null;
          self.pendingDemolish = null;
          self._showScreen("game");
          Eco.UI.refreshAll(self.activeTool, self.selectedTile);
          requestAnimationFrame(function () {
            self.fitCanvasToWrapper();
          });
        }
      });

      $("btn-start-game").addEventListener("click", function () {
        Eco.Audio.playClick();
        self.startLevel(1);
      });

      $("btn-open-levels").addEventListener("click", function () {
        Eco.Audio.playClick();
        self.levelsReturnScreen = "menu";
        self._showScreen("levels");
      });

      $("btn-open-guide").addEventListener("click", function () {
        Eco.Audio.playClick();
        self.guideReturnScreen = "menu";
        self._showScreen("guide");
      });

      $("btn-levels-back").addEventListener("click", function () {
        Eco.Audio.playClick();
        self._showScreen(self.levelsReturnScreen);
      });

      $("btn-guide-close").addEventListener("click", function () {
        Eco.Audio.playClick();
        if (self.guideReturnScreen === "game" && Eco.Simulation.state) {
          Eco.Simulation.state.status = "playing";
        }
        self._showScreen(self.guideReturnScreen);
      });

      // Level select cards delegation
      $("level-cards-container").addEventListener("click", function (e) {
        var btn = e.target.closest("[data-play-level]");
        if (!btn) return;
        var lvlId = parseInt(btn.getAttribute("data-play-level"), 10);
        Eco.Audio.playClick();
        self.startLevel(lvlId);
      });

      // Sound toggles, volume sliders & autoplay-safe first-gesture ambience unlock
      function unlockAudioOnce() {
        Eco.Audio.unlockAndStart();
      }
      document.addEventListener("pointerdown", unlockAudioOnce, { once: true });
      document.addEventListener("keydown", unlockAudioOnce, { once: true });

      function onToggleSound() {
        var enabled = Eco.Audio.toggle();
        Eco.UI.updateSoundButtons(enabled, Eco.Audio.volume);
      }
      function onVolumeInput(e) {
        Eco.Audio.unlockAndStart();
        var v = parseInt(e.target.value, 10) / 100;
        Eco.Audio.setVolume(v);
        Eco.UI.updateSoundButtons(Eco.Audio.enabled, Eco.Audio.volume);
      }
      $("btn-menu-sound").addEventListener("click", onToggleSound);
      $("btn-game-sound").addEventListener("click", onToggleSound);
      $("menu-volume-slider").addEventListener("input", onVolumeInput);
      $("game-volume-slider").addEventListener("input", onVolumeInput);

      // Responsive square map fitting (no page scrolling)
      if (typeof global.ResizeObserver === "function" && this.wrapper) {
        var ro = new global.ResizeObserver(function () {
          self.fitCanvasToWrapper();
        });
        ro.observe(this.wrapper);
      }
      global.addEventListener("resize", function () {
        self.fitCanvasToWrapper();
      });

      // Gameplay HUD buttons
      function openEcosystemPanel() {
        if (!Eco.Simulation.state || Eco.Simulation.state.status !== "playing") return;
        Eco.Audio.playClick();
        Eco.Simulation.state.status = "paused";
        self._showScreen("ecosystem");
      }
      $("btn-ecosystem").addEventListener("click", openEcosystemPanel);
      $("event-pill").addEventListener("click", openEcosystemPanel);

      $("btn-eco-close").addEventListener("click", function () {
        Eco.Audio.playClick();
        if (Eco.Simulation.state) Eco.Simulation.state.status = "playing";
        self._showScreen("game");
        Eco.UI.refreshAll(self.activeTool, self.selectedTile);
      });

      $("btn-compost-all").addEventListener("click", function () {
        var res = Eco.Simulation.compostAllFarms();
        if (res.ok) {
          Eco.Audio.playBuild();
          Eco.UI.showEventToast("Fertilized " + res.count + " Farm(s) with Compost!");
        } else {
          Eco.Audio.playError();
          if (Eco.Simulation.state) Eco.Simulation.state.lastLog = res.reason;
        }
        Eco.UI.refreshAll(self.activeTool, self.selectedTile);
      });

      $("eco-policies-grid").addEventListener("click", function (e) {
        var btn = e.target.closest("[data-toggle-policy]");
        if (!btn) return;
        var pId = btn.getAttribute("data-toggle-policy");
        var wasPlaying = Eco.Simulation.state && Eco.Simulation.state.status;
        if (Eco.Simulation.state) Eco.Simulation.state.status = "playing";
        var res = Eco.Simulation.togglePolicy(pId);
        if (Eco.Simulation.state && wasPlaying) Eco.Simulation.state.status = wasPlaying;
        if (res.ok) {
          Eco.Audio.playBuild();
        } else {
          Eco.Audio.playError();
          if (Eco.Simulation.state && res.reason) Eco.Simulation.state.lastLog = res.reason;
        }
        Eco.UI.refreshAll(self.activeTool, self.selectedTile);
      });

      $("inspector-body").addEventListener("click", function (e) {
        if (!self.selectedTile) return;
        var cropBtn = e.target.closest("[data-set-crop]");
        if (cropBtn) {
          var cropId = cropBtn.getAttribute("data-set-crop");
          var cRes = Eco.Simulation.setFarmCrop(self.selectedTile.col, self.selectedTile.row, cropId);
          if (cRes.ok) {
            Eco.Audio.playClick();
          } else {
            Eco.Audio.playError();
          }
          Eco.UI.refreshAll(self.activeTool, self.selectedTile);
          return;
        }
        var compBtn = e.target.closest("[data-compost-farm]");
        if (compBtn) {
          var fRes = Eco.Simulation.compostFarm(self.selectedTile.col, self.selectedTile.row);
          if (fRes.ok) {
            Eco.Audio.playBuild();
          } else {
            Eco.Audio.playError();
            if (Eco.Simulation.state && fRes.reason) Eco.Simulation.state.lastLog = fRes.reason;
          }
          Eco.UI.refreshAll(self.activeTool, self.selectedTile);
        }
      });

      $("btn-game-help").addEventListener("click", function () {
        Eco.Audio.playClick();
        if (Eco.Simulation.state) Eco.Simulation.state.status = "paused";
        self.guideReturnScreen = "game";
        self._showScreen("guide");
      });

      $("btn-pause").addEventListener("click", function () {
        if (!Eco.Simulation.state || Eco.Simulation.state.status !== "playing") return;
        Eco.Audio.playClick();
        Eco.Simulation.state.status = "paused";
        self._showScreen("pause");
      });

      $("btn-next-day").addEventListener("click", function () {
        self.handleNextDay();
      });

      $("btn-clear-tool").addEventListener("click", function () {
        self.setTool("inspect");
      });

      $("btn-tool-demolish").addEventListener("click", function () {
        self.setTool("demolish");
      });

      $("btn-demolish-selected").addEventListener("click", function () {
        if (!self.selectedTile) return;
        self._requestDemolish(self.selectedTile.col, self.selectedTile.row);
      });

      $("btn-confirm-yes").addEventListener("click", function () {
        var target = self.pendingDemolish;
        self.pendingDemolish = null;
        if (Eco.Simulation.state) Eco.Simulation.state.status = "playing";
        self._showScreen("game");
        if (target) {
          self._performDemolish(target.col, target.row);
        }
      });

      $("btn-confirm-cancel").addEventListener("click", function () {
        Eco.Audio.playClick();
        self.pendingDemolish = null;
        if (Eco.Simulation.state) Eco.Simulation.state.status = "playing";
        self._showScreen("game");
      });

      // Building menu selection
      $("building-menu").addEventListener("click", function (e) {
        var inspBtn = e.target.closest("[data-tool='inspect']");
        if (inspBtn) {
          self.activeTool = "inspect";
          Eco.UI.updateToolUI(self.activeTool);
          Eco.Audio.playClick();
          return;
        }
        var btn = e.target.closest("[data-building]");
        if (!btn) return;
        var bId = btn.getAttribute("data-building");
        self.setTool(bId);
      });

      // Pause Modal buttons
      $("btn-resume").addEventListener("click", function () {
        Eco.Audio.playClick();
        if (Eco.Simulation.state) Eco.Simulation.state.status = "playing";
        self._showScreen("game");
      });

      $("btn-pause-restart").addEventListener("click", function () {
        Eco.Audio.playClick();
        self.startLevel(Eco.Simulation.levelCfg.id);
      });

      $("btn-pause-levels").addEventListener("click", function () {
        Eco.Audio.playClick();
        self.levelsReturnScreen = "pause";
        self._showScreen("levels");
      });

      $("btn-pause-menu").addEventListener("click", function () {
        Eco.Audio.playClick();
        self._showScreen("menu");
      });

      // Win Modal buttons
      $("btn-next-level").addEventListener("click", function () {
        Eco.Audio.playClick();
        var nextId = Math.min(Eco.LEVELS.length, Eco.Simulation.levelCfg.id + 1);
        self.startLevel(nextId);
      });

      $("btn-win-replay").addEventListener("click", function () {
        Eco.Audio.playClick();
        self.startLevel(Eco.Simulation.levelCfg.id);
      });

      $("btn-win-levels").addEventListener("click", function () {
        Eco.Audio.playClick();
        self.levelsReturnScreen = "win";
        self._showScreen("levels");
      });

      $("btn-win-menu").addEventListener("click", function () {
        Eco.Audio.playClick();
        self._showScreen("menu");
      });

      // Game Over Modal buttons
      $("btn-gameover-restart").addEventListener("click", function () {
        Eco.Audio.playClick();
        self.startLevel(Eco.Simulation.levelCfg.id);
      });

      $("btn-gameover-levels").addEventListener("click", function () {
        Eco.Audio.playClick();
        self.levelsReturnScreen = "gameover";
        self._showScreen("levels");
      });

      $("btn-gameover-menu").addEventListener("click", function () {
        Eco.Audio.playClick();
        self._showScreen("menu");
      });

      // Canvas interactions
      this.canvas.addEventListener("mousemove", function (e) {
        var coords = self._eventToTile(e);
        self.hoverTile = coords;
        var rect = self.wrapper.getBoundingClientRect();
        Eco.UI.updateHoverTooltip(coords, e.clientX, e.clientY, rect, self.activeTool);
      });

      this.canvas.addEventListener("mouseleave", function () {
        self.hoverTile = null;
        Eco.UI.updateHoverTooltip(null);
      });

      this.canvas.addEventListener("click", function (e) {
        var coords = self._eventToTile(e);
        if (!coords) return;
        self.handleCanvasClick(coords.col, coords.row);
      });

      this.canvas.addEventListener("contextmenu", function (e) {
        e.preventDefault();
        if (self.activeTool !== "inspect") {
          self.setTool("inspect");
        }
      });

      // Keyboard shortcuts
      global.addEventListener("keydown", function (e) {
        if (e.key === "Escape") {
          if (self.currentScreen === "pause") {
            $("btn-resume").click();
            return;
          }
          if (self.currentScreen === "guide") {
            $("btn-guide-close").click();
            return;
          }
          if (self.currentScreen === "levels") {
            $("btn-levels-back").click();
            return;
          }
          if (self.currentScreen === "confirm") {
            $("btn-confirm-cancel").click();
            return;
          }
          if (self.currentScreen === "ecosystem") {
            $("btn-eco-close").click();
            return;
          }
        }

        if (self.currentScreen === "loading" && (e.key === " " || e.key === "Enter" || e.key === "Escape")) {
          e.preventDefault();
          var skipEl = $("btn-loading-skip");
          if (skipEl) skipEl.click();
          return;
        }

        if (self.currentScreen === "ecosystem" && (e.key === "e" || e.key === "E")) {
          $("btn-eco-close").click();
          return;
        }

        if (self.currentScreen !== "game") return;
        if (!Eco.Simulation.state || Eco.Simulation.state.status !== "playing") return;

        if (e.key >= "1" && e.key <= "7") {
          var idx = parseInt(e.key, 10) - 1;
          var bId = Eco.BUILDING_ORDER[idx];
          if (bId) self.setTool(bId);
        } else if (e.key === "h" || e.key === "H" || e.key === "?") {
          $("btn-game-help").click();
        } else if (e.key === "e" || e.key === "E") {
          $("btn-ecosystem").click();
        } else if (e.key === "p" || e.key === "P") {
          $("btn-pause").click();
        } else if (e.key === "x" || e.key === "X") {
          self.setTool("demolish");
        } else if (e.key === "Escape") {
          if (self.activeTool !== "inspect") {
            self.setTool("inspect");
          } else {
            $("btn-pause").click();
          }
        } else if (e.key === " " || e.key === "Enter") {
          var activeEl = document.activeElement;
          var isInteractiveFocused = Boolean(
            activeEl &&
            activeEl !== document.body &&
            activeEl.matches("button, a[href], input, select, textarea, [role='button']")
          );
          if (isInteractiveFocused) {
            return;
          }
          e.preventDefault();
          self.handleNextDay();
        }
      });
    },

    _eventToTile: function (e) {
      var rect = this.canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      var scaleX = this.canvas.width / rect.width;
      var scaleY = this.canvas.height / rect.height;
      var cx = (e.clientX - rect.left) * scaleX - Eco.WORLD_MARGIN;
      var cy = (e.clientY - rect.top) * scaleY - Eco.WORLD_MARGIN;
      if (cx < 0 || cy < 0) return null;
      var col = Math.floor(cx / Eco.TILE_PX);
      var row = Math.floor(cy / Eco.TILE_PX);
      if (!Eco.Map.inBounds(col, row)) return null;
      return { col: col, row: row };
    },

    handleCanvasClick: function (col, row) {
      var st = Eco.Simulation.state;
      if (!st || st.status !== "playing") return;

      this.selectedTile = { col: col, row: row };

      if (this.activeTool && Eco.BUILDINGS[this.activeTool]) {
        var res = Eco.Simulation.placeBuilding(col, row, this.activeTool);
        if (res.ok) {
          Eco.Audio.playBuild();
          Eco.UI.refreshAll(this.activeTool, this.selectedTile);
          if (st.status === "won") {
            Eco.Audio.playWin();
            Eco.UI.showVictory();
            this.currentScreen = "win";
          }
        } else {
          Eco.Audio.playError();
          st.lastLog = res.reason;
          Eco.Renderer.addFloatingText(col, row, "!", "#ff9c94");
          Eco.UI.refreshAll(this.activeTool, this.selectedTile);
        }
      } else if (this.activeTool === "demolish") {
        this._requestDemolish(col, row);
      } else {
        Eco.Audio.playClick();
        Eco.UI.renderInspector(this.selectedTile);
      }
    },

    _requestDemolish: function (col, row) {
      var st = Eco.Simulation.state;
      if (!st || st.status !== "playing") return;
      var tile = Eco.Map.getTile(col, row);
      if (!tile || !tile.building) {
        Eco.Audio.playError();
        st.lastLog = "No building on this tile.";
        Eco.UI.refreshAll(this.activeTool, this.selectedTile);
        return;
      }
      if (tile.building.starter) {
        Eco.Audio.playClick();
        this.pendingDemolish = { col: col, row: row };
        st.status = "paused";
        this.currentScreen = "confirm";
        Eco.UI.showConfirmDemolish(Eco.BUILDINGS[tile.building.type].name);
        return;
      }
      this._performDemolish(col, row);
    },

    _performDemolish: function (col, row) {
      var st = Eco.Simulation.state;
      var dRes = Eco.Simulation.demolishAt(col, row);
      if (dRes.ok) {
        Eco.Audio.playDemolish();
      } else {
        Eco.Audio.playError();
        if (st) st.lastLog = dRes.reason;
      }
      Eco.UI.refreshAll(this.activeTool, this.selectedTile);
    },

    handleNextDay: function () {
      var st = Eco.Simulation.state;
      if (!st || st.status !== "playing") return;

      var result = Eco.Simulation.advanceDay();
      Eco.UI.refreshAll(this.activeTool, this.selectedTile);

      if (!result) return;
      if (result.outcome === "won") {
        Eco.Audio.playWin();
        Eco.UI.showVictory();
        this.currentScreen = "win";
      } else if (result.outcome === "lost") {
        Eco.Audio.playGameOver();
        Eco.UI.showGameOver(result.reason);
        this.currentScreen = "gameover";
      } else {
        Eco.Audio.playNextDay();
        if (result.resolvedNote) {
          Eco.UI.showEventToast("✨ " + result.resolvedNote);
        } else if (result.eventChanged && st.activeEvent) {
          Eco.UI.showEventToast(st.activeEvent.icon + " " + st.activeEvent.name);
        }
      }
    },

    _loop: function (now) {
      var dt = Math.min(0.1, (now - this.lastFrameTime) / 1000);
      this.lastFrameTime = now;
      var timeSec = now / 1000;

      if (this.currentScreen === "loading") {
        var elapsed = (now - this.loadingStartTime) / 1000;
        var duration = 1.45;
        this.loadingProgress = Math.min(1, elapsed / duration);
        var pctNum = Math.round(this.loadingProgress * 100);
        var fillEl = $("loading-progress-fill");
        var pctEl = $("loading-pct");
        var statusEl = $("loading-status");
        var barWrap = fillEl ? fillEl.parentNode : null;
        if (fillEl) fillEl.style.width = pctNum + "%";
        if (pctEl) pctEl.textContent = pctNum + "%";
        if (barWrap) barWrap.setAttribute("aria-valuenow", pctNum);
        if (statusEl) {
          if (pctNum < 30) statusEl.textContent = "Sprouting valley meadows...";
          else if (pctNum < 62) statusEl.textContent = "Crafting cottages & wind turbines...";
          else if (pctNum < 90) statusEl.textContent = "Waking villagers & forest wildlife...";
          else statusEl.textContent = "Your Eco Village is ready!";
        }
        Eco.Renderer.renderLoadingDecor(this.loadingCanvas, this.loadingProgress, timeSec);
        if (this.loadingProgress >= 1 && !this.loadingFinished) {
          this._finishLoading();
        }
      } else if (this.currentScreen === "menu") {
        Eco.Renderer.renderMenuDecor(this.menuBgCanvas, this.menuEmblemCanvas, timeSec);
      } else if (Eco.Simulation.state && !Eco.UI.els.screenGame.classList.contains("hidden")) {
        var animDt = Eco.Simulation.state.status === "playing" ? dt : 0;
        Eco.Renderer.renderWorld(
          this.canvas,
          animDt,
          timeSec,
          Eco.Simulation.state,
          this.hoverTile,
          this.selectedTile,
          this.activeTool
        );
      }

      requestAnimationFrame(this._loop.bind(this));
    }
  };

  document.addEventListener("DOMContentLoaded", function () {
    App.init();
  });
})(window);
