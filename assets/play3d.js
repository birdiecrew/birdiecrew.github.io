/* Goose Rally drawing: a small WebGL engine and the things on the court. No libraries, no image files.
   World in metres: y is up, the net is at z = 0, the player's half is z > 0, the goose's half z < 0. */
(function () {
  var G = {};

  /* ---- vectors and matrices (column major, as WebGL wants) ---- */
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function norm(a) { var l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function mul(a, b) {
    var o = new Float32Array(16);
    for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++)
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
  }
  /* place, turn (y, then x, then z) and size */
  function M(x, y, z, sx, sy, sz, ry, rx, rz) {
    var cy = Math.cos(ry || 0), syy = Math.sin(ry || 0), cx = Math.cos(rx || 0), sxx = Math.sin(rx || 0), cz = Math.cos(rz || 0), szz = Math.sin(rz || 0);
    var r00 = cy * cz + syy * sxx * szz, r01 = -cy * szz + syy * sxx * cz, r02 = syy * cx;
    var r10 = cx * szz, r11 = cx * cz, r12 = -sxx;
    var r20 = -syy * cz + cy * sxx * szz, r21 = syy * szz + cy * sxx * cz, r22 = cy * cx;
    return new Float32Array([r00 * sx, r10 * sx, r20 * sx, 0, r01 * sy, r11 * sy, r21 * sy, 0, r02 * sz, r12 * sz, r22 * sz, 0, x, y, z, 1]);
  }
  /* a unit shape along y, stretched from point a to point b */
  function between(a, b, r, r2) {
    var d = sub(b, a), len = Math.hypot(d[0], d[1], d[2]) || 0.001, up = norm(d);
    var side = norm(cross(up, Math.abs(up[2]) > 0.95 ? [1, 0, 0] : [0, 0, 1])), fwd = cross(side, up);
    var w = r, t = r2 === undefined ? r : r2;
    return new Float32Array([side[0] * w, side[1] * w, side[2] * w, 0, up[0] * len, up[1] * len, up[2] * len, 0, fwd[0] * t, fwd[1] * t, fwd[2] * t, 0,
      (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, 1]);
  }
  G.M = M;
  G.between = between;

  /* ---- shapes: interleaved position, normal, uv ---- */
  function build(rows, cols, at) {
    var v = [], idx = [];
    for (var i = 0; i <= rows; i++) for (var j = 0; j <= cols; j++) v.push.apply(v, at(i / rows, j / cols));
    for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) {
      var a = r * (cols + 1) + c, b = a + cols + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
    return { v: v, idx: idx };
  }
  function sphere() {
    return build(12, 18, function (u, w) {
      var p = u * Math.PI, t = w * Math.PI * 2, x = Math.sin(p) * Math.cos(t), y = Math.cos(p), z = Math.sin(p) * Math.sin(t);
      return [x, y, z, x, y, z, w, u];
    });
  }
  /* radius 1 at the bottom and `top` at the top, height 1, open ends */
  function tube(top) {
    return build(1, 16, function (u, w) {
      var t = w * Math.PI * 2, r = u ? top : 1, x = Math.cos(t), z = Math.sin(t), n = norm([x, 1 - top, z]);
      return [x * r, u - 0.5, z * r, n[0], n[1], n[2], w, u];
    });
  }
  function disc() {
    return build(1, 24, function (u, w) { var t = w * Math.PI * 2; return [Math.cos(t) * u, 0, -Math.sin(t) * u, 0, 1, 0, u, w]; });
  }
  function ring(thick) {
    return build(24, 8, function (u, w) {
      var a = u * Math.PI * 2, b = w * Math.PI * 2, r = 1 + thick * Math.cos(b);
      return [r * Math.cos(a), r * Math.sin(a), thick * Math.sin(b), Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b), u, w];
    });
  }
  function plane() { return build(1, 1, function (u, w) { return [w - 0.5, 0, u - 0.5, 0, 1, 0, w, u]; }); }
  function wall() { return build(1, 1, function (u, w) { return [w - 0.5, 0.5 - u, 0, 0, 0, 1, w, u]; }); }
  function box() {
    var v = [], idx = [];
    [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]].forEach(function (n, f) {
      var a = n[1] ? [1, 0, 0] : [0, 1, 0], b = cross(n, a);
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (k) {
        v.push((n[0] + a[0] * k[0] + b[0] * k[1]) / 2, (n[1] + a[1] * k[0] + b[1] * k[1]) / 2, (n[2] + a[2] * k[0] + b[2] * k[1]) / 2, n[0], n[1], n[2], 0, 0);
      });
      var o = f * 4;
      idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
    });
    return { v: v, idx: idx };
  }

  var VS = 'attribute vec3 p;attribute vec3 n;attribute vec2 t;uniform mat4 vp,m;uniform mat3 nm;varying vec3 N,W;varying vec2 T;' +
    'void main(){vec4 w=m*vec4(p,1.);W=w.xyz;N=nm*n;T=t;gl_Position=vp*w;}';
  var FS = 'precision mediump float;varying vec3 N,W;varying vec2 T;uniform vec3 col,eye;uniform float alpha,flatly,useTex;uniform sampler2D tex;' +
    'void main(){vec4 c=vec4(col,alpha);if(useTex>.5){c=texture2D(tex,T)*vec4(col,alpha);if(c.a<.04)discard;}' +
    'if(flatly<.5){vec3 n=normalize(N),v=normalize(eye-W);if(dot(n,v)<0.)n=-n;float d=dot(n,normalize(vec3(.45,.9,.5)));' +
    'float l=.52+.3*smoothstep(-.1,.25,d)+.22*smoothstep(.5,.8,d);float rim=pow(1.-max(dot(n,v),0.),3.);c.rgb=c.rgb*l+rim*.16;}' +
    'gl_FragColor=c;}';

  G.init = function (canvas) {
    var gl = canvas.getContext('webgl', { antialias: true, alpha: false }) || canvas.getContext('experimental-webgl');
    if (!gl) return null;
    function shader(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }
    var prog = gl.createProgram();
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    gl.useProgram(prog);
    var U = {};
    ['vp', 'm', 'nm', 'col', 'eye', 'alpha', 'flatly', 'useTex', 'tex'].forEach(function (k) { U[k] = gl.getUniformLocation(prog, k); });
    var A = ['p', 'n', 't'].map(function (k) { var l = gl.getAttribLocation(prog, k); gl.enableVertexAttribArray(l); return l; });

    function mesh(s) {
      var m = { v: gl.createBuffer(), i: gl.createBuffer(), count: s.idx.length };
      gl.bindBuffer(gl.ARRAY_BUFFER, m.v); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(s.v), gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(s.idx), gl.STATIC_DRAW);
      return m;
    }
    var R = { gl: gl, meshes: { sphere: mesh(sphere()), tube: mesh(tube(1)), cone: mesh(tube(0)), flare: mesh(tube(2.2)), disc: mesh(disc()),
      ring: mesh(ring(0.09)), plane: mesh(plane()), wall: mesh(wall()), box: mesh(box()) } };

    /* a picture painted with the 2d canvas, sizes must be powers of two */
    R.texture = function (w, h, paint) {
      var c = document.createElement('canvas'); c.width = w; c.height = h;
      paint(c.getContext('2d'), w, h);
      var t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    };

    var solid = [], clear = [];
    /* queue one shape; see-through ones are drawn last */
    R.draw = function (shape, matrix, color, o) {
      o = o || {};
      (o.alpha !== undefined || o.see ? clear : solid).push([shape, matrix, color, o]);
    };
    function paint(item) {
      var m = R.meshes[item[0]], x = item[1], o = item[3], c = item[2];
      gl.bindBuffer(gl.ARRAY_BUFFER, m.v);
      gl.vertexAttribPointer(A[0], 3, gl.FLOAT, false, 32, 0);
      gl.vertexAttribPointer(A[1], 3, gl.FLOAT, false, 32, 12);
      gl.vertexAttribPointer(A[2], 2, gl.FLOAT, false, 32, 24);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.i);
      var a = [x[0], x[1], x[2]], b = [x[4], x[5], x[6]], d = [x[8], x[9], x[10]];
      var n1 = cross(b, d), n2 = cross(d, a), n3 = cross(a, b);
      gl.uniformMatrix4fv(U.m, false, x);
      gl.uniformMatrix3fv(U.nm, false, [n1[0], n1[1], n1[2], n2[0], n2[1], n2[2], n3[0], n3[1], n3[2]]);
      gl.uniform3f(U.col, c[0], c[1], c[2]);
      gl.uniform1f(U.alpha, o.alpha === undefined ? 1 : o.alpha);
      gl.uniform1f(U.flatly, o.flat ? 1 : 0);
      gl.uniform1f(U.useTex, o.tex ? 1 : 0);
      if (o.tex) gl.bindTexture(gl.TEXTURE_2D, o.tex);
      gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0);
    }
    var vp = null, size = [1, 1];
    /* cam: {p: eye, t: target}; lift moves the picture up so the card does not cover the court */
    R.render = function (cam, lift, sky) {
      var dpr = Math.min(2, window.devicePixelRatio || 1), w = Math.max(1, Math.round(canvas.clientWidth * dpr)), h = Math.max(1, Math.round(canvas.clientHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      size = [canvas.clientWidth, canvas.clientHeight];
      var aspect = w / h, fov = Math.max(0.72, 2 * Math.atan(0.34 / aspect)), f = 1 / Math.tan(fov / 2), near = 0.1, far = 80;
      var proj = new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, -(lift || 0), (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0]);
      var z = norm(sub(cam.p, cam.t)), x = norm(cross([0, 1, 0], z)), y = cross(z, x), e = cam.p;
      var view = new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0,
        -(x[0] * e[0] + x[1] * e[1] + x[2] * e[2]), -(y[0] * e[0] + y[1] * e[1] + y[2] * e[2]), -(z[0] * e[0] + z[1] * e[1] + z[2] * e[2]), 1]);
      vp = mul(proj, view);
      gl.viewport(0, 0, w, h);
      gl.clearColor(sky[0], sky[1], sky[2], 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.uniformMatrix4fv(U.vp, false, vp);
      gl.uniform3f(U.eye, e[0], e[1], e[2]);
      gl.disable(gl.BLEND); gl.depthMask(true);
      solid.forEach(paint);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      clear.forEach(paint);
      gl.depthMask(true);
      solid = []; clear = [];
    };
    /* where a point of the world shows on the screen, in css pixels */
    R.project = function (p) {
      if (!vp) return [0, 0];
      var w = vp[3] * p[0] + vp[7] * p[1] + vp[11] * p[2] + vp[15] || 1;
      return [((vp[0] * p[0] + vp[4] * p[1] + vp[8] * p[2] + vp[12]) / w + 1) / 2 * size[0],
        (1 - (vp[1] * p[0] + vp[5] * p[1] + vp[9] * p[2] + vp[13]) / w) / 2 * size[1]];
    };
    return R;
  };

  /* ---- the things on the court ---- */
  function hex(s) { return [parseInt(s.slice(1, 3), 16) / 255, parseInt(s.slice(3, 5), 16) / 255, parseInt(s.slice(5, 7), 16) / 255]; }
  var C = { white: hex('#fdfbf4'), cream: hex('#f1ead8'), orange: hex('#ff9f1c'), dorange: hex('#e07a0a'), black: hex('#1d1d22'), red: hex('#e5484d'),
    skin: hex('#f2bd91'), hair: hex('#3a2a24'), shirt: hex('#2f6fed'), shorts: hex('#20305c'), shoe: hex('#f7f7f7'), mat: hex('#1f8a63'), mat2: hex('#177452'),
    line: hex('#ffffff'), steel: hex('#cfd6e4'), yellow: hex('#ffd23f'), frame: hex('#ffcc00'), grip: hex('#2b2b30'), wall: hex('#232a44'), stand: hex('#343e63') };
  G.colors = C;
  G.hex = hex;

  G.scenery = function (R) {
    var tex = {};
    tex.floor = R.texture(256, 256, function (g, w, h) {
      for (var i = 0; i < 16; i++) { g.fillStyle = ['#c68f55', '#bd864d', '#cf9a5f', '#b98048'][(i * 7) % 4]; g.fillRect(i * w / 16, 0, w / 16, h);
        g.fillStyle = 'rgba(60,30,10,.35)'; g.fillRect(i * w / 16, (i * 53) % h, w / 16, 2); g.fillRect(i * w / 16, 0, 1, h); }
    });
    tex.banner = R.texture(1024, 128, function (g, w, h) {
      g.fillStyle = '#ffd23f'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#1d1d22'; g.font = '900 68px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('VM BADMINTON  ·  BIRDIE CREW', w / 2, h / 2 + 3, w - 40);
    });
    tex.net = R.texture(1024, 128, function (g, w, h) {
      g.strokeStyle = 'rgba(20,22,35,.85)'; g.lineWidth = 2;
      for (var x = 0; x <= w; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
      for (var y = 0; y <= h; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
      g.fillStyle = '#fff'; g.fillRect(0, 0, w, 14);
    });
    return tex;
  };

  /* the hall and the court. P is the card geometry, so the lines drawn are the lines judged */
  G.court = function (R, P, tex, t, cheer, netShake, netEnd) {
    R.draw('plane', M(0, -0.02, 0, 16, 1, 24), [1, 1, 1], { tex: tex.floor });
    R.draw('plane', M(0, -0.008, 0, 7.1, 1, 14.4), C.mat2);
    R.draw('plane', M(0, -0.004, 0, P.WIDTH, 1, P.DEPTH * 2), C.mat);
    var L = P.LINE, hw = P.WIDTH / 2, lay = function (x0, x1, z0, z1) { R.draw('plane', M((x0 + x1) / 2, 0.004, (z0 + z1) / 2, x1 - x0, 1, z1 - z0), C.line, { flat: 1 }); };
    [-hw, -hw + P.ALLEY, hw - P.ALLEY - L, hw - L].forEach(function (x) { lay(x, x + L, -P.DEPTH, P.DEPTH); });
    [-1, 1].forEach(function (s) {
      [P.SHORT, P.DOUBLES_LONG - L, P.DEPTH - L].forEach(function (y) { lay(-hw, hw, Math.min(s * y, s * (y + L)), Math.max(s * y, s * (y + L))); });
      lay(-L / 2, L / 2, Math.min(s * P.SHORT, s * P.DEPTH), Math.max(s * P.SHORT, s * P.DEPTH));
    });
    /* net and posts */
    var shake = netShake ? Math.sin(t * 38) * 0.05 * netShake : 0;
    /* netEnd cuts the net short, so a side view is not looking through it */
    var end = netEnd === undefined ? hw : netEnd;
    R.draw('wall', M((end - hw) / 2, 1.15, shake, end + hw, 0.76, 1), [1, 1, 1], { tex: tex.net, flat: 1, see: 1 });
    R.draw('box', M((end - hw) / 2, 1.525, shake, end + hw, 0.05, 0.02), C.white, { flat: 1 });
    [-hw - 0.04, netEnd === undefined ? hw + 0.04 : end].forEach(function (x) {
      var r = x === netEnd ? 0.025 : 0.045;
      R.draw('tube', M(x, 0.775, 0, r, 1.55, r), C.steel);
      R.draw('sphere', M(x, 1.56, 0, r * 1.6, r * 1.6, r * 1.6), C.red);
    });
    /* back wall, banner and the chicks in the stand */
    R.draw('wall', M(0, 2.2, -10.6, 18, 5.4, 1), C.wall);
    R.draw('wall', M(0, 2.75, -10.5, 7.6, 0.95, 1), [1, 1, 1], { tex: tex.banner, flat: 1 });
    R.draw('wall', M(-8.4, 2.2, 0, 22, 5.4, 1, Math.PI / 2), C.wall);
    R.draw('wall', M(-8.3, 2.3, -1.6, 7, 0.875, 1, Math.PI / 2), [1, 1, 1], { tex: tex.banner, flat: 1 });
    for (var row = 0; row < 2; row++) {
      var z = -8.3 - row * 0.9, y = 0.25 + row * 0.55;
      R.draw('box', M(0, y / 2, z, 8.4, y, 0.8), C.stand);
      for (var i = 0; i < 9; i++) {
        var x = (i - 4) * 0.82 + (row ? 0.4 : 0), hop = cheer > 0 ? Math.abs(Math.sin(t * 9 + i * 1.7 + row)) * 0.3 * Math.min(1, cheer) : Math.max(0, Math.sin(t * 1.6 + i * 2.3 + row * 4)) * 0.03;
        var body = [C.yellow, C.white, C.orange, C.yellow][(i + row * 3) % 4], by = y + 0.22 + hop;
        R.draw('sphere', M(x, by, z, 0.22, 0.24, 0.2), body);
        R.draw('sphere', M(x, by + 0.3, z + 0.03, 0.15, 0.15, 0.15), body);
        R.draw('cone', M(x, by + 0.28, z + 0.21, 0.05, 0.1, 0.05, 0, Math.PI / 2), C.dorange);
        R.draw('sphere', M(x - 0.06, by + 0.34, z + 0.16, 0.022, 0.022, 0.022), C.black);
        R.draw('sphere', M(x + 0.06, by + 0.34, z + 0.16, 0.022, 0.022, 0.022), C.black);
      }
    }
  };

  G.shadow = function (R, x, z, r, a) { R.draw('disc', M(x, 0.008, z, r, 1, r), [0, 0, 0], { flat: 1, alpha: a || 0.28 }); };

  function racket(R, hand, head, facing) {
    var d = norm(sub(head, hand)), neck = [head[0] - d[0] * 0.17, head[1] - d[1] * 0.17, head[2] - d[2] * 0.17];
    R.draw('tube', between(hand, neck, 0.022), C.grip);
    var up = d, fwd = norm(facing || [0, 0, 1]), side = norm(cross(up, fwd)), n = cross(side, up);
    var m = new Float32Array([side[0] * 0.14, side[1] * 0.14, side[2] * 0.14, 0, up[0] * 0.18, up[1] * 0.18, up[2] * 0.18, 0, n[0] * 0.14, n[1] * 0.14, n[2] * 0.14, 0, head[0], head[1], head[2], 1]);
    R.draw('ring', m, C.frame);
    R.draw('disc', mul(m, M(0, 0, 0, 1, 1, 1, 0, Math.PI / 2)), C.white, { flat: 1, alpha: 0.3 });
  }

  /* the goose, facing +z. o: x, z, hop, lean (fall), flap, hand, head (racket), mad */
  G.goose = function (R, o) {
    var x = o.x, z = o.z, h = o.hop || 0, lean = o.lean || 0;
    /* a point of the body, tipped over sideways about the feet */
    function at(px, py, pz) { var c = Math.cos(lean), s = Math.sin(lean); return [x + px * c - py * s, Math.max(0.1, px * s + py * c) + h, z + pz]; }
    function ball(p, sx, sy, sz, col, ry, rx) { R.draw('sphere', M(p[0], p[1], p[2], sx, sy, sz, ry || 0, rx || 0, lean), col); }
    G.shadow(R, x, z, 0.55 - Math.min(0.25, h * 0.3));
    [-0.17, 0.17].forEach(function (s) {
      R.draw('tube', between(at(s, 0.06, 0.02), at(s, 0.42, 0), 0.045), C.orange);
      var f = at(s, 0.04, 0.12);
      R.draw('box', M(f[0], f[1], f[2], 0.2, 0.06, 0.3, 0, 0, lean), C.orange);
    });
    ball(at(0, 0.68, -0.05), 0.42, 0.37, 0.52, C.white, 0, -0.12);
    R.draw('cone', between(at(0, 0.74, -0.45), at(0, 0.98, -0.82), 0.2, 0.09), C.cream);
    var headAt = at(0, 1.45 + (o.nod || 0), 0.45);
    R.draw('tube', between(at(0, 0.82, 0.28), headAt, 0.11), C.white);
    ball(headAt, 0.2, 0.2, 0.21, C.white);
    R.draw('ring', M(headAt[0], headAt[1] + 0.07, headAt[2], 0.19, 0.19, 0.3, 0, Math.PI / 2 - 0.12, lean), C.red);
    R.draw('cone', between([headAt[0], headAt[1] - 0.02, headAt[2] + 0.16], [headAt[0], headAt[1] - 0.08, headAt[2] + 0.48], 0.11, 0.07), C.orange);
    if (o.honk) R.draw('cone', between([headAt[0], headAt[1] - 0.09, headAt[2] + 0.14], [headAt[0], headAt[1] - 0.25, headAt[2] + 0.38], 0.08, 0.05), C.dorange);
    [-1, 1].forEach(function (s) {
      var e = [headAt[0] + s * 0.09, headAt[1] + 0.03, headAt[2] + 0.17];
      R.draw('sphere', M(e[0], e[1], e[2], 0.055, 0.06, 0.04), C.white, { flat: 1 });
      R.draw('sphere', M(e[0] - s * 0.012, e[1] - 0.008, e[2] + 0.033, 0.027, 0.03, 0.018), C.black, { flat: 1 });
      R.draw('box', M(e[0], e[1] + 0.07, e[2] + 0.03, 0.11, 0.025, 0.03, 0, 0, s * (o.mad === false ? -0.15 : 0.42) + lean), C.black);
    });
    /* left wing flaps, right wing holds the racket */
    var flap = o.flap || 0;
    var lw = at(-0.45 - flap * 0.12, 0.72 + flap * 0.22, -0.05);
    R.draw('sphere', M(lw[0], lw[1], lw[2], 0.1, 0.22, 0.38, 0, -0.25, -0.2 - flap * 1.1 + lean), C.cream);
    var hand = o.hand || at(0.6, 0.85, 0.2), head = o.head || at(0.82, 1.3, 0.3);
    R.draw('tube', between(at(0.34, 0.82, 0.05), hand, 0.1, 0.06), C.cream);
    racket(R, hand, head);
  };

  /* you, seen from behind, facing -z. swing 0..1 */
  G.player = function (R, o) {
    var x = o.x, z = o.z, y = o.hop || 0, s = o.swing || 0;
    G.shadow(R, x, z, 0.42);
    [-0.13, 0.13].forEach(function (k) {
      R.draw('tube', between([x + k * 1.3, y + 0.08, z], [x + k, y + 0.55, z], 0.07), C.skin);
      R.draw('sphere', M(x + k * 1.3, y + 0.07, z - 0.04, 0.1, 0.07, 0.15), C.shoe);
    });
    R.draw('sphere', M(x, y + 0.58, z, 0.23, 0.17, 0.18), C.shorts);
    R.draw('sphere', M(x, y + 0.86, z, 0.25, 0.32, 0.18), C.shirt);
    R.draw('sphere', M(x, y + 1.34, z, 0.23, 0.23, 0.23), C.skin);
    R.draw('sphere', M(x, y + 1.39, z + 0.03, 0.245, 0.215, 0.245), C.hair);
    R.draw('ring', M(x, y + 1.41, z + 0.03, 0.24, 0.24, 0.28, 0, Math.PI / 2), C.red);
    R.draw('tube', between([x - 0.2, y + 1.02, z], [x - 0.45, y + 0.8 + s * 0.3, z - 0.15], 0.055), C.shirt);
    var hand = [x + 0.4 - s * 0.25, y + 0.85 + s * 0.55, z - 0.1 - s * 0.35];
    R.draw('tube', between([x + 0.2, y + 1.02, z], hand, 0.06), C.shirt);
    racket(R, hand, [hand[0] + 0.25 - s * 0.45, hand[1] + 0.45 - s * 0.15, hand[2] - s * 0.5]);
  };

  /* a shuttle at p, cork first along dir */
  G.shuttle = function (R, p, dir, k) {
    var d = norm(dir), s = k || 1;
    var at = function (t) { return [p[0] - d[0] * t * s, p[1] - d[1] * t * s, p[2] - d[2] * t * s]; };
    R.draw('sphere', M(p[0], p[1], p[2], 0.075 * s, 0.075 * s, 0.075 * s), C.cream);
    R.draw('tube', between(at(0.03), at(0.075), 0.079 * s), C.red);
    R.draw('flare', between(at(0.07), at(0.25), 0.068 * s), C.white);
    R.draw('tube', between(at(0.165), at(0.18), 0.114 * s), C.red);
  };
  window.PLAY3D = G;
})();
