/* Cầu Khó Đỡ: the calls must be right, and every moment must be playable. Run: node tests/play.test.js */
const assert = require('assert'), fs = require('fs'), path = require('path');
const P = require('../assets/play-core.js');
let p = 0, f = 0;
const test = (n, fn) => { try { fn(); p++; console.log('  ok  ' + n); } catch (e) { f++; process.exitCode = 1; console.log('FAIL  ' + n + '\n      ' + e.message); } };

/* the later of two animations with one name silently takes over the earlier: a new one once set the sound bubble shaking */
test('no two animations share a name', () => {
  for (const file of ['play.css', 'base.css']) {
    const names = fs.readFileSync(path.join(__dirname, '..', 'assets', file), 'utf8').match(/@keyframes\s+[\w-]+/g) || [];
    assert.deepStrictEqual(names.filter((n, i) => names.indexOf(n) !== i), [], file);
  }
});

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
const V = require('../assets/play-scenes.js');
const deal = (seed, n, only) => { const g = P.game(P.random(seed)); return Array.from({ length: n }, () => g.next(only)); };
test('every ten cards: one line call, four faults, two replays, two fair shots and a serve', () => {
  for (let s = 0; s < 100; s++) {
    const cards = deal(s, 80);
    const sort = (c) => c.type === 'scene' ? c.call : c.type;
    for (let i = 0; i < 80; i += 10) assert.strictEqual(cards.slice(i, i + 10).map(sort).sort().join(), 'fault,fault,fault,fault,let,let,line,ok,ok,side');
    for (const c of cards) assert(c.type === 'side' || (P.CALLS.includes(c.call) && c.why), JSON.stringify(c));
    for (const c of cards) if (c.type === 'line') assert.strictEqual(c.call, c.court.in ? 'ok' : 'out');
    for (const c of cards) if (c.type === 'line') assert(!/Clear$/.test(c.court.kind), 'no shuttle in the middle of the court is asked about');
  }
});
test('the order cannot be guessed: a fault may follow a fault, nothing comes four times running, in/out and serve never twice', () => {
  const firsts = new Set(); let again = 0, faults = 0;
  for (let s = 0; s < 500; s++) {
    const sorts = deal(s, 80).map((c) => c.type === 'scene' ? c.call : c.type);
    firsts.add(sorts[0]);
    sorts.forEach((x, i) => {
      if (x === 'line' || x === 'side') assert.notStrictEqual(sorts[i - 1], x, 'seed ' + s + ': ' + x + ' twice');
      assert(!(sorts[i - 1] === x && sorts[i - 2] === x && sorts[i - 3] === x), 'seed ' + s + ': four ' + x);
      if (sorts[i - 1] === 'fault') { faults++; if (x === 'fault') again++; }
    });
  }
  assert.strictEqual(firsts.size, 5, 'a match can open with any sort');
  assert(again / faults > 0.25, 'after a fault another one comes often: ' + (again / faults).toFixed(2));
});
test('the serve question asks about any score a server can have, even or odd', () => {
  const scores = [];
  for (let s = 0; s < 200; s++) for (const c of deal(s, 10)) if (c.type === 'side') { scores.push(c.score); assert.strictEqual(c.call, c.score % 2 ? 'left' : 'right'); }
  assert.strictEqual(new Set(scores).size, 21);
  assert(Math.min(...scores) === 0 && Math.max(...scores) === 20);
});
test('the same seed repeats a match; no moment repeats until all of its sort are seen', () => {
  assert.deepStrictEqual(deal(3, 40), deal(3, 40));
  for (const call of ['fault', 'ok', 'let']) {
    const n = P.SCENES.filter((u) => u.call === call).length;
    assert.strictEqual(new Set(deal(5, n, call).map((c) => c.scene)).size, n, call);
  }
  assert.deepStrictEqual(deal(1, 3, 'ceiling').map((c) => c.scene), ['ceiling', 'ceiling', 'ceiling']);
});
test('a new match starts with moments the phone has not shown, and afterwards with ones from the older half', () => {
  const match = (seed, seen) => { const g = P.game(P.random(seed), seen); return Array.from({ length: 26 }, () => g.next()).filter((c) => c.type === 'scene'); };
  for (let s = 0; s < 100; s++) {
    const seen = [], first = match(s, seen).map((c) => c.scene);
    assert.deepStrictEqual(seen.slice().sort(), [...new Set(first)].sort(), 'what was shown is remembered');
    const before = seen.slice(), second = match(s + 500, seen);
    for (const call of ['fault', 'ok', 'let']) {
      const unseen = P.SCENES.filter((u) => u.call === call && !before.includes(u.id)).length;
      const early = second.filter((c) => c.call === call).slice(0, unseen);
      assert(early.every((c) => !before.includes(c.scene)), 'seed ' + s + ': a ' + call + ' came back while another was still unseen');
    }
    assert.strictEqual(new Set(seen).size, seen.length, 'each is listed once');
  }
  /* all seen: the next is one of the older half, and an id that no longer exists does no harm */
  const lets = P.SCENES.filter((u) => u.call === 'let').map((u) => u.id), seen = ['gone'].concat(lets);
  const next = P.game(P.random(1), seen).next('let').scene;
  assert(lets.slice(0, Math.ceil(lets.length / 2)).includes(next) && seen[seen.length - 1] === next, next);
});
test('every acted moment names its law, explains itself in one short line, and has an animation to match', () => {
  assert.deepStrictEqual(P.SCENES.map((u) => u.id).sort(), Object.keys(V.SCENES).sort());
  for (const u of P.SCENES) {
    assert(P.CALLS.includes(u.call) && u.call !== 'out' && /^\d+(\.\d+)*$/.test(u.law), u.id);
    assert(u.why.length <= 42 && !/20\d\d/.test(u.why), u.id + ' ' + u.why.length);
    const sc = V.SCENES[u.id];
    assert(sc.keys.every((k, i) => !i || k.t > sc.keys[i - 1].t), 'keys in order: ' + u.id);
    assert(sc.wait > 0 && sc.wait < (sc.loop || V.LOOP), u.id);
    assert(sc.hits.every((t) => t < sc.wait), 'every hit is seen before the call opens: ' + u.id);
    for (const t of [0, 1, sc.wait, V.LOOP]) assert(V.sceneAt(sc, t).s.every(Number.isFinite), u.id);
  }
  for (const call of ['fault', 'ok', 'let']) assert(P.SCENES.filter((u) => u.call === call).length >= 4, call);
});
test('a stalled serve is a backhand one: the racket is in front, pulled back, held still, and stays on screen after the call', () => {
  const sc = V.SCENES.serveDelay, ready = V.sceneAt(sc, 0), held = V.sceneAt(sc, sc.show);
  assert(ready.r[2] > sc.z + 0.5 && ready.h[1] > ready.r[1], 'in front of the body, head below the hand');
  assert(ready.r[2] - held.r[2] > 0.4, 'the head goes back far enough to be seen');
  for (let t = 1.3; t <= 2.5; t += 0.1) assert(V.sceneAt(sc, t).r.every((v, c) => Math.abs(v - held.r[c]) < 1e-9), 'still at ' + t.toFixed(1));
  assert(sc.show < V.release(sc), 'after the call the shuttle is still in the hand');
});
test('the wing goes up only after the swing, so the serve and the hand are not seen together', () => {
  const sc = V.SCENES.swingReady;
  assert(sc.other.wave[0] > sc.off + 1.2 && sc.wait > sc.other.wave[0] + 0.45 && sc.wait <= sc.loop);
});
test('the stalled serve has a legal twin: the same view and the same pull, with no stop', () => {
  const bad = V.SCENES.serveDelay, good = V.SCENES.serveSmooth;
  assert.deepStrictEqual([good.cam, good.face, good.elbow], [bad.cam, bad.face, bad.elbow]);
  assert.deepStrictEqual(V.sceneAt(good, 1.2).r, V.sceneAt(bad, 1.2).r, 'pulled back the same way');
  assert(good.off - 1.2 < 0.3 && bad.off - 1.2 > 1.4, 'one is pushed at once, the other waits');
});
test('every answer can be checked: each card names a Law and links to where it is written', () => {
  const g = P.game(P.random(7), []);
  for (let i = 0; i < 200; i++) {
    const c = g.next();
    assert(/^\d+(\.\d+)+$/.test(c.law), c.type);
    assert(/^https:\/\/www\.worldbadminton\.com\/rules\/#\d+(\.\d+)*$/.test(P.lawUrl(c.law)), c.law);
  }
  assert.strictEqual(P.lawUrl('9.1.2'), 'https://www.worldbadminton.com/rules/#9.1.2');
  assert.strictEqual(P.lawUrl('14.2.5'), 'https://www.worldbadminton.com/rules/#14');
});
test('a shuttle never stops in the air, unless that is the call: carried on the strings or caught on the net', () => {
  for (const u of P.SCENES) {
    const sc = V.SCENES[u.id], stops = ['sling', 'serveCaught', 'netStuck', 'serveTrapped', 'netTrapped'].includes(u.id);
    let still = 0, worst = 0;
    for (let t = u.serve ? sc.hits[0] || sc.keys[1].t : 0; t < (sc.breaks || sc.wait + 0.3); t += 0.05) {   /* before a serve it is in hand */
      const a = V.sceneAt(sc, t).s, b = V.sceneAt(sc, t + 0.05).s;
      still = a[1] > 0.2 && Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) < 0.01 ? still + 0.05 : 0;
      worst = Math.max(worst, still);
    }
    assert(stops ? worst > 0.15 : worst <= 0.15, u.id + ' shuttle stands still for ' + worst.toFixed(2) + ' s');
  }
  /* caught on the net is a replay only after the serve has been returned: the opening rally shows that, and it goes on */
  assert(V.SCENES.netStuck.hits.length >= 2);
});
test('a racket held up at the net is legal when nothing meets it: each racket stays on its own side and the shuttle passes clear', () => {
  const sc = V.SCENES.netGuard, far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  for (let t = 0.6; t <= sc.wait + 0.5; t += 1 / 60) {
    const up = V.sceneAt(sc, t), foe = V.foeAt(sc, V.LEAD + t, V.LEAD);
    assert(up.r[2] < -0.1, 'the raised racket stays on its side at ' + t.toFixed(2));
    if (t >= sc.off) {
      assert(foe.r[2] > 0.1, 'the stroke ends on its own side at ' + t.toFixed(2));
      assert(far(foe.r, up.r) > 0.5, 'the rackets are apart at ' + t.toFixed(2));
      assert(far(up.s, up.r) > 0.25, 'the shuttle misses the racket at ' + t.toFixed(2) + ': ' + far(up.s, up.r).toFixed(2));
    }
  }
});
test('every shot that crosses the net goes over it, in line calls and acted moments, unless the net is the call', () => {
  /* the height at which each crossing of the net happens */
  const crossings = (path, end, step) => {
    const found = [];
    for (let t = step, last = path(0); t <= end; t += step) {
      const s = path(t);
      if ((last[2] < 0) !== (s[2] < 0)) found.push(last[1] + (s[1] - last[1]) * -last[2] / (s[2] - last[2]));
      last = s;
    }
    return found;
  };
  const r = P.random(11);
  for (const c of all) {
    const st = P.stage(c, r);
    for (const g of st.segs) {
      const end = P.flight(g.from, g.to, 1, g.high);
      assert(Math.hypot(end[0] - g.to[0], end[1] - g.to[1], end[2] - g.to[2]) < 1e-9, c.kind + ' still lands where it should');
      if (g.from[2] * g.to[2] >= 0) continue;
      for (const y of crossings((k) => P.flight(g.from, g.to, k, g.high), 1, 0.005)) assert(y > 1.65, c.kind + ' through the net at ' + y.toFixed(2));
    }
  }
  for (const u of P.SCENES) {
    const sc = V.SCENES[u.id], lead = u.serve ? 0 : V.LEAD;
    const path = (T) => T < lead ? V.leadAt(sc, T).s : V.sceneAt(sc, T - lead).s;
    const found = crossings(path, lead + (sc.breaks || sc.loop || V.LOOP), 1 / 120);
    if (u.id === 'underNet') assert(found.pop() < 0.7, 'the faulted shot goes under the net');
    for (const y of found) {
      if (['netCord', 'serveCaught', 'netStuck', 'netRoll'].includes(u.id) && y < 1.65) assert(y > 1.52, u.id + ' touches the top of the net');
      else assert(y > 1.65, u.id + ' through the net at ' + y.toFixed(2));
    }
  }
});
/* the court's painted lines, and how far a goose's feet reach (G.goose): 0.31 to each side, 0.29 ahead, 0.05 behind */
const LINES = [-3.05, -2.59, 2.55, 3.01].map((x) => [x, x + P.LINE, -P.DEPTH, P.DEPTH]);
for (const s of [-1, 1]) {
  for (const y of [P.SHORT, P.DOUBLES_LONG - P.LINE, P.DEPTH - P.LINE]) LINES.push([-3.05, 3.05, ...[s * y, s * (y + P.LINE)].sort((a, b) => a - b)]);
  LINES.push([-P.LINE / 2, P.LINE / 2, ...[s * P.SHORT, s * P.DEPTH].sort((a, b) => a - b)]);
}
const onLine = (x, z, facing) => LINES.some(([x0, x1, z0, z1]) => x + 0.31 > x0 && x - 0.31 < x1 &&
  z + (facing > 0 ? 0.29 : 0.05) > z0 && z - (facing > 0 ? 0.05 : 0.29) < z1);
