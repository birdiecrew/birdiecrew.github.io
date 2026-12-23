/* Goose Rally: a goose wants its feathers back. Every shot it sends over is a question; swipe to hit it back.
   Nothing leaves the phone; only the best score and the sound switch are remembered. */
(function () {
  var P = window.PLAY, G = window.PLAY3D, app = document.getElementById('app'), canvas = document.getElementById('scene');
  var params = new URLSearchParams(location.search);
  var seed = Number(params.get('seed')) || 0;            /* ?seed=5 repeats a game */
  var only = params.get('only');                          /* ?only=call|rule|fact|fault|side plays one kind of card */
  if (['call', 'rule', 'fact', 'fault', 'side'].indexOf(only) < 0) only = null;
  var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var R = G && G.init(canvas), tex = R && G.scenery(R);

  function read(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function write(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } }
  function best() { return Number(read('bc_rally_best')) || 0; }

  /* ---- sounds, made on the spot ---- */
  var muted = read('bc_play_mute') === '1', audio = null;
  function wake() { if (!audio && !muted) { var A = window.AudioContext || window.webkitAudioContext; if (A) audio = new A(); } if (audio && audio.state === 'suspended') audio.resume(); }
  function tone(type, from, to, len, at, vol) {
    if (!audio || muted) return;
    var t = audio.currentTime + (at || 0), o = audio.createOscillator(), g = audio.createGain();
    o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(vol || 0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
    o.connect(g); g.connect(audio.destination); o.start(t); o.stop(t + len + 0.02);
  }
  var sfx = {
    hit: function () { tone('square', 900, 180, 0.07, 0, 0.14); tone('triangle', 2400, 600, 0.05); },
    good: function () { tone('triangle', 660, 660, 0.09, 0.05); tone('triangle', 990, 990, 0.16, 0.13); },
    honk: function () { tone('sawtooth', 370, 300, 0.17, 0, 0.11); tone('sawtooth', 340, 250, 0.3, 0.2, 0.13); },
    land: function () { tone('sine', 190, 60, 0.12, 0, 0.2); },
    up: function () { [523, 659, 784, 1047].forEach(function (f, i) { tone('triangle', f, f, 0.14, i * 0.09); }); }
  };

  /* ---- the game ---- */
  var S = { mode: 'intro' };
  var clock = 0, cheer = 0, shake = 0, bits = [], trail = [], plucked = true;
  var goose = { x: 0, z: -1.6, tx: 0, tz: -1.6, hitAt: -9, fallAt: -9, winAt: -9 };
  var me = { x: 0, z: 4.7, swingAt: -9 };
  var cam = { p: [3.5, 2.6, 4.2], t: [0, 0.9, -1.4] }, lift = 0.1, aside = 0;

  function lerp(a, b, k) { return a + (b - a) * k; }
  function mix(a, b, k) { return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)]; }
  function ease(k) { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); }
  function spotOf(c) { return [c.x - P.WIDTH / 2, 0.075, c.y]; }
  /* a flight from a to b, k from 0 to 1, arcing `high` metres */
  function flight(a, b, k, high) {
    var u = 1 - Math.pow(1 - Math.max(0, Math.min(1, k)), 1.5), p = mix(a, b, u);
    p[1] += 4 * high * u * (1 - u);
    return p;
  }
  function gooseRacket() { return [goose.x + 0.82, 1.35, goose.z + 0.35]; }
  function myRacket() { return [me.x + 0.6, 1.5, me.z - 0.4]; }

  /* ---- the umpire scenes: where the racket head (r), the hand (h) and the shuttle (s) are over time ---- */
  function K(t, r, h, s, arc) { return { t: t, r: r, h: h, s: s, arc: arc || 0 }; }
  var SCENES = {
    netTouch: { x: 0, z: -0.8, view: [1.3, -0.2, 5.6], hits: [1.2], shakeFrom: 1.2, keys: [
      K(0, [0.8, 2.2, -0.9], [0.6, 1.3, -0.7], [0.7, 2.1, -0.6]), K(0.5, [0.75, 2.0, -0.6], [0.6, 1.25, -0.6], [0.7, 1.95, -0.55]),
      K(1.2, [0.72, 1.45, -0.02], [0.62, 1.1, -0.4], [0.4, 1.9, 1.2], 0.2), K(2.0, [0.72, 1.45, -0.02], [0.62, 1.1, -0.4], [0.4, 1.9, 1.2]),
      K(3.0, [0.72, 1.15, 0.02], [0.62, 0.95, -0.4], [0.2, 0.08, 2.8])] },
    followThrough: { x: 0, z: -0.85, view: [1.6, -0.2, 6], hits: [1.2], line: true, keys: [
      K(0, [0.9, 1.9, -1.4], [0.6, 1.3, -1.0], [0.5, 2.7, 1.8]), K(1.2, [0.75, 2.2, -0.35], [0.6, 1.5, -0.6], [0.75, 2.2, -0.35], 0.3),
      K(2.0, [0.75, 2.2, -0.35], [0.6, 1.5, -0.6], [0.75, 2.2, -0.35]), K(2.8, [0.72, 1.85, 0.5], [0.65, 1.5, -0.15], [0.3, 0.08, 2.8], 0.2)] },
    reachOver: { x: 0, z: -0.6, view: [1.6, -0.1, 6], hits: [1.2], line: true, keys: [
      K(0, [0.9, 2.0, -1.1], [0.6, 1.4, -0.7], [0.5, 2.7, 2.2]), K(1.2, [0.75, 2.05, 0.55], [0.7, 1.7, -0.05], [0.75, 2.05, 0.55], 0.3),
      K(2.0, [0.75, 2.05, 0.55], [0.7, 1.7, -0.05], [0.75, 2.05, 0.55]), K(2.8, [0.75, 1.75, 0.5], [0.7, 1.5, -0.1], [0.5, 0.08, 2.4])] },
    highServe: { x: -0.4, z: -2.5, view: [1.15, -1.9, 6.2], hits: [1.2], bar: true, keys: [
      K(0, [0.3, 0.9, -2.8], [0.2, 0.9, -2.4], [0.15, 1.65, -1.95]), K(0.6, [0.5, 0.8, -2.9], [0.3, 1.0, -2.45], [0.15, 1.65, -1.95]),
      K(1.2, [0.15, 1.65, -1.95], [0.2, 1.25, -2.3], [0.15, 1.65, -1.95]), K(2.0, [0.15, 1.65, -1.95], [0.2, 1.25, -2.3], [0.15, 1.65, -1.95]),
      K(2.9, [0.0, 2.0, -1.8], [0.2, 1.4, -2.2], [0.9, 0.08, 2.5], 0.8)] },
    lowServe: { x: -0.4, z: -2.5, view: [0.95, -1.9, 6.2], hits: [1.2], bar: true, keys: [
      K(0, [0.3, 0.6, -2.7], [0.25, 0.9, -2.35], [0.15, 0.85, -1.95]), K(0.6, [0.5, 0.45, -2.85], [0.3, 0.85, -2.45], [0.15, 0.85, -1.95]),
      K(1.2, [0.15, 0.85, -1.95], [0.25, 1.0, -2.3], [0.15, 0.85, -1.95]), K(2.0, [0.15, 0.85, -1.95], [0.25, 1.0, -2.3], [0.15, 0.85, -1.95]),
      K(2.9, [0.0, 1.3, -1.8], [0.25, 1.1, -2.2], [0.9, 0.08, 2.5], 1.3)] },
    netCord: { x: -1.2, z: -2.4, view: [1.2, -0.9, 7.8], hits: [1.2], shakeFrom: 1.2, keys: [
      K(0, [-0.3, 0.7, -2.7], [-0.45, 0.9, -2.3], [-0.6, 0.9, -1.9]), K(0.5, [-0.6, 0.9, -1.95], [-0.5, 1.0, -2.2], [-0.6, 0.9, -1.95]),
      K(1.2, [-0.6, 1.3, -1.8], [-0.5, 1.1, -2.15], [0.35, 1.58, -0.01], 0.45), K(2.0, [-0.6, 1.3, -1.8], [-0.5, 1.1, -2.15], [0.4, 1.62, 0.04]),
      K(2.9, [-0.6, 1.2, -1.9], [-0.5, 1.0, -2.2], [1.0, 0.08, 2.3], 0.2)] },
    bodyHit: { x: 0, z: -2.0, view: [1.05, -1.3, 6], hits: [1.2], keys: [
      K(0, [0.9, 1.5, -1.9], [0.6, 1.0, -1.85], [0.6, 2.0, 2.4]), K(1.2, [1.0, 2.0, -1.9], [0.7, 1.3, -1.9], [0.52, 0.72, -1.75], 0.6),
      K(2.0, [1.0, 2.0, -1.9], [0.7, 1.3, -1.9], [0.52, 0.72, -1.75]), K(2.7, [0.9, 1.6, -1.8], [0.65, 1.1, -1.85], [0.7, 0.08, -0.9], 0.15)] },
    doubleHit: { x: 0, z: -1.7, view: [1.35, -1.2, 6], hits: [0.8, 1.8], keys: [
      K(0, [0.9, 1.0, -1.9], [0.6, 1.0, -1.65], [0.5, 2.5, 1.5]), K(0.8, [0.8, 1.15, -1.2], [0.6, 1.0, -1.5], [0.8, 1.15, -1.2], 0.4),
      K(1.3, [0.85, 1.0, -1.45], [0.6, 1.0, -1.55], [0.8, 2.35, -1.25]), K(1.8, [0.8, 1.7, -1.2], [0.6, 1.3, -1.5], [0.8, 1.7, -1.2]),
      K(2.3, [0.8, 1.7, -1.2], [0.6, 1.3, -1.5], [0.8, 1.7, -1.2]), K(3.0, [0.8, 2.0, -0.9], [0.6, 1.4, -1.4], [0.2, 0.08, 2.2], 0.7)] },
    clear: { x: 0, z: -2.6, view: [1.6, -1.9, 6.8], hits: [1.2], keys: [
      K(0, [1.0, 1.6, -3.2], [0.6, 1.2, -2.7], [0.3, 3.0, 1.0]), K(1.2, [0.7, 2.35, -2.35], [0.6, 1.5, -2.45], [0.7, 2.35, -2.35], 0.9),
      K(2.0, [0.7, 2.35, -2.35], [0.6, 1.5, -2.45], [0.7, 2.35, -2.35]), K(3.0, [0.8, 1.4, -1.9], [0.6, 1.1, -2.3], [-0.3, 0.08, 3.0], 1.5)] },
    serveMiss: { x: -0.4, z: -2.5, view: [0.95, -1.9, 6.2], hits: [], keys: [      /* the racket goes over it, the shuttle drops */
      K(0, [0.3, 0.6, -2.7], [0.25, 0.9, -2.35], [0.15, 1.0, -1.95]), K(0.8, [0.55, 0.5, -2.85], [0.35, 0.9, -2.45], [0.15, 1.0, -1.95]),
      K(1.3, [0.1, 1.45, -1.65], [0.2, 1.15, -2.15], [0.15, 0.55, -1.95]), K(1.8, [0.0, 1.55, -1.55], [0.2, 1.2, -2.1], [0.15, 0.08, -1.95]),
      K(3.0, [0.0, 1.55, -1.55], [0.2, 1.2, -2.1], [0.15, 0.08, -1.95])] },
    jumpServe: { x: -0.4, z: -2.5, view: [0.95, -1.9, 6.2], hits: [1.25], bar: true, jump: 0.45, keys: [
      K(0, [0.3, 0.6, -2.7], [0.25, 0.9, -2.35], [0.15, 0.9, -1.95]), K(0.8, [0.5, 0.5, -2.85], [0.3, 0.9, -2.45], [0.15, 0.95, -1.95]),
      K(1.25, [0.15, 1.02, -1.95], [0.25, 1.35, -2.3], [0.15, 1.02, -1.95]), K(2.0, [0.15, 1.02, -1.95], [0.25, 1.35, -2.3], [0.15, 1.02, -1.95]),
      K(2.9, [0.0, 1.3, -1.8], [0.25, 1.1, -2.2], [0.9, 0.08, 2.5], 1.3)] },
    serveCaught: { x: -1.2, z: -2.4, view: [1.2, -0.9, 7.8], hits: [1.2], shakeFrom: 1.2, turn: -3.4, keys: [     /* seen a little from behind, so the net is a net */
      K(0, [-0.3, 0.7, -2.7], [-0.45, 0.9, -2.3], [-0.6, 0.9, -1.9]), K(0.5, [-0.6, 0.9, -1.95], [-0.5, 1.0, -2.2], [-0.6, 0.9, -1.95]),
      K(1.2, [-0.6, 1.3, -1.8], [-0.5, 1.1, -2.15], [-0.85, 1.6, 0], 0.45), K(3.5, [-0.6, 1.3, -1.8], [-0.5, 1.1, -2.15], [-0.85, 1.6, 0])] },
    sling: { x: 0, z: -1.7, view: [1.35, -1.2, 6], hits: [0.9], carry: [0.9, 2.3], keys: [
      K(0, [0.8, 1.0, -2.2], [0.6, 1.0, -2.0], [0.5, 2.6, 1.8]), K(0.9, [0.8, 1.05, -2.1], [0.6, 1.0, -1.9], [0.8, 1.14, -2.1], 0.5),
      K(1.4, [0.8, 1.05, -2.1], [0.6, 1.0, -1.9], [0.8, 1.14, -2.1]), K(2.3, [0.8, 1.9, -0.9], [0.6, 1.4, -1.4], [0.8, 1.99, -0.9]),
      K(3.1, [0.8, 2.0, -0.75], [0.6, 1.45, -1.3], [0.2, 0.08, 2.4], 0.5)] },
    underNet: { x: 0, z: -1.5, view: [0.7, -0.5, 5.6], hits: [1.2], turn: -2.2, keys: [
      K(0, [0.9, 1.2, -1.8], [0.6, 1.0, -1.6], [0.5, 2.4, 2.0]), K(1.2, [0.75, 0.45, -0.85], [0.6, 0.75, -1.3], [0.55, 0.45, -0.85], 0.3),
      K(1.8, [0.75, 0.45, -0.85], [0.6, 0.75, -1.3], [0.55, 0.45, -0.85]), K(2.3, [0.75, 0.65, -0.65], [0.6, 0.85, -1.2], [0.2, 0.36, 0]),
      K(2.9, [0.75, 0.65, -0.65], [0.6, 0.85, -1.2], [0.2, 0.36, 0]),            /* held under the net, so it is seen */
      K(3.5, [0.75, 0.65, -0.65], [0.6, 0.85, -1.2], [-0.1, 0.08, 1.6])] },
    smash: { x: 0, z: -2.0, view: [1.6, -1.0, 6.5], hits: [1.2], keys: [
      K(0, [1.0, 1.6, -2.6], [0.6, 1.3, -2.1], [0.4, 3.0, 1.2]), K(1.2, [0.75, 2.5, -1.75], [0.6, 1.7, -1.9], [0.75, 2.5, -1.75], 0.6),
      K(2.0, [0.75, 2.5, -1.75], [0.6, 1.7, -1.9], [0.75, 2.5, -1.75]), K(2.5, [0.75, 1.6, -1.2], [0.65, 1.4, -1.6], [0.3, 0.08, 2.4])] },
    lowSave: { x: 0, z: -1.8, view: [1.0, -0.8, 6], hits: [1.2], keys: [
      K(0, [0.9, 1.4, -2.0], [0.6, 1.0, -1.8], [0.4, 2.6, 1.5]), K(1.2, [0.8, 0.2, -1.0], [0.6, 0.65, -1.5], [0.8, 0.2, -1.0], 0.2),
      K(2.0, [0.8, 0.2, -1.0], [0.6, 0.65, -1.5], [0.8, 0.2, -1.0]), K(3.0, [0.8, 1.6, -0.9], [0.6, 1.1, -1.5], [0.2, 0.08, 3.0], 2.2)] },
    netShot: { x: 0, z: -0.95, view: [1.3, -0.2, 5.4], hits: [1.2], keys: [
      K(0, [0.9, 1.5, -1.2], [0.6, 1.1, -1.0], [0.5, 2.4, 1.8]), K(1.2, [0.75, 1.3, -0.4], [0.6, 1.0, -0.75], [0.75, 1.3, -0.4], 0.3),
      K(2.0, [0.75, 1.3, -0.4], [0.6, 1.0, -0.75], [0.75, 1.3, -0.4]), K(2.9, [0.75, 1.5, -0.35], [0.6, 1.1, -0.7], [0.6, 0.08, 0.7], 0.9)] }
  };
  var LOOP = 3.7;
  function sceneAt(sc, t) {
    var k = sc.keys, i = 0;
    while (i < k.length - 2 && t > k[i + 1].t) i++;
    var a = k[i], b = k[i + 1], u = Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t)));
    var r = mix(a.r, b.r, ease(u)), s = mix(a.s, b.s, u); s[1] += 4 * b.arc * u * (1 - u);
    if (sc.carry && t > sc.carry[0] && t < sc.carry[1]) s = [r[0], r[1] + 0.09, r[2]];      /* stays on the strings */
    return { r: r, h: mix(a.h, b.h, ease(u)), s: s };
  }

  /* ---- the screen on top of the 3d court ---- */
  app.innerHTML = '<div class="g-shade" aria-hidden="true"></div><div class="g-top" id="top" hidden></div><div class="g-toast" id="toast" aria-live="polite"></div><div class="g-tag" id="tag" hidden>1,15 m</div>' +
    '<div class="g-name me" id="nameMe" hidden>BẠN</div><div class="g-name" id="nameGoose" hidden>NGỖNG</div>' +
    '<div class="g-loupe" id="loupe" hidden><button type="button" class="g-replay" data-act="replay" aria-label="Xem lại">↻</button></div>' +
    '<div class="g-card" id="card"></div><button class="g-mute" id="mute" type="button" aria-label="Âm thanh"></button>';
  var $ = function (id) { return document.getElementById(id); };
  var card = $('card'), top_ = $('top'), toast = $('toast'), tag = $('tag'), mute = $('mute'), nameMe = $('nameMe'), nameGoose = $('nameGoose'), loupe = $('loupe');
  /* who is who: a name floating over a character, or nothing */
  function name(el, at) {
    el.hidden = !at;
    if (!at) return;
    var p = R.project(at);
    el.style.left = p[0] + 'px'; el.style.top = p[1] + 'px';
  }
  function muteIcon() { mute.textContent = muted ? '🔇' : '🔊'; }
  muteIcon();
  function say(text, kind) { toast.textContent = text; toast.className = 'g-toast'; void toast.offsetWidth; toast.className = 'g-toast show ' + (kind || ''); }

  function hud() {
    var lives = '';
    for (var i = 0; i < 3; i++) lives += '<span class="' + (i < S.lives ? '' : 'gone') + '">🏸</span>';
    top_.innerHTML = '<div class="g-lives" aria-label="' + S.lives + ' / 3">' + lives + '</div><div class="g-score">' + S.score +
      (S.streak >= 4 ? '<small>x' + P.multiplier(S.streak) + ' 🔥' + S.streak + '</small>' : S.streak > 1 ? '<small>🔥' + S.streak + '</small>' : '') + '</div>';
  }

  /* the same two answers on every card: red SAI to the left, green ĐÚNG to the right */
  var NO = 'SAI', YES = 'ĐÚNG';
  function sentence(text) { return '<div class="g-q">' + text + '</div>'; }
  function question(q) {
    if (q.type === 'call') return sentence('Cầu này TRONG sân');     /* serve or rally, singles or doubles: the court shows it */
    if (q.type === 'fact' || q.type === 'rule') return '<div class="g-pic" aria-hidden="true">' + q.pic + '</div>' + sentence(q.q[0]);
    if (q.type === 'side') return '<div class="g-board"><span>ĐIỂM CỦA BẠN</span><b>' + q.score + '</b></div>' +
      sentence('Bạn giao cầu từ bên ' + (q.askRight ? 'PHẢI' : 'TRÁI'));
    return sentence(q.serve ? 'Ngỗng giao cầu đúng luật' : 'Ngỗng chơi đúng luật');
  }
  function showCard() {
    var q = S.q;
    card.className = 'g-card';
    card.style.transform = '';
    card.innerHTML = '<div class="g-time"><i id="bar"></i></div>' + question(q) +
      '<div class="g-choices"><button type="button" class="g-btn no" data-act="no">⬅ ' + NO + '</button>' +
      '<button type="button" class="g-btn yes" data-act="yes">' + YES + ' ➡</button></div>' +
      '<div class="g-stamp yes" id="sYes">' + YES + '</div><div class="g-stamp no" id="sNo">' + NO + '</div>';
  }
  function showVerdict(ok, timedOut) {
    var q = S.q, right = q.yes ? YES : NO;
    card.className = 'g-card ' + (ok ? 'ok' : 'miss');
    card.style.transform = '';
    card.innerHTML = '<div class="g-verdict" role="status"><div><em>' + (ok ? 'Chuẩn!' : (timedOut ? '⏱ Hết giờ!' : 'Trật rồi!') + ' Câu đó ' + right + '.') + '</em>' +
      '<b>' + q.why[0] + '</b></div></div>' +
      (ok ? '' : '<div class="g-choices"><button type="button" class="g-btn go" data-act="next">Tiếp ➜</button></div>');
  }

  function intro() {
    S = { mode: 'intro' };
    top_.hidden = true;
    card.className = 'g-card intro';
    card.innerHTML = '<h1>Cầu Khó Đỡ</h1>' +
      '<p class="g-how"><span class="no">⬅ ' + NO + '</span><span class="yes">' + YES + ' ➡</span></p>' +
      (best() ? '<p class="g-best">🏆 ' + best() + '</p>' : '') +
      '<div class="g-choices"><button type="button" class="g-btn go" data-act="start">Chơi</button></div>';
  }
  function start() {
    var rnd = P.random(seed || (Date.now() % 2147483647));
    S = { mode: 'ask', rnd: rnd, game: P.game(rnd), lives: 3, score: 0, streak: 0, hits: 0, turn: 0 };
    top_.hidden = false;
    nextCard();
  }
  function nextCard() {
    var q = S.q = S.game.next(only);
    S.t0 = clock; S.answered = null; S.beeped = false;
    S.total = P.seconds(q.type, S.turn++);
    S.stage = q.type === 'call' ? P.stage(q.court, S.rnd) : null;
    S.wait = S.stage ? S.stage.land : 0;          /* a line call can be answered once the shuttle is down */
    S.replayAt = null; S.heard = 0;
    S.mode = 'ask';
    hud();
    goose.fallAt = goose.winAt = -9;
    if (S.stage) { goose.tx = S.stage.geese[0][0]; goose.tz = S.stage.geese[0][1]; }
    else if (q.type !== 'fault') { goose.tx = (S.rnd() - 0.5) * 2.4; goose.tz = -3.2; }
    if (q.type === 'fault') { var sc = SCENES[q.scene]; goose.x = goose.tx = sc.x; goose.z = goose.tz = sc.z; }
    else { goose.x = goose.tx; goose.z = goose.tz; if (!S.stage) { goose.hitAt = clock; S.from = gooseRacket(); sfx.hit(); } }
    /* on a serve-side card you stand in the box the sentence names */
    me.x = q.type === 'side' ? (q.askRight ? 1.3 : -1.3) : 0;
    showCard();
    if (S.wait) card.classList.add('waiting');
  }

  function answer(yes, timedOut) {
    if (S.mode !== 'ask' || (!timedOut && clock - S.t0 < S.wait)) return;
    var q = S.q, ok = !timedOut && yes === q.yes, left = 1 - (clock - S.t0 - S.wait) / S.total;
    S.mode = 'reveal'; S.at = clock; S.answered = ok; S.pos = S.shuttle ? S.shuttle.slice() : myRacket();
    if (ok) {
      S.streak++; S.hits++; S.score += P.points(S.streak, left);
      cheer = 1.6; me.swingAt = clock; goose.fallAt = clock + 0.45; shake = calm ? 0 : 0.5; plucked = false;
      sfx.hit(); sfx.good();
      if (S.hits % 5 === 0) { sfx.up(); say('Ngỗng nổi giận! 😤', 'mad'); confetti(); }
      else say(S.streak > 2 ? 'LIỀN ' + S.streak + '!' : ['ĐẬP!', 'BỐP!', 'HAY!'][S.hits % 3], 'good');
      if (navigator.vibrate) navigator.vibrate(20);
    } else {
      S.streak = 0; S.lives--; goose.winAt = clock; sfx.land(); sfx.honk();
      say('QUÁC!', 'bad');
      if (navigator.vibrate) navigator.vibrate([40, 60, 40]);
    }
    hud();
    showVerdict(ok, timedOut);
    if (ok) { var round = S, turn = S.turn; setTimeout(function () { if (S === round && S.turn === turn && S.mode === 'reveal') next(); }, q.type === 'call' ? 1900 : q.type === 'rule' || q.type === 'fault' ? 2400 : 1500); }
  }
  function next() {
    if (S.mode !== 'reveal') return;
    if (S.lives > 0) nextCard(); else finish();
  }
  function finish() {
    var was = best(), score = S.score, hits = S.hits;
    if (score > was) write('bc_rally_best', String(score));
    var title = hits >= 25 ? ['👑', 'Khắc tinh của Ngỗng'] : hits >= 15 ? ['🦅', 'Tay vợt xịn'] :
      hits >= 7 ? ['🙂', 'Cũng được đó'] : ['🤣', 'Ngỗng cười bạn'];
    S = { mode: 'over' };
    top_.hidden = true;
    goose.tx = 0; goose.tz = -1.6; goose.winAt = clock;
    card.className = 'g-card intro';
    card.innerHTML = '<div class="g-pic">' + title[0] + '</div><h1>' + title[1] + '</h1><div class="g-final">' + score + '</div>' +
      '<p>' + (score > was ? '<b>🎉 Kỷ lục mới</b>' : '🏆 ' + was) + '</p>' +
      '<div class="g-choices"><button type="button" class="g-btn go" data-act="start">Phục thù ↻</button></div>';
    if (score > was) confetti();
  }

  function confetti() {
    if (calm) return;
    for (var i = 0; i < 90; i++) bits.push({ p: [(Math.random() - 0.5) * 2, 2.6, (Math.random() - 0.5) * 2 + 0.5], v: [(Math.random() - 0.5) * 4, Math.random() * 4, (Math.random() - 0.5) * 4],
      c: G.hex(['#ffd23f', '#ff5d8f', '#4cc9f0', '#7ae582', '#ffffff'][i % 5]), r: Math.random() * 6, life: 1.6 + Math.random() });
  }

  /* the goose loses a few feathers every time you hit it back */
  function pluck() {
    if (calm) return;
    for (var i = 0; i < 22; i++) bits.push({ p: [goose.x + (Math.random() - 0.5) * 0.6, 0.7 + Math.random() * 0.7, goose.z + (Math.random() - 0.5) * 0.5],
      v: [(Math.random() - 0.5) * 2.6, 1 + Math.random() * 2.6, (Math.random() - 0.3) * 2.4], c: G.hex(i % 3 ? '#fdfbf4' : '#efe4c8'), r: Math.random() * 6, life: 1.8 + Math.random(), feather: true });
  }
  /* where the shuttle has just been */
  function streak(p) {
    var last = trail[trail.length - 1];
    if (last && Math.hypot(p[0] - last.p[0], p[1] - last.p[1], p[2] - last.p[2]) < 0.03) return;
    trail.push({ p: p.slice(), at: clock });
  }

  /* ---- one frame ---- */
  /* the close-up: the server while the shuttle is still in hand (that is what a serve looks like), then the landing spot */
  function closeUp() {
    var st = S.stage, t2 = clock - (S.replayAt === null ? S.t0 : S.replayAt);
    if (st.serve && t2 < st.segs[0].t0 + 0.3) {
      var g = st.geese[0], side = g[0] < 0 ? 1 : -1;
      return { server: true, fov: 0.6, cam: { p: [g[0] + side * 2.7, 2, g[1] + 3.3], t: [g[0] + 0.15, 0.95, g[1] + 0.3] } };
    }
    if (clock - S.t0 < S.wait) return null;
    return { server: false, fov: 0.55, cam: { p: [st.spot[0], 3, st.spot[2] + 1.1], t: [st.spot[0], 0, st.spot[2]] } };
  }

  function frame(dt) {
    var q = S.q, mode = S.mode, want, i;
    var g = { x: goose.x, z: goose.z, hop: 0, lean: 0, flap: 0 }, showMe = false, netShake = 0, fault = mode !== 'intro' && mode !== 'over' && q && q.type === 'fault';
    var call = q && q.type === 'call' && (mode === 'ask' || mode === 'reveal');
    cheer = Math.max(0, cheer - dt); shake = Math.max(0, shake - dt);
    goose.x = lerp(goose.x, goose.tx, 1 - Math.exp(-dt * 6)); goose.z = lerp(goose.z, goose.tz, 1 - Math.exp(-dt * 6));
    tag.hidden = true;

    if (mode === 'intro' || mode === 'over') {
      var a = calm ? 0.6 : 0.6 + Math.sin(clock * 0.35) * 0.55;
      want = { p: [Math.sin(a) * 6.2 + goose.x, 2.7, goose.z + Math.cos(a) * 6.2], t: [goose.x, 0.9, goose.z] };
      g.hop = Math.abs(Math.sin(clock * (mode === 'over' ? 8 : 3))) * (mode === 'over' ? 0.35 : 0.12);
      g.flap = Math.max(0, Math.sin(clock * (mode === 'over' ? 16 : 6)));
      g.honk = (clock % 3) < 0.25; g.mad = mode !== 'over';
    } else if (fault) {
      var sc = SCENES[q.scene], t = (clock - S.t0) % LOOP, now = sceneAt(sc, t), then = sceneAt(sc, t + 0.03);
      var v = sc.view;                                       /* from the side, so the net and the heights can be judged */
      want = { p: [sc.x + v[2], v[0] + 0.8, v[1] + v[2] * 0.08 + (sc.turn || 0)], t: [sc.x + 0.3, v[0], v[1]] };
      var hop = sc.jump ? sc.jump * ease((t - 0.8) / 0.45) * (1 - ease((t - 2) / 0.4)) : 0;
      g = { x: goose.x = sc.x, z: goose.z = sc.z, hand: now.h, head: now.r, hop: hop, flap: 0 };
      var dir = [then.s[0] - now.s[0], then.s[1] - now.s[1], then.s[2] - now.s[2]];
      if (Math.hypot(dir[0], dir[1], dir[2]) < 0.005) dir = [0, -0.4, 1];
      G.shuttle(R, now.s, dir, 1.15); G.shadow(R, now.s[0], now.s[2], 0.14, 0.35);
      for (i = 0; i < sc.hits.length; i++) burst(sc.hits[i] === 1.2 || sc.hits.length > 1 ? sceneAt(sc, sc.hits[i]).s : now.s, t - sc.hits[i], q.scene === 'netTouch' ? [0.72, 1.48, 0] : null);
      if (sc.shakeFrom && t > sc.shakeFrom && t < sc.shakeFrom + 0.6) netShake = 1 - (t - sc.shakeFrom) / 0.6;
      if (sc.line) R.draw('box', G.M(sc.x + 0.74, 2.15, 0, 0.015, 1.15, 0.015), [1, 1, 1], { flat: 1, alpha: 0.7 });     /* the net, carried up */
      if (sc.bar) {
        R.draw('box', G.M(sc.x + 0.55, 1.15, sc.z + 0.55, 1.5, 0.02, 0.02), G.colors.yellow, { flat: 1 });
        R.draw('box', G.M(sc.x + 1.3, 1.15, sc.z, 0.02, 0.02, 1.1), G.colors.yellow, { flat: 1 });
        R.draw('tube', G.M(sc.x + 1.3, 0.575, sc.z + 0.55, 0.015, 1.15, 0.015), G.colors.yellow, { flat: 1 });
        var at = R.project([sc.x + 1.3, 1.15, sc.z + 0.55]);
        tag.hidden = false; tag.style.left = at[0] + 'px'; tag.style.top = at[1] + 'px';
      }
    } else if (call) {
      /* the point is played out: who is on court and how the shuttle was hit say what kind of call it is */
      var c = q.court, st = S.stage, spot = st.spot, down = clock - S.t0 >= S.wait;
      var t2 = clock - (S.replayAt === null ? S.t0 : S.replayAt), flying = t2 < st.land, seg = null;
      for (i = 0; i < st.segs.length; i++) if (t2 >= st.segs[i].t0 && t2 < st.segs[i].t1) seg = st.segs[i];
      for (i = S.heard; i < st.segs.length && t2 >= st.segs[i].t0; i++) { sfx.hit(); S.heard++; }
      if (flying) {
        var p = st.segs[0].from, ahead = [p[0], p[1] - 0.6, p[2] + 0.8];     /* held, waiting to be served */
        if (seg) {
          var k = (t2 - seg.t0) / (seg.t1 - seg.t0);
          p = flight(seg.from, seg.to, k, seg.high); ahead = flight(seg.from, seg.to, k + 0.03, seg.high);
          streak(p);
          burst(seg.from, t2 - seg.t0);
        }
        G.shuttle(R, p, [ahead[0] - p[0], ahead[1] - p[1], ahead[2] - p[2]], seg ? 1.6 : 2.2);
        G.shadow(R, p[0], p[2], 0.18, 0.3);
        /* a ring around a shuttle that is waiting to be served, so it shows against the white goose */
        if (!seg) R.draw('ring', G.M(p[0], p[1], p[2] + 0.02, 0.24, 0.24, 0.025), G.colors.yellow, { flat: 1 });
      }
      if (down) {
        if (!S.beeped) { S.beeped = true; sfx.land(); card.classList.remove('waiting'); }
        /* the exact spot, then the shuttle lying beside it so it never hides the line */
        R.draw('disc', G.M(spot[0], 0.011, spot[2], 0.068, 1, 0.068), G.colors.dorange, { flat: 1 });
        var pulse = 0.17 + (calm ? 0 : Math.sin(clock * 6) * 0.025);
        R.draw('ring', G.M(spot[0], 0.012, spot[2], pulse, pulse, 0.02, 0, Math.PI / 2), G.colors.yellow, { flat: 1 });
        if (!flying) {
          G.shuttle(R, [spot[0] + (spot[0] > 0 ? -0.28 : 0.28), 0.085, spot[2] + 0.1], [spot[0] > 0 ? 1 : -1, -0.1, -0.35], 1);
          var lastSeg = st.segs[st.segs.length - 1];                      /* the path of the last shot, as dots */
          for (i = 1; i < 14; i++) { var dot = flight(lastSeg.from, spot, i / 14, lastSeg.high); R.draw('sphere', G.M(dot[0], dot[1], dot[2], 0.04, 0.04, 0.04), [1, 0.93, 0.6], { flat: 1, alpha: 0.8 }); }
        }
        if (mode === 'reveal') {
          var area = P.area(c);
          R.draw('plane', G.M((area.x0 + area.x1) / 2 - P.WIDTH / 2, 0.007, (area.y0 + area.y1) / 2, area.x1 - area.x0, 1, area.y1 - area.y0), G.colors.yellow, { flat: 1, alpha: 0.42 });
        }
      }
      want = { p: [0, 8.4, 13.8], t: [0, 0, 0.6] };

      var down2 = clock - goose.fallAt, up2 = clock - goose.winAt;
      st.geese.forEach(function (at, n) {
        var o = { x: at[0], z: at[1], lady: n === 1, t: clock + n * 1.3, hop: Math.abs(Math.sin(clock * 4 + n)) * 0.03, flap: 0 };
        var hit = null;
        st.segs.forEach(function (sg) { if (sg.by[0] === 'goose' && sg.by[1] === n && t2 >= sg.t0 - 0.25) hit = sg; });
        if (st.serve && n === 0) {
          /* racket low, then a tap from below */
          var u = ease((t2 - st.segs[0].t0 + 0.2) / 0.4);
          o.head = mix([at[0] + 0.75, 0.5, at[1] - 0.15], [at[0] + 0.25, 1.05, at[1] + 0.7], u);
          o.hand = mix([at[0] + 0.55, 0.85, at[1] + 0.05], [at[0] + 0.5, 0.95, at[1] + 0.35], u);
        } else if (hit) {
          var v = ease((t2 - hit.t0 + 0.2) / 0.35);
          o.head = mix([at[0] + 0.9, 2.1, at[1] - 0.35], [at[0] + 0.55, 1.7, at[1] + 0.65], v);
          o.hand = mix([at[0] + 0.55, 1.2, at[1] - 0.05], [at[0] + 0.55, 1.15, at[1] + 0.3], v);
        }
        if (down2 >= 0 && down2 < 3) { o.lean = -1.35 * ease(down2 / 0.3); o.x += 0.9 * ease(down2 / 0.35); o.hop = 0.25 * Math.sin(Math.min(1, down2 / 0.35) * Math.PI); o.honk = true; o.head = o.hand = null; }
        if (up2 >= 0 && up2 < 30) { o.hop = Math.abs(Math.sin(up2 * 9 + n)) * 0.4; o.flap = Math.max(0, Math.sin(up2 * 18)); o.honk = (up2 % 0.7) < 0.35; o.mad = false; o.head = o.hand = null; }
        G.goose(R, tex, o);
      });
      st.you.forEach(function (at, n) {
        var swung = 0;
        st.segs.forEach(function (sg) { if (sg.by[0] === 'you' && sg.by[1] === n) { var d = t2 - sg.t0 + 0.15; if (d > 0 && d < 0.45) swung = Math.sin(d / 0.45 * Math.PI); } });
        G.player(R, tex, { x: at[0], z: at[1], mate: n === 1, swing: swung, hop: swung * 0.2 });
      });
      S.shuttle = null;
    } else {
      /* a rally: the question rides on the shuttle, and its flight is the time you have */
      showMe = true;
      want = { p: [me.x * 0.3, 4.6, 10.8], t: [0, 1.0, 0] };
      if (mode === 'ask') {
        var k = (clock - S.t0) / S.total;
        S.shuttle = flight(S.from, myRacket(), k, 2.7);
        var nx = flight(S.from, myRacket(), k + 0.01, 2.7);
        var fx = nx[0] - S.shuttle[0], fy = nx[1] - S.shuttle[1], fz = nx[2] - S.shuttle[2], len = Math.hypot(fx, fy, fz) || 1;
        G.shuttle(R, S.shuttle, [fx / len + 0.9, fy / len, fz / len * 0.5], 1.7);    /* turned a little, so the feathers show */
        G.shadow(R, S.shuttle[0], S.shuttle[2], 0.22, 0.3);
        streak(S.shuttle);
      }
      if (q.type === 'side') R.draw('plane', G.M((q.askRight ? 1 : -1) * 1.3, 0.007, 4.34, 2.55, 1, 4.68), G.colors.yellow, { flat: 1, alpha: 0.4 });
    }

    if (mode === 'reveal' && !fault && !call) {
      var since = clock - S.at, end = S.answered ? [goose.x + 1.4, 0.08, goose.z + 0.4] : [me.x - 0.6, 0.08, me.z - 0.3];
      var from = S.answered ? myRacket() : S.pos, sp = since < 0.5 ? mix(from, end, ease(since / 0.5)) : end;
      G.shuttle(R, sp, [end[0] - from[0], end[1] - from[1], end[2] - from[2]], 1.5);
      if (since < 0.5) streak(sp);
      if (S.answered) burst(myRacket(), since);
    }

    /* the goose reacts */
    if (!fault && mode !== 'intro' && mode !== 'over') {
      var hit = clock - goose.hitAt;
      if (hit < 0.35) { g.head = [goose.x + 0.55, 1.9 - hit * 1.6, goose.z + 0.2 + hit * 2]; g.hand = [goose.x + 0.55, 1.15, goose.z + 0.2 + hit]; }
      g.x = goose.x; g.z = goose.z; g.hop = Math.abs(Math.sin(clock * 5)) * 0.05; g.flap = Math.max(0, Math.sin(clock * 5)) * 0.4;
      var fell = clock - goose.fallAt, won = clock - goose.winAt;
      if (fell >= 0 && !plucked) { plucked = true; pluck(); }
      if (fell >= 0 && fell < 3) { g.lean = -1.35 * ease(fell / 0.3); g.x += 0.9 * ease(fell / 0.35); g.hop = 0.25 * Math.sin(Math.min(1, fell / 0.35) * Math.PI); g.honk = true; }
      if (won >= 0 && won < 30) { g.hop = Math.abs(Math.sin(won * 9)) * 0.4; g.flap = Math.max(0, Math.sin(won * 18)); g.honk = (won % 0.7) < 0.35; g.mad = false; }
    }
    if (fault && mode === 'reveal') { g.mad = !S.answered; g.honk = !S.answered; }
    g.t = clock;
    if (!call) G.goose(R, tex, g);
    if (showMe || mode === 'intro') {
      var sw = clock - me.swingAt, swing = sw >= 0 && sw < 0.45 ? Math.sin(sw / 0.45 * Math.PI) : 0;
      G.player(R, tex, { x: me.x, z: me.z, swing: swing, hop: swing * 0.45 });
    }

    for (i = bits.length - 1; i >= 0; i--) {
      var b = bits[i];
      b.life -= dt; b.v[1] -= (b.feather ? 3.5 : 6) * dt;
      if (b.feather) { b.v[0] *= 1 - dt * 1.5; b.v[2] *= 1 - dt * 1.5; if (b.v[1] < -0.5) b.v[1] = -0.5; b.p[0] += Math.sin(clock * 5 + b.r) * dt * 0.35; }
      for (var j = 0; j < 3; j++) b.p[j] += b.v[j] * dt * (j === 1 && b.v[1] < 0 && !b.feather ? 0.35 : 1);
      if (b.life <= 0 || b.p[1] < 0) bits.splice(i, 1);
      else if (b.feather) R.draw('sphere', G.M(b.p[0], b.p[1], b.p[2], 0.035, 0.008, 0.11, b.r + clock * 2, Math.sin(clock * 5 + b.r) * 0.6), b.c, { ink: 0.005 });
      else R.draw('box', G.M(b.p[0], b.p[1], b.p[2], 0.09, 0.015, 0.06, b.r + clock * 4, b.r + clock * 7), b.c, { flat: 1 });
    }
    for (i = trail.length - 1; i >= 0; i--) {
      var age = (clock - trail[i].at) / 0.28, q2 = trail[i].p;
      if (age >= 1) { trail.splice(i, 1); continue; }
      if (age > 0.12) R.draw('sphere', G.M(q2[0], q2[1], q2[2], 0.09 * (1 - age), 0.09 * (1 - age), 0.09 * (1 - age)), [1, 0.95, 0.7], { flat: 1, alpha: 0.6 * (1 - age) });
    }

    G.court(R, P, tex, clock, cheer, netShake, fault ? SCENES[q.scene].x + 0.74 : undefined);

    var playing = mode === 'ask' || mode === 'reveal';
    name(nameMe, call ? [S.stage.you[0][0], 1.85, S.stage.you[0][1]] : showMe && playing ? [me.x, 1.85, me.z] : null);
    name(nameGoose, playing && !call ? [g.x, 1.95, g.z] : null);

    var k2 = calm ? 1 : 1 - Math.exp(-dt * 5);
    cam.p = mix(cam.p, want.p, k2); cam.t = mix(cam.t, want.t, k2);
    /* keep the court in the part of the screen the card leaves free: above it, or left of it in a wide window */
    var h = canvas.clientHeight || 1, w = canvas.clientWidth || 1, docked = card.offsetLeft > w * 0.3;
    /* a line call also has a close-up of the spot, in its own box just above the card */
    loupe.hidden = !call;
    var look = call ? closeUp() : null;
    if (call) { loupe.style.bottom = (h - card.offsetTop + 8) + 'px'; loupe.style.visibility = look ? '' : 'hidden'; loupe.classList.toggle('server', !!look && look.server); }
    var free = (top_.hidden ? 0 : top_.offsetTop + top_.offsetHeight) + ((call && !docked ? loupe.offsetTop : card.offsetTop) || h);
    lift = lerp(lift, docked ? 0.04 : Math.max(0, 1 - free / h), k2);
    aside = lerp(aside, docked ? (w - card.offsetLeft) / w : 0, k2);
    var j2 = shake > 0.3 ? (shake - 0.3) * 0.6 : 0;
    R.render({ p: [cam.p[0] + Math.sin(clock * 90) * j2, cam.p[1] + Math.cos(clock * 77) * j2, cam.p[2]], t: cam.t }, lift, [0.06, 0.08, 0.19], aside,
      look ? { x: loupe.offsetLeft + 4, y: loupe.offsetTop + 4, w: loupe.offsetWidth - 8, h: loupe.offsetHeight - 8, fov: look.fov, cam: look.cam } : null);

    if (S.mode === 'ask') {
      var left = 1 - Math.max(0, clock - S.t0 - S.wait) / S.total, bar = $('bar');
      if (bar) { bar.style.transform = 'scaleX(' + Math.max(0, left) + ')'; bar.className = left < 0.3 ? 'low' : ''; }
      if (left <= 0) answer(null, true);
    }
  }
  /* a little star where something is struck */
  function burst(p, age, where) {
    if (age < 0 || age > 0.45) return;
    var at = where || p, r = 0.09 + age * 0.9;
    for (var i = 0; i < 8; i++) {
      var a = i * Math.PI / 4, d = [0, Math.sin(a), Math.cos(a)];
      R.draw('tube', G.between([at[0], at[1] + d[1] * r * 0.5, at[2] + d[2] * r * 0.5], [at[0], at[1] + d[1] * r, at[2] + d[2] * r], 0.02), G.colors.yellow, { flat: 1 });
    }
  }

  /* ---- input: swipe anywhere, buttons or arrow keys ---- */
  var x0 = 0, dx = 0, swiping = false;
  function paint() {
    card.style.transform = 'translateX(' + dx + 'px) rotate(' + dx / 28 + 'deg)';
    var y = $('sYes'), n = $('sNo');
    if (y) { y.style.opacity = Math.max(0, Math.min(1, dx / 70)); n.style.opacity = Math.max(0, Math.min(1, -dx / 70)); }
  }
  document.addEventListener('pointerdown', function (e) {
    wake();
    if (S.mode !== 'ask' || e.target.closest('button')) return;
    swiping = true; x0 = e.clientX; dx = 0; card.classList.remove('back');
  });
  document.addEventListener('pointermove', function (e) { if (swiping && S.mode === 'ask') { dx = e.clientX - x0; paint(); } });
  function up(cancelled) {
    if (!swiping) return;
    swiping = false;
    if (!cancelled && Math.abs(dx) > Math.min(110, card.offsetWidth * 0.25)) answer(dx > 0);
    if (S.mode === 'ask') { card.classList.add('back'); dx = 0; paint(); }
  }
  document.addEventListener('pointerup', function () { up(false); });
  document.addEventListener('pointercancel', function () { up(true); });
  app.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    wake();
    if (b === mute) { muted = !muted; write('bc_play_mute', muted ? '1' : '0'); muteIcon(); wake(); return; }
    var act = b.getAttribute('data-act');
    if (act === 'replay') { if (S.stage && clock - S.t0 >= S.wait) { S.replayAt = clock; S.heard = 0; } return; }
    if (act === 'start') start(); else if (act === 'next') next(); else if (act) answer(act === 'yes');
  });
  document.addEventListener('keydown', function (e) {
    if (e.repeat) return;
    wake();
    if (e.key === 'ArrowLeft') answer(false);
    else if (e.key === 'ArrowRight') answer(true);
    else if (e.key === 'Enter' && !(e.target.closest && e.target.closest('button'))) { if (S.mode === 'reveal') next(); else if (S.mode !== 'ask') start(); }
  });

  if (!R) {
    card.className = 'g-card intro';
    card.innerHTML = '<h1>Cầu Khó Đỡ</h1><p>Máy này không vẽ được 3D. Thử trình duyệt khác nhé.</p>';
    mute.hidden = true;
    return;
  }
  intro();
  var last = null, pace = 1 / 60, seen = 0;
  requestAnimationFrame(function loop(ms) {
    var dt = last === null ? 0 : Math.min(0.05, (ms - last) / 1000);   /* time away from the page does not count */
    /* a phone that cannot keep up stops drawing cast shadows */
    if (dt > 0 && !document.hidden) { pace += (dt - pace) * 0.05; if (++seen > 120 && pace > 0.031) R.shadows = false; }
    last = ms; clock += dt;
    frame(dt);
    requestAnimationFrame(loop);
  });
})();
