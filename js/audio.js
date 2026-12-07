/* =========================================================
   ECO VILLAGE — Cozy Web Audio Sound Effects (Zero Assets)
   ========================================================= */
(function (global) {
  "use strict";

  var Eco = (global.EcoVillage = global.EcoVillage || {});

  Eco.Audio = {
    enabled: true,
    ctx: null,

    init: function () {
      if (this.ctx) return;
      try {
        var AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      } catch (e) {
        this.ctx = null;
      }
    },

    toggle: function () {
      this.enabled = !this.enabled;
      if (this.enabled) {
        this.playClick();
      }
      return this.enabled;
    },

    _tone: function (freq, duration, type, volume, delay) {
      if (!this.enabled) return;
      this.init();
      if (!this.ctx) return;
      try {
        if (this.ctx.state === "suspended") {
          this.ctx.resume();
        }
        var now = this.ctx.currentTime + (delay || 0);
        var osc = this.ctx.createOscillator();
        var gain = this.ctx.createGain();
        osc.type = type || "triangle";
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(volume || 0.08, now + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + duration + 0.02);
      } catch (e) {
        // Ignore audio errors when browser blocks autoplay before interaction
      }
    },

    playClick: function () {
      this._tone(520, 0.06, "triangle", 0.06, 0);
    },

    playBuild: function () {
      this._tone(392, 0.08, "triangle", 0.08, 0);
      this._tone(523.25, 0.11, "triangle", 0.08, 0.05);
    },

    playDemolish: function () {
      this._tone(240, 0.09, "sine", 0.08, 0);
      this._tone(165, 0.12, "sine", 0.07, 0.06);
    },

    playNextDay: function () {
      this._tone(440, 0.1, "sine", 0.06, 0);
      this._tone(554.37, 0.1, "sine", 0.06, 0.07);
      this._tone(659.25, 0.14, "sine", 0.06, 0.14);
    },

    playError: function () {
      this._tone(190, 0.12, "sawtooth", 0.04, 0);
    },

    playWin: function () {
      var notes = [523.25, 659.25, 783.99, 1046.5];
      for (var i = 0; i < notes.length; i++) {
        this._tone(notes[i], 0.18, "triangle", 0.08, i * 0.09);
      }
    },

    playGameOver: function () {
      var notes = [330, 293.66, 246.94, 196];
      for (var i = 0; i < notes.length; i++) {
        this._tone(notes[i], 0.22, "sine", 0.07, i * 0.12);
      }
    }
  };
})(window);
