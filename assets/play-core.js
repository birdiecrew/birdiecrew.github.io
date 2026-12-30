/* Cầu Khó Đỡ: the court, the calls and the match. No drawing and no page here, so it can be tested with node.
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

  /* the line calls a match deals: a shuttle in the middle of the court asks nothing, so those two are left out */
  P.DEALT = P.KINDS_IN.concat(P.KINDS_OUT).filter(function (k) { return !/Clear$/.test(k); });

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

  /* the one short line shown after a line call */
  P.why = function (c) {
    if (/Line$/.test(c.kind)) return 'Chạm vạch là trong';
    if (c.kind === 'serveShort') return 'Giao cầu ngắn';
    if (c.kind === 'serveLong') return c.doubles ? 'Giao đôi: sân ngắn hơn' : 'Quá vạch cuối';
    if (c.kind === 'serveWide' || c.kind === 'rallyWide') return c.doubles ? 'Ngoài biên dọc' : 'Đánh đơn: không tính hành lang';
    if (c.kind === 'serveBox') return 'Giao cầu phải chéo sân';
    if (c.kind === 'rallyLong') return 'Quá vạch cuối';
    if (c.kind === 'rallyAlley') return 'Đánh đôi: tính cả hành lang';
    if (c.kind === 'rallyNet') return 'Sát lưới vẫn trong';
    return 'Trong sân';
  };

  /* ---- the umpire's calls. Every question in the game is something seen on court, answered with one of these ---- */
  P.CALLS = ['ok', 'fault', 'out', 'let'];
  /* acted moments (assets/play-scenes.js). `law` is the number in the BWF Laws of Badminton, so a call can be checked.
     Only the latest Laws (adopted by the BWF 25 April 2026), as shown at worldbadminton.com/rules, read on 28 Dec 2026. */
  var U = function (id, call, law, why, serve) { return { id: id, call: call, law: law, why: why, serve: !!serve }; };
  P.SCENES = [
    U('netTouch', 'fault', '13.4.1', 'Vợt chạm lưới là lỗi'),
    U('followThrough', 'ok', '13.4.2', 'Đánh bên mình, vợt theo qua: được'),
    U('reachOver', 'fault', '13.4.2', 'Đánh cầu bên sân người ta là lỗi'),
    U('highServe', 'fault', '9.1.6', 'Giao cầu phải dưới 1,15 m', true),
    U('lowServe', 'ok', '9.1.6', 'Giao dưới 1,15 m là đúng', true),
    U('netCord', 'ok', '9.1', 'Chạm lưới qua vẫn tính', true),
    U('bodyHit', 'fault', '13.3.4', 'Cầu trúng người là lỗi'),
    U('doubleHit', 'fault', '13.3.7', 'Đánh 2 lần liên tiếp là lỗi'),
    U('clear', 'ok', '7.3', 'Cú đánh sạch sẽ'),
    U('serveMiss', 'fault', '9.1.8', 'Giao hụt là lỗi', true),
    U('jumpServe', 'fault', '9.1.4', 'Giao cầu không được nhảy', true),
    U('serveCaught', 'fault', '13.2.1', 'Giao cầu mắc lưới là lỗi', true),
    U('sling', 'fault', '13.3.6', 'Giữ cầu trên vợt rồi hất là lỗi'),
    U('underNet', 'fault', '13.3.2', 'Cầu phải bay qua trên lưới'),
    U('smash', 'ok', '7.3', 'Đập cầu chuẩn'),
    U('lowSave', 'ok', '15.2', 'Cầu chưa chạm sàn thì còn cứu được'),
    U('netShot', 'ok', '7.3', 'Bỏ nhỏ qua lưới là đúng'),
    U('ceiling', 'fault', '13.3.3', 'Cầu chạm trần nhà là lỗi'),
    U('netBody', 'fault', '13.4.1', 'Người chạm lưới cũng là lỗi'),
    U('partnerPass', 'fault', '13.3.8', 'Đôi: không được chuyền cho nhau'),
    U('footOnLine', 'fault', '9.1.3', 'Giao cầu không được đạp vạch', true),
    U('shout', 'fault', '13.4.5', 'Cố ý hét làm phân tâm là lỗi'),
    U('gesture', 'fault', '13.4.5', 'Cố ý múa may làm phân tâm là lỗi'),
    U('netBlock', 'fault', '13.4.4', 'Chắn vợt sát lưới, cản cú đánh là lỗi'),
    U('netGuard', 'ok', '13.4.4', 'Giơ vợt không chạm, không cản: được'),
    U('underReach', 'fault', '13.4.3', 'Thò qua dưới lưới cản đối thủ là lỗi'),
    /* a raised hand is "not ready" in the BWF's Instructions to Technical Officials (5.10.3.1, in force 23 Oct 2026) */
    U('notReady', 'let', '14.2.1', 'Giơ tay là chưa sẵn sàng: đánh lại', true),
    U('netStuck', 'let', '14.2.3', 'Giữa pha, cầu đậu trên lưới: đánh lại'),
    U('broken', 'let', '14.2.4', 'Cầu rời đế giữa pha: đánh lại'),
    /* never by itself: only if it obstructs or distracts (Instructions 5.9.1.2), so the goose is seen to notice it */
    U('stray', 'let', '14.2.7', 'Cầu sân bên làm phân tâm: đánh lại'),
    U('serveDelay', 'fault', '9.1.2', 'Rút vợt ra sau rồi chần chừ là lỗi', true),
    U('serveSmooth', 'ok', '9.1.2', 'Rút vợt rồi đẩy ngay: đúng luật', true),
    U('serveFeint', 'fault', '9.1.7', 'Nhử khi giao cầu là lỗi', true),
    U('partnerReturn', 'fault', '13.2.3', 'Chỉ người nhận mới được đỡ giao cầu', true),
    U('serveTrapped', 'fault', '13.2.2', 'Giao cầu qua lưới rồi kẹt lại là lỗi', true),
    U('backHit', 'fault', '13.3.9', 'Trúng vợt mà không bay sang sân kia là lỗi'),
    U('postTouch', 'fault', '13.4.1', 'Chạm cột lưới cũng là lỗi'),
    U('netTrapped', 'let', '14.2.3', 'Qua lưới rồi kẹt giữa pha: đánh lại'),
    U('coach', 'let', '14.2.5', 'HLV làm đối thủ phân tâm: đánh lại'),
    U('intruder', 'let', '14.2.7', 'Vịt con chạy vào sân: đánh lại'),
    U('lightsOut', 'let', '14.2.7', 'Cúp điện giữa pha: đánh lại'),
    U('netAfter', 'ok', '13.4.1', 'Cầu chạm sàn rồi mới chạm lưới: không lỗi'),
    U('underFree', 'ok', '13.4.3', 'Qua dưới lưới mà không cản ai: được'),
    U('netRoll', 'ok', '13.3.2', 'Chạm mép lưới rơi qua vẫn tính'),
    U('swingReady', 'ok', '9.4', 'Đã vung vợt đỡ rồi, giơ tay là muộn', true)
  ];

  /* which box to serve from: even score on the right, odd on the left */
  /* where a Law can be read: the page has a mark for each of 7.x and 9.x, and only for the section elsewhere */
  P.lawUrl = function (law) { var part = law.split('.')[0]; return 'https://www.worldbadminton.com/rules/#' + (part === '7' || part === '9' ? law : part); };

  P.sideCard = function (score) {
    var even = score % 2 === 0;
    return { type: 'side', score: score, call: even ? 'right' : 'left', law: '11.1.1', why: even ? 'Điểm chẵn: giao bên phải' : 'Điểm lẻ: giao bên trái' };
  };

  /* the geese on court wear names from the VM Autumn Cup 2026 lists. f: a woman, so her goose wears the bow */
  var man = function (n) { return { n: n, f: false }; }, woman = function (n) { return { n: n, f: true }; };
  P.PEOPLE = ['Hiếu', 'Mai Huy', 'Phùng Huy', 'Ngọc Sơn', 'Su', 'Cao Đức', 'Tài Phan', 'Thành Lâm', 'Gia Bảo', 'Văn Thành', 'Huy Nguyễn', 'Cao Anh'].map(man)
    .concat(['Tuyết Nhi', 'Mỹ Nhi', 'Hồng Hạnh', 'Kim Oanh', 'Trâm Anh', 'Trân Châu', 'Nhớ', 'Hoa', 'Ân Từ', 'Linh'].map(woman));
  /* four different people for one card: the judged side's two, then the two across the net. The women do not play singles,
     so a singles card has men only; in doubles both pairs have as many women (men's, mixed or women's doubles). */
  P.cast = function (doubles, rnd) {
    var all = shuffle(P.PEOPLE.slice(), rnd);
    var men = all.filter(function (x) { return !x.f; }), women = all.filter(function (x) { return x.f; });
    if (!doubles) return men.slice(0, 4);
    var w = Math.floor(rnd() * 3);                                       /* women in each pair */
    var pair = function () { return shuffle(women.splice(0, w).concat(men.splice(0, 2 - w)), rnd); };
    return pair().concat(pair());
  };

  /* an endless deck. Every ten cards hold one line call, four faults, two replays, two fair shots and one serve question.
     Their order is left to chance, so that the last answer says nothing about the next: a sort may come up to three times
     running. Only a line call and the serve question never come twice in a row.
     `seen` lists the acted moments already shown, the longest ago first. The page keeps it between matches: a moment never
     seen comes first, and once all of a sort have been seen, one of the older half. The serve question asks about a score
     of its own, not the match score. */
  P.game = function (rnd, seen) {
    var bags = {}, queue = [], past = ['', '', ''];          /* the sorts of the last three cards */
    seen = seen || [];
    function draw(name, source) {
      if (!bags[name] || !bags[name].length) bags[name] = shuffle(source.slice(), rnd);
      return bags[name].pop();
    }
    function refill() {
      var ten = ['line', 'fault', 'fault', 'fault', 'fault', 'let', 'let', 'ok', 'ok', 'side'];
      for (var tries = 0; tries < 500; tries++) {
        shuffle(ten, rnd);
        var back = past.slice(), fine = ten.every(function (t) {
          var ok = t === 'line' || t === 'side' ? back[2] !== t : !(back[0] === t && back[1] === t && back[2] === t);
          back.shift(); back.push(t);
          return ok;
        });
        if (fine) break;
      }
      queue = ten.slice();
    }
    function acted(call) {
      var all = P.SCENES.filter(function (x) { return x.call === call; });
      var pool = all.filter(function (x) { return seen.indexOf(x.id) < 0; });
      if (!pool.length) pool = all.slice().sort(function (a, b) { return seen.indexOf(a.id) - seen.indexOf(b.id); }).slice(0, Math.ceil(all.length / 2));
      var u = pool[Math.floor(rnd() * pool.length)], at = seen.indexOf(u.id);
      if (at >= 0) seen.splice(at, 1);
      seen.push(u.id);
      return { type: 'scene', scene: u.id, serve: u.serve, call: u.call, law: u.law, why: u.why };
    }
    return {
      next: function (only) {
        if (!queue.length) refill();
        var type = queue.shift();
        if (only) type = only;
        past.shift(); past.push(type);
        if (type === 'side') return P.sideCard(Math.floor(rnd() * 21));                 /* any score a server can have */
        if (type === 'line') {
          var kind = draw('kinds', P.DEALT), c = P.card(kind, rnd);
          return { type: 'line', court: c, call: c.in ? 'ok' : 'out', law: c.serve ? '9.1' : '13.3.1', why: P.why(c) };
        }
        var named = P.SCENES.filter(function (x) { return x.id === type; })[0];          /* ?only=ceiling, for looking at one */
        if (named) return { type: 'scene', scene: named.id, serve: named.serve, call: named.call, law: named.law, why: named.why };
        return acted(type);
      }
    };
  };

  /* ---- the match: one game, the latest Laws' scoring ---- */
  /* 15 wins, from 14-all it takes two clear, and at 20-all the next point wins */
  P.winner = function (you, goose) {
    var lead = Math.max(you, goose), gap = Math.abs(you - goose);
    if (lead >= 21 || (lead >= 15 && gap >= 2)) return you > goose ? 'you' : 'goose';
    return null;
  };
  /* the call on the card is right, and so is "fault" for a shuttle that lands out: the Laws count it as one (13.3.1) */
  P.right = function (card, call) { return call === card.call || (card.call === 'out' && call === 'fault'); };
  /* who on court caused it, as places in the cast, to be shown once the call is made: for a fault the goose that did it
     (`scene.blame` where it takes a pair), for "out" the goose that hit it there, and for anything else nobody */
  P.blame = function (card, stage, scene) {
    if (card.type === 'line') return card.call === 'out' ? [stage.segs[stage.segs.length - 1].by[1]] : [];
    return card.type === 'scene' && card.call === 'fault' ? scene.blame || [0] : [];
  };
  /* who the point goes to: a right call is yours, a wrong one the goose's. A right "replay" scores for nobody, as on court,
     and your own serve never costs a point (a wrong service court is put right, Law 12.2). */
  P.point = function (card, right) {
    if (card.type === 'side') return null;
    if (!right) return 'goose';
    return card.call === 'let' ? null : 'you';
  };

  /* points for a right answer: the streak multiplies, a quick swipe adds a little */
  P.multiplier = function (streak) { return Math.min(4, 1 + Math.floor((streak - 1) / 3)); };
  P.points = function (streak, timeLeft) { return (100 + Math.round(50 * Math.max(0, Math.min(1, timeLeft)))) * P.multiplier(streak); };
  /* seconds to answer, once the moment has been seen: shorter as the match goes on, never too short to choose */
  /* what the shots carry when effects are on: one of three, never the same as the card before */
  P.ELEMENTS = ['fire', 'ice', 'thunder'];
  P.element = function (last, rnd) {
    var others = P.ELEMENTS.filter(function (e) { return e !== last; });
    return others[Math.min(others.length - 1, Math.floor(rnd() * others.length))];
  };
  P.seconds = function (type, turn) { return Math.max(type === 'scene' ? 5.5 : 5, (type === 'scene' ? 8.5 : 8) - 0.12 * turn); };

  /* A line call is played out, so the player sees what it is instead of being told: two a side is doubles;
     a serve is held, then tapped from below to the receiver diagonally across; a rally starts with such a serve and goes
     back and forth, so it is never taken for a serve.
     Positions are [x, z] with x from the middle of the court and z from the net. Both sides are geese: the far side has z < 0.
     Nobody stands close to the spot being judged, and nobody has a foot on a line. */
  P.CLEAR = 1.4;
  P.farRacket = function (g) { return [g[0] + 0.82, 1.35, g[1] + 0.35]; };
  P.nearRacket = function (g) { return [g[0] - 0.82, 1.35, g[1] - 0.35]; };          /* the same goose, facing the other way */
  /* how far p is from the straight walk from a to b */
  function offPath(p, a, b) {
    var x = b[0] - a[0], z = b[1] - a[1], k = Math.max(0, Math.min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * z) / (x * x + z * z || 1)));
    return Math.hypot(p[0] - a[0] - x * k, p[1] - a[1] - z * k);
  }
  /* where the nth goose on the near side is, t seconds into a line call: a rally's server walks to its place, unhurried */
  P.nearAt = function (st, n, t) {
    if (!st.start || n !== 0) return st.near[n];
    var k = Math.max(0, Math.min(1, (t - st.segs[0].t0 - 0.15) / 1.15)), e = k * k * (3 - 2 * k);
    return [st.start[0] + (st.near[0][0] - st.start[0]) * e, st.start[1] + (st.near[0][1] - st.start[1]) * e];
  };
  P.stage = function (c, rnd) {
    var spot = [c.x - P.WIDTH / 2, 0.075, c.y];
    var far = function (p) { return Math.hypot(p[0] - spot[0], p[1] - spot[2]); };
    var pick = function (list, taken, from) {
      /* away from the spot and from each other; `from` is where the first one walks from, and nobody stands in its way */
      var free = function (p) {
        return far(p) >= P.CLEAR && !taken.some(function (q) { return Math.hypot(p[0] - q[0], p[1] - q[1]) < 1.3 || (from && offPath(p, from, q) < 1.3); });
      };
      return list.filter(free)[0] || list.slice().sort(function (a, b) { return far(b) - far(a); })[0];
    };
    var st = { serve: c.serve, doubles: c.doubles, spot: spot };
    if (c.serve) {
      var s = c.box === 'L' ? -1 : 1;                 /* the side of the box being served to */
      st.far = [[-s * 1.3, -2.6]];
      st.near = [pick([[s * 1.5, 3.1], [s * 1.9, 4.4], [s * 0.7, 4.7], [s * 0.7, 2.6], [s * 2.05, 2.55]], [])];
      if (c.doubles) {
        st.far.push([-s * 1.1, -4.7]);
        st.near.push(pick([[s * 1.4, 5.5], [s * 0.6, 5.55], [s * 2.05, 5.4], [s * 2.05, 3.8], [s * 0.7, 3.9], [s * 0.8, 1.4], [s * 2, 1.6]], st.near));
      }
      var from = [st.far[0][0] + 0.12, 0.9, st.far[0][1] + 0.55];
      st.segs = [{ t0: 1, t1: 2.2, by: ['far', 0], from: from, to: spot, high: 1.6 }];
    } else {
      st.far = c.doubles ? [[1.5, -3], [-1.5, -4.3]] : [[rnd() < 0.5 ? 0.6 : -0.9, -3.5]];
      var places = shuffle([[1.5, 3.4], [-1.5, 3.4], [0.6, 3.8], [1.8, 5.2], [-1.8, 5.2]], rnd).concat([[0.8, 1.4], [-0.7, 5.5], [2, 1.7], [-2, 1.7]]);
      var sx = st.far[0][0] > 0 ? -1.1 : 1.1;
      st.start = [sx, 2.7];                           /* the first goose on the near side serves from here, then takes its place */
      st.near = [pick(places, [])];
      if (c.doubles) st.near.push(pick(places, st.near, st.start));
      var last = c.doubles ? 1 : 0;
      var smash = [st.far[last][0] + 0.6, 2.2, st.far[last][1] + 0.5];
      st.segs = [
        { t0: 0.6, t1: 1.6, by: ['near', 0], from: [sx - 0.12, 0.9, 2.15], to: P.farRacket(st.far[0]), high: 1.6 },
        { t0: 1.6, t1: 2.35, by: ['far', 0], from: P.farRacket(st.far[0]), to: P.nearRacket(st.near[0]), high: 1.9 },
        { t0: 2.35, t1: 3.15, by: ['near', 0], from: P.nearRacket(st.near[0]), to: smash, high: 1.9 },
        { t0: 3.15, t1: 4, by: ['far', last], from: smash, to: spot, high: 0.5 }
      ];
    }
    st.land = st.segs[st.segs.length - 1].t1;
    return st;
  };

  /* Where a struck shuttle is, k of the way (0 to 1) from a to b in a shot that rises `high` metres. A shot that crosses
     the net always goes over it (13.3.2): where the plain arc would not, it climbs to the net and drops steeply past it. */
  P.OVER = 1.78;                                          /* the middle of a shuttle that just clears the tape */
  P.flight = function (a, b, k, high) {
    var u = 1 - Math.pow(1 - Math.max(0, Math.min(1, k)), 1.5);
    var at = function (i) { return a[i] + (b[i] - a[i]) * u; }, p = [at(0), at(1) + 4 * high * u * (1 - u), at(2)];
    if (a[2] * b[2] >= 0) return p;
    var n = a[2] / (a[2] - b[2]);                         /* how far along the net is */
    if (a[1] + (b[1] - a[1]) * n + 4 * high * n * (1 - n) >= P.OVER) return p;
    var w = u / n, v = (u - n) / (1 - n);
    p[1] = u < n ? a[1] + (P.OVER - a[1]) * w + Math.max(0.15, P.OVER - a[1]) * w * (1 - w) : P.OVER + (b[1] - P.OVER) * v * v;
    return p;
  };

  /* every five returns the goose comes back tougher, up to the fourth look */
  P.LEVELS = ['Ngỗng Tập Sự', 'Ngỗng Kính Đen', 'Ngỗng Vương', 'Ngỗng Trùm Cuối'];
  P.level = function (hits) { return Math.min(P.LEVELS.length, 1 + Math.floor(hits / 5)); };

  /* The leaderboard starts again every week: ISO weeks, Monday to Sunday, by the clock in Vietnam. */
  P.week = function (date) {
    var d = new Date(date.getTime() + 7 * 3600 * 1000);                     /* Vietnam is UTC+7 */
    d.setUTCHours(0, 0, 0, 0);
    d.setUTCDate(d.getUTCDate() + 3 - (d.getUTCDay() + 6) % 7);             /* the week belongs to its Thursday's year */
    var year = d.getUTCFullYear(), week = 1 + Math.floor((d.getTime() - Date.UTC(year, 0, 1)) / (7 * 86400000));
    return { year: year, week: week, seed: year * 100 + week };
  };
  /* what a player sends to the class chat */
  P.brag = function (o, say) {
    /* `say` turns a text into the player's language; without it, Vietnamese */
    var t = say || function (s, with_) { return s.replace(/\{(\w+)\}/g, function (all, k) { return with_[k]; }); };
    var score = { score: o.you + '–' + o.goose };
    return t('🏸 Cầu Khó Đỡ · Tuần {week} (trận {tries})', o) + '\n' +
      (o.you > o.goose ? t('Thắng Ngỗng {score}', score) : t('Thua Ngỗng {score}', score)) + ' · ' + t('{n} điểm', { n: o.score }) + '\n' +
      t('Đỡ nổi không?', {}) + ' https://birdiecrew.github.io/play/';
  };

  root.PLAY = P;
  if (typeof module !== 'undefined') module.exports = P;
})(typeof window !== 'undefined' ? window : globalThis);
