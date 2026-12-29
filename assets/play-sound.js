/* The game's music and sound effects, all made on the spot: no audio files, nothing downloaded.
   Most browsers only allow sound after a touch or a click: until then wake() leaves it waiting. */
(function (root) {
  var A = {};

  /* a four-bar loop in eighth notes (C, Am, F, G); numbers are MIDI notes, 0 is a rest */
  A.SONG = {
    lead: [76, 0, 79, 0, 81, 79, 76, 0, 72, 0, 76, 0, 81, 0, 79, 76, 77, 0, 81, 0, 84, 81, 77, 0, 79, 0, 83, 81, 79, 0, 74, 0],
    bass: [48, 45, 41, 43]                                    /* one root a bar */
  };
  A.freq = function (n) { return 440 * Math.pow(2, (n - 69) / 12); };
  /* slow on the start screen, quicker with each goose level, quickest when on fire */
  A.bpm = function (mode, level) { return mode === 'menu' ? 96 : mode === 'fever' ? 144 : 112 + 7 * ((level || 1) - 1); };

  var ctx = null, fx = null, tunes = null, hiss = null, timer = null, step = 0, due = 0, mode = null, level = 1;
  var muted = false, musicOff = false;

  A.setup = function (isMuted, noMusic) { muted = !!isMuted; musicOff = !!noMusic; };
  /* sound is wanted and could be had, but the browser is still holding it back */
  A.blocked = function () { return !muted && !!(root.AudioContext || root.webkitAudioContext) && (!ctx || ctx.state !== 'running'); };
  A.wake = function () {
    if (muted) return;
    if (!ctx) {
      var C = root.AudioContext || root.webkitAudioContext;
      if (!C) return;
      ctx = new C();
      fx = ctx.createGain(); fx.connect(ctx.destination);
      tunes = ctx.createGain(); tunes.gain.value = 0.55; tunes.connect(ctx.destination);
      hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      var d = hiss.getChannelData(0);
      for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      if (root.document) root.document.addEventListener('visibilitychange', function () {
        if (root.document.hidden) ctx.suspend(); else if (!muted) ctx.resume();
      });
    }
    if (ctx.state === 'suspended') ctx.resume();
    if (!timer) timer = setInterval(schedule, 40);
  };
  A.mute = function (on) { muted = !!on; if (ctx) { if (muted) ctx.suspend(); else ctx.resume(); } else A.wake(); };
  A.music = function (on) { musicOff = !on; };
  /* mode: 'menu', 'play', 'fever' or null for silence */
  A.mode = function (m, l) { if (m !== mode) step = 0; mode = m; level = l || 1; };

  function tone(bus, type, from, to, len, at, vol) {
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(from, at); if (to !== from) o.frequency.exponentialRampToValueAtTime(to, at + len);
    g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.001, at + len);
    o.connect(g); g.connect(bus); o.start(at); o.stop(at + len + 0.02);
  }
  /* a slice of noise through a filter: claps, hats, rackets and crowds */
  function noise(bus, kind, from, to, len, at, vol, swell) {
    var s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = hiss; s.loop = true; f.type = kind; f.frequency.setValueAtTime(from, at); f.frequency.exponentialRampToValueAtTime(to, at + len);
    if (swell) { g.gain.setValueAtTime(0.001, at); g.gain.exponentialRampToValueAtTime(vol, at + len * swell); }
    else g.gain.setValueAtTime(vol, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + len);
    s.connect(f); f.connect(g); g.connect(bus); s.start(at); s.stop(at + len + 0.02);
  }

  function schedule() {
    if (!ctx || ctx.state !== 'running' || !mode || musicOff || muted) return;
    var eighth = 30 / A.bpm(mode, level);
    if (due < ctx.currentTime) due = ctx.currentTime + 0.05;
    while (due < ctx.currentTime + 0.2) { note(step % 32, due, eighth); step++; due += eighth; }
  }
  function note(i, at, eighth) {
    var lead = A.SONG.lead[i], beat = i % 8, root_ = A.SONG.bass[Math.floor(i / 8)];
    if (lead) tone(tunes, 'square', A.freq(lead), A.freq(lead), eighth * 0.9, at, mode === 'menu' ? 0.025 : 0.035);
    if (lead && mode === 'fever') tone(tunes, 'sawtooth', A.freq(lead + 12), A.freq(lead + 12), eighth * 0.6, at, 0.018);
    if (i % 2 === 0) tone(tunes, 'triangle', A.freq(root_ + (i % 4 ? 12 : 0)), A.freq(root_ + (i % 4 ? 12 : 0)), eighth * 1.4, at, 0.12);
    if (mode === 'menu') return;
    if (beat === 0 || beat === 4 || (mode === 'fever' && i % 2 === 0)) tone(tunes, 'sine', 150, 45, 0.11, at, 0.22);
    if (beat === 2 || beat === 6) noise(tunes, 'bandpass', 1800, 1200, 0.09, at, 0.13);
    noise(tunes, 'highpass', 7000, 9000, 0.035, at, beat % 2 ? 0.07 : 0.035);
    if (mode === 'fever') noise(tunes, 'highpass', 8000, 9000, 0.025, at + eighth / 2, 0.04);
  }

  function play(f) { if (ctx && !muted) f(ctx.currentTime); }
  A.sfx = {
    hit: function () { play(function (t) { noise(fx, 'bandpass', 3200, 900, 0.07, t, 0.5); tone(fx, 'triangle', 1500, 300, 0.06, t, 0.2); tone(fx, 'sine', 220, 90, 0.08, t, 0.2); }); },
    swoosh: function () { play(function (t) { noise(fx, 'bandpass', 500, 2600, 0.18, t, 0.14, 0.6); }); },
    /* a right answer climbs higher the longer the streak */
    good: function (streak) { play(function (t) { var up = Math.min(12, (streak || 1) - 1); [72, 76, 79].forEach(function (n, i) { var f = A.freq(n + up); tone(fx, 'triangle', f, f, 0.16, t + 0.04 + i * 0.06, 0.13); }); }); },
    cheer: function () { play(function (t) { noise(fx, 'bandpass', 700, 1300, 1.1, t, 0.22, 0.35); noise(fx, 'bandpass', 1900, 2600, 0.9, t + 0.08, 0.1, 0.3); }); },
    honk: function () { play(function (t) { [0, 0.22].forEach(function (d, i) { tone(fx, 'sawtooth', 440 - i * 40, 300 - i * 50, 0.2 + i * 0.12, t + d, 0.12); tone(fx, 'square', 223 - i * 20, 150 - i * 20, 0.2 + i * 0.12, t + d, 0.07); noise(fx, 'bandpass', 1100, 800, 0.18, t + d, 0.09); }); }); },
    land: function () { play(function (t) { tone(fx, 'sine', 190, 55, 0.13, t, 0.3); }); },
    tick: function () { play(function (t) { tone(fx, 'square', 1800, 1700, 0.03, t, 0.05); }); },
    level: function () { play(function (t) { [60, 64, 67, 72, 76, 79, 84].forEach(function (n, i) { var f = A.freq(n); tone(fx, 'square', f, f, 0.16, t + i * 0.07, 0.07); }); noise(fx, 'highpass', 4000, 9000, 0.7, t, 0.12, 0.7); }); },
    over: function () { play(function (t) { [67, 66, 65, 64].forEach(function (n, i) { var f = A.freq(n - 12); tone(fx, 'sawtooth', f, i === 3 ? f * 0.9 : f, i === 3 ? 0.7 : 0.25, t + i * 0.27, 0.11); }); }); },
    record: function () { play(function (t) { [72, 72, 72, 79, 77, 79, 84].forEach(function (n, i) { var f = A.freq(n); tone(fx, 'square', f, f, i === 6 ? 0.6 : 0.13, t + i * 0.13, 0.08); }); }); }
  };

  root.PLAYSOUND = A;
  if (typeof module !== 'undefined') module.exports = A;
})(typeof window !== 'undefined' ? window : globalThis);
