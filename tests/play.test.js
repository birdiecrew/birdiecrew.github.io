/* Goose Rally: the answers must be right, and every card must be readable. Run: node tests/play.test.js */
const assert = require('assert'), fs = require('fs'), path = require('path');
const P = require('../assets/play-core.js');
let p = 0, f = 0;
const test = (n, fn) => { try { fn(); p++; console.log('  ok  ' + n); } catch (e) { f++; process.exitCode = 1; console.log('FAIL  ' + n + '\n      ' + e.message); } };

/* positions checked by hand against the laws of badminton, not produced by the generator */
const at = (serve, doubles, box, x, y) => P.isIn({ serve, doubles, box, x, y });
test('rally: alley counts in doubles only; lines are in', () => {
  assert(at(false, true, 'L', 0.2, 3) && !at(false, false, 'L', 0.2, 3));
  assert(at(false, false, 'L', 0.48, 3), 'singles side line');
  assert(at(false, false, 'L', 3, 6.68), 'back line');
  assert(!at(false, true, 'L', 3, 6.9) && !at(false, true, 'L', -0.2, 3));
  assert(at(false, false, 'L', 3, 0.3), 'near the net');
});
test('serve: short line, long line, centre line and the diagonal box', () => {
  assert(!at(true, false, 'L', 2, 1.5) && at(true, false, 'L', 2, 2.0), 'short service line');
  assert(at(true, false, 'L', 2, 6.3) && !at(true, true, 'L', 2, 6.3), 'back of the court: singles in, doubles out');
  assert(at(true, true, 'L', 2, 5.92), 'on the doubles long service line');
  assert(at(true, true, 'L', 3.05, 3) && at(true, true, 'R', 3.05, 3), 'centre line belongs to both');
  assert(!at(true, true, 'L', 4, 3) && !at(true, true, 'R', 2, 3), 'wrong service court');
  assert(at(true, true, 'L', 0.2, 3) && !at(true, false, 'L', 0.2, 3), 'alley on a serve');
});

