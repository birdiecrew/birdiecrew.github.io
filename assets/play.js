/* Cầu Khó Đỡ: one match against a goose, first to 15, with you as the umpire. Every question is something
   that happens on court, and you make the call. Only scores, a nickname and the sound switches are remembered. */
(function () {
  var P = window.PLAY, G = window.PLAY3D, A = window.PLAYSOUND, sfx = A.sfx, B = window.PLAYBOARD, L = window.PLAYLANG, tr = window.PLAYLANG.t, app = document.getElementById('app'), canvas = document.getElementById('scene');
  var V = window.PLAYSCENES, SCENES = V.SCENES, LOOP = V.LOOP, sceneAt = V.sceneAt;
  var params = new URLSearchParams(location.search);
  var seed = Number(params.get('seed')) || 0;            /* ?seed=5 repeats a match */
  var only = params.get('only');                          /* ?only=line|side|fault|let|ok, or one scene's name */
  if (['line', 'side', 'fault', 'let', 'ok'].indexOf(only) < 0 && !SCENES[only]) only = null;
  var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var R = G && G.init(canvas), tex = R && G.scenery(R);
  var redraw = null;                                      /* paints the card on screen again, after the language changes */

  function read(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function write(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } }
  function best() { return Number(read('bc_rally_best')) || 0; }
  /* the acted moments this phone has shown, so that the next match starts with ones it has not */
  var shown = [];
  try { shown = [].concat(JSON.parse(read('bc_play_seen')) || []); } catch (e) { shown = []; }

  /* ---- sound ---- */
  var muted = read('bc_play_mute') === '1', noMusic = read('bc_play_nomusic') === '1';
  A.setup(muted, noMusic);
  var forced = P.ELEMENTS.indexOf(params.get('fx')) >= 0 ? params.get('fx') : null;   /* ?fx=fire: always that one, switched on */
  var fxOff = !forced && read('bc_play_fx') !== '1';                                    /* effects are off until asked for */
  /* a quiet word beside ✨, for someone who has never touched it: on a few visits, then never again */
  var tips = Number(read('bc_play_fxtip')) || 0, tipping = !forced && read('bc_play_fx') === null && tips < 3, told = false;
  L.set(read('bc_play_lang'));                            /* Vietnamese unless English was chosen */
  /* the leaderboard's week: its number, and this phone's best and number of matches in it */
  var week = P.week(new Date()), kept = null;        /* kept: for a phone that will not let the page store anything */
  function weekly() {
    var w;
    try { w = JSON.parse(read('bc_rally_week')); } catch (e) { w = null; }
    w = w || kept;
    return w && w.seed === week.seed ? w : { seed: week.seed, best: 0, tries: 0 };
  }

  /* ---- the game ---- */
  var S = { mode: 'intro' };
  var clock = 0, cheer = 0, shake = 0, punch = 0, ticked = 0, bubble = null, bits = [], trail = [], plucked = true;
  /* how the hall and the goose look at each level */
  var MOODS = [['#1f8a63', '#177452', [1, 1, 1]], ['#2a6fc4', '#1f559b', [1.35, 0.92, 0.75]], ['#7a4cc4', '#5c389a', [0.85, 0.85, 1.4]], ['#b93c4c', '#8f2b39', [1.45, 0.7, 0.8]]]
    .map(function (m) { return { mat: G && G.hex(m[0]), edge: G && G.hex(m[1]), wall: m[2], party: 0 }; });
  var OUCH = ['Á đau!', 'Ối!', 'Lông tui!', 'Ăn gian!'], TEASE = ['Gà quá!', 'Dễ mà!', 'Trả lông đây!', 'Hehe!'];
  function fever() { return (S.mode === 'ask' || S.mode === 'reveal') && S.streak >= 4; }
  function level() { return S.level || 1; }
  function tune() { A.mode(S.mode === 'intro' ? 'menu' : fever() ? 'fever' : 'play', level()); }
  var goose = { x: 0, z: -1.6, tx: 0, tz: -1.6, fallAt: -9, winAt: -9 };
  var server = { x: 0, tx: 0, z: 1.1, tz: 1.1 };                          /* the goose that walks to its service court */
  var cam = { p: [3.5, 2.6, 4.2], t: [0, 0.9, -1.4] }, lift = 0.1, aside = 0;

  function lerp(a, b, k) { return a + (b - a) * k; }
  function mix(a, b, k) { return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)]; }
  function ease(k) { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); }
  function spotOf(c) { return [c.x - P.WIDTH / 2, 0.075, c.y]; }
  /* a flight from a to b, k from 0 to 1, arcing `high` metres */
  var flight = P.flight;

  /* ---- the screen on top of the 3d court ---- */
  var REPLAY = '<button type="button" class="g-replay" data-act="replay">↻</button>';
  app.innerHTML = '<div class="g-shade" aria-hidden="true"></div><div class="g-dark" id="dark" aria-hidden="true"></div><div class="g-top" id="top" hidden></div><div class="g-toast" id="toast" aria-live="polite"></div><div class="g-tag" id="tag" hidden></div>' +
    '<div class="g-loupe" id="loupe" hidden>' + REPLAY + '</div>' +
    '<div class="g-name" hidden></div><div class="g-name" hidden></div><div class="g-name" hidden></div><div class="g-name" hidden></div>' +
    '<div class="g-say" id="say" hidden></div><div class="g-flash" id="flash" aria-hidden="true"></div><div class="g-float" id="float" aria-hidden="true"></div>' +
    '<div class="g-card" id="card"></div><button class="g-mute g-view" id="camera" type="button" hidden>🎥</button><button class="g-mute" id="mute" type="button"></button><button class="g-mute g-tune" id="tune" type="button">🎵</button>' +
    '<div class="g-hint" id="hint" hidden></div><button class="g-mute g-fx" id="fx" type="button">✨</button><button class="g-tip" id="fxtip" type="button" hidden></button>' +
    '<div class="g-lang" role="group" aria-label="Language"><button type="button" data-lang="en" lang="en">EN</button><button type="button" data-lang="vi" lang="vi">VN</button></div>';
  var $ = function (id) { return document.getElementById(id); };
  var card = $('card'), top_ = $('top'), toast = $('toast'), tag = $('tag'), mute = $('mute'), loupe = $('loupe');
  var tags = app.querySelectorAll('.g-name');
  var speech = $('say'), flash = $('flash'), float_ = $('float'), tuneBtn = $('tune'), dark = $('dark'), camBtn = $('camera'), hint = $('hint'), fxBtn = $('fx'), tip = $('fxtip');
  /* the camera button goes round these; the first is the game's own choice for each moment */
  var VIEWS = [{ name: 'Góc tự động' }, { name: 'Nhìn từ trên', p: [0, 15, 3.5], t: [0, 0, 0.2] }, { name: 'Nhìn từ bên sân', p: [8, 4.8, 4.5], t: [0, 0.4, -0.3] }], viewing = 0;
  /* start a CSS animation again from the beginning */
  function again(el, cls) { el.className = cls; void el.offsetWidth; el.className = cls + ' show'; }
  /* something floating over a spot on court, or nothing */
  function name(el, at) {
    el.hidden = !at;
    if (!at) return;
    var p = R.project(at);
    el.style.left = p[0] + 'px'; el.style.top = p[1] + 'px';
  }
  /* each goose's name, over its head, for the first moments of a card; after that only the one at fault is named (and the
     coach, which is a job and not a name). Faint while the shuttle passes behind, gone while that goose is talking */
  function names(marks, shuttle, words, early) {
    var placed = [], hot = shuttle && R.project(shuttle);
    for (var i = 0; i < tags.length; i++) {
      var el = tags[i], m = marks[i];
      var talking = !!m && !!words && Math.abs(words.at[0] - m.at[0]) < 0.1 && Math.abs(words.at[2] - m.at[2]) < 0.1;
      el.hidden = !m || talking && !m.blame;
      if (el.hidden) continue;
      var p = R.project(m.at);
      placed.forEach(function (o) { if (Math.abs(p[0] - o[0]) < 80 && Math.abs(p[1] - o[1]) < 20) p[1] = o[1] - 20; });
      var quiet = !early && !m.blame && m.who >= 0;
      if (S.mode !== 'reveal' || !quiet) placed.push(p);                     /* a faded name takes no room from the red one */
      el.hidden = p[0] > card.offsetLeft && p[1] > card.offsetTop;            /* never on top of the buttons */
      el.textContent = m.name || S.cast[m.who].n;
      var half = el.offsetWidth / 2, tall = el.offsetHeight;                    /* clear of the buttons down the left */
      [mute, tuneBtn, app.querySelector('.g-lang'), fxBtn, camBtn].forEach(function (b) { if (!b.hidden && p[0] - half < b.offsetLeft + b.offsetWidth && p[1] > b.offsetTop && p[1] - tall < b.offsetTop + b.offsetHeight) p[0] = b.offsetLeft + b.offsetWidth + 6 + half; });
      el.style.left = p[0] + 'px'; el.style.top = p[1] + 'px';
      /* anything being said right there goes above the red name, its own words or its partner's */
      if (m.blame && words && Math.abs(parseFloat(speech.style.left) - p[0]) < 70 && Math.abs(parseFloat(speech.style.top) - p[1]) < 30) speech.style.top = (p[1] - 30) + 'px';
      el.classList.toggle('blame', m.blame);
      el.classList.toggle('gone', quiet);
      el.classList.toggle('faint', !m.blame && !!hot && Math.abs(hot[0] - p[0]) < 48 && Math.abs(hot[1] - p[1] + 9) < 24);
    }
  }
  function muteIcon() { mute.textContent = muted ? '🔇' : '🔊'; tuneBtn.className = 'g-mute g-tune' + (muted || noMusic ? ' off' : ''); }
  muteIcon();
  function fxIcon() { fxBtn.className = 'g-mute g-fx' + (fxOff ? ' off' : ''); fxBtn.setAttribute('aria-pressed', String(!fxOff)); }
  fxIcon();
  fxBtn.hidden = !!calm;                                  /* a phone that asks for less motion gets none to switch off */
  /* the words outside the card */
  function labels() {
    document.documentElement.lang = L.now;
    document.title = tr('VM Badminton | Cầu Khó Đỡ');
    mute.setAttribute('aria-label', tr('Âm thanh')); camBtn.setAttribute('aria-label', tr('Đổi góc nhìn')); tuneBtn.setAttribute('aria-label', tr('Nhạc')); tag.textContent = tr('1,15 m');
    fxBtn.setAttribute('aria-label', tr('Hiệu ứng')); hint.textContent = tr('👆 Chạm để bật tiếng');
    tip.textContent = tr('🔥❄️⚡ Bật hiệu ứng?');
    loupe.firstChild.setAttribute('aria-label', tr('Xem lại'));
    Array.prototype.forEach.call(app.querySelectorAll('[data-lang]'), function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-lang') === L.now)); });
  }
  labels();
  function language(lang) {
    write('bc_play_lang', L.set(lang));
    labels();
    if (S.mode === 'ask' || S.mode === 'reveal') hud();
    if (redraw) redraw();
  }
  function say(text, kind) { toast.textContent = text; toast.className = 'g-toast'; void toast.offsetWidth; toast.className = 'g-toast show ' + (kind || ''); }

  function hud() {
    top_.innerHTML = '<div class="g-match" aria-label="' + tr('Trọng tài {you}, Ngỗng {goose}', S) + '"><span>' + tr('TRỌNG TÀI') + '</span><b>' + S.you + '</b><i>–</i><b>' + S.goose + '</b><span>' + tr('NGỖNG') + '</span></div>' +
      '<div class="g-score">' + S.score + (S.streak >= 4 ? '<small>x' + P.multiplier(S.streak) + ' 🔥' + S.streak + '</small>' : S.streak > 1 ? '<small>🔥' + S.streak + '</small>' : '') + '</div>';
  }

  /* the umpire's four calls, always in the same places; a swipe or an arrow key goes the way the arrow on the button points */
  var NAMES = { fault: 'LỖI', ok: 'HỢP LỆ', out: 'NGOÀI', let: 'ĐÁNH LẠI', left: 'BÊN TRÁI', right: 'BÊN PHẢI' };
  var CALLS = [['fault', '← Lỗi'], ['ok', 'Hợp lệ →'], ['out', '↓ Ngoài'], ['let', 'Đánh lại ↑']];
  var SIDES = [['left', '← Trái'], ['right', 'Phải →']];
  function buttons(list) {
    return '<div class="g-choices">' + list.map(function (c) { return '<button type="button" class="g-btn ' + c[0] + '" data-call="' + c[0] + '">' + tr(c[1]) + '</button>'; }).join('') + '</div>';
  }
  function showCard() {
    var q = S.q;
    redraw = function () { var waiting = card.classList.contains('waiting'); showCard(); if (waiting) card.classList.add('waiting'); };
    card.className = 'g-card ask';
    card.style.transform = '';
    card.innerHTML = '<div class="g-time"><i id="bar"></i></div>' +
      (q.type === 'scene' ? REPLAY : '') +
      (q.type === 'side' ? '<div class="g-board"><span>' + tr('NẾU NGỖNG CÓ') + '</span><b>' + q.score + '</b><span>' + tr('ĐIỂM') + '</span></div><div class="g-q">' + tr('Đứng giao bên nào?') + '</div>' + buttons(SIDES)
        : '<div class="g-q"><span class="w-see">' + tr('👀 Xem kỹ…') + '</span><span class="w-call">' + tr('Trọng tài gọi gì?') + '</span></div>' + buttons(CALLS)) +
      '<div class="g-stamp" id="stamp"></div>';
    if (q.type === 'scene') card.children[1].setAttribute('aria-label', tr('Xem lại'));
  }
  function showVerdict(right, timedOut) {
    var q = S.q, call = { call: tr(NAMES[q.call]) };
    if (right && S.said !== q.call) call.call += ' = ' + tr(NAMES[S.said]);      /* "out" called as a fault */
    redraw = function () { showVerdict(right, timedOut); };
    card.className = 'g-card ' + (right ? 'ok' : 'miss');
    card.style.transform = '';
    card.innerHTML = (q.type === 'scene' ? REPLAY : '') + '<div class="g-verdict" role="status"><em>' + (right ? tr('Chuẩn! {call}', call) : timedOut ? tr('⏱ Hết giờ! Đó là {call}.', call) : tr('Trật rồi! Đó là {call}.', call)) + '</em>' +
      '<b>' + tr(q.why) + '</b>' +
      '<a class="g-law" href="' + P.lawUrl(q.law) + '" target="_blank" rel="noopener noreferrer">📖 ' + tr('Luật {n}', { n: q.law }) + '</a></div>' +
      (right && !S.reading ? '' : '<div class="g-choices"><button type="button" class="g-btn go" data-act="next">' + tr('Tiếp ➜') + '</button></div>');
    if (q.type === 'scene') card.firstChild.setAttribute('aria-label', tr('Xem lại'));
  }

  function intro() {
    S = { mode: 'intro' };
    redraw = intro;
    view++;
    tune();
    top_.hidden = true;
    card.className = 'g-card intro';
    card.innerHTML = '<h1>' + tr('Cầu Khó Đỡ') + '</h1>' +
      '<p class="g-how">' + tr('Bạn làm trọng tài. Gọi đúng là ghi điểm!') + '</p>' +
      '<div class="g-keys">' + CALLS.map(function (c) { return '<span class="' + c[0] + '">' + tr(c[1]) + '</span>'; }).join('') + '</div>' +
      (best() ? '<p class="g-best">🏆 ' + best() + '</p>' : '') +
      '<div class="g-choices"><button type="button" class="g-btn go gold" data-act="start">' + tr('Chơi') + '</button></div>' +
      (B.url ? '<button type="button" class="g-link" data-act="board">' + tr('🏅 Bảng xếp hạng') + '</button>' : '');
  }
  function start() {
    view++;
    week = P.week(new Date());                             /* a page left open over Sunday night moves on */
    var rnd = P.random(seed || (Date.now() % 2147483647));
    S = { mode: 'ask', rnd: rnd, who: P.random((seed || Date.now() % 2147483647) + 1), game: P.game(rnd, shown), you: 0, goose: 0, score: 0, streak: 0, hits: 0, turn: 0, level: 1 };
    top_.hidden = false;
    bits = []; trail = [];
    nextCard();
  }
  function nextCard() {
    var q = S.q = S.game.next(only), sc = q.type === 'scene' ? SCENES[q.scene] : null;
    if (sc) write('bc_play_seen', JSON.stringify(shown));
    S.t0 = clock; S.answered = null; S.beeped = false; S.reading = false;
    /* who the geese are this time; only a card with partners on court is doubles */
    S.cast = P.cast(q.type === 'line' ? q.court.doubles : !!(sc && sc.mate), S.who);
    S.lead = sc && !q.serve ? V.LEAD : 0;                   /* in play: the serve and its return come first */
    S.total = P.seconds(q.type, S.turn++);
    S.stage = q.type === 'line' ? P.stage(q.court, S.rnd) : null;
    S.wait = S.stage ? S.stage.land : sc ? S.lead + sc.wait : 0;     /* the call is made once the moment has been seen */
    S.replayAt = null; S.heard = 0;
    /* what this card's shots carry, a change from the card before; "which side do you serve from?" has no shot */
    S.power = S.stage || sc ? forced || P.element(S.element, Math.random) : null;
    S.element = S.power || S.element;
    S.mode = 'ask';
    hud(); tune();
    bubble = null;
    goose.fallAt = goose.winAt = -9;
    if (S.stage) { goose.tx = S.stage.far[0][0]; goose.tz = S.stage.far[0][1]; }
    else if (sc) { goose.tx = sc.x; goose.tz = sc.z; }
    else if (q.type === 'side') { goose.tx = 0; goose.tz = -1.1; }
    else { goose.tx = 1.2; goose.tz = -3.4; }
    goose.x = goose.tx; goose.z = goose.tz;
    server.x = server.tx = 0; server.z = server.tz = 1.1;
    showCard();
    if (S.wait) card.classList.add('waiting');
  }

  function answer(call, timedOut) {
    if (S.mode !== 'ask' || (!timedOut && clock - S.t0 < S.wait)) return;
    var q = S.q;
    if (!timedOut && (q.type === 'side') !== (call === 'left' || call === 'right')) return;
    var right = !timedOut && P.right(q, call), left = 1 - (clock - S.t0 - S.wait) / S.total, point = P.point(q, right), was = S.score;
    S.mode = 'reveal'; S.at = clock; S.answered = right; S.said = call; S.showoff = false;
    if (q.type === 'side') { server.tx = q.call === 'right' ? 1.3 : -1.3; server.tz = 3.2; }
    if (point) S[point]++;
    S.over = P.winner(S.you, S.goose);
    var news = '';
    if (point && !S.rested && Math.max(S.you, S.goose) === 8) { S.rested = true; news = tr('🥤 Nghỉ giữa ván'); }
    if (point && !S.over && S.you === S.goose && S.you >= 14) news = S.you === 20 ? tr('20 đều! Quả quyết định') : tr('{n} đều! Cách 2 mới thắng', { n: S.you });
    if (right) {
      S.streak++; S.hits++; S.score += P.points(S.streak, left);
      cheer = 1.6; shake = calm ? 0 : 0.5; punch = calm ? 0 : 1;
      if (point === 'you') { goose.fallAt = clock + 0.45; plucked = false; }
      sfx.hit(); sfx.good(S.streak); sfx.cheer();
      if (P.level(S.hits) > S.level) {
        /* a new goose: a new look and a new hall */
        S.level = P.level(S.hits); sfx.level(); confetti();
        say(tr(P.LEVELS[S.level - 1]) + '!', 'mad');
        /* it stays up and shows off instead of falling over */
        if (q.type !== 'scene') { S.showoff = true; goose.fallAt = -9; plucked = true; }
      } else if (news) { say(news, 'mad'); }
      else if (S.streak === 4) { say(tr('BỐC LỬA! 🔥'), 'mad'); confetti(); }
      else say(S.streak > 2 ? tr('LIỀN {n}!', { n: S.streak }) : tr(['ĐẬP!', 'BỐP!', 'HAY!'][S.hits % 3]), 'good');
      if (navigator.vibrate) navigator.vibrate(20);
    } else {
      S.streak = 0; goose.winAt = clock; sfx.land(); sfx.honk();
      say(news || tr('QUÁC!'), news ? 'mad' : 'bad');
      if (navigator.vibrate) navigator.vibrate([40, 60, 40]);
    }
    var said = right ? OUCH : TEASE;
    bubble = point || !right ? { text: said[S.turn % said.length], from: clock + (right ? 0.5 : 0.1), until: clock + 2.2 } : null;
    if (!calm) again(flash, 'g-flash ' + (right ? 'good' : 'bad'));
    if (right) {
      /* the points just won, rising from where the goose is */
      var at = R.project([S.stage ? S.stage.far[0][0] : goose.x, 1.2, S.stage ? S.stage.far[0][1] : goose.z]);
      float_.textContent = '+' + (S.score - was);
      float_.style.left = Math.max(50, Math.min(canvas.clientWidth - 50, at[0])) + 'px';
      float_.style.top = Math.max(120, Math.min(canvas.clientHeight * 0.6, at[1])) + 'px';
      again(float_, 'g-float');
    }
    hud(); tune();
    showVerdict(right, timedOut);
    if (right) { var round = S, turn = S.turn; setTimeout(function () { if (S === round && S.turn === turn && S.mode === 'reveal' && !S.reading) next(); }, 2600 + (S.showoff ? 900 : 0)); }
  }
  function next() {
    if (S.mode !== 'reveal') return;
    if (S.over) finish(); else nextCard();
  }
  function finish() {
    var won = S.over === 'you', you = S.you, them = S.goose, score = S.score, hits = S.hits, was = best(), record = score > was;
    if (record) write('bc_rally_best', String(score));
    var w = weekly(), weekRecord = score > w.best;
    w.tries++;
    if (weekRecord || w.hits === undefined) { w.best = score; w.hits = hits; }
    kept = w;
    write('bc_rally_week', JSON.stringify(w));
    S = { mode: 'over', brag: { you: you, goose: them, score: score, week: week.week, tries: w.tries } };
    A.mode(null);
    if (won) sfx.record(); else sfx.over();
    var round = S;
    setTimeout(function () { if (S === round) A.mode('menu'); }, 2200);
    bubble = null;
    top_.hidden = true;
    goose.tx = 0; goose.tz = -1.6; if (!won) goose.winAt = clock; else goose.winAt = -9;
    var end = function () {
    var note = record ? '<b>' + tr('🎉 Kỷ lục mới') + '</b>' : weekRecord ? '<b>' + tr('🎉 Nhất tuần của bạn') + '</b>' : tr('🏆 tuần này: {n}', { n: w.best });
    card.className = 'g-card intro';
    card.innerHTML = '<div class="g-pic">' + (won ? '👑' : '🤣') + '</div><h1>' + (won ? tr('Thắng Ngỗng!') : tr('Ngỗng thắng')) + '</h1>' +
      '<div class="g-final">' + you + ' – ' + them + '</div><p>' + tr('{n} điểm', { n: score }) + '</p><p>' + note + '</p>' +
      (B.url && me_.name ? '<p id="rank" role="status">⏳</p>' : '') +
      '<div class="g-choices"><button type="button" class="g-btn go gold' + (B.url ? ' half' : '') + '" data-act="brag">' + tr('📣 Khoe điểm') + '</button>' +
      (B.url ? '<button type="button" class="g-btn go half" data-act="' + (me_.name ? 'board' : 'nick') + '">' + (me_.name ? tr('🏅 Bảng') : tr('🏅 Lên bảng')) + '</button>' : '') +
      '<button type="button" class="g-btn go" data-act="start">' + tr('Chơi lại ↻') + '</button></div>';
    view++;
    if (B.url && me_.name) sendRank();
    };
    redraw = end;
    end();
    if (won) confetti();
  }
  /* ---- the class leaderboard ---- */
  var view = 0;                                          /* a reply that comes after the card has changed is dropped */
  var me_ = { name: read('bc_board_name'), id: read('bc_board_id') }, offer = '';
  var typing = false;                                    /* true once the script says it takes a typed name */
  /* this phone's best of the week goes up with every look; the board keeps the best, so sending it again does no harm */
  function sync() {
    var w = weekly();
    var entry = me_.name && w.tries && w.hits !== undefined ? { week: week.seed, id: me_.id, name: me_.name, score: w.best, hits: w.hits, tries: w.tries } : null;
    return B.call(week.seed, me_.id || '', entry);
  }
  function sendRank() {
    var at = view, el = $('rank');
    sync().then(function (d) { if (view === at) el.textContent = d.me ? tr('🏅 Hạng {rank}/{total}', { rank: d.me.rank, total: d.total }) + (matches(d.me) ? ' · ' + matches(d.me) : '') : ''; },
      function () { if (view === at) el.textContent = tr('📡 Chưa gửi được điểm'); });
  }
  function esc(text) { return String(text).replace(/[&<>"]/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  /* how many matches are behind a row, so a match that did not beat the best still shows it arrived */
  function matches(r) { return Number(r.tries) > 0 ? tr('{n} trận', { n: Number(r.tries) }) : ''; }
  function line(rank, r, mine) {
    return '<li' + (mine ? ' class="mine"' : '') + '><i>' + (['🥇', '🥈', '🥉'][rank - 1] || rank) + '</i><span>' + esc(r.name) + '</span><small>' + matches(r) + '</small><b>' + Number(r.score) + '</b></li>';
  }
  function table(d) {
    if (!d.rows.length) return '<p>' + tr('Chưa có ai. Mở màn đi!') + '</p>';
    var out = d.rows.slice(0, 10).map(function (r, i) { return line(i + 1, r, r.me); });
    if (d.me && d.me.rank > 10) out.push(line(d.me.rank, d.me, true));
    return '<p class="g-note">' + tr('Điểm cao nhất tuần của mỗi người') + '</p><ol class="g-list">' + out.join('') + '</ol>';
  }
  function board() {
    var at = ++view;
    redraw = board;
    card.className = 'g-card intro';
    card.innerHTML = '<h1>' + tr('🏅 Tuần {n}', { n: week.week }) + '</h1><div id="board" role="status"><p>⏳</p></div>' +
      '<div class="g-choices">' + (!me_.name && weekly().tries ? '<button type="button" class="g-btn go" data-act="nick">' + tr('Lên bảng') + '</button>' : '') +
      '<button type="button" class="g-btn go gold half" data-act="start">' + tr('▶ Chơi') + '</button><button type="button" class="g-btn go half" data-act="home">' + tr('← Về') + '</button></div>';
    var el = $('board');
    sync().then(function (d) {
      if (d.typed) typing = true;
      if (view === at) el.innerHTML = table(d) + (me_.name && typing ? '<button type="button" class="g-link" data-act="nick">' + tr('✏️ Đổi tên') + '</button>' : '');
    },
      function () { if (view === at) el.innerHTML = '<p>' + tr('📡 Chưa mở được bảng') + '</p><button type="button" class="g-link" data-act="board">' + tr('Thử lại ↻') + '</button>'; });
  }
  /* joining is asked once: nothing is sent before the player taps to join */
  var left = null;                                       /* the card the name box was opened from */
  function nickname() {
    view++;
    left = redraw;
    offer = me_.name || B.nick(Math.random);
    redraw = nickCard;
    nickCard();
  }
  function nickCard() {
    var at = view;
    card.className = 'g-card intro';
    card.innerHTML = '<h1>' + tr('Tên của bạn') + '</h1>' +
      (typing ? '<input class="g-nick" id="nick" type="text" maxlength="20" autocomplete="off" enterkeyhint="done" aria-label="' + tr('Tên của bạn') + '" value="' + esc(offer) + '">'
        : '<div class="g-nick" id="nick">' + esc(offer) + '</div>') + '<p>' + tr('Cả lớp sẽ thấy tên và điểm') + '</p>' +
      '<div class="g-choices"><button type="button" class="g-btn go gold" data-act="reroll">' + tr('🎲 Tên khác') + '</button>' +
      '<button type="button" class="g-btn go" data-act="join">' + tr('Lên bảng ➜') + '</button></div>' +
      '<button type="button" class="g-link" data-act="unname">' + tr('← Về') + '</button>';
    /* an older script takes only the offered names, so the box appears only if it says it takes more */
    if (!typing) B.call(week.seed, me_.id || '').then(function (d) { if (d.typed && view === at) { typing = true; nickCard(); } }, function () {});
  }
  function join() {
    var name = typing ? B.clean(offer) : offer;
    if (!name) { say(tr('Tên cần ít nhất 2 chữ'), 'bad'); return; }
    me_.name = name; me_.id = me_.id || B.newId();
    write('bc_board_name', me_.name); write('bc_board_id', me_.id);
    board();
  }

  /* to the class chat: the phone's share sheet, or else the clipboard */
  function share(text) {
    if (navigator.share) { navigator.share({ text: text }).catch(function () { /* closed without sending */ }); return; }
    var done = function () { say(tr('Đã chép! Dán vào Zalo'), 'mad'); }, no = function () { say(tr('Không chép được'), 'bad'); };
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, no); else no();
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
    if (fever() && !calm && !fxOff) for (var i = 0; i < 2; i++) bits.push({ p: [p[0] + (Math.random() - 0.5) * 0.12, p[1] + (Math.random() - 0.5) * 0.12, p[2]],
      v: [(Math.random() - 0.5) * 0.5, 0.6 + Math.random() * 0.6, 0], c: G.hex(Math.random() < 0.5 ? '#ff7a18' : '#ffd23f'), r: 0, life: 0.25 + Math.random() * 0.2, flame: true });
  }

  /* ---- a shot with something in it: a tail of fire, ice or lightning along the shuttle's own path ---- */
  /* each element has three colours: the soft outside, the body, and the bright core */
  var POWERS = R ? { fire: [G.hex('#ff3d0a'), G.hex('#ff9a1f'), G.hex('#fff3b0')], ice: [G.hex('#2b8cff'), G.hex('#86e1ff'), G.hex('#ffffff')], thunder: [G.hex('#6f3dff'), G.hex('#b9a0ff'), G.hex('#fffbd6')] } : {};
  /* two soft brushes: a round one, and a strip that fades to both sides */
  var DOT = R && R.texture(64, 64, function (g, w) {
    var r = g.createRadialGradient(w / 2, w / 2, 1, w / 2, w / 2, w / 2);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.45, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, w, w);
  });
  var BAND = R && R.texture(64, 64, function (g, w) {
    var r = g.createLinearGradient(0, 0, w, 0);
    r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(0.35, 'rgba(255,255,255,.8)'); r.addColorStop(0.5, 'rgba(255,255,255,1)'); r.addColorStop(0.65, 'rgba(255,255,255,.8)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, w, w);
  });
  var TAIL = 0.55, LINKS = 22, shed = 0;                   /* seconds of flight the tail holds, and how many pieces make it */
  function power() { return S.power && !fxOff && !calm ? S.power : null; }
  function zoom() { return S.stage ? 1.5 : 1; }           /* a line call is watched from the far end of the hall */
  /* a flat strip from a to b, turned to face the camera */
  function strip(a, b, width, color, alpha) {
    var x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], len = Math.hypot(x, y, z);
    if (len < 0.004 || len > 2.5) return;
    var u = cam.p[0] - a[0], v = cam.p[1] - a[1], w = cam.p[2] - a[2];
    var sx = y * w - z * v, sy = z * u - x * w, sz = x * v - y * u, k = width / (Math.hypot(sx, sy, sz) || 1);
    R.draw('wall', new Float32Array([sx * k, sy * k, sz * k, 0, x, y, z, 0, 0, 0, 1, 0, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, 1]), color, { tex: BAND, flat: 1, alpha: alpha });
  }
  /* a soft round light facing the camera */
  function halo(p, r, color, alpha) {
    var u = cam.p[0] - p[0], v = cam.p[1] - p[1], w = cam.p[2] - p[2];
    R.draw('wall', G.M(p[0], p[1], p[2], r * 2, r * 2, 1, Math.atan2(u, w), -Math.atan2(v, Math.hypot(u, w))), color, { tex: DOT, flat: 1, alpha: alpha });
  }
  /* `pos(x)` is where the shuttle was at time x; the tail is what it has just flown through, so it runs out by itself */
  function comet(pos, now) {
    var kind = power();
    if (!kind) return;
    var c = POWERS[kind], z = zoom(), pts = [], i;
    for (i = 0; i <= LINKS; i++) pts.push(pos(now - TAIL * i / LINKS));
    var head = pts[0], last = pts[LINKS];
    if (Math.hypot(head[0] - last[0], head[1] - last[1], head[2] - last[2]) < 0.08) return;
    /* the light round the shuttle sits a little behind it, so the shuttle itself stays sharp */
    var away = [head[0] - cam.p[0], head[1] - cam.p[1], head[2] - cam.p[2]], far = Math.hypot(away[0], away[1], away[2]) || 1;
    halo([head[0] + away[0] / far * 0.2, head[1] + away[1] / far * 0.2, head[2] + away[2] / far * 0.2], Math.min(0.7 * z, 0.15 + head[1]), c[1], 0.85);   /* smaller near the floor, which would cut it flat */
    for (i = 0; i < LINKS; i++) {
      var thin = 1 - i / LINKS, flame = kind === 'fire' ? 1 + 0.3 * Math.sin(i * 1.8 - clock * 24) : 1;
      strip(pts[i], pts[i + 1], 0.95 * z * thin * flame, c[0], 0.75 * thin);
      strip(pts[i], pts[i + 1], 0.55 * z * thin * flame, c[1], 0.95 * thin);
      strip(pts[i], pts[i + 1], 0.18 * z * thin, c[2], Math.min(1, 1.4 * thin));
    }
    if (kind === 'fire') [0, Math.PI].forEach(function (turn) {
      /* two licks of flame that wave out from the body and back */
      var lick = function (n) {
        var w = Math.sin(n * 0.8 - clock * 19 + turn) * 0.34 * z * n / LINKS;
        return [pts[n][0] + w, pts[n][1] + Math.abs(w) * 0.6, pts[n][2]];
      };
      for (var n = 1; n < LINKS - 2; n++) strip(lick(n), lick(n + 1), 0.24 * z * (1 - n / LINKS), c[turn ? 1 : 0], 0.85 * (1 - n / LINKS));
    });
    if (kind === 'thunder') {
      /* a jagged bolt woven through the tail; it takes a new shape sixteen times a second */
      var tick = Math.floor(clock * 16), from = head;
      var off = function (n) { var r = Math.sin(n * 127.1 + tick * 311.7) * 43758.5453; return (r - Math.floor(r) - 0.5) * 0.55 * z; };
      for (i = 2; i <= LINKS; i += 2) {
        var to = [pts[i][0] + off(i), pts[i][1] + off(i + 40), pts[i][2] + off(i + 80)];
        strip(from, to, 0.2 * z, c[1], 0.7); strip(from, to, 0.07 * z, c[2], 1);
        from = to;
      }
    }
    if (clock - shed < 0.02) return;
    shed = clock;                                           /* a spark left behind, at the same rate on any screen */
    var at = pts[1 + Math.floor(Math.random() * LINKS * 0.6)];
    bits.push({ p: [at[0] + (Math.random() - 0.5) * 0.3 * z, at[1] + (Math.random() - 0.5) * 0.3 * z, at[2] + (Math.random() - 0.5) * 0.3 * z],
      v: kind === 'fire' ? [(Math.random() - 0.5) * 0.4, 0.5 + Math.random() * 0.5, 0] : kind === 'ice' ? [(Math.random() - 0.5) * 0.3, -0.35, 0] : [(Math.random() - 0.5) * 1.6, (Math.random() - 0.5) * 1.6, 0],
      c: c[Math.random() < 0.5 ? 1 : 2], life: 0.3 + Math.random() * 0.2, power: kind, z: z });
  }

  /* ---- one frame ---- */
  /* the close-up: the server while the shuttle is still in hand (that is what a serve looks like), then the landing spot */
  function closeUp() {
    var st = S.stage, t2 = clock - (S.replayAt === null ? S.t0 : S.replayAt);
    if (st.serve && t2 < st.segs[0].t0 + 0.3) {
      var g = st.far[0], side = g[0] < 0 ? 1 : -1;
      return { server: true, fov: 0.6, cam: { p: [g[0] + side * 2.7, 2, g[1] + 3.3], t: [g[0] + 0.15, 0.95, g[1] + 0.3] } };
    }
    if (clock - S.t0 < S.wait) return null;
    return { server: false, fov: 0.55, cam: { p: [st.spot[0], 3, st.spot[2] + 1.1], t: [st.spot[0], 0, st.spot[2]] } };
  }

  function frame(dt) {
    var q = S.q, mode = S.mode, want, i;
    var g = { x: goose.x, z: goose.z, hop: 0, lean: 0, flap: 0 }, netShake = 0, netPush = null, inPlay = mode === 'ask' || mode === 'reveal';
    var fault = inPlay && q.type === 'scene', call = inPlay && q.type === 'line', side = inPlay && q.type === 'side';
    var sceneSay = null;                                     /* anything said in an acted moment */
    var marks = [], shuttleAt = null;                        /* whose names to show, and where the shuttle is */
    var lights = 0;                                          /* how dark the hall is, 0 to 1 */
    var blamed = mode === 'reveal' && q.type !== 'side' ? P.blame(q, S.stage, SCENES[q.scene]) : [];
    var wear = function (who, o) {                           /* this goose is that person */
      o.lady = S.cast[who].f; o.id = who + 1;
      if (o.look === undefined) o.look = shuttleAt;
      marks.push({ who: who, at: o.tagAt || [o.x, 1.92 + (o.hop || 0), o.z], foot: [o.x, o.z], blame: blamed.indexOf(who) >= 0 });
      return o;
    };
    cheer = Math.max(0, cheer - dt); shake = Math.max(0, shake - dt); punch = Math.max(0, punch - dt * 2.2);
    var hot = fever(), look_ = MOODS[(mode === 'ask' || mode === 'reveal') ? level() - 1 : 0];
    var mood = { mat: look_.mat, edge: look_.edge, wall: look_.wall, party: hot && !calm && !fxOff ? 1 : 0 };
    if (hot) {
      cheer = Math.max(cheer, 0.6);
      if (!calm && !fxOff) mood.wall = [1 + 0.35 * Math.sin(clock * 5), 1 + 0.35 * Math.sin(clock * 5 + 2.1), 1 + 0.35 * Math.sin(clock * 5 + 4.2)];
    }
    app.classList.toggle('fever', hot && !fxOff);
    hint.hidden = !(mode === 'intro' && A.blocked());
    /* between matches only, never over a question, and not where the card has covered the button */
    tip.hidden = !(tipping && fxOff && !calm && (mode === 'intro' || mode === 'over') && card.offsetTop > fxBtn.offsetTop + fxBtn.offsetHeight);
    if (!tip.hidden && !told) { told = true; write('bc_play_fxtip', String(tips + 1)); }
    var dress = function (o) {
      var l = mode === 'ask' || mode === 'reveal' ? level() : 1;
      if (!o.rival) { o.shades = l === 2 || l === 4; o.crown = l >= 3 && !o.lady; o.cape = l >= 4; }
      return o;
    };
    goose.x = lerp(goose.x, goose.tx, 1 - Math.exp(-dt * 6)); goose.z = lerp(goose.z, goose.tz, 1 - Math.exp(-dt * 6));
    tag.hidden = true;

    if (mode === 'intro' || mode === 'over') {
      var a = calm ? 0.6 : 0.6 + Math.sin(clock * 0.35) * 0.55;
      want = { p: [Math.sin(a) * 6.2 + goose.x, 2.7, goose.z + Math.cos(a) * 6.2], t: [goose.x, 0.9, goose.z] };
      g.hop = Math.abs(Math.sin(clock * (mode === 'over' ? 8 : 3))) * (mode === 'over' ? 0.35 : 0.12);
      g.flap = Math.max(0, Math.sin(clock * (mode === 'over' ? 16 : 6)));
      g.honk = (clock % 3) < 0.25; g.mad = mode !== 'over';
    } else if (fault) {
      /* it is acted once and then holds still; only the replay button starts it again */
      var sc = SCENES[q.scene], lead = S.lead, T = Math.min(clock - (S.replayAt === null ? S.t0 : S.replayAt), lead + (sc.loop || LOOP));
      /* once called, a moment that would otherwise end after its fault goes back to it (a replay plays through first) */
      if (mode === 'reveal' && sc.show !== undefined && (S.replayAt === null || T >= lead + (sc.loop || LOOP))) T = lead + sc.show;
      var t = T - lead;
      var pre = t < 0 ? V.leadAt(sc, T) : null, now = pre || sceneAt(sc, t), then = t + 0.03 < 0 ? V.leadAt(sc, T + 0.03) : sceneAt(sc, t + 0.03);
      var v = sc.view;                                       /* from the side, so the net and the heights can be judged */
      var across = sc.other || (lead ? sc.foe || V.WAIT : null), turn = sc.turn !== undefined ? sc.turn : lead ? -2 : 0;
      if (across) v = [v[0], (sc.z + across.z) / 2, lead && !sc.other && !sc.foe ? Math.max(6.4, v[2] * 1.1) : v[2]];   /* two geese in the picture: look between them */
      want = { p: [sc.x + v[2], v[0] + 0.8 + (sc.up || 0), v[1] + v[2] * 0.08 + turn], t: [sc.x + 0.3, v[0], v[1]] };
      var wide = { p: [4.6, 5.1, -10.6], t: [-0.1, 0.7, 0] };   /* from behind the goose, so both ends are in the picture, on a phone too */
      if (sc.wide) want = wide;
      if (sc.cam) want = sc.cam;
      var hop = sc.jump ? sc.jump * ease((t - 0.8) / 0.45) * (1 - ease((t - 2) / 0.4)) : 0;
      g = { x: goose.x = sc.x, z: goose.z = sc.walk ? V.walkAt(sc, t) : sc.z, hand: now.h, head: now.r, hop: hop, flap: 0, face: sc.face, elbow: sc.elbow, tagAt: sc.tagAt };   /* face: strings turned to be seen */
      if (pre) {
        /* the opening rally, seen from behind the goose so both ends of the court are in the picture */
        want = wide;
        g = { x: goose.x = pre.a.x, z: goose.z = pre.a.z, hand: pre.a.h, head: pre.a.r, hop: Math.abs(Math.sin(clock * 11)) * 0.06, flap: 0 };
      }
      if (lead) { burst(V.leadAt(sc, V.TAP).s, T - V.TAP); burst(sceneAt(sc, 0).s, T - lead); }
      /* a serve: the other wing holds the shuttle in front, cork down, and lets go as the strings arrive */
      var held = null, gone = 0, spotHeld = null;
      if (lead) { gone = T - V.TAP; spotHeld = V.leadAt(sc, V.TAP).s; held = V.iServe(sc) ? 0 : 2; }
      else if (q.serve) { gone = t - V.release(sc); spotHeld = sceneAt(sc, 0).s; held = sc.theyServe ? 2 : 0; }
      var pinch = function (o) {
        if (gone < 0.3) { o.hold = spotHeld; o.holdS = 1.15; o.holdK = 1 - ease((gone + 0.05) / 0.3); }
        return o;
      };
      if (held === 0) pinch(g);
      if (sc.dance && t > sc.dance[0] && t < sc.dance[1]) { g.flap = Math.abs(Math.sin(clock * 22)); g.hop = Math.abs(Math.sin(clock * 11)) * 0.45; }
      if (sc.clash) burst(sc.clash[1], t - sc.clash[0]);
      var dir = [then.s[0] - now.s[0], then.s[1] - now.s[1], then.s[2] - now.s[2]];
      if (Math.hypot(dir[0], dir[1], dir[2]) < 0.005) dir = [0, -0.4, 1];
      if (sc.breaks && t > sc.breaks) broken(sceneAt(sc, sc.breaks).s, t - sc.breaks);
      else {
        if (held !== null && gone < 0) dir = [0, -1, 0];
        /* carried: the strings turn up and the shuttle sits in them, cork down */
        if (sc.carry && t > sc.carry[0] && t < sc.carry[1]) { dir = [0, -1, 0]; g.face = [0, 1, 0]; }
        G.shuttle(R, now.s, dir, 1.15); G.shadow(R, now.s[0], now.s[2], 0.14, 0.35); shuttleAt = now.s;
        var end = lead + (sc.loop || LOOP), tau = clock - (S.replayAt === null ? S.t0 : S.replayAt);
        /* not while the picture is held on the fault after the call */
        if (power() && Math.abs(T - Math.min(tau, end)) < 0.001) comet(function (x) {
          var y = Math.max(0, Math.min(end, x));
          return (y < lead ? V.leadAt(sc, y) : sceneAt(sc, y - lead)).s;
        }, tau);
      }
      for (i = 0; i < sc.hits.length; i++) burst(sceneAt(sc, sc.hits[i]).s, t - sc.hits[i], q.scene === 'netTouch' ? [0.72, 1.48, 0] : null);
      if (sc.shakeFrom && t > sc.shakeFrom && t < sc.shakeFrom + 0.6) netShake = 1 - (t - sc.shakeFrom) / 0.6;
      if (sc.shout && t > sc.shout[0] && t < sc.shout[1]) { g.honk = true; g.flap = Math.abs(Math.sin(clock * 18)); g.hop = Math.abs(Math.sin(clock * 12)) * 0.3; }
      if (sc.mate) {
        var m = V.mateAt(sc.mate.keys, t);
        G.goose(R, tex, wear(1, { x: sc.mate.x, z: sc.mate.z, hand: m.h, head: m.r, t: clock + 1.3 }));
      }
      if (lead || sc.other) {
        /* the goose across the net: it serves or returns, swings through the shuttle, or holds up a wing */
        var foe = V.foeAt(sc, T, lead), o2 = { x: foe.x, z: foe.z, head: foe.r, hand: foe.h, away: true, rival: true, t: clock + 0.7 };
        if (sc.other && sc.other.wave) o2.wave = ease((t - sc.other.wave[0]) / 0.45) * (1 - ease((t - sc.other.wave[1]) / 0.35));
        if (sc.watch && t > sc.watch) o2.look = [sc.x, 1.5, sc.z];              /* eyes on who is in its way */
        if (sc.coach && t > 1.2) o2.look = [sc.coach.x, 1.6, sc.coach.z];                /* turns to the noise */
        if (sc.chick && t > 1.4) o2.look = [chickAt(sc.chick, t)[0], 0.5, sc.chick.from[1]];
        if (sc.jolt && t > sc.jolt[0] && t < sc.jolt[1]) { o2.hop = Math.abs(Math.sin((t - sc.jolt[0]) * 8)) * 0.5; o2.flap = Math.abs(Math.sin(clock * 20)); o2.honk = true; }
        G.goose(R, tex, wear(2, held === 2 ? pinch(o2) : o2));
      }
      else if (q.serve) G.goose(R, tex, wear(2, { x: V.RECEIVER[0], z: V.RECEIVER[1], away: true, rival: true, t: clock + 0.7 }));
      /* doubles: the other pair has two */
      if (lead && sc.mate) G.goose(R, tex, wear(3, { x: -1.2, z: 2.6, away: true, rival: true, t: clock + 1.9 }));
      if (sc.theyServe && sc.mate) G.goose(R, tex, wear(3, { x: -1.1, z: 4.4, away: true, rival: true, t: clock + 1.9 }));
      /* the service court the serve is meant for */
      if (sc.court) R.draw('plane', G.M(-1.5, 0.007, -3.96, 2.96, 1, 3.9), G.colors.yellow, { flat: 1, alpha: 0.3 });
      if (sc.coach) {
        var yell = t > sc.say[0] && !calm ? Math.abs(Math.sin(clock * 9)) : 0, coachAt = { x: sc.coach.x, z: sc.coach.z, t: clock, id: 5, away: true, lady: true, whistle: true, shades: true, honk: t > sc.say[0], flap: yell, hop: yell * 0.25 };
        G.goose(R, tex, coachAt);
        marks.push({ who: -1, name: tr('HLV') + ' Vy', at: [coachAt.x, 1.92 + coachAt.hop, coachAt.z], blame: false });
      }
      if (sc.chick && t > sc.chick.t[0]) {
        var ck = chickAt(sc.chick, t);
        G.chick(R, ck[0], ck[1], clock, t < sc.chick.t[1]);
        if (sc.say && t > sc.say[0] && t < sc.say[1]) sceneSay = { text: sc.say[2], at: [ck[0], 0.95, ck[1]] };
      }
      if (sc.stray && t > sc.stray[0]) {
        /* somebody else's shuttle, in from the next court */
        var sk = Math.min(1, (t - sc.stray[0]) / (sc.stray[1] - sc.stray[0])), from = [-5, 1.6, 0.3], to = [0.9, 0.09, 1.1];
        var sp0 = flight(from, to, sk, 0.9), sp1 = flight(from, to, sk + 0.03, 0.9);
        G.shuttle(R, sp0, sk < 1 ? [sp1[0] - sp0[0], sp1[1] - sp0[1], sp1[2] - sp0[2]] : [1, -0.1, 0.3], 1.6);
        R.draw('ring', G.M(sp0[0], 0.012, sp0[2], 0.24, 0.24, 0.02, 0, Math.PI / 2), G.colors.yellow, { flat: 1 });
      }
      if (sc.say && !sc.chick && t > sc.say[0] && t < sc.say[1]) sceneSay = { text: sc.say[2], at: sc.sayAt || [g.x, 2.1, g.z] };
      if (sc.line) R.draw('box', G.M(sc.x + 0.74, 2.15, 0, 0.015, 1.15, 0.015), [1, 1, 1], { flat: 1, alpha: 0.7 });     /* the net, carried up */
      if (sc.extra === 'ceiling') {
        /* the roof beams, low enough to be seen */
        [-2.6, -1.25, 0.1].forEach(function (z) { R.draw('box', G.M(sc.x + 0.3, 3.6, z, 3.4, 0.16, 0.22), G.colors.steel); });
        [-1.2, 1.8].forEach(function (x) { R.draw('box', G.M(x, 3.7, -1.25, 0.14, 0.12, 3.2), G.colors.steel); });
      }
      if (sc.extra === 'netBody') netPush = { x: sc.x, z: g.z };
      if (sc.extra === 'netBody') burst([sc.x + 0.45, 0.8, 0], t - 1.5);
      if (sc.extra === 'post') burst([3.09, 1.4, 0], t - 1.7);
      if (sc.extra === 'netTap') burst([0.72, 1.48, 0], t - 2.6);
      /* the lamps flicker once, then go */
      if (sc.dark && t > sc.dark) lights = t < sc.dark + 0.12 ? 0.6 : t < sc.dark + 0.24 ? 0.15 : 0.82;
      if (sc.extra === 'footOnLine') {
        /* the short service line, lit, and a ring where the foot is on it */
        R.draw('plane', G.M(sc.x, 0.009, -P.SHORT, 2.2, 1, 0.07), G.colors.yellow, { flat: 1 });
        var beat = 0.2 + (calm ? 0 : Math.sin(clock * 6) * 0.03);
        R.draw('ring', G.M(sc.x + 0.17, 0.014, -P.SHORT, beat, beat, 0.025, 0, Math.PI / 2), G.colors.dorange, { flat: 1 });
      }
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
        var p = st.segs[0].from, ahead = [p[0], p[1] - 1, p[2]];             /* held cork down, waiting to be served */
        if (seg) {
          var k = (t2 - seg.t0) / (seg.t1 - seg.t0);
          p = flight(seg.from, seg.to, k, seg.high); ahead = flight(seg.from, seg.to, k + 0.03, seg.high);
          if (!power()) streak(p);                                        /* a charged shot has its own tail */
          burst(seg.from, t2 - seg.t0);
        }
        G.shuttle(R, p, [ahead[0] - p[0], ahead[1] - p[1], ahead[2] - p[2]], 1.6);
        G.shadow(R, p[0], p[2], 0.18, 0.3);
        shuttleAt = p;
      }
      st.segs.forEach(function (sg) {
        if (t2 > sg.t0 && t2 < sg.t1 + TAIL) comet(function (x) {
          return flight(sg.from, sg.to, (Math.max(sg.t0, Math.min(sg.t1, x)) - sg.t0) / (sg.t1 - sg.t0), sg.high);
        }, sg === st.segs[st.segs.length - 1] && t2 > sg.t1 ? sg.t1 + (t2 - sg.t1) * 3 : t2);      /* at the landing it dies fast: the line has to be seen */
      });
      if (down) {
        if (!S.beeped) { S.beeped = true; sfx.land(); card.classList.remove('waiting'); }
        /* the exact spot, then the shuttle lying beside it so it never hides the line */
        R.draw('disc', G.M(spot[0], 0.011, spot[2], 0.068, 1, 0.068), G.colors.dorange, { flat: 1 });
        var pulse = 0.17 + (calm ? 0 : Math.sin(clock * 6) * 0.025);
        R.draw('ring', G.M(spot[0], 0.012, spot[2], pulse, pulse, 0.02, 0, Math.PI / 2), G.colors.yellow, { flat: 1 });
        if (!flying) {
          var roll = ease((t2 - st.land) / 0.3), way = spot[0] > 0 ? -1 : 1;           /* it bounces off the spot, so the line shows */
          G.shuttle(R, [spot[0] + way * 0.34 * roll, 0.085 + 0.1 * Math.sin(roll * Math.PI), spot[2] + 0.1 * roll], [-way, -0.1, -0.35], lerp(1.6, 1, roll));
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
      var serveAt = st.segs[0].from, gone2 = t2 - st.segs[0].t0;
      var serverHolds = function (o) {
        if (gone2 < 0.3) { o.hold = serveAt; o.holdS = 1.6; o.holdK = 1 - ease((gone2 + 0.05) / 0.3); }
      };
      /* the stroke this goose is in the middle of, if any */
      var swing = function (o, side, n, facing) {
        st.segs.forEach(function (sg, k) {
          var tau = t2 - sg.t0;
          if (sg.by[0] !== side || sg.by[1] !== n || tau < -0.55 || tau > 0.65) return;
          var now = V.stroke([o.x, o.z], facing, sg.from, tau, k === 0);
          o.hand = now.h; o.head = now.r;
        });
      };
      var lookAt = flying ? shuttleAt : spot;
      /* weight from foot to foot, and a little split step as the other side hits */
      var ready = function (side, n) {
        var up = flying && !calm ? Math.abs(Math.sin(clock * 4.5 + n * 1.7 + (side === 'far' ? 0.8 : 0))) * 0.025 : 0;
        st.segs.forEach(function (sg) { var tau = t2 - sg.t0; if (sg.by[0] !== side && tau > 0 && tau < 0.3) up += 0.08 * Math.sin(tau / 0.3 * Math.PI); });
        return up;
      };
      st.far.forEach(function (at, n) {
        var o = { x: at[0], z: at[1], t: clock + n * 1.3, flap: 0, look: lookAt, hop: ready('far', n) };
        swing(o, 'far', n, 1);
        if (st.serve && n === 0) serverHolds(o);
        if (down2 >= 0 && down2 < 3) { o.lean = -1.35 * ease(down2 / 0.3); o.x += 0.9 * ease(down2 / 0.35); o.hop = 0.25 * Math.sin(Math.min(1, down2 / 0.35) * Math.PI); o.honk = true; o.head = o.hand = o.look = o.hold = null; }
        if (up2 >= 0 && up2 < 30) { o.hop = Math.abs(Math.sin(up2 * 9 + n)) * 0.4; o.flap = Math.max(0, Math.sin(up2 * 18)); o.honk = (up2 % 0.7) < 0.35; o.mad = false; o.head = o.hand = o.hold = null; }
        G.goose(R, tex, dress(wear(n, o)));
      });
      st.near.forEach(function (at, n) {
        var here = P.nearAt(st, n, t2);
        var o = { x: here[0], z: here[1], away: true, rival: true, t: clock + 2 + n * 1.3, look: lookAt, hop: ready('near', n) };
        if (st.start && n === 0) serverHolds(o);              /* it serves from below, then walks to its place */
        swing(o, 'near', n, -1);
        G.goose(R, tex, wear(2 + n, o));
      });
      S.shuttle = null;
    } else {
      /* a serve: both wait by the net, then walk to diagonal boxes, and the right one lights up */
      server.x = lerp(server.x, server.tx, 1 - Math.exp(-dt * 5)); server.z = lerp(server.z, server.tz, 1 - Math.exp(-dt * 5));
      goose.tx = -server.tx; goose.tz = server.tx ? -3.4 : -1.1;
      want = { p: [0, 6.2, 10.8], t: [0, 0.8, 0] };
      var inHand = [server.x + 0.55, 1.0 + Math.sin(clock * 3) * 0.02, server.z - 0.6];
      G.goose(R, tex, dress(wear(0, { x: server.x, z: server.z, away: true, t: clock, look: inHand, hold: inHand, holdS: 1.5,
        hop: Math.abs(server.tx - server.x) > 0.05 ? Math.abs(Math.sin(clock * 12)) * 0.12 : 0 })));
      G.shuttle(R, inHand, [0, -1, 0], 1.5);
      if (mode === 'reveal') R.draw('plane', G.M((q.call === 'right' ? 1 : -1) * 1.3, 0.007, 4.34, 2.55, 1, 4.68), G.colors.yellow, { flat: 1, alpha: 0.4 });
    }

    /* the goose reacts */
    if (side) {
      g.rival = true;                                       /* across the net from the server */
      g.x = goose.x; g.z = goose.z; g.hop = Math.abs(Math.sin(clock * 5)) * 0.05; g.flap = Math.max(0, Math.sin(clock * 5)) * 0.4;
      var fell = clock - goose.fallAt, won = clock - goose.winAt;
      if (fell >= 0 && !plucked) { plucked = true; pluck(); }
      if (fell >= 0 && fell < 3) { g.lean = -1.35 * ease(fell / 0.3); g.x += 0.9 * ease(fell / 0.35); g.hop = 0.25 * Math.sin(Math.min(1, fell / 0.35) * Math.PI); g.honk = true; }
      if (won >= 0 && won < 30) { g.hop = Math.abs(Math.sin(won * 9)) * 0.4; g.flap = Math.max(0, Math.sin(won * 18)); g.honk = (won % 0.7) < 0.35; g.mad = false; }
    }
    if (call && clock >= goose.fallAt && !plucked) { plucked = true; pluck(); }
    if (fault && mode === 'reveal') { g.mad = !S.answered; if (!S.answered) g.honk = true; }
    g.t = clock;
    if (side) wear(2, g); else if (fault) wear(0, g);
    if (!call) G.goose(R, tex, dress(g));

    for (i = bits.length - 1; i >= 0; i--) {
      var b = bits[i];
      b.life -= dt; b.v[1] -= (b.flame || b.power ? 0 : b.feather ? 3.5 : 6) * dt;
      if (b.feather) { b.v[0] *= 1 - dt * 1.5; b.v[2] *= 1 - dt * 1.5; if (b.v[1] < -0.5) b.v[1] = -0.5; b.p[0] += Math.sin(clock * 5 + b.r) * dt * 0.35; }
      for (var j = 0; j < 3; j++) b.p[j] += b.v[j] * dt * (j === 1 && b.v[1] < 0 && !b.feather ? 0.35 : 1);
      if (b.life <= 0 || b.p[1] < 0) bits.splice(i, 1);
      else if (b.power) {
        var fade = Math.min(1, b.life * 4), pr = 0.07 * b.z;
        if (b.power !== 'ice') halo(b.p, pr, b.c, fade);
        else {                                              /* ice twinkles: a small four-pointed star */
          var arm = pr * 1.4 * (0.6 + 0.4 * Math.sin(clock * 30 + b.life * 50));
          strip([b.p[0] - arm, b.p[1], b.p[2]], [b.p[0] + arm, b.p[1], b.p[2]], 0.035 * b.z, b.c, fade);
          strip([b.p[0], b.p[1] - arm, b.p[2]], [b.p[0], b.p[1] + arm, b.p[2]], 0.035 * b.z, b.c, fade);
        }
      }
      else if (b.flame) { var fr = 0.03 + b.life * 0.18; R.draw('sphere', G.M(b.p[0], b.p[1], b.p[2], fr, fr, fr), b.c, { flat: 1, add: 1, alpha: Math.min(0.9, b.life * 3) }); }
      else if (b.feather) R.draw('sphere', G.M(b.p[0], b.p[1], b.p[2], 0.035, 0.008, 0.11, b.r + clock * 2, Math.sin(clock * 5 + b.r) * 0.6), b.c, { ink: 0.005 });
      else R.draw('box', G.M(b.p[0], b.p[1], b.p[2], 0.09, 0.015, 0.06, b.r + clock * 4, b.r + clock * 7), b.c, { flat: 1 });
    }
    for (i = trail.length - 1; i >= 0; i--) {
      var age = (clock - trail[i].at) / 0.28, q2 = trail[i].p;
      if (age >= 1) { trail.splice(i, 1); continue; }
      if (age > 0.12) R.draw('sphere', G.M(q2[0], q2[1], q2[2], 0.09 * (1 - age), 0.09 * (1 - age), 0.09 * (1 - age)), [1, 0.95, 0.7], { flat: 1, alpha: 0.6 * (1 - age) });
    }

    G.court(R, P, tex, clock, cheer, netShake, mood, netPush);

    /* a new goose gets its close-up */
    if (S.showoff && mode === 'reveal') {
      var gx = call ? S.stage.far[0][0] : goose.x, gz = call ? S.stage.far[0][1] : goose.z;
      want = { p: [gx + 1.1, 2.1, gz + 3.4], t: [gx, 1.15, gz] };
    }
    var posing = S.showoff && mode === 'reveal';
    /* the player's own choice of view. Not for "which side do you serve from?", where left and right must stay put */
    camBtn.hidden = !inPlay || q.type === 'side';
    var pick = VIEWS[viewing];
    if (pick.p && !camBtn.hidden && !posing) {
      var back = Math.max(1, Math.min(1.7, 0.85 * canvas.clientHeight / (canvas.clientWidth || 1)));   /* a tall screen stands further off */
      var from = mix(pick.t, pick.p, back);
      want = { p: [Math.min(8.5, from[0]), from[1], from[2]], t: pick.t };   /* the side walls stand at 8.9 */
    }
    var talking = bubble && clock >= bubble.from && clock < bubble.until && inPlay && !posing;
    var said = S.q && S.q.type === 'scene' && !posing && SCENES[S.q.scene].talkAt;     /* a close view has its own place for a bubble */
    var words = talking ? { text: bubble.text, at: said || [call ? S.stage.far[0][0] : g.x, level() >= 3 ? 2.2 : 2.05, call ? S.stage.far[0][1] : g.z] } : posing ? null : sceneSay;
    if (words) speech.textContent = tr(words.text);
    name(speech, words ? words.at : null);
    names(marks, shuttleAt, words, mode === 'ask' && clock - S.t0 < 2);
    dark.style.opacity = lights;
    /* whoever caused it stands in a red ring */
    marks.forEach(function (m) {
      if (!m.blame) return;
      var r = 0.78 + (calm ? 0 : Math.sin(clock * 6) * 0.04), f = m.foot || [m.at[0], m.at[2]];
      R.draw('disc', G.M(f[0], 0.013, f[1], r, 1, r), G.colors.red, { flat: 1, alpha: 0.45 });
      R.draw('ring', G.M(f[0], 0.022, f[1], r, r, 0.08, 0, Math.PI / 2), G.colors.red, { flat: 1 });
    });

    var k2 = calm ? 1 : 1 - Math.exp(-dt * 4);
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
    var eye = mix(cam.p, cam.t, 0.07 * Math.sin(punch * Math.PI));          /* a quick push in on a good hit */
    R.render({ p: [eye[0] + Math.sin(clock * 90) * j2, eye[1] + Math.cos(clock * 77) * j2, eye[2]], t: cam.t }, lift, [0.06, 0.08, 0.19], aside,
      look ? { x: loupe.offsetLeft + 4, y: loupe.offsetTop + 4, w: loupe.offsetWidth - 8, h: loupe.offsetHeight - 8, fov: look.fov, cam: look.cam } : null);

    if (S.mode === 'ask') {
      var left = 1 - Math.max(0, clock - S.t0 - S.wait) / S.total, bar = $('bar');
      if (bar) { bar.style.transform = 'scaleX(' + Math.max(0, left) + ')'; bar.className = left < 0.3 ? 'low' : ''; }
      if (left < 0.3 && left > 0 && clock - ticked > 0.45) { ticked = clock; sfx.tick(); }
      if (left <= 0) answer(null, true);
      if (S.mode === 'ask' && clock - S.t0 >= S.wait) card.classList.remove('waiting');
    }
  }
  /* where a duckling has got to */
  function chickAt(c, t) {
    var k = Math.max(0, Math.min(1, (t - c.t[0]) / (c.t[1] - c.t[0])));
    return [c.from[0] + (c.to[0] - c.from[0]) * k, c.from[1] + (c.to[1] - c.from[1]) * k];
  }
  /* a shuttle that has come apart: the cork flies on and drops, the feathers rock down and lie where they land */
  function broken(p, age) {
    var cork = [p[0], p[1] - 0.6 * age - 2.6 * age * age, p[2] + 1.3 * Math.min(age, 0.9)];
    var y = p[1] - 2.3 * age, air = Math.max(0, Math.min(1, (y - 0.1) / 0.6)), sway = Math.sin(age * 9) * air;
    var tuft = [p[0] + sway * 0.14, y, p[2] - 0.35 * Math.min(age, 1)];
    G.shuttle(R, cork, [0, -0.4 - age, 1], 1.5, 'cork');
    G.shuttle(R, tuft, [sway * 0.8 + 0.3 * (1 - air), -1, 0.4], 1.5, 'skirt');
    var lies = G.settle(tuft, [sway * 0.8 + 0.3 * (1 - air), -1, 0.4], 1.5, 'skirt');
    G.shadow(R, cork[0], cork[2], 0.1, 0.3); G.shadow(R, lies.p[0] - lies.d[0] * 0.27, lies.p[2] - lies.d[2] * 0.27, 0.16, 0.25);
    burst(p, age);
  }
  /* a little star where something is struck */
  function burst(p, age, where) {
    if (age < 0 || age > 0.45) return;
    var at = where || p, kind = power(), r = (0.09 + age * 0.9) * (kind ? 1.2 : 1);
    for (var i = 0; i < 8; i++) {
      var a = i * Math.PI / 4, d = [0, Math.sin(a), Math.cos(a)];
      R.draw('tube', G.between([at[0], at[1] + d[1] * r * 0.5, at[2] + d[2] * r * 0.5], [at[0], at[1] + d[1] * r, at[2] + d[2] * r], 0.02), kind ? POWERS[kind][1 + i % 2] : G.colors.yellow, { flat: 1 });
    }
  }

  /* ---- input: swipe anywhere, buttons or arrow keys ---- */
  /* a swipe may start on a call button; once the finger has travelled, that button is not tapped as well */
  var x0 = 0, y0 = 0, path = [], dx = 0, dy = 0, finger = 0, swiping = false, dragged = false, SLOP = 12;
  function swiped() {
    var across = Math.abs(dx) >= Math.abs(dy);
    if (S.q.type === 'side') return across && dx ? (dx > 0 ? 'right' : 'left') : null;
    return across ? (dx > 0 ? 'ok' : dx < 0 ? 'fault' : null) : dy > 0 ? 'out' : 'let';
  }
  function paint() {
    card.style.transform = 'translate(' + dx + 'px, ' + dy * 0.5 + 'px) rotate(' + dx / 34 + 'deg)';
    var stamp = $('stamp'), way = swiped();
    if (!stamp) return;
    var word = way ? tr(NAMES[way]) : '';
    if (stamp.textContent !== word) { stamp.textContent = word; stamp.className = 'g-stamp ' + (way || ''); }   /* writing it at every move costs a repaint */
    stamp.style.opacity = way ? Math.max(0, Math.min(1, Math.max(Math.abs(dx), Math.abs(dy)) / 70)) : 0;
  }
  var held = false;                                       /* was sound still held back when this press began? */
  document.addEventListener('pointerdown', function (e) {
    held = A.blocked();
    A.wake();
    dragged = false;
    var b = e.target.closest('button');
    if (S.mode !== 'ask' || (b && !b.hasAttribute('data-call'))) return;
    swiping = true; finger = e.pointerId; x0 = e.clientX; y0 = e.clientY; path = [[e.timeStamp, x0, y0]]; dx = 0; dy = 0; card.classList.remove('back');
  });
  document.addEventListener('pointermove', function (e) {
    if (!swiping || S.mode !== 'ask' || e.pointerId !== finger) return;
    dx = e.clientX - x0; dy = e.clientY - y0;
    if (Math.max(Math.abs(dx), Math.abs(dy)) > SLOP) dragged = true;
    recent(e.timeStamp); path.push([e.timeStamp, e.clientX, e.clientY]);
    paint();
  });
  /* keeps where the finger has been in the last tenth of a second, and the one point before that */
  function recent(now) { while (path.length > 1 && now - path[1][0] >= 100) path.shift(); }
  /* a thrown card drifts on the way it was going and fades; what is under it is already the answer */
  function fling(card_) {
    var across = Math.abs(dx) >= Math.abs(dy), way = (across ? dx : dy) > 0 ? 1 : -1;
    var x = across ? dx + way * app.clientWidth * 0.25 : dx, y = across ? dy * 0.5 : dy * 0.5 + way * app.clientHeight * 0.12;
    card_.className += ' flung';
    app.appendChild(card_);
    void card_.offsetWidth;                                /* starts from where the finger left it */
    card_.style.transform = 'translate(' + x + 'px, ' + y + 'px) rotate(' + (across ? dx / 34 + way * 4 : dx / 34) + 'deg)';
    card_.style.opacity = 0;
    setTimeout(function () { card_.remove(); }, 450);
  }
  function copy() {                                        /* the card as it looks now, to be thrown */
    var c = card.cloneNode(true);
    c.removeAttribute('id'); c.setAttribute('aria-hidden', 'true');
    Array.prototype.forEach.call(c.querySelectorAll('[id]'), function (n) { n.removeAttribute('id'); });
    return c;
  }
  /* thrown: carried far enough, or flicked, which is short and quick */
  function up(e, cancelled) {
    if (!swiping || e.pointerId !== finger) return;
    swiping = false;
    if (!cancelled && S.mode === 'ask') {
      dx = e.clientX - x0; dy = e.clientY - y0;           /* where the finger left, which a busy phone may not have reported as a move */
      var far = Math.max(Math.abs(dx), Math.abs(dy)), wide = Math.abs(dx) >= Math.abs(dy);
      recent(e.timeStamp);
      var went = wide ? e.clientX - path[0][1] : e.clientY - path[0][2];          /* in its last moments, and which way */
      /* a flick counts only once a call can be made: while the moment is shown, nothing is any different */
      var flick = clock - S.t0 >= S.wait && far > 30 && went * (wide ? dx : dy) > 0 && Math.abs(went) > 0.35 * Math.max(16, e.timeStamp - path[0][0]);
      if (far > SLOP) dragged = true;
      if (flick || far > Math.min(100, card.offsetWidth * 0.22)) {
        var way = swiped();
        if (way) {
          paint();
          var thrown = calm ? null : copy();
          sfx.swoosh(); answer(way);
          if (thrown && S.mode !== 'ask') fling(thrown);
        }
      }
    }
    if (S.mode === 'ask') { card.classList.add('back'); dx = 0; dy = 0; paint(); }
  }
  /* a browser lets sound start only on what it counts as a press: the button going down for a mouse, the finger lifting on a phone */
  document.addEventListener('pointerup', function (e) { A.wake(); up(e, false); });
  document.addEventListener('touchend', function () { A.wake(); });
  document.addEventListener('pointercancel', function (e) { up(e, true); });
  app.addEventListener('click', function (e) {
    /* the answer takes the place of the answer buttons, so a tap meant for one can land just after the time is up:
       for a moment it neither opens the Law nor passes the answer by (the keyboard is not held back) */
    if (S.mode === 'reveal' && e.detail && clock - S.at < 0.6 && e.target.closest('.g-law, [data-act="next"]')) { e.preventDefault(); return; }
    /* reading the Law: the match waits, and a right answer gets its own way on */
    if (e.target.closest('.g-law') && S.mode === 'reveal') { if (S.answered && !S.reading) { S.reading = true; redraw(); } return; }
    var b = e.target.closest('button');
    if (!b) return;
    A.wake();
    if (dragged && e.detail && b.hasAttribute('data-call')) return;        /* the end of a swipe, not a tap */
    if (b.hasAttribute('data-lang')) { language(b.getAttribute('data-lang')); return; }
    /* the press that lets the sound out must not switch it off again */
    if (held && e.detail && !muted && (b === mute || b === tuneBtn && !noMusic)) return;
    if (b === mute) { muted = !muted; write('bc_play_mute', muted ? '1' : '0'); A.mute(muted); muteIcon(); return; }
    if (b === fxBtn || b === tip) { fxOff = !fxOff; tipping = false; write('bc_play_fx', fxOff ? '0' : '1'); fxIcon(); return; }
    if (b === camBtn) { viewing = (viewing + 1) % VIEWS.length; say(tr(VIEWS[viewing].name), 'mad'); return; }
    if (b === tuneBtn) {
      /* with all sound off, the note button brings both back */
      noMusic = muted ? false : !noMusic; write('bc_play_nomusic', noMusic ? '1' : '0');
      if (muted) { muted = false; write('bc_play_mute', '0'); A.mute(false); }
      A.music(!noMusic); muteIcon(); return;
    }
    var act = b.getAttribute('data-act');
    if (act === 'replay') { if (clock - S.t0 >= S.wait) { S.replayAt = clock; S.heard = 0; } return; }
    if (b.hasAttribute('data-call')) answer(b.getAttribute('data-call'));
    else if (act === 'start') start(); else if (act === 'brag') share(P.brag(S.brag, tr)); else if (act === 'next') next();
    else if (act === 'board') { if (S.mode === 'intro') week = P.week(new Date()); board(); }
    else if (act === 'home') intro(); else if (act === 'nick') nickname(); else if (act === 'join') join();
    else if (act === 'unname') { redraw = left; left(); }   /* nothing typed or rolled is kept */
    else if (act === 'reroll') { offer = B.nick(Math.random); $('nick')[typing ? 'value' : 'textContent'] = offer; }
  });
  app.addEventListener('input', function (e) { if (e.target.id === 'nick') offer = e.target.value; });
  document.addEventListener('keydown', function (e) {
    if (e.target.tagName === 'INPUT') { if (e.key === 'Enter' && !e.isComposing) join(); return; }   /* typing is not a call */
    if (e.repeat) return;
    A.wake();
    var side = S.mode === 'ask' && S.q.type === 'side';
    var arrow = { ArrowLeft: side ? 'left' : 'fault', ArrowRight: side ? 'right' : 'ok', ArrowDown: 'out', ArrowUp: 'let' }[e.key];
    if (arrow) { e.preventDefault(); answer(arrow); }
    else if (e.key === 'Enter' && !(e.target.closest && e.target.closest('button, a'))) { if (S.mode === 'reveal') next(); else if (S.mode !== 'ask') start(); }
  });

  if (!R) {
    card.className = 'g-card intro';
    redraw = function () { card.innerHTML = '<h1>' + tr('Cầu Khó Đỡ') + '</h1><p>' + tr('Máy này không vẽ được 3D. Thử trình duyệt khác nhé.') + '</p>'; };
    redraw();
    mute.hidden = true;
    return;
  }
  intro();
  A.wake();                                               /* music on the start screen at once, where the browser allows it */
  var last = null, pace = 1 / 60, seen = 0, owed = 0, skipped = 0;
  requestAnimationFrame(function loop(ms) {
    var dt = last === null ? 0 : Math.min(0.05, (ms - last) / 1000);   /* time away from the page does not count */
    /* a phone that cannot keep up stops drawing cast shadows */
    if (dt > 0 && !document.hidden) { pace += (dt - pace) * 0.05; if (++seen > 120 && pace > 0.031) R.shadows = false; }
    last = ms; clock += dt; owed += dt;
    /* while a finger is dragging the card, the court is drawn every third time only: the drawing is what holds a phone up,
       and the card can only follow the finger as fast as the page gets to it */
    if (!(swiping && dragged && S.mode === 'ask' && ++skipped % 3)) { frame(owed); owed = 0; }
    requestAnimationFrame(loop);
  });
})();
