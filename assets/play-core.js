/* In or Out: the court and the cards. No drawing and no page here, so it can be tested with node.
   Metres. One half court: x runs across (0 to 6.10), y is the distance from the net (0) to the back line (6.70).
   A line belongs to the area it bounds, so a shuttle on the line is in. */
(function (root) {
  var P = {};
  P.WIDTH = 6.10; P.DEPTH = 6.70; P.LINE = 0.04; P.ALLEY = 0.46; P.SHORT = 1.98; P.DOUBLES_LONG = 5.94;

  /* The part of the half court where the shuttle may land. box is 'L' or 'R' (as drawn), for serves only. */
  P.area = function (c) {
    var side = c.doubles ? 0 : P.ALLEY;
    var a = { x0: side, x1: P.WIDTH - side, y0: 0, y1: P.DEPTH };
    if (c.serve) {
      a.y0 = P.SHORT;
      if (c.doubles) a.y1 = P.DOUBLES_LONG;
      if (c.box === 'L') a.x1 = P.WIDTH / 2 + P.LINE / 2; else a.x0 = P.WIDTH / 2 - P.LINE / 2;
    }
    return a;
  };
  P.isIn = function (c) {
    var a = P.area(c), e = 1e-9;
    return c.x >= a.x0 - e && c.x <= a.x1 + e && c.y >= a.y0 - e && c.y <= a.y1 + e;
  };

  /* a small seeded random, so a deck can be repeated */
  P.random = function (seed) {
    var s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      var t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  function shuffle(list, rnd) {
    for (var i = list.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = list[i]; list[i] = list[j]; list[j] = t; }
    return list;
  }

  P.KINDS_IN = ['serveClear', 'serveLine', 'rallyClear', 'rallyLine', 'rallyNet', 'rallyAlley'];
  P.KINDS_OUT = ['serveShort', 'serveLong', 'serveWide', 'serveBox', 'rallyWide', 'rallyLong'];

  P.card = function (kind, rnd) {
    var between = function (lo, hi) { return lo + rnd() * (hi - lo); };
    var coin = function () { return rnd() < 0.5; };
    var c = { kind: kind, serve: kind.indexOf('serve') === 0, doubles: coin(), box: coin() ? 'L' : 'R' };
    if (kind === 'rallyAlley') c.doubles = true;
    var a = P.area(c), M = 0.3, half = P.LINE / 2, left = coin();
    var insideX = function () { return between(a.x0 + M, a.x1 - M); };
    var insideY = function () { return between(Math.max(a.y0, 0.5) + M, a.y1 - M); };
    c.x = insideX(); c.y = insideY();
    if (kind === 'serveLine' || kind === 'rallyLine') {
      var edges = c.serve ? ['left', 'right', 'near', 'far'] : ['left', 'right', 'far'];
      var edge = edges[Math.floor(rnd() * edges.length)];
      if (edge === 'left') c.x = a.x0 + half;
      if (edge === 'right') c.x = a.x1 - half;
      if (edge === 'near') c.y = a.y0 + half;
      if (edge === 'far') c.y = a.y1 - half;
    }
    if (kind === 'rallyNet') c.y = between(0.3, 0.9);
    if (kind === 'rallyAlley') c.x = left ? P.ALLEY / 2 : P.WIDTH - P.ALLEY / 2;
    if (kind === 'serveShort') c.y = between(0.6, P.SHORT - M);
    if (kind === 'serveLong') c.y = c.doubles ? between(6.2, 6.4) : between(P.DEPTH + 0.25, P.DEPTH + 0.5);
    if (kind === 'serveWide') {
      /* wide on the outer side of that service court; in singles that is the alley */
      var out = c.doubles ? -between(0.25, 0.45) : P.ALLEY / 2;
      c.x = c.box === 'L' ? out : P.WIDTH - out;
    }
    if (kind === 'serveBox') c.x = c.box === 'L' ? between(a.x1 + M, P.WIDTH - P.ALLEY - M) : between(P.ALLEY + M, a.x0 - M);
    if (kind === 'rallyWide') {
      var w = c.doubles ? -between(0.25, 0.45) : P.ALLEY / 2;
      c.x = left ? w : P.WIDTH - w;
    }
    if (kind === 'rallyLong') c.y = between(P.DEPTH + 0.25, P.DEPTH + 0.5);
    c.in = P.isIn(c);
    return c;
  };

  /* half in, half out, in a random order, no two the same kind */
  P.deck = function (rnd, n) {
    n = n || 10;
    var ins = shuffle(P.KINDS_IN.slice(), rnd).slice(0, Math.ceil(n / 2));
    var outs = shuffle(P.KINDS_OUT.slice(), rnd).slice(0, Math.floor(n / 2));
    return shuffle(ins.concat(outs), rnd).map(function (k) { return P.card(k, rnd); });
  };

  /* the one short line shown after an answer */
  P.why = function (c) {
    if (/Line$/.test(c.kind)) return ['Chạm vạch là trong', 'On the line is in'];
    if (c.kind === 'serveShort') return ['Giao cầu ngắn', 'Short of the service line'];
    if (c.kind === 'serveLong') return c.doubles ? ['Giao đôi: sân ngắn hơn', 'Doubles serves land shorter'] : ['Quá vạch cuối', 'Past the back line'];
    if (c.kind === 'serveWide' || c.kind === 'rallyWide') return c.doubles ? ['Ngoài biên dọc', 'Wide of the side line'] : ['Đánh đơn: không tính hành lang', 'Singles skips the side alley'];
    if (c.kind === 'serveBox') return ['Giao cầu phải chéo sân', 'Serves go diagonally'];
    if (c.kind === 'rallyLong') return ['Quá vạch cuối', 'Past the back line'];
    if (c.kind === 'rallyAlley') return ['Đánh đôi: tính cả hành lang', 'Doubles uses the side alley'];
    if (c.kind === 'rallyNet') return ['Sát lưới vẫn trong', 'Near the net is still in'];
    return ['Trong sân', 'Well inside'];
  };

  root.PLAY = P;
  if (typeof module !== 'undefined') module.exports = P;
})(typeof window !== 'undefined' ? window : globalThis);
