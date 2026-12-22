/* In or Out: the answers must be right, and every card must be readable. Run: node tests/play.test.js */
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
test('a deck is ten cards, five in and five out, no kind twice; the same seed repeats it', () => {
  for (let s = 0; s < 200; s++) {
    const d = P.deck(P.random(s));
    assert(d.length === 10 && d.filter((c) => c.in).length === 5 && new Set(d.map((c) => c.kind)).size === 10);
    assert.deepStrictEqual(d, P.deck(P.random(s)));
    for (const c of d) assert(P.why(c).every(Boolean));
  }
});
test('the game page sends nothing anywhere', () => {
  const read = (x) => fs.readFileSync(path.join(__dirname, '..', x), 'utf8');
  assert(/connect-src 'none'/.test(read('play/index.html')) && /name="robots" content="noindex"/.test(read('play/index.html')));
  assert(!/fetch\(|XMLHttpRequest|WebSocket|sendBeacon/.test(read('assets/play.js') + read('assets/play-core.js')));
});
console.log('play: ' + p + ' passed' + (f ? ', ' + f + ' FAILED' : ''));