const all = [];
const rnd = P.random(7);
for (let i = 0; i < 3000; i++) for (const k of P.KINDS_IN.concat(P.KINDS_OUT)) all.push(P.card(k, rnd));
test('every IN kind is in and every OUT kind is out', () => {
  for (const c of all) assert.strictEqual(c.in, P.KINDS_IN.includes(c.kind), JSON.stringify(c));
});
test('a shuttle is either on the middle of a line or clearly to one side of it', () => {
  for (const c of all) {
    const a = P.area(c), onLine = /Line$/.test(c.kind);
    const edges = [Math.abs(c.x - a.x0), Math.abs(c.x - a.x1), Math.abs(c.y - a.y1)].concat(c.serve ? [Math.abs(c.y - a.y0)] : []);
    const near = Math.min(...edges);
    if (onLine) assert(near <= P.LINE / 2 + 1e-9, 'not on the line ' + JSON.stringify(c));
    else assert(near >= 0.2, 'too close to call ' + near.toFixed(3) + ' ' + JSON.stringify(c));
  }
});
test('every eight cards: two line calls, two rules, two umpire scenes, one fact, one serve side; never the same kind twice running', () => {
  for (let s = 0; s < 100; s++) {
    const g = P.game(P.random(s)), first = g.next(), cards = [];
    assert.strictEqual(first.type, 'call', 'the first card is a line call');
    for (let i = 0; i < 80; i++) cards.push(g.next());
    for (let i = 0; i < 80; i += 8) assert.strictEqual(cards.slice(i, i + 8).map((c) => c.type).sort().join(), 'call,call,fact,fault,fault,rule,rule,side');
    cards.reduce((prev, c) => { assert.notStrictEqual(c.type, prev); return c.type; }, first.type);
    for (const c of cards) assert(typeof c.yes === 'boolean' && c.why.every(Boolean), JSON.stringify(c));
  }
});
test('the same seed repeats a game; facts do not repeat until all are used', () => {
  const take = (s, n, only) => { const g = P.game(P.random(s)); return Array.from({ length: n }, () => g.next(only)); };
  assert.deepStrictEqual(take(3, 40), take(3, 40));
  assert.strictEqual(new Set(take(5, P.FACTS.length, 'fact').map((c) => c.id)).size, P.FACTS.length);
  assert.strictEqual(new Set(take(5, P.SCENES.length, 'fault').map((c) => c.scene)).size, P.SCENES.length);
  assert.strictEqual(new Set(P.FACTS.map((f) => f.id)).size, P.FACTS.length);
});
test('every rule card is short, names its law, and both answers are common', () => {
  const ids = P.RULES.concat(P.FACTS).map((c) => c.id);
  assert.strictEqual(new Set(ids).size, ids.length, 'ids');
  for (const c of P.RULES) assert(c.law && c.q[0].length <= 48 && c.why[0].length <= 34, c.id + ' ' + c.q[0].length + ' ' + c.why[0].length);
  for (const c of P.RULES) assert(!/20\d\d/.test(c.q[0] + c.why[0]), 'the latest rules need no year: ' + c.id);
  const yes = P.RULES.filter((c) => c.yes).length / P.RULES.length;
  assert(yes > 0.35 && yes < 0.65, 'share of true rules ' + yes.toFixed(2));
  const take = P.game(P.random(2)), seen = Array.from({ length: P.RULES.length }, () => take.next('rule').id);
  assert.strictEqual(new Set(seen).size, P.RULES.length, 'no rule repeats until all are used');
});
test('serve side: even score on the right, odd on the left', () => {
  const rnd = P.random(11);
  for (let i = 0; i < 500; i++) { const c = P.sideCard(rnd); assert.strictEqual(c.yes, (c.score % 2 === 0) === c.askRight); }
});
test('every umpire scene has an animation, and there are both faults and fair shots', () => {
  const js = fs.readFileSync(path.join(__dirname, '..', 'assets/play.js'), 'utf8');
  for (const u of P.SCENES) assert(new RegExp('\\b' + u.id + ': \\{ x:').test(js), u.id);
  assert(P.SCENES.some((u) => u.fault) && P.SCENES.some((u) => !u.fault));
  const g = P.game(P.random(1));                              /* the sentence is "the goose played by the rules" */
  for (let i = 0; i < P.SCENES.length; i++) { const c = g.next('fault'); assert.strictEqual(c.yes, !P.SCENES.find((u) => u.id === c.scene).fault, c.scene); }
});
test('points grow with the streak and a quick answer; the time to answer shrinks but stays readable', () => {
  assert.strictEqual(P.points(1, 0), 100);
  assert.strictEqual(P.points(1, 1), 150);
  assert.strictEqual(P.points(4, 0), 200);
  assert.strictEqual(P.points(99, 0), 400);
  assert(P.seconds('fact', 0) > P.seconds('fact', 10) && P.seconds('fact', 999) === 4.5 && P.seconds('call', 999) === 4);
});
test('a line call is played out so it can be read without words: one or two a side, serves go diagonally from below, rallies go back and forth', () => {
  const r = P.random(21);
  for (const c of all) {
    const st = P.stage(c, r), n = c.doubles ? 2 : 1;
    assert(st.geese.length === n && st.you.length === n, 'players a side');
    assert(st.geese.every((g) => g[1] < -P.SHORT) && st.you.every((y) => y[1] > 0 && Math.abs(y[0]) < P.WIDTH / 2), 'sides');
    for (const p of st.geese.concat(st.you)) assert(Math.hypot(p[0] - st.spot[0], p[1] - st.spot[2]) >= 1.2, 'someone stands on the spot ' + JSON.stringify(c));
    const last = st.segs[st.segs.length - 1];
    assert.deepStrictEqual(last.to, st.spot);
    assert(st.land === last.t1 && st.segs.every((s, i) => s.t1 > s.t0 && (!i || s.t0 === st.segs[i - 1].t1)));
    if (c.serve) {
      const s = c.box === 'L' ? -1 : 1;
      assert(st.segs.length === 1 && st.segs[0].t0 >= 0.8, 'a serve waits, then one hit');
      assert(st.segs[0].from[1] < 1.15, 'served below 1.15 m');
      assert(st.geese[0][0] * s < 0 && st.you[0][0] * s > 0 && st.you[0][1] > P.SHORT, 'server and receiver stand diagonally');
    } else assert(st.segs.length === 3 && st.segs[0].t0 === 0, 'a rally has exchanges first');
  }
});
test('the game page sends nothing anywhere', () => {
  const read = (x) => fs.readFileSync(path.join(__dirname, '..', x), 'utf8');
  assert(/connect-src 'none'/.test(read('play/index.html')) && /name="robots" content="noindex"/.test(read('play/index.html')));
  assert(!/fetch\(|XMLHttpRequest|WebSocket|sendBeacon/.test(read('assets/play.js') + read('assets/play-core.js') + read('assets/play3d.js')));
});
console.log('play: ' + p + ' passed' + (f ? ', ' + f + ' FAILED' : ''));
