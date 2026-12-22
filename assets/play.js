/* In or Out: draws the cards and handles the swipe. Nothing leaves the phone; only the best score is remembered. */
(function () {
  var P = window.PLAY, app = document.getElementById('app');
  var S = null;                       /* the round being played */
  var K = 50;                         /* drawing units per metre */
  var seed = Number(new URLSearchParams(location.search).get('seed')) || 0;   /* ?seed=5 repeats a deck */

  function best() { try { return Number(localStorage.getItem('bc_play_best')) || 0; } catch (e) { return 0; } }
  function saveBest(n) { try { localStorage.setItem('bc_play_best', String(n)); } catch (e) { /* ignore */ } }

  function rect(x, y, w, h, fill, extra) {
    return '<rect x="' + x * K + '" y="' + y * K + '" width="' + w * K + '" height="' + h * K + '" fill="' + fill + '"' + (extra || '') + '/>';
  }
  function courtLines() {
    var L = P.LINE, W = P.WIDTH, D = P.DEPTH, white = '#fff';
    return [0, P.ALLEY, W - P.ALLEY - L, W - L].map(function (x) { return rect(x, 0, L, D, white); }).join('') +
      [P.SHORT, P.DOUBLES_LONG - L, D - L].map(function (y) { return rect(0, y, W, L, white); }).join('') +
      rect(W / 2 - L / 2, P.SHORT, L, D - P.SHORT, white);
  }
  function net() {
    return rect(-0.3, -0.05, P.WIDTH + 0.6, 0.1, '#111') +
      '<path d="M ' + -0.3 * K + ' 0 H ' + (P.WIDTH + 0.3) * K + '" stroke="#fff" stroke-width="3" stroke-dasharray="4 4"/>';
  }
  /* who hit it: on a serve they stand on their own side, diagonal to the target court */
  function hitterAt(c) { return { x: c.serve ? (c.box === 'L' ? 4.55 : 1.55) : (c.x > P.WIDTH / 2 ? 2.2 : 3.9), y: -0.55 }; }

  /* the part where this shuttle would count, tinted once the answer is shown */
  function inArea(c) {
    var a = P.area(c);
    return rect(a.x0, a.y0, a.x1 - a.x0, a.y1 - a.y0, '#ffe66d', ' opacity=".45"');
  }
  function court(c, revealed) {
    var h = hitterAt(c), sx = c.x * K, sy = c.y * K;
    var svg = '<svg viewBox="' + [-0.7 * K, -1 * K, 7.5 * K, 8.45 * K].join(' ') + '" preserveAspectRatio="xMidYMid meet" role="img" aria-label="' +
      (c.serve ? 'Serve' : 'Rally') + ', ' + (c.doubles ? 'doubles' : 'singles') + '">';
    if (revealed) svg += inArea(c);
    svg += courtLines() + net();
    svg += '<path d="M ' + h.x * K + ' ' + h.y * K + ' L ' + sx + ' ' + sy + '" stroke="#fff" stroke-width="2.5" stroke-dasharray="2 9" stroke-linecap="round" fill="none" opacity=".8"/>';
    svg += '<circle cx="' + h.x * K + '" cy="' + h.y * K + '" r="17" fill="#fff"/><text x="' + h.x * K + '" y="' + (h.y * K + 7) + '" text-anchor="middle" font-size="20">' + (c.serve ? '🏸' : '💥') + '</text>';
    svg += '<circle cx="' + sx + '" cy="' + sy + '" r="13" fill="none" stroke="#ffb000" stroke-width="2" opacity=".75"/><circle cx="' + sx + '" cy="' + sy + '" r="5.5" fill="#ffb000" stroke="#3a2600" stroke-width="1.2"/>';
    if (revealed && nearLine(c)) svg += zoom(c);
    return svg + '</svg>';
  }
  function nearLine(c) {
    var a = P.area(c);
    return Math.min(Math.abs(c.x - a.x0), Math.abs(c.x - a.x1), Math.abs(c.y - a.y1), c.serve ? Math.abs(c.y - a.y0) : 9) <= 0.5;
  }
  /* a magnified circle over the landing spot, in the half of the court the shuttle is not in */
  function zoom(c) {
    var R = 62, z = 2.3, cx = (c.x < P.WIDTH / 2 ? 4.55 : 1.55) * K, cy = (c.y < 3.4 ? 5.0 : 3.0) * K;
    var id = 'zc';
    return '<defs><clipPath id="' + id + '"><circle cx="' + cx + '" cy="' + cy + '" r="' + R + '"/></clipPath></defs>' +
      '<g clip-path="url(#' + id + ')"><circle cx="' + cx + '" cy="' + cy + '" r="' + R + '" fill="#27684c"/>' +
      '<g transform="translate(' + cx + ' ' + cy + ') scale(' + z + ') translate(' + -c.x * K + ' ' + -c.y * K + ')">' + inArea(c) + courtLines() + net() +
      '<circle cx="' + c.x * K + '" cy="' + c.y * K + '" r="5.5" fill="#ffb000" stroke="#3a2600" stroke-width=".6"/></g></g>' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="' + R + '" fill="none" stroke="#fff" stroke-width="4"/>';
  }

  function hud() {
    var dots = S.deck.map(function (c, i) {
      return '<i class="' + (i < S.results.length ? (S.results[i] ? 'ok' : 'no') : i === S.i ? 'now' : '') + '"></i>';
    }).join('');
    return '<div class="hud"><div class="dots" aria-hidden="true">' + dots + '</div><div>' + (S.streak > 1 ? '🔥' + S.streak + ' · ' : '') + S.score + '</div></div>';
  }
  function cardHtml(c, revealed) {
    var v = '';
    if (revealed) {
      var why = P.why(c), ok = S.results[S.i];
      v = '<div class="verdict ' + (ok ? 'ok' : 'no') + '" role="status"><div class="big">' + (c.in ? 'IN' : 'OUT') + '</div><div class="pl-why">' + why[0] + '<small>' + why[1] + '</small></div></div>';
    }
    return '<div class="qcard" id="card">' +
      '<div class="pl-tags"><div class="pl-tag">' + (c.serve ? '🏸 Giao cầu<small>Serve</small>' : '⚡ Đang đánh<small>Rally</small>') + '</div>' +
      '<div class="pl-tag">' + (c.doubles ? '👥 Đôi<small>Doubles</small>' : '👤 Đơn<small>Singles</small>') + '</div></div>' +
      '<div class="court">' + court(c, revealed) + '</div>' +
      '<div class="stamp in" id="sIn">IN</div><div class="stamp out" id="sOut">OUT</div>' + v + '</div>';
  }

  function show() {
    var c = S.deck[S.i];
    app.innerHTML = hud() + '<div class="stage">' + cardHtml(c, S.answered) + '</div><div class="choices">' +
      (S.answered ? '<button class="btn2 go" data-act="next">Tiếp ➜<small>Next</small></button>'
        : '<button class="btn2 out" data-act="out">⬅ OUT<small>ngoài</small></button><button class="btn2 in" data-act="in">IN ➡<small>trong</small></button>') + '</div>';
    if (!S.answered) { drag(document.getElementById('card')); S.shown = Date.now(); }
  }

  function answer(saidIn) {
    if (!S || S.answered) return;
    var c = S.deck[S.i], ok = saidIn === c.in;
    S.answered = true; S.results.push(ok);
    if (ok) { S.streak++; S.score += 100 + Math.max(0, Math.round(50 * (1 - (Date.now() - S.shown) / 5000))); } else S.streak = 0;
    if (navigator.vibrate) navigator.vibrate(ok ? 20 : [40, 60, 40]);
    show();
    if (ok) { var round = S, i = S.i; setTimeout(function () { if (S === round && S.i === i) next(); }, 1200); }
  }
  function next() {
    if (!S || !S.answered) return;
    S.i++; S.answered = false;
    if (S.i < S.deck.length) show(); else finish();
  }
  function finish() {
    var right = S.results.filter(Boolean).length, was = best(), score = S.score;
    if (score > was) saveBest(score);
    var title = right === 10 ? ['🦅', 'Mắt Hawk-Eye', 'Hawk-Eye'] : right >= 8 ? ['🧑‍⚖️', 'Trọng tài xịn', 'Fine umpire'] :
      right >= 5 ? ['🙂', 'Cũng được đó', 'Not bad'] : ['🤓', 'Đeo kính vào nha', 'Get your glasses'];
    app.innerHTML = '<div class="screen"><div class="huge">' + title[0] + '</div><h1>' + title[1] + '</h1><div class="muted">' + title[2] + '</div>' +
      '<div class="score">' + score + '</div><div class="squares" aria-label="' + right + '/10">' + S.results.map(function (r) { return r ? '🟩' : '🟥'; }).join('') + '</div>' +
      '<div class="muted">' + right + '/10' + (score > was ? ' · 🎉 Kỷ lục mới' : ' · Kỷ lục ' + was) + '</div></div>' +
      '<div class="choices"><button class="btn2 go" data-act="start">Chơi lại ↻<small>Play again</small></button></div>';
    S = null;
  }
  function start() {
    var rnd = P.random(seed || (Date.now() % 2147483647));
    S = { deck: P.deck(rnd, 10), i: 0, score: 0, streak: 0, results: [], answered: false, shown: 0 };
    show();
  }
  function intro() {
    app.innerHTML = '<div class="screen"><div class="huge">🏸</div><h1>IN hay OUT?</h1><p>Vuốt phải: <b>IN</b> · Vuốt trái: <b>OUT</b><br><span class="muted small">Swipe right for in, left for out</span></p>' +
      (best() ? '<div class="muted">Kỷ lục ' + best() + '</div>' : '') + '</div>' +
      '<div class="choices"><button class="btn2 go" data-act="start">Chơi<small>Play</small></button></div>';
  }

  /* the swipe: the card follows the finger; let go past a quarter of its width to answer */
  function drag(el) {
    var x0 = 0, dx = 0, on = false;
    var sIn = el.querySelector('#sIn'), sOut = el.querySelector('#sOut');
    function paint() {
      el.style.transform = 'translateX(' + dx + 'px) rotate(' + dx / 24 + 'deg)';
      sIn.style.opacity = Math.max(0, Math.min(1, dx / 70));
      sOut.style.opacity = Math.max(0, Math.min(1, -dx / 70));
    }
    el.addEventListener('pointerdown', function (e) { on = true; x0 = e.clientX; dx = 0; el.classList.remove('back'); try { el.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ } });
    el.addEventListener('pointermove', function (e) { if (on) { dx = e.clientX - x0; paint(); } });
    function up(cancelled) {
      if (!on) return;
      on = false;
      if (!cancelled && Math.abs(dx) > el.offsetWidth * 0.25) return answer(dx > 0);
      el.classList.add('back'); dx = 0; paint();
    }
    el.addEventListener('pointerup', function () { up(false); });
    el.addEventListener('pointercancel', function () { up(true); });
  }

  app.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]');
    if (!b) return;
    var act = b.getAttribute('data-act');
    if (act === 'start') start(); else if (act === 'next') next(); else answer(act === 'in');
  });
  document.addEventListener('keydown', function (e) {
    if (e.repeat) return;
    if (e.key === 'ArrowLeft') answer(false);
    else if (e.key === 'ArrowRight') answer(true);
    else if (e.key === 'Enter' && S && S.answered && !(e.target.closest && e.target.closest('button'))) next();
  });
  intro();
})();
