/* Goose Rally: the court and the cards. No drawing and no page here, so it can be tested with node.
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

  /* ---- every card is one sentence to judge: yes = it is true (swipe right) ---- */
  var F = function (id, yes, pic, vi, en, wvi, wen) { return { id: id, yes: yes, pic: pic, q: [vi, en], why: [wvi, wen] }; };
  P.FACTS = [
    F('feathers', true, '🪶', 'Quả cầu chuẩn có 16 lông', 'A shuttle has 16 feathers', '16 chiếc, cắm vào đế', '16, fixed in the base'),
    F('smash', true, '🚀', 'Có cú đập nhanh hơn 500 km/h', 'A smash has topped 500 km/h', '565 km/h, Rankireddy, 2023', 'Guinness record, 2023'),
    F('oly92', true, '🏅', 'Cầu lông vào Olympic năm 1992', 'Olympic sport since 1992', 'Barcelona 1992', 'Barcelona 1992'),
    F('mixed', false, '👫', 'Olympic 1992 đã có đôi nam nữ', 'Mixed doubles was there in 1992', 'Mãi tới 1996 mới có', 'It was added in 1996'),
    F('minh', true, '🇻🇳', 'Tiến Minh từng có huy chương thế giới', 'Nguyễn Tiến Minh has a World medal', 'HCĐ thế giới 2013', 'World bronze, 2013'),
    F('minhgold', false, '🥇', 'Tiến Minh vô địch thế giới 2013', 'Tiến Minh was 2013 World Champion', 'Huy chương đồng', 'He took bronze'),
    F('netmid', false, '📏', 'Giữa lưới cao bằng hai đầu cột', 'The net is as high in the middle', 'Giữa 1,524 m · cột 1,55 m', 'It sags: 1.524 m vs 1.55 m'),
    F('net2m', false, '🥅', 'Cột lưới cao 2 mét', 'Net posts are 2 m tall', 'Chỉ 1,55 m', 'Only 1.55 m'),
    F('wide', true, '↔️', 'Sân đôi rộng hơn sân đơn', 'The doubles court is wider', '6,10 m so với 5,18 m', '6.10 m vs 5.18 m'),
    F('long', false, '↕️', 'Sân đôi dài hơn sân đơn', 'The doubles court is longer', 'Cùng dài 13,4 m', 'Both are 13.4 m'),
    F('line', false, '〰️', 'Cầu rơi trúng vạch là ngoài', 'On the line means out', 'Chạm vạch là trong', 'On the line is in'),
    F('to15', true, '🆕', 'Từ 2027, BWF chơi ván 15 điểm', 'From 2027, BWF games go to 15', 'Áp dụng từ 4/1/2027', 'Starts 4 January 2027'),
    F('games3', false, '🏆', 'Phải thắng 3 ván mới thắng trận', 'You need 3 games to win a match', 'Thắng 2 trên 3', 'Best of three'),
    F('rallypoint', false, '🔔', 'Chỉ bên giao cầu mới được điểm', 'Only the server can score', 'Mỗi pha đều tính điểm', 'Every rally scores'),
    F('cork', true, '🍾', 'Đế cầu xịn làm bằng gỗ bần', 'Good shuttles have a cork base', 'Gỗ bần, bọc da mỏng', 'Cork under thin leather'),
    F('goosefeather', true, '😤', 'Lông cầu có thể là lông ngỗng', 'Feathers can come from geese', 'Ngỗng (đang giận) hoặc vịt', 'Goose or duck. The goose knows'),
    F('heavy', false, '⚖️', 'Một quả cầu nặng khoảng 50 g', 'A shuttle weighs about 50 g', 'Chỉ khoảng 5 g', 'Only about 5 g'),
    F('lindan', true, '🐉', 'Lin Dan 2 lần vô địch Olympic', 'Lin Dan won 2 Olympic golds', 'Bắc Kinh 2008, London 2012', 'Beijing 2008, London 2012'),
    F('axelsen', true, '🇩🇰', 'Viktor Axelsen là người Đan Mạch', 'Viktor Axelsen is Danish', 'Đan Mạch', 'From Denmark'),
    F('racket', false, '🏋️', 'Vợt cầu lông nặng hơn nửa ký', 'A racket weighs over half a kilo', 'Thường chưa tới 100 g', 'Usually under 100 g'),
    F('jump', false, '🦘', 'Giao cầu được nhảy lên', 'You may jump while serving', 'Chân phải chạm sàn', 'Feet stay on the floor'),
    F('partner', false, '🤝', 'Đôi được chuyền cầu cho nhau', 'Partners may pass to each other', 'Mỗi bên chỉ đánh 1 lần', 'One hit per side'),
    F('ownbody', true, '💥', 'Cầu trúng người là mất điểm', 'Shuttle hits you: you lose the rally', 'Trúng người là lỗi', 'It is a fault')
  ];

  /* umpire cards: the goose acts it out; the sentence is "the goose played by the rules" */
  var U = function (id, fault, wvi, wen, serve) { return { id: id, fault: fault, serve: !!serve, why: [wvi, wen] }; };
  P.SCENES = [
    U('netTouch', true, 'Vợt chạm lưới là lỗi', 'Racket on the net is a fault'),
    U('followThrough', false, 'Đánh bên mình, vợt theo qua: được', 'Following through over the net is fine'),
    U('reachOver', true, 'Đánh cầu bên sân người ta là lỗi', 'Hit it on your own side of the net'),
    U('highServe', true, 'Giao cầu phải dưới 1,15 m', 'Serves are hit below 1.15 m', true),
    U('lowServe', false, 'Dưới 1,15 m: hợp lệ', 'Below 1.15 m is legal', true),
    U('netCord', false, 'Chạm lưới qua vẫn tính', 'A net cord that goes over plays on', true),
    U('bodyHit', true, 'Cầu trúng người là lỗi', 'The shuttle may not touch you'),
    U('doubleHit', true, 'Đánh 2 lần liên tiếp là lỗi', 'Two hits in a row is a fault'),
    U('clear', false, 'Cú đánh sạch sẽ', 'A clean shot')
  ];

  /* which box to serve from: even score on the right, odd on the left */
  P.sideCard = function (rnd) {
    var score = Math.floor(rnd() * 15), askRight = rnd() < 0.5, even = score % 2 === 0;
    return { type: 'side', score: score, askRight: askRight, yes: even === askRight,
      why: even ? ['Điểm chẵn: giao bên phải', 'Even score: right court'] : ['Điểm lẻ: giao bên trái', 'Odd score: left court'] };
  };

  /* an endless game: each call to next() gives a card. Every six cards hold two line calls, two facts,
     one umpire scene and one serve-side card; nothing repeats until its bag is empty. */
  P.game = function (rnd) {
    var bags = {}, queue = ['call'], last = '';
    function draw(name, source) {
      if (!bags[name] || !bags[name].length) bags[name] = shuffle(source.slice(), rnd);
      return bags[name].pop();
    }
    function refill() {
      var six = ['call', 'call', 'fact', 'fact', 'fault', 'side'];
      for (var tries = 0; tries < 30; tries++) {
        shuffle(six, rnd);
        var prev = last, ok = six.every(function (t) { var fine = t !== prev; prev = t; return fine; });
        if (ok) break;
      }
      queue = six.slice();
    }
    return {
      next: function (only) {
        if (!queue.length) refill();
        var type = queue.shift();
        if (only) type = only;
        last = type;
        if (type === 'call') {
          var kind = draw('kinds', P.KINDS_IN.concat(P.KINDS_OUT)), c = P.card(kind, rnd);
          return { type: 'call', court: c, yes: c.in, why: P.why(c) };
        }
        if (type === 'fact') { var f = draw('facts', P.FACTS); return { type: 'fact', id: f.id, pic: f.pic, q: f.q, yes: f.yes, why: f.why }; }
        if (type === 'fault') { var u = draw('scenes', P.SCENES); return { type: 'fault', scene: u.id, serve: u.serve, yes: !u.fault, why: u.why }; }
        return P.sideCard(rnd);
      }
    };
  };

  /* points for a right answer: the streak multiplies, a quick swipe adds a little */
  P.multiplier = function (streak) { return Math.min(4, 1 + Math.floor((streak - 1) / 3)); };
  P.points = function (streak, timeLeft) { return (100 + Math.round(50 * Math.max(0, Math.min(1, timeLeft)))) * P.multiplier(streak); };
  /* seconds to answer: shorter as the rally goes on, never too short to read */
  P.seconds = function (type, turn) { return Math.max(type === 'call' ? 4 : 4.5, (type === 'call' ? 7 : 9) - 0.22 * turn); };

  /* A line call is played out, so the player sees what it is instead of being told: two a side is doubles;
     a serve is held, then tapped from below to the receiver diagonally across; a rally goes back and forth first.
     Positions are [x, z] with x from the middle of the court and z from the net; the geese have z < 0.
     Nobody stands close to the spot being judged. */
  P.CLEAR = 1.4;
  P.gooseRacket = function (g) { return [g[0] + 0.82, 1.35, g[1] + 0.35]; };
  P.yourRacket = function (y) { return [y[0] + 0.6, 1.5, y[1] - 0.4]; };
  P.stage = function (c, rnd) {
    var spot = [c.x - P.WIDTH / 2, 0.075, c.y];
    var far = function (p) { return Math.hypot(p[0] - spot[0], p[1] - spot[2]); };
    var pick = function (list, taken) {
      var free = function (p) { return far(p) >= P.CLEAR && !taken.some(function (q) { return Math.hypot(p[0] - q[0], p[1] - q[1]) < 1.3; }); };
      return list.filter(free)[0] || list.slice().sort(function (a, b) { return far(b) - far(a); })[0];
    };
    var st = { serve: c.serve, doubles: c.doubles, spot: spot };
    if (c.serve) {
      var s = c.box === 'L' ? -1 : 1;                 /* the side of the box being served to */
      st.geese = [[-s * 1.3, -2.6]];
      st.you = [pick([[s * 1.5, 3.1], [s * 1.9, 4.4], [s * 0.7, 4.7], [s * 0.6, 2.4], [s * 2.3, 2.5]], [])];
      if (c.doubles) {
        st.geese.push([-s * 1.1, -4.7]);
        st.you.push(pick([[s * 1.4, 5.5], [s * 0.6, 5.7], [s * 2.3, 5.4], [s * 2.4, 3.8], [s * 0.4, 3.9]], st.you));
      }
      var from = [st.geese[0][0] + 0.12, 0.9, st.geese[0][1] + 0.55];
      st.segs = [{ t0: 1, t1: 2.2, by: ['goose', 0], from: from, to: spot, high: 1.6 }];
    } else {
      st.geese = c.doubles ? [[1.5, -3], [-1.5, -4.3]] : [[rnd() < 0.5 ? 0.6 : -0.9, -3.5]];
      var places = shuffle([[1.5, 3.4], [-1.5, 3.4], [0, 3.8], [1.8, 5.2], [-1.8, 5.2]], rnd).concat([[0, 2], [0, 5.6], [2, 1.7], [-2, 1.7]]);
      st.you = [pick(places, [])];
      if (c.doubles) st.you.push(pick(places, st.you));
      var last = c.doubles ? 1 : 0;
      var smash = [st.geese[last][0] + 0.6, 2.2, st.geese[last][1] + 0.5];
      st.segs = [
        { t0: 0, t1: 0.75, by: ['goose', 0], from: P.gooseRacket(st.geese[0]), to: P.yourRacket(st.you[0]), high: 1.9 },
        { t0: 0.75, t1: 1.55, by: ['you', 0], from: P.yourRacket(st.you[0]), to: smash, high: 1.9 },
        { t0: 1.55, t1: 2.4, by: ['goose', last], from: smash, to: spot, high: 0.5 }
      ];
    }
    st.land = st.segs[st.segs.length - 1].t1;
    return st;
  };

  root.PLAY = P;
  if (typeof module !== 'undefined') module.exports = P;
})(typeof window !== 'undefined' ? window : globalThis);
