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
  /* trivia */
  P.FACTS = [
    F('feathers', true, '🪶', 'Quả cầu chuẩn có 16 lông', 'A shuttle has 16 feathers', '16 chiếc, cắm vào đế', '16, fixed in the base'),
    F('smash', true, '🚀', 'Có cú đập nhanh hơn 500 km/h', 'A smash has topped 500 km/h', '565 km/h, Rankireddy, 2023', 'Guinness record, 2023'),
    F('oly92', true, '🏅', 'Cầu lông vào Olympic năm 1992', 'Olympic sport since 1992', 'Barcelona 1992', 'Barcelona 1992'),
    F('mixed', false, '👫', 'Olympic 1992 đã có đôi nam nữ', 'Mixed doubles was there in 1992', 'Mãi tới 1996 mới có', 'It was added in 1996'),
    F('minh', true, '🇻🇳', 'Tiến Minh từng có huy chương thế giới', 'Nguyễn Tiến Minh has a World medal', 'HCĐ thế giới 2013', 'World bronze, 2013'),
    F('minhgold', false, '🥇', 'Tiến Minh vô địch thế giới 2013', 'Tiến Minh was 2013 World Champion', 'Huy chương đồng', 'He took bronze'),
    F('cork', true, '🍾', 'Đế cầu xịn làm bằng gỗ bần', 'Good shuttles have a cork base', 'Gỗ bần, bọc da mỏng', 'Cork under thin leather'),
    F('goosefeather', true, '😤', 'Lông cầu có thể là lông ngỗng', 'Feathers can come from geese', 'Ngỗng (đang giận) hoặc vịt', 'Goose or duck. The goose knows'),
    F('heavy', false, '⚖️', 'Một quả cầu nặng khoảng 50 g', 'A shuttle weighs about 50 g', 'Chỉ khoảng 5 g', 'Only about 5 g'),
    F('lindan', true, '🐉', 'Lin Dan 2 lần vô địch Olympic', 'Lin Dan won 2 Olympic golds', 'Bắc Kinh 2008, London 2012', 'Beijing 2008, London 2012'),
    F('axelsen', true, '🇩🇰', 'Viktor Axelsen là người Đan Mạch', 'Viktor Axelsen is Danish', 'Đan Mạch', 'From Denmark'),
    F('racket', false, '🏋️', 'Vợt cầu lông nặng hơn nửa ký', 'A racket weighs over half a kilo', 'Thường chưa tới 100 g', 'Usually under 100 g')
  ];

  /* rules, Vietnamese only. `law` is the number in the BWF Laws of Badminton, so a card can be checked.
     Only the latest Laws (adopted by the BWF 25 April 2026: games to 15), as shown at
     worldbadminton.com/rules, read on 23 Dec 2026. No card teaches or mentions an older rule.
     The court widths and length are in the Laws' diagram, not its text. */
  var L = function (id, law, yes, pic, vi, why) { return { id: id, law: law, yes: yes, pic: pic, q: [vi], why: [why] }; };
  P.RULES = [
    /* serving */
    L('serve115', '9.1.6', true, '📏', 'Giao cầu: cầu phải thấp hơn 1,15 m', 'Tính từ mặt sân, lúc chạm vợt'),
    L('servebase', '9.1.5', true, '🎯', 'Giao cầu: vợt phải chạm đế cầu trước', 'Trúng lông trước là lỗi'),
    L('servespin', '9.1.5', false, '🌀', 'Được tạo xoáy khi thả cầu để giao', 'Thả cầu không được xoáy'),
    L('servefeet', '9.1.4', false, '🦶', 'Giao cầu được nhấc một chân lên', 'Hai chân phải chạm sân, đứng yên'),
    L('serveline', '9.1.3', false, '👟', 'Lúc giao cầu được đạp lên vạch', 'Không được chạm vạch ô giao'),
    L('servemiss', '9.1.8', false, '💨', 'Giao hụt thì được giao lại', 'Giao hụt là lỗi, mất điểm'),
    L('serveready', '14.2.1', true, '✋', 'Đối thủ chưa sẵn sàng đã giao: đánh lại', 'Không ai được điểm'),
    L('servecord', '13', true, '🥅', 'Giao cầu chạm mép lưới, rơi đúng ô: được', 'Chạm lưới qua vẫn tính'),
    L('servestuck', '13.2', false, '🪤', 'Giao cầu mắc trên lưới thì giao lại', 'Lúc giao cầu, đó là lỗi'),
    L('servepartner', '13.2', false, '🤝', 'Đôi: đồng đội được đỡ giao cầu hộ', 'Đỡ hộ là lỗi'),
    /* singles and doubles */
    L('doublesany', '11.2', true, '👥', 'Đôi: sau cú đỡ giao, ai đánh cũng được', 'Không cần thay phiên'),
    L('doublesswap', '11.1.5', false, '🔀', 'Đôi: ăn điểm lúc đỡ giao thì đổi ô', 'Chỉ đổi khi đang giao mà ăn điểm'),
    L('doublessecond', '11.3', false, '☝️', 'Đôi: thua pha giao, đồng đội giao tiếp', 'Quyền giao sang bên kia ngay'),
    L('serveagain', '10.3.1', true, '🔁', 'Người giao ăn điểm thì đổi ô, giao tiếp', 'Phải sang trái, trái sang phải'),
    L('toss', '6.1', false, '🪙', 'Thắng bốc thăm được chọn cả sân lẫn giao', 'Chỉ được chọn một'),
    /* faults */
    L('netshirt', '13.4.1', true, '👕', 'Áo chạm lưới lúc đang đánh là lỗi', 'Người, vợt, áo đều tính'),
    L('undernet', '13.4.3', true, '🦵', 'Thò chân dưới lưới cản đối thủ là lỗi', 'Cản trở hoặc làm mất tập trung'),
    L('shout', '13.4.5', true, '📣', 'Cố ý hét để đối thủ đánh hỏng là lỗi', 'Không được làm đối thủ phân tâm'),
    L('clothes', '13.3.4', false, '🧢', 'Cầu chỉ chạm áo thì không sao', 'Chạm người hay áo đều là lỗi'),
    L('ceiling', '13.3.3', true, '🏠', 'Cầu chạm trần nhà là lỗi', 'Trừ khi sân có quy định riêng'),
    L('frame', '13.3.7', false, '🖼️', 'Đánh trúng khung vợt là lỗi', 'Khung hay cước đều được'),
    L('sling', '13.3.6', false, '🥄', 'Được giữ cầu trên vợt rồi hất đi', 'Giữ rồi hất là lỗi'),
    L('partner', '13.3.8', false, '🙌', 'Đôi được chuyền cầu cho nhau', 'Mỗi bên chỉ đánh một lần'),
    L('ownbody', '13.3.4', true, '💥', 'Cầu trúng người là mất điểm', 'Trúng người là lỗi'),
    /* lets and lines */
    L('broken', '14.2.4', true, '🧩', 'Cầu rời đế giữa pha: đánh lại', 'Không ai được điểm'),
    L('stuck', '14.2.3', true, '🕸️', 'Giữa pha, cầu qua rồi mắc lưới: đánh lại', 'Trừ quả giao cầu'),
    L('stray', '14.2.7', true, '🛸', 'Cầu sân bên bay vào giữa pha: đánh lại', 'Tình huống bất ngờ: không tính'),
    L('line', '13.3.1', false, '〰️', 'Cầu rơi trúng vạch là ngoài', 'Chạm vạch là trong'),
    /* match */
    L('rallypoint', '7.3', false, '🔔', 'Chỉ bên giao cầu mới được điểm', 'Pha nào cũng tính điểm'),
    L('games3', '7.1', false, '🏆', 'Phải thắng 3 ván mới thắng trận', 'Thắng 2 trên 3'),
    L('winnerserves', '7.6', true, '🥇', 'Bên thắng ván trước được giao trước', 'Áp dụng cho ván kế tiếp'),
    L('to15', '7.2', true, '🏸', 'Mỗi ván chơi tới 15 điểm', 'Thắng 2 ván là thắng trận'),
    L('deuce15', '7.4', true, '⚔️', '14 đều thì phải hơn 2 điểm mới thắng', 'Ví dụ 16–14 mới xong ván'),
    L('cap21', '7.5', true, '🔢', 'Một ván tối đa chỉ tới 21 điểm', '20 đều: ai được 21 thì thắng'),
    L('break8', '16.2.1', true, '🥤', 'Được nghỉ giữa ván khi có bên đạt 8 điểm', 'Không quá 60 giây'),
    L('ends8', '8.1.3', true, '🔄', 'Ván 3 đổi sân khi có bên được 8 điểm', 'Hết ván 1 và 2 cũng đổi sân'),
    L('break120', '16.2.2', false, '⏳', 'Giữa hai ván được nghỉ 5 phút', 'Tối đa 120 giây'),
    L('rest', '16.4.1', false, '🥵', 'Mệt quá thì được dừng trận để thở', 'Không được câu giờ lấy sức'),
    L('coach', '16.5.1', false, '🗣️', 'Giữa pha cầu, HLV được chỉ đạo', 'Chỉ khi cầu ngoài cuộc'),
    /* court and net */
    L('netmid', '1', false, '📐', 'Giữa lưới cao bằng hai đầu cột', 'Giữa 1,524 m · cột 1,55 m'),
    L('net2m', '1', false, '🗼', 'Cột lưới cao 2 mét', 'Chỉ 1,55 m'),
    L('wide', '1', true, '↔️', 'Sân đôi rộng hơn sân đơn', '6,10 m so với 5,18 m'),
    L('long', '1', false, '↕️', 'Sân đôi dài hơn sân đơn', 'Cùng dài 13,4 m')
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
    U('clear', false, 'Cú đánh sạch sẽ', 'A clean shot'),
    U('serveMiss', true, 'Giao hụt là lỗi', 'Missing the serve is a fault', true),
    U('jumpServe', true, 'Giao cầu không được nhảy', 'Feet stay on the floor', true),
    U('serveCaught', true, 'Giao cầu mắc lưới là lỗi', 'A serve stuck on the net is a fault', true),
    U('sling', true, 'Giữ cầu trên vợt rồi hất là lỗi', 'No slinging'),
    U('underNet', true, 'Cầu phải bay qua trên lưới', 'It must pass over the net'),
    U('smash', false, 'Đập cầu chuẩn', 'A clean smash'),
    U('lowSave', false, 'Cầu chưa chạm sàn thì còn cứu được', 'Still in play until it lands'),
    U('netShot', false, 'Bỏ nhỏ qua lưới: hợp lệ', 'A clean net shot')
  ];

  /* which box to serve from: even score on the right, odd on the left */
  P.sideCard = function (rnd) {
    var score = Math.floor(rnd() * 15), askRight = rnd() < 0.5, even = score % 2 === 0;
    return { type: 'side', score: score, askRight: askRight, yes: even === askRight,
      why: even ? ['Điểm chẵn: giao bên phải', 'Even score: right court'] : ['Điểm lẻ: giao bên trái', 'Odd score: left court'] };
  };

  /* an endless game: each call to next() gives a card. Every eight cards hold two line calls, two rules,
     two umpire scenes, one fact and one serve-side card; nothing repeats until its bag is empty. */
  P.game = function (rnd) {
    var bags = {}, queue = ['call'], last = '';
    function draw(name, source) {
      if (!bags[name] || !bags[name].length) bags[name] = shuffle(source.slice(), rnd);
      return bags[name].pop();
    }
    function refill() {
      var eight = ['call', 'call', 'rule', 'rule', 'fault', 'fault', 'fact', 'side'];
      for (var tries = 0; tries < 30; tries++) {
        shuffle(eight, rnd);
        var prev = last, ok = eight.every(function (t) { var fine = t !== prev; prev = t; return fine; });
        if (ok) break;
      }
      queue = eight.slice();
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
        if (type === 'fact' || type === 'rule') {
          var f = draw(type, type === 'fact' ? P.FACTS : P.RULES);
          return { type: type, id: f.id, pic: f.pic, q: f.q, yes: f.yes, why: f.why };
        }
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
