/* The acted moments: where the goose's racket head (r), its hand (h) and the shuttle (s) are over time, in metres.
   The goose being judged plays on the side z < 0; `other` is the goose across the net. Which call each one is, and why, is in play-core.js. No drawing here. */
(function (root) {
  var Z = [0, 0, 0];
  function K(t, r, h, s, arc) { return { t: t, r: r, h: h, s: s, arc: arc || 0 }; }
  /* high behind the server: looks over the net, so it is seen which box a serve comes down in */
  var OVER = { p: [3.4, 8.6, -8.2], t: [-0.1, 0.3, 0.2] };
  var SCENES = {
    netTouch: { off: 1.2, wait: 1.6, x: 0, z: -0.8, view: [1.3, -0.2, 5.6], hits: [1.2], shakeFrom: 1.2, keys: [
      K(0, [0.8, 2.2, -0.9], [0.6, 1.3, -0.7], [0.7, 2.1, -0.6]), K(0.5, [0.75, 2.0, -0.6], [0.6, 1.25, -0.6], [0.7, 1.95, -0.55]),
      K(1.2, [0.72, 1.45, -0.02], [0.62, 1.1, -0.4], [0.4, 1.9, 1.2], 0.2), K(2.0, [0.72, 1.45, -0.02], [0.62, 1.1, -0.4], [0.4, 1.9, 1.2]),
      K(3.0, [0.72, 1.15, 0.02], [0.62, 0.95, -0.4], [0.2, 0.08, 2.8])] },
    followThrough: { off: 1.2, wait: 2.0, x: 0, z: -0.85, view: [1.6, -0.2, 6], hits: [1.2], line: true, keys: [
      K(0, [0.9, 1.9, -1.4], [0.6, 1.3, -1.0], [0.5, 2.7, 1.8]), K(1.2, [0.75, 2.2, -0.35], [0.6, 1.5, -0.6], [0.75, 2.2, -0.35], 0.3),
      K(2.0, [0.75, 2.2, -0.35], [0.6, 1.5, -0.6], [0.75, 2.2, -0.35]), K(2.8, [0.72, 1.85, 0.5], [0.65, 1.5, -0.15], [0.3, 0.08, 2.8], 0.2)] },
    reachOver: { off: 1.2, wait: 1.6, x: 0, z: -0.6, view: [1.6, -0.1, 6], hits: [1.2], line: true, keys: [
      K(0, [0.9, 2.0, -1.1], [0.6, 1.4, -0.7], [0.5, 2.7, 2.2]), K(1.2, [0.75, 2.05, 0.55], [0.7, 1.7, -0.05], [0.75, 2.05, 0.55], 0.3),
      K(2.0, [0.75, 2.05, 0.55], [0.7, 1.7, -0.05], [0.75, 2.05, 0.55]), K(2.8, [0.75, 1.75, 0.5], [0.7, 1.5, -0.1], [0.5, 0.08, 2.4])] },
    highServe: { off: 1.2, wait: 1.5, x: -0.8, z: -2.5, view: [1.15, -1.9, 6.2], hits: [1.2], bar: true, keys: [
      K(0, [-0.1, 0.9, -2.8], [-0.2, 0.9, -2.4], [-0.25, 1.65, -1.95]), K(0.6, [0.1, 0.8, -2.9], [-0.1, 1, -2.45], [-0.25, 1.65, -1.95]),
      K(1.2, [-0.25, 1.65, -1.95], [-0.2, 1.25, -2.3], [-0.25, 1.65, -1.95]), K(1.5, [-0.35, 2.05, -1.65], [-0.25, 1.45, -2.15], [-0.25, 1.65, -1.95]),
      K(2.0, [-0.4, 2.05, -1.65], [-0.25, 1.45, -2.15], [-0.25, 1.65, -1.95]),
      K(2.9, [-0.4, 2, -1.8], [-0.2, 1.4, -2.2], [0.5, 0.08, 2.5], 0.8)] },
    lowServe: { off: 1.2, wait: 1.5, x: -0.8, z: -2.5, view: [0.95, -1.9, 6.2], hits: [1.2], bar: true, keys: [
      K(0, [-0.1, 0.6, -2.7], [-0.15, 0.9, -2.35], [-0.25, 0.85, -1.95]), K(0.6, [0.1, 0.45, -2.85], [-0.1, 0.85, -2.45], [-0.25, 0.85, -1.95]),
      K(1.2, [-0.25, 0.85, -1.95], [-0.15, 1, -2.3], [-0.25, 0.85, -1.95]), K(1.5, [-0.35, 1.3, -1.65], [-0.2, 1.1, -2.2], [-0.25, 0.85, -1.95]),
      K(2.0, [-0.4, 1.3, -1.7], [-0.2, 1.1, -2.2], [-0.25, 0.85, -1.95]),
      K(2.9, [-0.4, 1.3, -1.8], [-0.15, 1.1, -2.2], [0.5, 0.08, 2.5], 1.3)] },
    netCord: { off: 1.2, wait: 2.2, x: -1.2, z: -2.6, view: [1.2, -0.9, 7.8], cam: OVER, hits: [1.2], shakeFrom: 1.2, keys: [
      K(0, [-0.3, 0.7, -2.9], [-0.45, 0.9, -2.5], [-0.6, 0.9, -2.1]), K(0.5, [-0.6, 0.9, -2.15], [-0.5, 1, -2.4], [-0.6, 0.9, -2.15]),
      K(1.2, [-0.6, 1.3, -2], [-0.5, 1.1, -2.35], [0.35, 1.58, -0.01], 0.45), K(2.0, [-0.6, 1.3, -2], [-0.5, 1.1, -2.35], [0.4, 1.62, 0.04]),
      K(2.9, [-0.6, 1.2, -2.1], [-0.5, 1, -2.4], [0.9, 0.08, 2.7], 0.45)] },
    bodyHit: { off: 1.2, wait: 1.6, x: -0.8, z: -1.55, view: [1.05, -1.3, 6], hits: [1.2], keys: [
      K(0, [0.1, 1.5, -1.4], [-0.2, 1, -1.35], [-0.2, 2, 2.4]), K(1.2, [0.2, 2, -1.4], [-0.1, 1.3, -1.4], [-0.28, 0.72, -1.25], 0.6),
      K(2.0, [0.2, 2, -1.4], [-0.1, 1.3, -1.4], [-0.28, 0.72, -1.25]), K(2.7, [0.1, 1.6, -1.3], [-0.15, 1.1, -1.35], [-0.1, 0.08, -0.4], 0.4)] },
    doubleHit: { off: 1.8, wait: 2.1, x: 0, z: -1.7, view: [1.35, -1.2, 6], hits: [0.8, 1.8], keys: [
      K(0, [0.9, 1.0, -1.9], [0.6, 1.0, -1.65], [0.5, 2.5, 1.5]), K(0.8, [0.8, 1.15, -1.2], [0.6, 1.0, -1.5], [0.8, 1.15, -1.2], 0.4),
      K(1.3, [0.85, 1.0, -1.45], [0.6, 1.0, -1.55], [0.8, 2.35, -1.25]), K(1.8, [0.8, 1.7, -1.2], [0.6, 1.3, -1.5], [0.8, 1.7, -1.2]),
      K(2.3, [0.8, 1.7, -1.2], [0.6, 1.3, -1.5], [0.8, 1.7, -1.2]), K(3.0, [0.8, 2.0, -0.9], [0.6, 1.4, -1.4], [0.2, 0.08, 2.2], 0.7)] },
    clear: { off: 1.2, wait: 1.6, x: -0.8, z: -2.6, view: [1.6, -1.9, 6.8], hits: [1.2], keys: [
      K(0, [0.2, 1.6, -3.2], [-0.2, 1.2, -2.7], [-0.5, 3, 1]), K(1.2, [-0.1, 2.35, -2.35], [-0.2, 1.5, -2.45], [-0.1, 2.35, -2.35], 0.9),
      K(1.5, [0.05, 1.95, -1.85], [-0.1, 1.4, -2.25], [-0.1, 2.35, -2.35]), K(2.0, [0.05, 1.75, -1.8], [-0.1, 1.3, -2.25], [-0.1, 2.35, -2.35]), K(3.0, [0, 1.4, -1.9], [-0.2, 1.1, -2.3], [-1.1, 0.08, 3], 1.5)] },
    serveMiss: { wait: 2.1, x: -0.8, z: -2.5, view: [0.95, -1.9, 6.2], hits: [], keys: [      /* the racket goes over it, the shuttle drops */
      K(0, [-0.1, 0.6, -2.7], [-0.15, 0.9, -2.35], [-0.25, 1, -1.95]), K(0.8, [0.15, 0.5, -2.85], [-0.05, 0.9, -2.45], [-0.25, 1, -1.95]),
      K(1.3, [-0.3, 1.45, -1.65], [-0.2, 1.15, -2.15], [-0.25, 0.55, -1.95]), K(1.8, [-0.4, 1.55, -1.55], [-0.2, 1.2, -2.1], [-0.25, 0.08, -1.95]),
      K(3.0, [-0.4, 1.55, -1.55], [-0.2, 1.2, -2.1], [-0.25, 0.08, -1.95])] },
    jumpServe: { off: 1.25, wait: 1.6, x: -0.8, z: -2.5, view: [0.95, -1.9, 6.2], hits: [1.25], bar: true, jump: 0.45, keys: [
      K(0, [-0.1, 0.6, -2.7], [-0.15, 0.9, -2.35], [-0.25, 0.9, -1.95]), K(0.8, [0.1, 0.5, -2.85], [-0.1, 0.9, -2.45], [-0.25, 0.95, -1.95]),
      K(1.25, [-0.25, 1.02, -1.95], [-0.15, 1.35, -2.3], [-0.25, 1.02, -1.95]), K(1.55, [-0.35, 1.45, -1.65], [-0.2, 1.45, -2.2], [-0.25, 1.02, -1.95]),
      K(2.0, [-0.4, 1.4, -1.7], [-0.2, 1.4, -2.2], [-0.25, 1.02, -1.95]),
      K(2.9, [-0.4, 1.3, -1.8], [-0.15, 1.1, -2.2], [0.5, 0.08, 2.5], 1.3)] },
    serveCaught: { wait: 1.8, x: -1.2, z: -2.6, view: [1.2, -0.9, 7.8], hits: [1.2], shakeFrom: 1.2, turn: -3.4, keys: [     /* seen a little from behind, so the net is a net */
      K(0, [-0.3, 0.7, -2.9], [-0.45, 0.9, -2.5], [-0.6, 0.9, -2.1]), K(0.5, [-0.6, 0.9, -2.15], [-0.5, 1, -2.4], [-0.6, 0.9, -2.15]),
      K(1.2, [-0.6, 1.3, -2], [-0.5, 1.1, -2.35], [-0.85, 1.6, 0], 0.45), K(3.5, [-0.6, 1.3, -2], [-0.5, 1.1, -2.35], [-0.85, 1.6, 0])] },
    sling: { wait: 2.4, x: 0, z: -1.7, view: [1.35, -1.2, 6], hits: [0.9], carry: [0.9, 2.3], keys: [     /* scooped up in front and carried forward */
      K(0, [0.8, 0.9, -1.55], [0.6, 1.0, -1.7], [0.5, 2.6, 1.8]), K(0.9, [0.8, 1.05, -1.05], [0.6, 1.0, -1.45], [0.8, 1.14, -1.05], 0.5),
      K(1.4, [0.8, 1.05, -1.05], [0.6, 1.0, -1.45], [0.8, 1.14, -1.05]), K(2.3, [0.8, 1.75, -0.6], [0.6, 1.3, -1.15], [0.8, 1.84, -0.6]),
      K(3.1, [0.8, 2.0, -0.55], [0.6, 1.45, -1.1], [0.2, 0.08, 2.4], 0.5)] },
    underNet: { off: 1.2, wait: 2.5, x: 0, z: -1.5, view: [0.7, -0.5, 5.6], hits: [1.2], turn: -2.2, keys: [
      K(0, [0.9, 1.2, -1.8], [0.6, 1.0, -1.6], [0.5, 2.4, 2.0]), K(1.2, [0.75, 0.45, -0.85], [0.6, 0.75, -1.3], [0.55, 0.45, -0.85], 0.95),
      K(1.8, [0.75, 0.45, -0.85], [0.6, 0.75, -1.3], [0.55, 0.45, -0.85]), K(2.3, [0.75, 0.65, -0.65], [0.6, 0.85, -1.2], [0.2, 0.36, 0]),
      K(2.9, [0.75, 0.65, -0.65], [0.6, 0.85, -1.2], [0.2, 0.36, 0]),
      K(3.5, [0.75, 0.65, -0.65], [0.6, 0.85, -1.2], [-0.1, 0.08, 1.6])] },
    smash: { off: 1.2, wait: 2.0, x: -0.8, z: -1.55, view: [1.6, -1.0, 6.5], hits: [1.2], keys: [
      K(0, [0.2, 1.6, -2.1], [-0.2, 1.3, -1.6], [-0.4, 3, 1.2]), K(1.2, [-0.05, 2.5, -1.25], [-0.2, 1.7, -1.4], [-0.05, 2.5, -1.25], 0.6),
      K(1.45, [-0.05, 1.9, -0.8], [-0.15, 1.55, -1.1], [-0.05, 2.5, -1.25]), K(2.0, [0, 1.6, -0.75], [-0.1, 1.35, -1.1], [-0.05, 2.5, -1.25]),
      K(2.5, [0.05, 1.45, -0.75], [-0.05, 1.25, -1.15], [-0.5, 0.08, 2.4])] },
    lowSave: { off: 1.2, wait: 2.0, x: 0, z: -1.7, view: [1.0, -0.8, 6], hits: [1.2], keys: [
      K(0, [0.9, 1.4, -1.9], [0.6, 1, -1.7], [0.4, 2.6, 1.5]), K(1.2, [0.8, 0.2, -0.9], [0.6, 0.65, -1.4], [0.8, 0.2, -0.9], 0.8),
      K(2.0, [0.8, 0.2, -0.9], [0.6, 0.65, -1.4], [0.8, 0.2, -0.9]), K(3.0, [0.8, 1.6, -0.8], [0.6, 1.1, -1.4], [0.2, 0.08, 3], 2.2)] },
    netShot: { off: 1.2, wait: 2.0, x: 0, z: -0.95, view: [1.3, -0.2, 5.4], hits: [1.2], keys: [
      K(0, [0.9, 1.5, -1.2], [0.6, 1.1, -1.0], [0.5, 2.4, 1.8]), K(1.2, [0.75, 1.3, -0.4], [0.6, 1.0, -0.75], [0.75, 1.3, -0.4], 0.3),
      K(2.0, [0.75, 1.3, -0.4], [0.6, 1.0, -0.75], [0.75, 1.3, -0.4]), K(2.9, [0.75, 1.5, -0.35], [0.6, 1.1, -0.7], [0.6, 0.08, 0.7], 0.9)] },
    /* ---- more calls, so that every question is something seen ---- */
    ceiling: { wait: 2.2, x: -0.8, z: -1.55, view: [2.1, -1.3, 7.4], hits: [1.0, 1.7], extra: 'ceiling', keys: [
      K(0, [0.1, 0.9, -1.85], [-0.2, 1, -1.55], [-0.3, 2.4, 1.5]), K(1.0, [-0.05, 0.9, -1.05], [-0.2, 1, -1.35], [-0.05, 0.9, -1.05], 0.3),
      K(1.7, [0, 2.1, -0.85], [-0.2, 1.3, -1.25], [-0.05, 3.46, -1.25]), K(2.3, [0, 2.1, -0.85], [-0.2, 1.3, -1.25], [-0.1, 2.2, -0.25]),
      K(2.9, [0, 2.1, -0.85], [-0.2, 1.3, -1.25], [-0.15, 0.08, -0.65])] },
    netBody: { wait: 1.9, x: -1.2, z: -1.7, view: [1.0, -0.45, 3.9], turn: -1.5, hits: [1.2], shakeFrom: 1.5, walk: [[0, -1.7], [0.7, -1.7], [1.5, -0.5], [3.7, -0.5]], extra: 'netBody', keys: [
      K(0, [-0.4, 1.2, -1.6], [-0.65, 1.0, -1.6], [-0.7, 2.2, 1.5]), K(1.2, [-0.45, 1.2, -0.45], [-0.6, 1.0, -0.8], [-0.45, 1.2, -0.45], 0.4),
      K(1.9, [-0.45, 1.6, -0.25], [-0.6, 1.1, -0.65], [-0.7, 1.95, 0.9], 0.3), K(3.0, [-0.45, 1.5, -0.25], [-0.6, 1.1, -0.65], [-1, 0.08, 2.4])] },
    partnerPass: { blame: [0, 1], wait: 2.5, x: -0.8, z: -3, view: [1.4, -2.0, 7.2], hits: [0.8, 1.6], keys: [
      K(0, [0, 1, -3.2], [-0.3, 1, -3], [-0.4, 2.6, 1]), K(0.8, [-0.1, 1, -2.6], [-0.3, 1, -2.85], [-0.1, 1, -2.6], 0.4),
      K(1.1, [-0.1, 1.5, -2.5], [-0.3, 1.1, -2.85], [-0.08, 1.7, -2.2]), K(1.6, [-0.1, 1.5, -2.5], [-0.3, 1.1, -2.85], [0, 1.8, -1], 0.35),
      K(2.4, [-0.1, 1.5, -2.5], [-0.3, 1.1, -2.85], [-0.2, 1.95, 0.2], 0.2), K(3.2, [-0.1, 1.5, -2.5], [-0.3, 1.1, -2.85], [-0.7, 0.08, 2.6], 0.3)],
      mate: { x: -1, z: -1.15, keys: [K(0, [-0.05, 2, -1.2], [-0.35, 1.25, -1.1], [0, 0, 0]), K(1.3, [-0.05, 2.05, -1.35], [-0.35, 1.3, -1.15], [0, 0, 0]), K(1.6, [0, 1.8, -1], [-0.3, 1.2, -1.05], [0, 0, 0]),
        K(2.0, [-0.05, 1.6, -0.6], [-0.3, 1.1, -0.95], [0, 0, 0]), K(3.2, [-0.05, 1.6, -0.6], [-0.3, 1.1, -0.95], [0, 0, 0])] } },
    footOnLine: { off: 1.2, wait: 1.7, x: -0.8, z: -2.05, view: [0.8, -1.85, 4.9], hits: [1.2], extra: 'footOnLine', keys: [
      K(0, [-0.1, 0.6, -2.25], [-0.15, 0.9, -1.9], [-0.25, 0.85, -1.5]), K(0.6, [0.1, 0.45, -2.4], [-0.1, 0.85, -2], [-0.25, 0.85, -1.5]),
      K(1.2, [-0.25, 0.85, -1.5], [-0.15, 1, -1.85], [-0.25, 0.85, -1.5]), K(1.5, [-0.35, 1.3, -1.2], [-0.2, 1.1, -1.75], [-0.25, 0.85, -1.5]),
      K(2.0, [-0.4, 1.3, -1.25], [-0.2, 1.1, -1.75], [-0.25, 0.85, -1.5]),
      K(2.9, [-0.4, 1.3, -1.35], [-0.15, 1.1, -1.75], [0.5, 0.08, 2.6], 1.3)] },
    shout: { wait: 2.3, x: -0.8, z: -1.55, view: [1.2, -0.1, 8.6], hits: [0.5], other: { x: 0.9, z: 1.6, swing: 1.75 }, shout: [1.2, 2.7], say: [1.2, 2.9, 'QUÁÁÁC!!!', 'goose'], keys: [
      K(0, [0, 1.9, -1.65], [-0.2, 1.2, -1.45], [-0.2, 2.3, 1.2]), K(0.5, [-0.05, 1.8, -1.15], [-0.2, 1.2, -1.35], [-0.05, 1.8, -1.15]),
      K(1.8, [0.1, 1.5, -1.25], [-0.2, 1.1, -1.4], [-0.2, 1.5, 2.1], 1.0), K(2.5, [0.1, 1.5, -1.25], [-0.2, 1.1, -1.4], [-0.35, 0.08, 2.9], 0.1),
      K(3.0, [0.1, 1.5, -1.25], [-0.2, 1.1, -1.4], [-0.35, 0.08, 2.9])] },
    /* the goose waves about at the net while the other one is hitting */
    gesture: { off: 1.5, wait: 2.5, x: 0, z: -0.95, view: [1.3, 0, 6.6], turn: -3.6, hits: [0.6], dance: [1.0, 2.9], other: { x: 1.45, z: 1.5, swing: 1.75 }, keys: [
      K(0, [0.9, 1.5, -1.2], [0.6, 1.1, -1.0], [0.5, 2.4, 1.6]), K(0.6, [0.75, 1.5, -0.55], [0.6, 1.1, -0.8], [0.75, 1.5, -0.55], 0.3),
      K(1.1, [0.2, 2.45, -0.45], [0.45, 1.6, -0.7], [0.7, 2.2, 0.5]), K(1.4, [1.15, 2.4, -0.45], [0.75, 1.6, -0.7], [0.65, 2.1, 1.1]),
      K(1.5, [0.8, 2.45, -0.45], [0.65, 1.6, -0.7], [0.6, 1.9, 1.3]), K(1.75, [0.2, 2.4, -0.45], [0.45, 1.6, -0.7], Z),
      K(2.0, [1.15, 2.4, -0.45], [0.75, 1.6, -0.7], Z), K(2.25, [0.2, 2.4, -0.45], [0.45, 1.6, -0.7], Z), K(2.5, [1.15, 2.4, -0.45], [0.75, 1.6, -0.7], [0.55, 0.08, 1.9])] },
    /* a racket held at the net, where the other goose's stroke has to follow the shuttle over */
    netBlock: { off: 1.4, wait: 2.3, x: 0, z: -0.75, view: [1.45, 0.05, 6], turn: -3.8, hits: [0.6, 1.4], line: true, clash: [1.65, [0.75, 2.02, -0.06]], keys: [
      K(0, [0.9, 1.5, -1.0], [0.6, 1.1, -0.8], [0.6, 2.2, 1.6]), K(0.6, [0.75, 1.4, -0.45], [0.6, 1.05, -0.65], [0.75, 1.4, -0.45], 0.3),
      K(1.2, [0.75, 2.0, -0.1], [0.62, 1.4, -0.45], [0.75, 2.15, 0.2], 0.4), K(1.4, [0.75, 2.0, -0.1], [0.62, 1.4, -0.45], [0.75, 2.1, 0.35]),
      K(3.0, [0.75, 2.0, -0.1], [0.62, 1.4, -0.45], [0.4, 0.08, -1.75])],
      foe: { x: 1.55, z: 0.9, keys: [K(0, [0.75, 1.4, 0.6], [0.95, 0.9, 0.7], Z), K(0.9, [1.05, 2.5, 0.75], [1.15, 1.6, 0.85], Z),
        K(1.4, [0.75, 2.15, 0.35], [1.0, 1.6, 0.65], Z), K(1.65, [0.75, 2.02, -0.04], [0.95, 1.55, 0.45], Z), K(3.7, [0.75, 2.02, -0.04], [0.95, 1.55, 0.45], Z)] } },
    /* the same raised racket, but it is not in the way: the other goose hits as it likes, the shuttle flies over it and
       the two rackets never meet, so play goes on */
    netGuard: { off: 1.4, wait: 2.5, x: 0, z: -0.75, view: [1.45, 0.05, 6], turn: -3.8, hits: [0.6, 1.4], line: true, keys: [
      K(0, [0.9, 1.5, -1.0], [0.6, 1.1, -0.8], [0.6, 2.2, 1.6]), K(0.6, [0.75, 1.4, -0.45], [0.6, 1.05, -0.65], [0.75, 1.4, -0.45], 0.3),
      K(1.2, [0.75, 1.95, -0.2], [0.62, 1.35, -0.45], [0.75, 2.4, 0.55], 0.5), K(1.4, [0.75, 1.95, -0.2], [0.62, 1.35, -0.45], [0.75, 2.35, 0.7]),
      K(3.0, [0.75, 1.95, -0.2], [0.62, 1.35, -0.45], [2.2, 0.08, -1.3], 1.0)],
      foe: { x: 1.55, z: 0.9, keys: [K(0, [0.75, 1.4, 0.6], [0.95, 0.9, 0.7], Z), K(0.9, [1.05, 2.5, 1.05], [1.15, 1.65, 1.05], Z),
        K(1.4, [0.75, 2.35, 0.7], [0.98, 1.72, 0.85], Z), K(1.85, [0.4, 1.15, 0.55], [0.9, 1.35, 0.75], Z), K(3.7, [0.4, 1.15, 0.55], [0.9, 1.35, 0.75], Z)] } },
    /* the racket goes under the net to the other goose's feet, and that goose has to jump out of the way */
    underReach: { off: 1.7, wait: 2.4, x: 0, z: -0.95, view: [0.75, 0.1, 6.2], turn: -3.8, hits: [0.6], walk: [[0, -0.95], [0.8, -0.95], [1.4, -0.45], [3.7, -0.45]],
      jolt: [1.4, 2.6], other: { x: 1.45, z: 1.0 }, keys: [
      K(0, [0.9, 1.3, -1.1], [0.6, 1.0, -0.95], [0.5, 2.4, 1.6]), K(0.6, [0.75, 0.9, -0.5], [0.6, 0.85, -0.85], [0.75, 0.9, -0.5], 0.8),
      K(1.0, [0.75, 0.45, -0.25], [0.6, 0.7, -0.65], [0.7, 2.1, 0.4], 0.25), K(1.4, [0.75, 0.25, 0.65], [0.6, 0.6, -0.1], [0.65, 2.5, 1.3]),
      K(1.7, [0.75, 0.25, 0.7], [0.6, 0.6, -0.1], [0.6, 2.4, 1.6]), K(2.8, [0.75, 0.25, 0.7], [0.6, 0.6, -0.1], [0.5, 0.08, 2.4])] },
    notReady: { wait: 2.6, x: -0.9, z: -2.5, view: [1.2, -0.1, 9.4], cam: { p: [2.3, 7.2, -6.9], t: [-0.4, 0.6, 0.4] }, hits: [1.2], other: { x: 0.8, z: 2.5, wave: [0.15, 9] }, keys: [     /* the receiver's wing goes up before the serve and stays up */
      K(0, [-0.2, 0.6, -2.7], [-0.25, 0.9, -2.35], [-0.35, 0.85, -1.95]), K(0.6, [0, 0.45, -2.85], [-0.2, 0.85, -2.45], [-0.35, 0.85, -1.95]),
      K(1.2, [-0.35, 0.85, -1.95], [-0.25, 1, -2.3], [-0.35, 0.85, -1.95]), K(1.7, [-0.4, 1.2, -1.85], [-0.25, 1.05, -2.25], [-0.2, 2.2, -0.1]),
      K(2.6, [-0.5, 1.3, -1.8], [-0.25, 1.1, -2.2], [0.25, 0.08, 2.3], 0.7), K(3.5, [-0.5, 1.3, -1.8], [-0.25, 1.1, -2.2], [0.25, 0.08, 2.3])] },
    /* caught on the net is a let only after the serve has been returned: the serve, its return, then more of the rally */
    netStuck: { wait: 3.1, loop: 4.4, x: -1, z: -1.55, view: [1.3, -0.2, 9.3], turn: -3.2, hits: [0.7, 1.5, 2.3], shakeFrom: 2.9, other: { x: 0.8, z: 1.6, swing: 1.5 }, keys: [
      K(0, [-0.3, 1.2, -1.55], [-0.45, 1.0, -1.45], Z), K(0.7, [-0.3, 1.5, -1.05], [-0.45, 1.1, -1.35], Z), K(1.1, [-0.3, 1.2, -1.55], [-0.45, 1.0, -1.45], Z),
      K(1.8, [-0.3, 1.2, -1.55], [-0.45, 1.0, -1.45], Z), K(2.3, [-0.3, 1.5, -1.05], [-0.45, 1.1, -1.35], Z), K(2.7, [-0.3, 1.6, -0.95], [-0.45, 1.1, -1.3], Z),
      K(4.4, [-0.3, 1.6, -0.95], [-0.45, 1.1, -1.3], Z)],
      fly: [K(0, Z, Z, [-0.3, 2.0, 1.2]), K(0.7, Z, Z, [-0.3, 1.5, -1.05], 0.9), K(1.5, Z, Z, [-0.3, 1.5, 1.2], 1.1), K(2.3, Z, Z, [-0.3, 1.5, -1.05], 1.1),
        K(2.9, Z, Z, [-0.65, 1.6, 0], 0.45), K(4.4, Z, Z, [-0.65, 1.6, 0])] },
    broken: { wait: 2.3, x: -0.8, z: -1.55, view: [1.4, -0.8, 6.0], hits: [0.7, 1.45], breaks: 1.45, say: [1.9, 3.5, 'Ơ, rụng rồi!', 'goose'], keys: [
      K(0, [0, 2.1, -1.8], [-0.2, 1.3, -1.55], [-0.2, 2.4, 1.6]), K(0.7, [-0.05, 2.2, -1.1], [-0.2, 1.4, -1.4], [-0.05, 2.2, -1.1]),
      K(1.45, [0, 1.6, -0.9], [-0.2, 1.1, -1.3], [-0.2, 2.25, -0.2], 0.35), K(3.6, [0, 1.6, -0.9], [-0.2, 1.1, -1.3], [-0.3, 0.08, 1.2])] },
    stray: { other: { x: -0.8, z: 1.6 }, wait: 2.4, x: -0.8, z: -1.55, view: [1.5, -0.1, 8.0], hits: [0.6], stray: [0.8, 2.1], say: [1.5, 3.4, 'Ơ, cầu ai?', 'goose'], keys: [
      K(0, [0, 2.1, -1.85], [-0.2, 1.3, -1.55], [-0.2, 2.4, 1.4]), K(0.6, [-0.05, 2.2, -1.15], [-0.2, 1.4, -1.45], [-0.05, 2.2, -1.15]),
      K(2.4, [0, 1.6, -0.95], [-0.2, 1.1, -1.35], [-0.4, 1.7, 1.9], 1.1), K(3.6, [0, 1.6, -0.95], [-0.2, 1.1, -1.35], [-0.55, 0.08, 2.9])] }
  };
  function lerp(a, b, k) { return a + (b - a) * k; }
  function mix(a, b, k) { return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)]; }
  function ease(k) { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); }
  /* The racket and hand flow through the keys instead of stopping at each, and never swing past one (monotone cubic),
     so what is judged at a key is exactly there. */
  function slope(keys, i, f, c) {
    if (i <= 0 || i >= keys.length - 1) return 0;
    var a = (keys[i][f][c] - keys[i - 1][f][c]) / (keys[i].t - keys[i - 1].t), b = (keys[i + 1][f][c] - keys[i][f][c]) / (keys[i + 1].t - keys[i].t);
    return a * b <= 0 ? 0 : 2 * a * b / (a + b);
  }
  function pose(keys, i, u, f) {
    var a = keys[i], b = keys[i + 1], d = b.t - a.t, u2 = u * u, u3 = u2 * u;
    return [0, 1, 2].map(function (c) {
      return (2 * u3 - 3 * u2 + 1) * a[f][c] + (u3 - 2 * u2 + u) * d * slope(keys, i, f, c) + (3 * u2 - 2 * u3) * b[f][c] + (u3 - u2) * d * slope(keys, i + 1, f, c);
    });
  }
  function at(keys, t) {
    var i = 0;
    while (i < keys.length - 2 && t > keys[i + 1].t) i++;
    var a = keys[i], b = keys[i + 1], u = Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t)));
    var s = a.s && mix(a.s, b.s, u); if (s) s[1] += 4 * b.arc * u * (1 - u);
    return { r: pose(keys, i, u, 'r'), h: pose(keys, i, u, 'h'), s: s };
  }
  /* A whole stroke round the moment the strings meet the shuttle (tau 0): ready, back, contact, through, ready again.
     A serve starts low and is brought up from below; other strokes go by the height of the contact. */
  function stroke(p, d, contact, tau, serve) {
    var high = contact[1] > 1.7, shoulder = by(p, d, 0.34, 0.95, 0.05);
    var ready = { r: by(p, d, 0.82, 1.3, 0.3), h: by(p, d, 0.6, 0.85, 0.2) };
    var back = serve ? { r: by(p, d, 0.75, 0.48, -0.2), h: by(p, d, 0.55, 0.85, 0.02) }
      : high ? { r: by(p, d, 0.85, 2.0, -0.5), h: by(p, d, 0.62, 1.3, -0.15) } : { r: by(p, d, 1.0, 0.8, -0.35), h: by(p, d, 0.66, 0.95, 0) };
    var through = serve ? { r: by(p, d, 0.32, 1.4, 0.78), h: by(p, d, 0.42, 1.12, 0.45) }
      : high ? { r: by(p, d, 0.2, 1.15, 0.85), h: by(p, d, 0.36, 1.05, 0.48) } : { r: by(p, d, 0.25, 1.9, 0.7), h: by(p, d, 0.4, 1.25, 0.45) };
    var hit = { r: contact, h: mix(shoulder, contact, serve ? 0.5 : 0.45) };
    var keys = [[-0.55, ready], [-0.24, back], [0, hit], [0.22, through], [0.65, ready]].map(function (k) { return { t: k[0], r: k[1].r, h: k[1].h }; });
    var now = at(keys, tau);
    return { x: p[0], z: p[1], r: now.r, h: now.h };
  }
  /* when a server lets the shuttle go: the moment it first leaves where it was held */
  function release(sc) {
    var k = sc.keys, i = 0;
    while (i < k.length - 1 && k[i + 1].s.every(function (v, c) { return v === k[0].s[c]; })) i++;
    return sc.off ? Math.min(sc.off, k[i].t) : k[i].t;
  }
  /* where everything is at time t of a scene. A shuttle never stops in the air unless that is the call: carried on the strings or caught on the net. */
  function sceneAt(sc, t) {
    var now = at(sc.keys, t);
    if (sc.fly) now.s = at(sc.fly, t).s;
    if (sc.off && t > sc.off) {          /* struck: it is away at once, to where the last key leaves it */
      var end = sc.keys[sc.keys.length - 1], from = at(sc.keys, sc.off).s, u = Math.min(1, (t - sc.off) / (end.t - sc.off));
      now.s = mix(from, end.s, u); now.s[1] += 4 * end.arc * u * (1 - u);
    }
    if (sc.carry && t > sc.carry[0] && t < sc.carry[1]) now.s = [now.r[0], now.r[1] + 0.09, now.r[2]];      /* stays on the strings */
    return now;
  }
  /* In play, a moment opens with the serve, and the return of that serve is where the moment's own time starts, so
     nobody takes it for a serve. LEAD seconds: the server taps at TAP and the shuttle reaches the returner at LEAD.
     The judged goose (z < 0) serves, unless the moment starts with the shuttle on its own side: then the other one does. */
  var LEAD = 1.5, TAP = 0.45;
  var WAIT = { x: 0.3, z: 1.4 };      /* where the other goose stands once the moment has started, so both stay in the picture */
  var SERVE = { judged: [-0.9, -2.6], other: [0.9, 2.6] }, RECEIVE = { judged: [-0.9, -2.9], other: [0.9, 2.9] };     /* diagonal */
  function go(a, b, k) { return [lerp(a[0], b[0], ease(k)), lerp(a[1], b[1], ease(k))]; }
  /* a pose given relative to where the goose stands; d is the way it faces */
  function by(p, d, x, y, z) { return [p[0] + d * x, y, p[1] + d * z]; }
  /* a serve from below: the contact is in front of the body and under 1.15 m */
  function tapOf(p, d) { return by(p, d, 0.15, 0.85, 0.55); }
  function serving(p, d, t) { return stroke(p, d, tapOf(p, d), t - TAP, true); }
  function iServe(sc) { return sceneAt(sc, 0).s[2] > 0; }
  /* where the other goose stands to hit the shuttle at s: never with a foot on the short service line */
  function returnSpot(s) {
    var z = s[2] + 0.35;
    return [Math.max(0.5, Math.min(2, s[0] + 0.82)), z > 1.9 && z < 2.35 ? 2.35 : z];
  }
  /* the shuttle and the judged goose during the opening rally, 0 <= t < LEAD */
  function leadAt(sc, t) {
    var mine = iServe(sc), first = sceneAt(sc, 0), from = mine ? SERVE.judged : SERVE.other, d = mine ? 1 : -1;
    var tap = tapOf(from, d), u = Math.max(0, Math.min(1, (t - TAP) / (LEAD - TAP))), s = mix(tap, first.s, u);
    s[1] += 4 * 0.8 * u * (1 - u);
    /* from serving, or waiting to receive, to where the moment has it */
    var start = mine ? SERVE.judged : RECEIVE.judged, k = (t - TAP) / (LEAD - TAP), p = go(start, [sc.x, sc.z], k);
    var was = mine ? serving(SERVE.judged, 1, t) : { r: by(start, 1, 0.8, 1.5, -0.1), h: by(start, 1, 0.6, 1.05, 0) };
    var rel = function (w, x0, z0) { return [w[0] - x0, w[1], w[2] - z0]; }, rest = mine ? serving(SERVE.judged, 1, Math.min(t, TAP + 0.2)) : was;
    var r = mix(rel(rest.r, start[0], start[1]), rel(first.r, sc.x, sc.z), ease(k)), h = mix(rel(rest.h, start[0], start[1]), rel(first.h, sc.x, sc.z), ease(k));
    return { s: s, a: { x: p[0], z: p[1], r: [p[0] + r[0], r[1], p[1] + r[2]], h: [p[0] + h[0], h[1], p[1] + h[2]] } };
  }
  /* the goose across the net, T seconds into a card that opens with `lead` seconds of rally (0 for a serve).
     Without r and h it just holds its racket. */
  function foeAt(sc, T, lead) {
    var t = T - lead, mine = lead && iServe(sc), o = sc.foe || sc.other || (lead ? WAIT : {}), p, swings = [].concat(sc.other && sc.other.swing !== undefined ? sc.other.swing : []).map(function (x) { return x + lead; });
    if (!lead) p = [o.x, o.z];
    else if (!mine) {                                /* it serves, then moves to its place */
      p = go(SERVE.other, [o.x, o.z], (T - TAP - 0.2) / (lead - TAP));
      if (T < TAP + 0.65) return serving(p, -1, T);
    } else {                                         /* it returns the serve, then moves to its place */
      var hit = returnSpot(sceneAt(sc, 0).s);
      p = go(RECEIVE.other, hit, (T - TAP) / (lead - TAP));
      if (t > 0.25) p = go(hit, [o.x, o.z], (t - 0.25) / 0.65);
      swings.push(lead);
    }
    var now = { x: p[0], z: p[1] };
    if (swings.length) {
      var w = swings.reduce(function (a, b) { return Math.abs(b - T) < Math.abs(a - T) ? b : a; });
      var swung = stroke(p, -1, sceneAt(sc, w - lead).s, T - w);
      now.r = swung.r; now.h = swung.h;
    }
    if (sc.foe && t > 0.2) {                          /* from its stroke into what this moment has it do, without a jump */
      var key = at(sc.foe.keys, t), k = now.r ? ease((t - 0.2) / 0.45) : 1;
      now.r = k < 1 ? mix(now.r, key.r, k) : key.r; now.h = k < 1 ? mix(now.h, key.h, k) : key.h;
    }
    return now;
  }
  /* a goose that walks: its z at time t */
  function walkAt(sc, t) {
    var w = sc.walk, i = 0;
    while (i < w.length - 2 && t > w[i + 1][0]) i++;
    return lerp(w[i][1], w[i + 1][1], ease((t - w[i][0]) / (w[i + 1][0] - w[i][0])));
  }
  /* who receives in a serve moment that does not place one itself: diagonally across (every server here serves from x < 0),
     and wide of where the shuttle comes down */
  var RECEIVER = [1.5, 3.4];
  var api = { SCENES: SCENES, RECEIVER: RECEIVER, LOOP: 3.7, LEAD: LEAD, TAP: TAP, WAIT: WAIT, sceneAt: sceneAt, mateAt: at, walkAt: walkAt, leadAt: leadAt, foeAt: foeAt, stroke: stroke, release: release, iServe: iServe };
  root.PLAYSCENES = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