test('no goose has a foot on a line, except the one faulted for it; a server and receiver stand diagonally', () => {
  for (const u of P.SCENES) {
    const sc = V.SCENES[u.id];
    assert.strictEqual(onLine(sc.x, sc.z, 1), u.id === 'footOnLine', u.id);
    if (sc.walk) assert(sc.walk.every(([, z]) => !onLine(sc.x, z, 1)), u.id + ' walking');
    if (sc.mate) assert(!onLine(sc.mate.x, sc.mate.z, 1), u.id + ' partner');
    if (sc.other) assert(!onLine(sc.other.x, sc.other.z, -1), u.id + ' across the net');
    if (sc.coach) assert(Math.abs(sc.coach.x) > P.WIDTH / 2 + 0.31, u.id + ' the coach stands off the court');
    if (u.serve && sc.theyServe) {                       /* the other side serves, to the partner of the goose judged */
      assert(sc.other.z > P.SHORT && sc.mate.z < -P.SHORT && sc.other.x * sc.mate.x < 0, u.id + ' server and receiver stand diagonally');
      assert(V.sceneAt(sc, 0).s[2] > 0 && V.sceneAt(sc, sc.off).s[2] < 0 && sc.z > -P.SHORT, u.id + ' the serve is taken in front, by the partner');
    } else if (u.serve) {
      assert(sc.z < -P.SHORT && sc.x !== 0, u.id + ' serves from a service court');
      if (sc.other) assert(sc.other.z > P.SHORT && sc.other.x * sc.x < 0, u.id + ' receiver stands diagonally');
    }
  }
  /* the receiver drawn where a serve places none: in the diagonal service court, on no line, clear of the landing */
  const [rx, rz] = V.RECEIVER;
  assert(!onLine(rx, rz, -1) && rz > P.SHORT && rx < P.WIDTH / 2 - P.ALLEY);
  for (const u of P.SCENES.filter((x) => x.serve && !V.SCENES[x.id].theyServe)) {
    const sc = V.SCENES[u.id], down = V.sceneAt(sc, V.LOOP).s;
    assert(sc.x < 0 && Math.hypot(down[0] - rx, down[2] - rz) > 0.7, u.id + ' the shuttle misses the receiver');
  }
  const r = P.random(5);
  for (let i = 0; i < 40; i++) {
    for (const c of all) {
      const st = P.stage(c, r);
      for (const g of st.far) assert(!onLine(g[0], g[1], 1), 'far ' + g);
      for (const g of st.near) assert(!onLine(g[0], g[1], -1), 'near ' + g);
    }
  }
});
test('every corner of every goose is a real point, before and after the screen is first drawn (a phone pulls a broken one across the court)', () => {
  const uploads = [], anything = () => new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : anything(), apply: () => anything(), set: () => true });
  const constants = { ARRAY_BUFFER: 1, ELEMENT_ARRAY_BUFFER: 2, FRAMEBUFFER_COMPLETE: 3 };
  const gl = new Proxy({}, { get: (t, k) => k in constants ? constants[k]
    : k === 'bufferData' ? (target, data) => { if (target === 1) uploads.push(data); }
    : k === 'getProgramParameter' ? () => true : k === 'checkFramebufferStatus' ? () => 3 : () => ({}) });
  const saved = [global.window, global.document];
  global.window = { devicePixelRatio: 2 };
  global.document = { createElement: () => ({ getContext: anything }) };
  try {
    delete require.cache[require.resolve('../assets/play3d.js')];
    require('../assets/play3d.js');
    const G = global.window.PLAY3D, R = G.init({ getContext: () => gl, clientWidth: 400, clientHeight: 800 });
    const tex = G.scenery(R);
    const poses = [{}, { away: true, rival: true, wave: 0.5 }, { wave: 1, crown: true, cape: true }, { lady: true, shades: true, honk: true, flap: 1 },
      { hold: [0.2, 0.9, 0.6], holdK: 1, look: [0, 2, 3] }, { lean: -1.3 }];
    for (let frame = 0; frame < 2; frame++) {
      uploads.length = 0;
      poses.forEach((o, i) => G.goose(R, tex, Object.assign({ x: 0.5, z: -2, t: 1, id: i + 1 }, o)));
      assert(uploads.length > 100, 'the geese were drawn');
      assert(uploads.every((v) => v.every(Number.isFinite)), 'a corner is not a number, on frame ' + frame);
      R.render({ p: [0, 5, -10], t: [0, 0, 0] }, 0, [0, 0, 0]);
    }
  } finally { [global.window, global.document] = saved; }
});
test('no goose is in the net: it stands clear, a body that is faulted for touching it bows the net, and only the rackets meant to touch it do', () => {
  const anything = () => new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : anything(), apply: () => anything(), set: () => true });
  const constants = { ARRAY_BUFFER: 1, ELEMENT_ARRAY_BUFFER: 2, FRAMEBUFFER_COMPLETE: 3 }, bound = {};
  const gl = new Proxy({}, { get: (t, k) => k in constants ? constants[k]
    : k === 'createBuffer' ? () => ({}) : k === 'bindBuffer' ? (a, b) => { bound[a] = b; } : k === 'bufferData' ? (a, d) => { if (a === 1) bound[1].data = d.slice(); }
    : k === 'getProgramParameter' ? () => true : k === 'checkFramebufferStatus' ? () => 3 : () => ({}) });
  const saved = [global.window, global.document];
  global.window = { devicePixelRatio: 1 };
  global.document = { createElement: () => ({ getContext: anything }) };
  try {
    delete require.cache[require.resolve('../assets/play3d.js')];
    require('../assets/play3d.js');
    const G = global.window.PLAY3D, R = G.init({ getContext: () => gl, clientWidth: 400, clientHeight: 800 }), tex = G.scenery(R);
    let part = 0, found = null;
    const draw = R.draw, partFn = R.part;
    R.part = (w) => { part++; partFn(w); };
    R.draw = (shape, m, color, o) => {
      const d = (typeof shape === 'string' ? R.meshes[shape] : shape).v.data;
      if (found && !(o && o.alpha !== undefined)) for (let i = 0; i < d.length; i += 8) {
        const at = (r) => m[r] * d[i] + m[4 + r] * d[i + 1] + m[8 + r] * d[i + 2] + m[12 + r];
        found.push([at(0), at(1), at(2), part]);
      }
      draw(shape, m, color, o);
    };
    /* the last thing a goose draws is its racket */
    const corners = (o) => { found = []; part = 0; G.goose(R, tex, o); const all = found.filter((v) => v[3] !== part); found = null; R.render({ p: [0, 5, -10], t: [0, 0, 0] }, 0, [0, 0, 0]); return all; };
    /* how the net bows for a goose leaning on it, as the court draws it */
    const bow = (push) => { let deep; const sheet = R.sheet; R.sheet = (w, y0, y1, fn) => { deep = fn; }; G.court(R, P, tex, 0, 0, 0, { wall: [1, 1, 1], edge: [1, 1, 1], mat: [1, 1, 1] }, push); R.sheet = sheet; R.render({ p: [0, 5, -10], t: [0, 0, 0] }, 0, [0, 0, 0]); return deep; };
    const ease = (k) => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
    const meant = ['netTouch', 'postTouch', 'netAfter'];                  /* the racket is the thing that touches */
    for (const id of ['netTouch', 'postTouch', 'netAfter', 'followThrough', 'gesture', 'netBlock', 'netGuard', 'reachOver', 'underFree', 'underReach', 'netBody']) {
      const sc = V.SCENES[id];
      /* the goose across the net stays well clear of it, racket and all, moving as the game moves it after the serve */
      for (let T = 0; T <= V.LEAD + (sc.loop || V.LOOP); T += 0.1) {
        const foe = V.foeAt(sc, T, V.LEAD), t = T - V.LEAD, jolt = sc.jolt && t > sc.jolt[0] && t < sc.jolt[1];
        found = []; part = 0;
        G.goose(R, tex, { x: foe.x, z: foe.z, head: foe.r, hand: foe.h, away: true, rival: true, t: 100 + T, hop: jolt ? Math.abs(Math.sin((t - sc.jolt[0]) * 8)) * 0.5 : 0, flap: jolt ? 1 : 0, honk: jolt });
        const near = found.find((v) => v[1] >= 0.7 && v[1] <= 1.6 && Math.abs(v[0]) < 3.1 && v[2] < 0.2);
        found = null; R.render({ p: [0, 5, -10], t: [0, 0, 0] }, 0, [0, 0, 0]);
        assert(!near, id + ' at ' + T.toFixed(1) + ' s: the far goose is at the net' + (near ? ' (' + near.slice(0, 3).map((n) => n.toFixed(2)) + ')' : ''));
      }
      for (let t = 0; t <= (sc.loop || V.LOOP); t += 0.1) {
        const now = V.sceneAt(sc, t), z = sc.walk ? V.walkAt(sc, t) : sc.z;
        const hop = sc.jump ? sc.jump * ease((t - 0.8) / 0.45) * (1 - ease((t - 2) / 0.4)) : 0;
        const all = corners({ x: sc.x, z, hand: now.h, head: now.r, hop, face: sc.face, elbow: sc.elbow, look: now.s, t: 100 + t, id: 1 });
        const deep = sc.extra === 'netBody' ? bow({ x: sc.x, z }) : null;
        const through = all.find((v) => v[1] >= 0.77 && v[1] <= 1.55 && Math.abs(v[0]) < 3.05 && v[2] > (deep ? deep(v[0], v[1]) : 0));
        assert(!through, id + ' at ' + t.toFixed(1) + ' s: the goose is in the net' + (through ? ' (' + through.slice(0, 3).map((n) => n.toFixed(2)) + ')' : ''));
        /* where the racket, hand to head, passes the net */
        const d = now.r.map((v, i) => v - now.h[i]), l = Math.hypot(...d), tip = now.r.map((v, i) => v + d[i] / l * 0.18);
        if (!meant.includes(id) && now.h[2] < 0 && tip[2] > 0) {
          const y = now.h[1] + (tip[1] - now.h[1]) * (-now.h[2] / (tip[2] - now.h[2]));
          assert(y < 0.74 || y > 1.62, id + ' at ' + t.toFixed(1) + ' s: the racket is through the net, ' + y.toFixed(2) + ' m up');
        }
      }
    }
    assert(bow({ x: -1.2, z: -0.36 })(-1.2, 1.5) > 0.4, 'the net gives way to the goose that leans on it');
    assert(Math.abs(bow({ x: -1.2, z: -0.36 })(2.5, 1.5)) < 0.01, 'and stays put far from it');
    assert(/netShake, mood, netPush\)/.test(fs.readFileSync(path.join(__dirname, '..', 'assets', 'play.js'), 'utf8')), 'the game tells the court who is leaning on the net');
  } finally { [global.window, global.document] = saved; }
});
test('no goose walks through or stands inside another in a line call', () => {
  const r = P.random(9);
  for (let i = 0; i < 300; i++) {
    for (const c of all) {
      const st = P.stage(c, r);
      for (let s = 0; s <= st.land; s += 0.05) {
        for (const side of [st.far, st.near.map((g, n) => P.nearAt(st, n, s))]) {
          if (side.length < 2) continue;
          const gap = Math.hypot(side[0][0] - side[1][0], side[0][1] - side[1][1]);
          assert(gap >= 1.2, c.kind + ': ' + gap.toFixed(2) + ' m apart at ' + s.toFixed(2) + ' s');
        }
      }
    }
  }
});
test('a shuttle is never partly under the floor, and both pieces of a broken one end up lying on it', () => {
  const saved = global.window;
  global.window = {};
  try {
    delete require.cache[require.resolve('../assets/play3d.js')];
    require('../assets/play3d.js');
    const G = global.window.PLAY3D;
    for (const part of [undefined, 'skirt', 'cork']) {
      for (const k of [1, 1.15, 1.6]) {
        for (let y = 0; y < 0.6; y += 0.01) {
          for (const dir of [[0, -1, 0], [1, -0.1, -0.35], [0, -0.4, 1], [0.3, 0.9, 0.2], [0, 1, 0]]) {
            const { p, d } = G.settle([0, y, 0], dir, k, part);
            const rings = (part === 'skirt' ? [] : [[0, 0.075]]).concat(part === 'cork' ? [] : [[0.06, 0.07], [0.27, 0.152]]);
            for (const [t, r] of rings) {
              const lowest = p[1] - d[1] * t * k - r * k * (t ? Math.sqrt(1 - d[1] * d[1]) : 1);
              assert(lowest > -0.005, `${part || 'whole'} at ${y.toFixed(2)} pointing ${dir} is ${lowest.toFixed(3)} under`);
            }
          }
        }
        /* down on the floor it lies on its side, whichever way it came */
        if (part !== 'cork') assert(G.settle([0, 0, 0], [0, -1, 0], k, part).d[1] > -0.45, 'lies flat');
      }
    }
  } finally { global.window = saved; }
  for (const u of P.SCENES.filter((x) => !['serveCaught', 'netStuck', 'broken', 'serveTrapped', 'netTrapped'].includes(x.id))) {
    const sc = V.SCENES[u.id];
    assert(V.sceneAt(sc, V.LOOP).s[1] < 0.1, u.id + ' ends with the shuttle on the floor');
  }
});
test('an arm never jumps from one pose to another between two frames', () => {
  const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  for (const u of P.SCENES) {
    const sc = V.SCENES[u.id], lead = u.serve ? 0 : V.LEAD;
    if (!sc.other && !sc.foe && !lead) continue;
    let last = null;
    for (let T = 0; T <= lead + (sc.loop || V.LOOP); T += 1 / 60) {
      const now = V.foeAt(sc, T, lead);
      if (last && last.h && now.h) assert(far(now.h, last.h) < 0.2, u.id + ' at ' + T.toFixed(2) + ' s: ' + far(now.h, last.h).toFixed(2) + ' m in a frame');
      last = now;
    }
  }
});
test('a serve that gets over the net comes down in the diagonal service court, clear of its lines', () => {
  for (const u of P.SCENES.filter((x) => x.serve && !['serveMiss', 'serveCaught', 'serveTrapped'].includes(x.id) && !V.SCENES[x.id].theyServe)) {
    const sc = V.SCENES[u.id], down = V.sceneAt(sc, sc.keys[sc.keys.length - 1].t).s;
    assert(down[1] < 0.1, u.id + ' lands');
    assert(down[0] * sc.x < 0 && Math.abs(down[0]) > 0.15 && Math.abs(down[0]) < P.WIDTH / 2 - P.ALLEY - 0.15, u.id + ' diagonally across');
    assert(down[2] > P.SHORT + 0.3 && down[2] < P.DOUBLES_LONG - 0.15, u.id + ' past the short service line, not too long');
  }
});
test('a moment in play opens with the serve and its return, served from below and diagonally, so it is not taken for a serve', () => {
  for (const u of P.SCENES.filter((x) => !x.serve)) {
    const sc = V.SCENES[u.id], first = V.sceneAt(sc, 0).s;
    const contact = V.leadAt(sc, V.TAP).s;
    assert(contact[1] < 1.15 && Math.abs(contact[2]) > P.SHORT, u.id + ' served from below, behind the short service line');
    const last = V.leadAt(sc, V.LEAD - 1e-6);
    assert(Math.hypot(last.s[0] - first[0], last.s[1] - first[1], last.s[2] - first[2]) < 0.01, u.id + ' the shuttle carries on');
    assert(Math.hypot(last.a.x - sc.x, last.a.z - sc.z) < 0.01, u.id + ' the goose is in its place');
    const k0 = V.sceneAt(sc, 0);
    for (const [a, b] of [[last.a.r, k0.r], [last.a.h, k0.h]]) assert(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 0.01, u.id + ' racket carries on');
    const judgedServes = first[2] > 0, receiver = V.foeAt(sc, V.TAP, V.LEAD);
    if (judgedServes) assert(receiver.z > P.SHORT && receiver.x * V.leadAt(sc, V.TAP).a.x < 0, u.id + ' receiver stands diagonally');
    for (let T = 0; T < V.LEAD + (sc.loop || V.LOOP); T += 0.1) {
      const f = V.foeAt(sc, T, V.LEAD);
      assert(f.z > 0 && [f.x, f.z].concat(f.r || [], f.h || []).every(Number.isFinite), u.id + ' the goose across the net at ' + T.toFixed(1));
    }
    const end = V.foeAt(sc, V.LEAD + (sc.loop || V.LOOP) - 0.1, V.LEAD);
    assert(!onLine(end.x, end.z, -1), u.id + ' across the net, standing on a line');
  }
  assert(!P.SCENES.some((u) => V.SCENES[u.id].say && /Khoan/.test(V.SCENES[u.id].say[2])), '"not ready" is a raised hand, not words');
  assert(V.SCENES.notReady.other.wave);
});
test('the geese wear class members\' names, without "anh" or "chị"; women play doubles only, pair against like pair', () => {
  assert.strictEqual(new Set(P.PEOPLE.map((x) => x.n)).size, P.PEOPLE.length);
  assert(P.PEOPLE.every((x) => typeof x.f === 'boolean' && x.n.length <= 12 && !/^(Anh|Chị) /.test(x.n)));
  const r = P.random(9), seen = new Set(), pairs = new Set();
  for (let i = 0; i < 300; i++) {
    for (const doubles of [false, true]) {
      const cast = P.cast(doubles, r), women = (a, b) => [a, b].filter((x) => x.f).length;
      assert.strictEqual(new Set(cast.map((x) => x.n)).size, 4);
      if (!doubles) assert(cast.every((x) => !x.f), 'singles: men only');
      else { assert.strictEqual(women(cast[0], cast[1]), women(cast[2], cast[3])); pairs.add(women(cast[0], cast[1])); }
      cast.forEach((x) => seen.add(x.n));
    }
  }
  assert.strictEqual(seen.size, P.PEOPLE.length);
  assert.deepStrictEqual([...pairs].sort(), [0, 1, 2]);
});
test('the match: first to 15, two clear from 14-all, and 21 ends it', () => {
  assert.strictEqual(P.winner(14, 3), null);
  assert.strictEqual(P.winner(15, 13), 'you');
  assert.strictEqual(P.winner(13, 15), 'goose');
  assert.strictEqual(P.winner(15, 14), null);
  assert.strictEqual(P.winner(14, 16), 'goose');
  assert.strictEqual(P.winner(20, 20), null);
  assert.strictEqual(P.winner(21, 20), 'you');
  assert.strictEqual(P.winner(20, 21), 'goose');
});
test('a shuttle that lands out may be called "out" or "fault"; nothing else has two right calls', () => {
  const calls = ['fault', 'ok', 'out', 'let'];
  assert.deepStrictEqual(calls.filter((c) => P.right({ call: 'out' }, c)), ['fault', 'out']);
  for (const want of ['fault', 'ok', 'let']) assert.deepStrictEqual(calls.filter((c) => P.right({ call: want }, c)), [want]);
  assert(!P.right({ call: 'left' }, 'right') && P.right({ call: 'left' }, 'left'));
});
test('once the call is made, whoever caused it is marked: the faulting goose, or the one that hit it out', () => {
  for (const c of all) {
    const st = P.stage(c, P.random(7)), last = st.segs[st.segs.length - 1];
    assert.strictEqual(last.by[0], 'far');
    assert.deepStrictEqual(P.blame({ type: 'line', call: c.in ? 'ok' : 'out' }, st), c.in ? [] : [last.by[1]]);
  }
  for (const u of P.SCENES) {
    const who = P.blame({ type: 'scene', call: u.call }, null, V.SCENES[u.id]);
    assert.deepStrictEqual(who, u.call !== 'fault' ? [] : u.id === 'partnerPass' ? [0, 1] : [0], u.id);
    if (who.includes(1)) assert(V.SCENES[u.id].mate, u.id + ': there is no partner on court');
  }
  assert.deepStrictEqual(P.blame(P.sideCard(3)), []);
});
test('a right call is your point and a wrong one the goose\'s; a replay or your own serve can cost nobody', () => {
  assert.strictEqual(P.point({ type: 'scene', call: 'fault' }, true), 'you');
  assert.strictEqual(P.point({ type: 'line', call: 'out' }, false), 'goose');
  assert.strictEqual(P.point({ type: 'scene', call: 'let' }, true), null);
  assert.strictEqual(P.point({ type: 'scene', call: 'let' }, false), 'goose');
  assert.strictEqual(P.point({ type: 'side', call: 'left' }, true), null);
  assert.strictEqual(P.point({ type: 'side', call: 'left' }, false), null);
});
test('points grow with the streak and a quick answer; the time to answer shrinks but stays readable', () => {
  assert.strictEqual(P.points(1, 0), 100);
  assert.strictEqual(P.points(1, 1), 150);
  assert.strictEqual(P.points(4, 0), 200);
  assert.strictEqual(P.points(99, 0), 400);
  assert(P.seconds('scene', 0) > P.seconds('scene', 10) && P.seconds('scene', 999) === 5.5 && P.seconds('line', 999) === 5);
});
test('a line call is played out so it can be read without words: one or two a side, serves go diagonally from below, rallies go back and forth', () => {
  const r = P.random(21);
  for (const c of all) {
    const st = P.stage(c, r), n = c.doubles ? 2 : 1;
    assert(st.far.length === n && st.near.length === n, 'players a side');
    assert(st.far.every((g) => g[1] < -P.SHORT) && st.near.every((y) => y[1] > 0 && Math.abs(y[0]) < P.WIDTH / 2), 'sides');
    for (const p of st.far.concat(st.near)) assert(Math.hypot(p[0] - st.spot[0], p[1] - st.spot[2]) >= 1.2, 'someone stands on the spot ' + JSON.stringify(c));
    const last = st.segs[st.segs.length - 1];
    assert.deepStrictEqual(last.to, st.spot);
    assert(st.land === last.t1 && st.segs.every((s, i) => s.t1 > s.t0 && (!i || s.t0 === st.segs[i - 1].t1)));
    if (c.serve) {
      const s = c.box === 'L' ? -1 : 1;
      assert(st.segs.length === 1 && st.segs[0].t0 >= 0.8, 'a serve waits, then one hit');
      assert(st.segs[0].from[1] < 1.15, 'served below 1.15 m');
      assert(st.far[0][0] * s < 0 && st.near[0][0] * s > 0 && st.near[0][1] > P.SHORT, 'server and receiver stand diagonally');
    } else {
      assert(st.segs.length === 4 && st.segs[0].t0 > 0, 'a rally: its serve, then exchanges');
      assert(st.segs[0].from[1] < 1.15 && st.segs[0].by[0] === 'near', 'it starts with a serve from below');
      assert(st.start[1] > P.SHORT && st.start[0] * st.far[0][0] < 0, 'served from a service court, diagonally');
      assert(!onLine(st.start[0], st.start[1], -1), 'server on a line');
    }
  }
});
test('every shot carries fire, ice or thunder: a change from card to card, all three turning up', () => {
  const rnd = P.random(5), count = {};
  let last = null;
  for (let i = 0; i < 3000; i++) {
    const e = P.element(last, rnd);
    assert(P.ELEMENTS.includes(e) && e !== last, e + ' after ' + last);
    count[e] = (count[e] || 0) + 1;
    last = e;
  }
  for (const e of P.ELEMENTS) assert(count[e] > 800, e + ' ' + count[e]);
});

