// Rest-over alert sounds, synthesized with Web Audio (no audio files to download).
// RackmountSounds.play(ctx, key) schedules one; keys match REST_SOUNDS in app/service.py.
// On the Settings page it also wires up the ▶ preview buttons.
(function () {
  "use strict";

  // One note: oscillator(s) through an envelope. glideTo sweeps the pitch.
  function note(ctx, out, at, freq, opts) {
    opts = opts || {};
    var dur = opts.dur || 0.16, peak = opts.peak || 0.9, attack = opts.attack || 0.01;
    var env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, at);
    env.gain.exponentialRampToValueAtTime(peak, at + attack);
    if (opts.hold) env.gain.setValueAtTime(peak, at + attack + opts.hold);
    env.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    env.connect(out);
    (opts.types || ["sine"]).forEach(function (type, i) {
      var osc = ctx.createOscillator();
      osc.type = type;
      var f = freq * ((opts.ratios || [])[i] || 1);
      osc.frequency.setValueAtTime(f, at);
      if (opts.glideTo) osc.frequency.exponentialRampToValueAtTime(opts.glideTo, at + dur * 0.9);
      var g = ctx.createGain();
      g.gain.value = (opts.mix || [])[i] == null ? 1 : opts.mix[i];
      osc.connect(g).connect(env);
      osc.start(at);
      osc.stop(at + dur + 0.02);
    });
  }

  var BRIGHT = { types: ["square", "sine"], peak: 0.9, hold: 0.09, dur: 0.16 };

  // key -> function(ctx, out, t). Loud ones cut through music; the last few are deliberately subtle.
  var SOUNDS = {
    triple: function (ctx, out, t) {
      [[0, 1568], [0.2, 1568], [0.4, 2093]].forEach(function (n) { note(ctx, out, t + n[0], n[1], BRIGHT); });
    },
    triple2: function (ctx, out, t) {
      [[0, 1568], [0.2, 1568], [0.4, 2093], [0.85, 1568], [1.05, 1568], [1.25, 2093]]
        .forEach(function (n) { note(ctx, out, t + n[0], n[1], BRIGHT); });
    },
    dingdong: function (ctx, out, t) {
      note(ctx, out, t, 1047, { types: ["sine", "triangle"], peak: 0.8, dur: 0.3 });
      note(ctx, out, t + 0.22, 1397, { types: ["sine", "triangle"], peak: 0.8, dur: 0.32 });
    },
    chime: function (ctx, out, t) {
      note(ctx, out, t, 1760, { types: ["sine", "sine"], ratios: [1, 2], mix: [1, 0.3], peak: 0.7, dur: 0.8 });
    },
    bell: function (ctx, out, t) {
      // inharmonic partials are what make it sound like a bell rather than a beep
      note(ctx, out, t, 880, { types: ["sine", "sine", "sine"], ratios: [1, 2.76, 5.4], mix: [1, 0.45, 0.2],
                               peak: 0.8, attack: 0.005, dur: 1.2 });
    },
    marimba: function (ctx, out, t) {
      [[0, 784], [0.15, 988], [0.3, 1175]].forEach(function (n) {
        note(ctx, out, t + n[0], n[1], { types: ["triangle", "sine"], ratios: [1, 4], mix: [1, 0.15],
                                         peak: 0.75, attack: 0.004, dur: 0.18 });
      });
    },
    whistle: function (ctx, out, t) {
      note(ctx, out, t, 900, { types: ["sine"], glideTo: 2200, peak: 0.7, attack: 0.03, hold: 0.25, dur: 0.38 });
    },
    tap: function (ctx, out, t) {
      [0, 0.14, 0.28].forEach(function (o) {
        // 440 Hz, not lower: phone speakers barely reproduce the bottom octave
        note(ctx, out, t + o, 440, { types: ["sine", "triangle"], ratios: [1, 2], mix: [1, 0.4],
                                     peak: 0.5, attack: 0.003, dur: 0.07 });
      });
    },
    off: null,
  };

  function play(ctx, key) {
    var sound = Object.prototype.hasOwnProperty.call(SOUNDS, key) ? SOUNDS[key] : SOUNDS.triple;
    if (!ctx || !sound) return;
    var comp = ctx.createDynamicsCompressor();     // keeps every sound loud without clipping
    comp.threshold.value = -18;
    comp.knee.value = 6;
    comp.ratio.value = 12;
    comp.attack.value = 0.002;
    comp.release.value = 0.1;
    var master = ctx.createGain();
    master.gain.value = 1.4;
    comp.connect(master).connect(ctx.destination);
    sound(ctx, comp, ctx.currentTime + 0.02);
  }

  window.RackmountSounds = { play: play, keys: Object.keys(SOUNDS) };

  // ---- Settings: ▶ preview buttons -----------------------------------------------------
  var previewCtx = null;
  document.addEventListener("click", function (ev) {
    var btn = ev.target.closest("[data-sound-preview]");
    if (!btn) return;
    ev.preventDefault();
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { if (navigator.audioSession) navigator.audioSession.type = "ambient"; } catch (e) { /* not supported */ }
    if (!previewCtx || previewCtx.state === "closed") previewCtx = new AC();
    var go = function () { play(previewCtx, btn.dataset.soundPreview); };
    if (previewCtx.state === "running") go();
    else Promise.resolve(previewCtx.resume()).then(go, go);
  });
})();
