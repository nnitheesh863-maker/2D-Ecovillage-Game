/* =========================================================
   ECO VILLAGE — Procedural Sound Effects & Calm Nature Ambience
   Zero external assets; autoplay-safe & non-overlapping.
   ========================================================= */
(function (global) {
  "use strict";

  var Eco = (global.EcoVillage = global.EcoVillage || {});

  Eco.Audio = {
    enabled: true,
    volume: 0.6,
    ctx: null,
    masterGain: null,
    ambienceRunning: false,
    _birdTimer: null,

    init: function () {
      if (this.ctx) return;
      try {
        var AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.setValueAtTime(this.enabled ? this.volume : 0, this.ctx.currentTime);
        this.masterGain.connect(this.ctx.destination);
      } catch (e) {
        this.ctx = null;
        this.masterGain = null;
      }
    },

    unlockAndStart: function () {
      this.init();
      if (!this.ctx) return;
      try {
        if (this.ctx.state === "suspended") {
          this.ctx.resume();
        }
        this._startAmbience();
      } catch (e) {
        // Ignore browser autoplay guards
      }
    },

    setVolume: function (vol01) {
      var parsed = Number(vol01);
      if (isNaN(parsed)) parsed = 0.6;
      this.volume = Math.max(0, Math.min(1, parsed));
      if (this.volume > 0 && !this.enabled) {
        this.enabled = true;
      }
      this._applyGain();
    },

    toggle: function () {
      this.enabled = !this.enabled;
      this.unlockAndStart();
      this._applyGain();
      if (this.enabled) {
        this.playClick();
      }
      return this.enabled;
    },

    _applyGain: function () {
      if (!this.ctx || !this.masterGain) return;
      try {
        var now = this.ctx.currentTime;
        var target = this.enabled ? this.volume : 0;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(target, now, 0.06);
      } catch (e) {
        // Ignore
      }
    },

    _createPinkNoiseBuffer: function (seconds) {
      var rate = this.ctx.sampleRate;
      var length = Math.floor(rate * seconds);
      var buf = this.ctx.createBuffer(1, length, rate);
      var data = buf.getChannelData(0);
      var b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (var i = 0; i < length; i++) {
        var white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.04;
        b6 = white * 0.115926;
      }
      return buf;
    },

    _startAmbience: function () {
      if (this.ambienceRunning || !this.ctx || !this.masterGain) return;
      this.ambienceRunning = true;

      try {
        var noiseBuf = this._createPinkNoiseBuffer(4);

        // 1. Gentle breeze & soft wind bed
        var windSrc = this.ctx.createBufferSource();
        windSrc.buffer = noiseBuf;
        windSrc.loop = true;

        var windFilter = this.ctx.createBiquadFilter();
        windFilter.type = "lowpass";
        windFilter.frequency.value = 340;
        windFilter.Q.value = 0.7;

        var windGain = this.ctx.createGain();
        windGain.gain.value = 0.23;

        // Slow filter and volume movement gives the breeze a gentle, changing swell.
        var windLfo = this.ctx.createOscillator();
        windLfo.type = "sine";
        windLfo.frequency.value = 0.085;
        var windLfoGain = this.ctx.createGain();
        windLfoGain.gain.value = 135;
        windLfo.connect(windLfoGain);
        windLfoGain.connect(windFilter.frequency);

        var gustLfo = this.ctx.createOscillator();
        gustLfo.type = "sine";
        gustLfo.frequency.value = 0.055;
        var gustLfoGain = this.ctx.createGain();
        gustLfoGain.gain.value = 0.035;
        gustLfo.connect(gustLfoGain);
        gustLfoGain.connect(windGain.gain);

        windSrc.connect(windFilter);
        windFilter.connect(windGain);
        windGain.connect(this.masterGain);

        windSrc.start();
        windLfo.start();
        gustLfo.start();

        // 2. Subtle rustling leaves shimmer
        var leafSrc = this.ctx.createBufferSource();
        leafSrc.buffer = noiseBuf;
        leafSrc.loop = true;

        var leafFilter = this.ctx.createBiquadFilter();
        leafFilter.type = "bandpass";
        leafFilter.frequency.value = 1850;
        leafFilter.Q.value = 2.1;

        var leafGain = this.ctx.createGain();
        leafGain.gain.value = 0.038;

        var leafLfo = this.ctx.createOscillator();
        leafLfo.type = "sine";
        leafLfo.frequency.value = 0.16;
        var leafLfoGain = this.ctx.createGain();
        leafLfoGain.gain.value = 0.02;
        leafLfo.connect(leafLfoGain);
        leafLfoGain.connect(leafGain.gain);

        leafSrc.connect(leafFilter);
        leafFilter.connect(leafGain);
        leafGain.connect(this.masterGain);

        leafSrc.start(0, 1.3);
        leafLfo.start();

        // 3. Distant gentle bird chirps
        this._scheduleNextBird();
      } catch (e) {
        this.ambienceRunning = false;
      }
    },

    _scheduleNextBird: function () {
      var self = this;
      if (this._birdTimer) clearTimeout(this._birdTimer);
      var delayMs = 4200 + Math.random() * 5600;
      this._birdTimer = setTimeout(function () {
        if (self.ambienceRunning) {
          self._playDistantBird();
          self._scheduleNextBird();
        }
      }, delayMs);
    },

    _playDistantBird: function () {
      if (!this.enabled || this.volume <= 0.02 || !this.ctx || !this.masterGain) return;
      if (this.ctx.state !== "running") return;
      try {
        var baseNow = this.ctx.currentTime;
        var chirps = 2 + (Math.random() > 0.55 ? 1 : 0);
        var baseFreq = 1650 + Math.random() * 650;
        var outNode = this.masterGain;

        if (typeof this.ctx.createStereoPanner === "function") {
          var pan = this.ctx.createStereoPanner();
          pan.pan.value = (Math.random() * 1.3) - 0.65;
          pan.connect(this.masterGain);
          outNode = pan;
        }

        for (var i = 0; i < chirps; i++) {
          var t = baseNow + i * 0.17;
          var osc = this.ctx.createOscillator();
          var g = this.ctx.createGain();
          osc.type = "sine";
          var f0 = baseFreq + i * 140;
          osc.frequency.setValueAtTime(f0, t);
          osc.frequency.exponentialRampToValueAtTime(f0 * 1.24, t + 0.055);
          osc.frequency.exponentialRampToValueAtTime(f0 * 0.92, t + 0.11);

          g.gain.setValueAtTime(0.0001, t);
          g.gain.exponentialRampToValueAtTime(0.028, t + 0.02);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);

          osc.connect(g);
          g.connect(outNode);
          osc.start(t);
          osc.stop(t + 0.13);
        }
      } catch (e) {
        // Ignore
      }
    },

    _tone: function (freq, duration, type, volume, delay) {
      if (!this.enabled) return;
      this.unlockAndStart();
      if (!this.ctx || !this.masterGain) return;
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
        gain.gain.exponentialRampToValueAtTime(volume || 0.12, now + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + duration + 0.02);
      } catch (e) {
        // Ignore audio errors before user interaction
      }
    },

    playClick: function () {
      this._tone(520, 0.06, "triangle", 0.09, 0);
    },

    playBuild: function () {
      this._tone(392, 0.08, "triangle", 0.12, 0);
      this._tone(523.25, 0.11, "triangle", 0.12, 0.05);
    },

    playDemolish: function () {
      this._tone(240, 0.09, "sine", 0.11, 0);
      this._tone(165, 0.12, "sine", 0.1, 0.06);
    },

    playNextDay: function () {
      this._tone(440, 0.1, "sine", 0.09, 0);
      this._tone(554.37, 0.1, "sine", 0.09, 0.07);
      this._tone(659.25, 0.14, "sine", 0.09, 0.14);
    },

    playError: function () {
      this._tone(190, 0.12, "sawtooth", 0.06, 0);
    },

    playWin: function () {
      var notes = [523.25, 659.25, 783.99, 1046.5];
      for (var i = 0; i < notes.length; i++) {
        this._tone(notes[i], 0.18, "triangle", 0.12, i * 0.09);
      }
    },

    playGameOver: function () {
      var notes = [330, 293.66, 246.94, 196];
      for (var i = 0; i < notes.length; i++) {
        this._tone(notes[i], 0.22, "sine", 0.11, i * 0.12);
      }
    }
  };
})(window);