test('every text of the game has its English, and Vietnamese is what a new player sees', () => {
  const L = require('../assets/play-lang.js'), has = (s) => Object.prototype.hasOwnProperty.call(L.EN, s);
  const vietnamese = /(?![×÷])[À-ỹĐđ]/;                 /* × and ÷ sit among the accented letters */
  assert.strictEqual(L.now, 'vi');
  assert.strictEqual(L.t('Chơi'), 'Chơi');
  const shown = P.SCENES.map((u) => u.why).concat(P.LEVELS, Object.values(V.SCENES).filter((s) => s.say).map((s) => s.say[2]));
  for (let s = 0; s <= 20; s++) shown.push(P.sideCard(s).why);
  for (const c of all) shown.push(P.why(c));
  /* every Vietnamese text written in the game's own code */
  const code = fs.readFileSync(path.join(__dirname, '../assets/play.js'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/ .*$/gm, '');
  for (const [, text] of code.matchAll(/'((?:[^'\\\n]|\\.)*)'/g)) if (vietnamese.test(text)) shown.push(text);
  for (const s of shown) assert(has(s), 'no English for: ' + s);
  for (const [vi, en] of Object.entries(L.EN)) {
    assert(!vietnamese.test(en), 'still Vietnamese: ' + en);
    assert.deepStrictEqual((en.match(/\{\w+\}/g) || []).sort(), (vi.match(/\{\w+\}/g) || []).sort(), vi);
  }
  try {
    L.set('en');
    assert.strictEqual(L.t('{n} điểm', { n: 7 }), '7 points');
    assert.strictEqual(L.t('Cầu Khó Đỡ'), 'Tough Call');
    assert(/Tough Call · Week 52 \(match 2\)\nBeat the Goose 15–9 · 2450 points\nCan you beat that\? https/.test(P.brag({ you: 15, goose: 9, score: 2450, week: 52, tries: 2 }, L.t)));
  } finally { L.set('vi'); }
  assert(/<html lang="vi">/.test(fs.readFileSync(path.join(__dirname, '../play/index.html'), 'utf8')));
  /* the translator has a name of its own: a `t` for time once hid it, and the game stopped mid-rally */
  assert.strictEqual((code.match(/\btr\b\s*=(?!=)/g) || []).length, 1, 'something else is called tr');
  assert(!/(?<![\w.])t\(['\[]/.test(code), 'call the translator tr');
});
test('the board week runs Monday to Sunday in Vietnam', () => {
  const week = (iso) => P.week(new Date(iso)).seed;
  assert.strictEqual(week('2026-12-23T12:00:00+07:00'), 202652);
  assert.strictEqual(week('2026-12-27T23:59:00+07:00'), 202652);
  assert.strictEqual(week('2026-12-28T00:01:00+07:00'), 202653);
  assert.strictEqual(week('2027-01-03T12:00:00+07:00'), 202653, 'the first days of January belong to the old year');
  assert.strictEqual(week('2027-01-04T12:00:00+07:00'), 202701);
});
test('the goose levels up every five right calls, four looks in all; a score to share says who won', () => {
  assert.deepStrictEqual([0, 4, 5, 10, 15, 99].map(P.level), [1, 1, 2, 3, 4, 4]);
  assert(/Tuần 52 \(trận 2\)\nThắng Ngỗng 15–9 · 2450 điểm\n.*birdiecrew\.github\.io\/play/.test(P.brag({ you: 15, goose: 9, score: 2450, week: 52, tries: 2 })));
  assert(/Thua Ngỗng 3–15/.test(P.brag({ you: 3, goose: 15, score: 300, week: 52, tries: 1 })));
});
test('the music is a whole number of bars of real notes, faster when on fire', () => {
  const A = require('../assets/play-sound.js');
  assert(A.SONG.lead.length === A.SONG.bass.length * 8 && A.SONG.lead.every((n) => n === 0 || (n > 40 && n < 96)));
  assert.strictEqual(A.freq(69), 440);
  assert(A.bpm('menu') < A.bpm('play', 1) && A.bpm('play', 1) < A.bpm('play', 4) && A.bpm('play', 4) < A.bpm('fever'));
});
const read = (x) => fs.readFileSync(path.join(__dirname, '..', x), 'utf8');
test('only the leaderboard uses the network, and the page may reach nothing but a Google script', () => {
  const page = read('play/index.html');
  assert.strictEqual(page.match(/connect-src ([^;"]*)/)[1], 'https://script.google.com/macros/ https://script.googleusercontent.com/macros/');
  assert(/default-src 'none'/.test(page) && /name="robots" content="noindex"/.test(page));
  assert(!/fetch\b|XMLHttpRequest|WebSocket|sendBeacon/.test(read('assets/play.js') + read('assets/play-core.js') + read('assets/play-scenes.js') + read('assets/play3d.js') + read('assets/play-sound.js')));
  assert(!/XMLHttpRequest|WebSocket|sendBeacon/.test(read('assets/play-board.js')));
  const B = require('../assets/play-board.js');
  assert(B.url === '' || /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(B.url), 'the board address is a Google script');
});

/* the Google script, run here with its property store as a plain map */
function script(now) {
  const props = new Map();
  let locked = 0;
  const box = {
    PropertiesService: { getScriptProperties: () => ({ getProperties: () => Object.fromEntries(props), getProperty: (k) => (props.has(k) ? props.get(k) : null),
      setProperty: (k, v) => props.set(k, v), deleteProperty: (k) => props.delete(k) }) },
    LockService: { getScriptLock: () => ({ waitLock: () => locked++, releaseLock: () => locked-- }) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (t) => ({ setMimeType: () => t }) },
    Date: class extends Date { constructor(...a) { super(...(a.length ? a : [now])); } }
  };
  Object.assign(box.Date, { UTC: Date.UTC });
  require('vm').createContext(box);
  require('vm').runInContext(read('board/leaderboard.gs'), box);
  return { box, props, locks: () => locked,
    post: (d) => JSON.parse(box.doPost({ postData: { contents: typeof d === 'string' ? d : JSON.stringify(d) } })),
    get: (week, id) => JSON.parse(box.doGet({ parameter: { week: String(week), id } })) };
}
const NOW = '2026-12-24T20:00:00+07:00';
const entry = (o) => Object.assign({ week: 202652, id: 'p0123456789abcdef', name: 'Vịt Đập Cầu', score: 600, hits: 4, tries: 1 }, o);

test('the board and the script agree on the names, the week and the best possible score', () => {
  const B = require('../assets/play-board.js'), s = script(NOW);
  for (const a of B.FIRST) for (const b of B.LAST) assert(s.box.goodName(a + ' ' + b) && B.clean(a + ' ' + b) === a + ' ' + b, a + ' ' + b);
  for (const t of [NOW, '2026-12-28T00:01:00+07:00', '2027-01-03T12:00:00+07:00', '2027-01-04T12:00:00+07:00'])
    assert.strictEqual(s.box.weekOf(new Date(t)), P.week(new Date(t)).seed);
  let best = 0;
  for (let n = 1; n <= 40; n++) { best += P.points(n, 1); assert.strictEqual(s.box.maxScore(n), best); }
  assert(/^p[0-9a-f]{16}$/.test(B.newId()) && B.newId() !== B.newId());
});
test('the script keeps one entry a phone a week, its best, and ranks them without giving ids away', () => {
  const s = script(NOW), other = 'pfedcba9876543210';
  assert.deepStrictEqual(s.get(202652, '').rows, []);
  assert.strictEqual(s.post(entry()).me.rank, 1);
  const two = s.post(entry({ id: other, name: 'Mèo Ngủ Gật', score: 900, hits: 6 }));
  assert.deepStrictEqual([two.total, two.me.rank, two.rows.map((r) => r.score)], [2, 1, [900, 600]]);
  s.post(entry({ score: 1350, hits: 8, tries: 2 }));
  const down = s.post(entry({ score: 100, hits: 1, tries: 3 }));
  assert.deepStrictEqual([down.total, down.me.rank, down.me.score, s.props.size, JSON.parse(s.props.get('202652:p0123456789abcdef'))[3]], [2, 1, 1350, 2, 3]);
  /* a match that did not beat the best still counts on the row, so the player can see it arrived */
  assert.deepStrictEqual([down.me.tries, down.rows.map((r) => r.tries)], [3, [3, 1]]);
  assert(!JSON.stringify(s.get(202652, other)).includes('p0123456789abcdef'));
  assert.deepStrictEqual(s.get(202701, other).rows, [], 'a new week starts empty');
  assert.strictEqual(s.locks(), 0);
});
test('a typed nickname is letters and numbers only, and the script takes what the game sends', () => {
  const B = require('../assets/play-board.js'), s = script(NOW);
  for (const [typed, sent] of [['  Hiếu   Đập  ', 'Hiếu Đập'], ['<b>Hi</b>', 'bHib'], ['a.com/x', 'acomx'], ['Hie\u0302\u0301u', 'Hiếu'], ['x', ''], ['!!!', '']])
    assert.strictEqual(B.clean(typed), sent, typed);
  assert(B.clean('Một cái tên dài quá là dài luôn').length <= 20);
  assert(s.post(entry({ name: 'Hiếu 99' })).ok);
  assert.strictEqual(s.get(202652, 'p0123456789abcdef').typed, true);
  for (const name of ['', 'x', 'a.com', '<i>hi</i>', ' Hiếu', 'a'.repeat(21), 5]) assert.strictEqual(s.post(entry({ name })).error, 'name', String(name));
});
test('the script refuses other names, impossible scores, other weeks and nonsense', () => {
  const s = script(NOW);
  const no = (o) => s.post(o && typeof o === 'object' ? entry(o) : o).error;
  assert.deepStrictEqual([no({ name: '=HYPERLINK("x")' }), no({ name: 'a.com' }), no({ score: 999999 }), no({ score: 100 }), no({ hits: 2.5 }),
    no({ week: 202601 }), no({ id: 'me' }), no({ tries: 0 }), no('{'), no('null')],
    ['name', 'name', 'score', 'score', 'score', 'week', 'id', 'tries', 'unreadable', 'unreadable']);
  assert.strictEqual(s.props.size, 0);
  s.props.set('202640:p0000000000000000', '["Vịt Đập Cầu",100,1,1,0]');
  s.post(entry());
  assert.deepStrictEqual([...s.props.keys()], ['202652:p0123456789abcdef'], 'old weeks are dropped');
  assert.strictEqual(script('2026-12-28T00:30:00+07:00').post(entry()).ok, true, 'a game that ran past Sunday midnight still counts');
});
(async () => {
  const B = require('../assets/play-board.js'), s = script(NOW), seen = [];
  const net = (url, o) => { seen.push([url, o.method || 'GET', o.credentials]);
    const u = new URL(url), reply = o.method === 'POST' ? s.post(o.body) : s.get(u.searchParams.get('week'), u.searchParams.get('id'));
    return Promise.resolve({ json: () => Promise.resolve(reply) }); };
  B.url = 'https://script.google.com/macros/s/test/exec';
  const saved = await B.call(202652, 'p0123456789abcdef', entry(), net), looked = await B.call(202652, 'p0123456789abcdef', null, net);
  assert.deepStrictEqual(looked, saved);
  await assert.rejects(B.call(202652, 'x', entry({ name: 'x.y' }), net), /name/);
  assert.deepStrictEqual(seen.map((c) => c.slice(1)), [['POST', 'omit'], ['GET', 'omit'], ['POST', 'omit']]);
  B.url = '';
})().then(() => { p++; console.log('  ok  the game talks to the script and reads the reply'); },
  (e) => { f++; process.exitCode = 1; console.log('FAIL  the game talks to the script\n      ' + e.message); })
  .then(() => console.log('play: ' + p + ' passed' + (f ? ', ' + f + ' FAILED' : '')));
