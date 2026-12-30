/* Cầu Khó Đỡ drawing: a small WebGL engine and the things on the court. No libraries, no image files.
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
  /* the same shape turned half way round the upright line through c = [x, z] */
  function aboutFace(m, c) {
    var o = new Float32Array(m);
    for (var i = 0; i < 4; i++) { o[i * 4] = -m[i * 4]; o[i * 4 + 2] = -m[i * 4 + 2]; }
    o[12] += 2 * c[0]; o[14] += 2 * c[1];
    return o;
  }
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
    return build(16, 24, function (u, w) {
      var p = u * Math.PI, t = w * Math.PI * 2, x = Math.sin(p) * Math.cos(t), y = Math.cos(p), z = Math.sin(p) * Math.sin(t);
      return [x, y, z, x, y, z, w, u];
    });
  }
  /* radius 1 at the bottom and `top` at the top, height 1, open ends */
  function tube(top) {
    return build(1, 20, function (u, w) {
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

  /* A shuttle's skirt is feathers, not a cup: sixteen round a cone, each a bare quill and then a vane with a round tip.
     In a unit shape from y = -0.5 (by the cork, radius 1) to 0.5 (the tail, radius 2.2). `rows` is [y, half width in feathers]. */
  function plumes(first, every, out, rows) {
    var v = [], idx = [], step = Math.PI * 2 / 16;
    for (var i = first; i < 16; i += every) {
      var base = v.length / 8;
      rows.forEach(function (row, j) {
        var r = (1 + 1.2 * (row[0] + 0.5)) * out;
        [-1, 1].forEach(function (side) {
          var t = (i + side * row[1]) * step, n = norm([Math.cos(t), -1.2, Math.sin(t)]);
          v.push(Math.cos(t) * r, row[0], Math.sin(t) * r, n[0], n[1], n[2], (side + 1) / 2, row[0] + 0.5);
        });
        if (j) { var a = base + (j - 1) * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
      });
    }
    return { v: v, idx: idx };
  }
  var VANE = [[-0.14, 0.08], [0.06, 0.4], [0.26, 0.57], [0.4, 0.55], [0.47, 0.4], [0.5, 0.16]], QUILL = [[-0.5, 0.11], [0.1, 0.07], [0.44, 0.04]];

  var HEAD = '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n';
  var VS = 'attribute vec3 p;attribute vec3 n;attribute vec2 t;uniform mat4 vp,m,lvp;uniform mat3 nm;uniform mediump float ink;varying vec3 N,W;varying vec2 T;varying vec4 S;' +
    'void main(){vec4 w=m*vec4(p,1.);N=nm*n;if(ink>0.)w.xyz+=normalize(N)*ink;W=w.xyz;T=t;S=lvp*w;gl_Position=vp*w;}';
  var FS = HEAD + 'varying vec3 N,W;varying vec2 T;varying vec4 S;uniform vec3 col,eye;uniform float alpha,flatly,useTex,receive,shadows;uniform mediump float ink;uniform sampler2D tex,sun;' +
    'float unpack(vec4 c){return dot(c,vec4(1.,1./255.,1./65025.,1./16581375.));}' +
    'float lit(vec2 o,vec3 q){return step(q.z-.0025,unpack(texture2D(sun,q.xy+o/1024.)));}' +
    'void main(){if(ink>0.){gl_FragColor=vec4(.2,.16,.28,1.);return;}' +
    'vec4 c=vec4(col,alpha);if(useTex>.5){c=texture2D(tex,T)*vec4(col,alpha);if(c.a<.02)discard;}' +
    'if(flatly<.5){vec3 n=normalize(N),v=normalize(eye-W),L=normalize(vec3(.45,.9,.5));if(dot(n,v)<0.)n=-n;float d=dot(n,L);' +
    'float l=.6+.43*smoothstep(-.6,.95,d);float rim=pow(1.-max(dot(n,v),0.),2.5);' +
    'vec3 sky=mix(vec3(.93,.9,1.04),vec3(1.05,1.01,.93),n.y*.5+.5);c.rgb=c.rgb*l*sky+rim*vec3(.11,.12,.19);' +
    'if(receive<.5)c.rgb+=pow(max(dot(n,normalize(L+v)),0.),28.)*.14;}' +
    'if(receive>.5){vec3 q=S.xyz/S.w*.5+.5;float s=1.;if(shadows>.5&&q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.)' +
    's=(lit(vec2(-1.,-.5),q)+lit(vec2(.5,-1.),q)+lit(vec2(1.,.5),q)+lit(vec2(-.5,1.),q))*.25;' +
    'c.rgb*=mix(vec3(.55,.57,.7),vec3(1.),s);c.rgb*=1.1-.52*smoothstep(3.5,13.,length(W.xz*vec2(1.25,.75)));}' +
    'gl_FragColor=c;}';
  var DVS = 'attribute vec3 p;uniform mat4 lvp,m;void main(){gl_Position=lvp*m*vec4(p,1.);}';
  var DFS = HEAD + 'void main(){vec4 e=fract(vec4(1.,255.,65025.,16581375.)*gl_FragCoord.z);e-=e.yzww*vec4(1./255.,1./255.,1./255.,0.);gl_FragColor=e;}';

  function view(e, t) {
    var z = norm(sub(e, t)), x = norm(cross([0, 1, 0], z)), y = cross(z, x);
    return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0,
      -(x[0] * e[0] + x[1] * e[1] + x[2] * e[2]), -(y[0] * e[0] + y[1] * e[1] + y[2] * e[2]), -(z[0] * e[0] + z[1] * e[1] + z[2] * e[2]), 1]);
  }
  /* the sun: a square looking down the light's direction over the court */
  var SUN = (function () {
    var half = 11, near = 1, far = 50, t = [0, 0, -2], l = norm([0.45, 0.9, 0.5]);
    var ortho = new Float32Array([1 / half, 0, 0, 0, 0, 1 / half, 0, 0, 0, 0, -2 / (far - near), 0, 0, 0, -(far + near) / (far - near), 1]);
    return mul(ortho, view([t[0] + l[0] * 22, t[1] + l[1] * 22, t[2] + l[2] * 22], t));
  })();

  G.init = function (canvas) {
    var gl = canvas.getContext('webgl', { antialias: true, alpha: false }) || canvas.getContext('experimental-webgl');
    if (!gl) return null;
    function shader(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }
    function program(vs, fs, uniforms) {
      var p = gl.createProgram();
      gl.attachShader(p, shader(gl.VERTEX_SHADER, vs));
      gl.attachShader(p, shader(gl.FRAGMENT_SHADER, fs));
      ['p', 'n', 't'].forEach(function (k, i) { gl.bindAttribLocation(p, i, k); });
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
      var U = {};
      uniforms.forEach(function (k) { U[k] = gl.getUniformLocation(p, k); });
      return { p: p, U: U };
    }
    var main = program(VS, FS, ['vp', 'm', 'lvp', 'nm', 'col', 'eye', 'alpha', 'flatly', 'useTex', 'tex', 'sun', 'ink', 'receive', 'shadows']);
    var depth = program(DVS, DFS, ['lvp', 'm']);
    if (!main || !depth) return null;
    var U = main.U;
    [0, 1, 2].forEach(function (i) { gl.enableVertexAttribArray(i); });

    function mesh(s, clockwise) {
      var m = { v: gl.createBuffer(), i: gl.createBuffer(), count: s.idx.length, cw: clockwise };
      gl.bindBuffer(gl.ARRAY_BUFFER, m.v); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(s.v), gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(s.idx), gl.STATIC_DRAW);
      return m;
    }
    var R = { gl: gl, ink: 0, shadows: true, meshes: { sphere: mesh(sphere(), true), tube: mesh(tube(1)), cone: mesh(tube(0)), flare: mesh(tube(2.2)), disc: mesh(disc()),
      ring: mesh(ring(0.09)), plane: mesh(plane()), wall: mesh(wall()), box: mesh(box()),
      vanes: mesh(plumes(0, 2, 1.035, VANE)), vanes2: mesh(plumes(1, 2, 1, VANE)), quills: mesh(plumes(0, 1, 1.05, QUILL)) } };

    /* a picture painted with the 2d canvas, sizes must be powers of two */
    R.texture = function (w, h, paint) {
      var c = document.createElement('canvas'); c.width = w; c.height = h;
      paint(c.getContext('2d'), w, h);
      var t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    };

    /* where the shadows are written down */
    var shade = gl.createTexture(), frame = gl.createFramebuffer(), keep = gl.createRenderbuffer();
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, shade);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1024, 1024, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(function (k) { gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); });
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(function (k) { gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); });
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, shade, 0);
    gl.bindRenderbuffer(gl.RENDERBUFFER, keep);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, 1024, 1024);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, keep);
    var canShade = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.activeTexture(gl.TEXTURE0);

    var solid = [], clear = [], parts = [], part = null;
    /* what is queued until the next R.part or R.end is one body: only its outer edge is outlined, so it has no seams.
       `where` is where it stands, so that far bodies are painted first */
    R.part = function (where) { part = { where: where, items: [], n: parts.length }; parts.push(part); };
    R.end = function () { part = null; };
    /* a smooth skin along a curve: points to pass through and the [side, other] radius at each. o.side says which way the first radius goes */
    var pool = [], used = 0, strips = {}, circles = {}, path = [], girth = [];      /* not `size`: that is the screen's, further down */
    function strip(rows, cols) {
      var key = rows + 'x' + cols;
      if (strips[key]) return strips[key];
      var idx = [];
      for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) { var a = r * (cols + 1) + c, b = a + cols + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
      var i = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
      return (strips[key] = { i: i, count: idx.length });
    }
    function circle(cols) {
      if (!circles[cols]) { circles[cols] = []; for (var c = 0; c <= cols; c++) circles[cols].push([Math.cos(c / cols * Math.PI * 2), Math.sin(c / cols * Math.PI * 2)]); }
      return circles[cols];
    }
    function spline(a, b, c, d, u) { return 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u); }
    /* this runs for every limb of every goose in every frame, so it makes no throwaway arrays per point */
    R.loft = function (points, radii, color, o) {
      o = o || {};
      var n = points.length, thick = 0, i, r, c;
      for (i = 0; i < n; i++) thick = Math.max(thick, radii[i][0], radii[i][1]);
      var cols = thick < 0.07 ? 8 : 14, steps = thick < 0.07 ? 3 : 5, rows = (n - 1) * steps, wide = cols + 1;
      for (r = 0; r <= rows; r++) {
        i = Math.min(n - 2, Math.floor(r / steps));
        var u = r / steps - i, p0 = points[i ? i - 1 : 0], p1 = points[i], p2 = points[i + 1], p3 = points[Math.min(n - 1, i + 2)];
        var at = path[r] || (path[r] = [0, 0, 0]), wh = girth[r] || (girth[r] = [0, 0]);
        for (c = 0; c < 3; c++) at[c] = spline(p0[c], p1[c], p2[c], p3[c], u);
        wh[0] = radii[i][0] + (radii[i + 1][0] - radii[i][0]) * u; wh[1] = radii[i][1] + (radii[i + 1][1] - radii[i][1]) * u;
      }
      var v = new Float32Array((rows + 1) * wide * 8), ring = circle(cols), hint = o.side || [1, 0, 0], sx = hint[0], sy = hint[1], sz = hint[2];
      var ends = [0, 0, 0, 0, 0, 0];
      for (r = 0; r <= rows; r++) {
        var a = path[r ? r - 1 : 0], b = path[r < rows ? r + 1 : rows], tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2];
        var l = Math.sqrt(tx * tx + ty * ty + tz * tz) || 1; tx /= l; ty /= l; tz /= l;
        var dot = sx * tx + sy * ty + sz * tz, fx = sx - tx * dot, fy = sy - ty * dot, fz = sz - tz * dot;          /* carried along, so it never twists */
        l = Math.sqrt(fx * fx + fy * fy + fz * fz);
        if (l < 0.05) { fx = ty; fy = -tx; fz = 0; l = Math.sqrt(fx * fx + fy * fy) || 1; }
        sx = fx / l; sy = fy / l; sz = fz / l;
        var ox = sy * tz - sz * ty, oy = sz * tx - sx * tz, oz = sx * ty - sy * tx;
        if (r === 0) { ends[0] = -tx; ends[1] = -ty; ends[2] = -tz; }
        if (r === rows) { ends[3] = tx; ends[4] = ty; ends[5] = tz; }
        for (c = 0; c <= cols; c++) {
          var x = ring[c][0] * girth[r][0], y = ring[c][1] * girth[r][1], k = (r * wide + c) * 8;
          v[k] = path[r][0] + sx * x + ox * y; v[k + 1] = path[r][1] + sy * x + oy * y; v[k + 2] = path[r][2] + sz * x + oz * y;
        }
      }
      for (r = 0; r <= rows; r++) for (c = 0; c <= cols; c++) {
        var here = (r * wide + c) * 8;
        if (r === 0 || r === rows) { var e = r ? 3 : 0; v[here + 3] = ends[e]; v[here + 4] = ends[e + 1]; v[here + 5] = ends[e + 2]; continue; }
        var up = here + wide * 8, down = here - wide * 8, on = (r * wide + (c + 1) % cols) * 8, back = (r * wide + (c + cols - 1) % cols) * 8;
        var ux = v[up] - v[down], uy = v[up + 1] - v[down + 1], uz = v[up + 2] - v[down + 2];
        var wx = v[on] - v[back], wy = v[on + 1] - v[back + 1], wz = v[on + 2] - v[back + 2];
        var nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx, len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
        v[here + 3] = nx / len; v[here + 4] = ny / len; v[here + 5] = nz / len;
      }
      if (used === pool.length) pool.push({ v: gl.createBuffer() });
      var m = pool[used++], st = strip(rows, cols);
      m.i = st.i; m.count = st.count;
      gl.bindBuffer(gl.ARRAY_BUFFER, m.v); gl.bufferData(gl.ARRAY_BUFFER, v, gl.DYNAMIC_DRAW);
      R.draw(m, M(0, 0, 0, 1, 1, 1), color, o);
    };
    /* an upright sheet across the court, `deep(x, y)` saying how far each point of it is pushed */
    R.sheet = function (width, y0, y1, deep, color, o) {
      var cols = 48, rows = 6, v = new Float32Array((rows + 1) * (cols + 1) * 8);
      for (var r = 0; r <= rows; r++) for (var c = 0; c <= cols; c++) {
        var x = (c / cols - 0.5) * width, y = y1 + (y0 - y1) * r / rows;
        v.set([x, y, deep(x, y), 0, 0, 1, c / cols, r / rows], (r * (cols + 1) + c) * 8);
      }
      if (used === pool.length) pool.push({ v: gl.createBuffer() });
      var m = pool[used++], st = strip(rows, cols);
      m.i = st.i; m.count = st.count;
      gl.bindBuffer(gl.ARRAY_BUFFER, m.v); gl.bufferData(gl.ARRAY_BUFFER, v, gl.DYNAMIC_DRAW);
      R.draw(m, M(0, 0, 0, 1, 1, 1), color, o);
    };
    function meshOf(shape) { return typeof shape === 'string' ? R.meshes[shape] : shape; }
    /* queue one shape; see-through ones are drawn last. R.ink outlines what is queued while it is set */
    R.draw = function (shape, matrix, color, o) {
      o = o || {};
      if (R.about) matrix = aboutFace(matrix, R.about);
      var see = o.alpha !== undefined || o.see || o.add;
      var list = see ? clear : part ? part.items : solid;
      list.push([shape, matrix, color, o, see || o.flat || o.tex || o.receive ? 0 : o.ink !== undefined ? o.ink : R.ink]);
    };
    function corners(m) {
      gl.bindBuffer(gl.ARRAY_BUFFER, m.v);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 32, 12);
      gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 32, 24);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.i);
    }
    function paint(item, ink) {
      var m = meshOf(item[0]), x = item[1], o = item[3], c = item[2];
      corners(m);
      var a = [x[0], x[1], x[2]], b = [x[4], x[5], x[6]], d = [x[8], x[9], x[10]];
      var n1 = cross(b, d), n2 = cross(d, a), n3 = cross(a, b);
      gl.uniformMatrix4fv(U.m, false, x);
      gl.uniformMatrix3fv(U.nm, false, [n1[0], n1[1], n1[2], n2[0], n2[1], n2[2], n3[0], n3[1], n3[2]]);
      gl.uniform3f(U.col, c[0], c[1], c[2]);
      gl.uniform1f(U.alpha, o.alpha === undefined ? 1 : o.alpha);
      gl.uniform1f(U.flatly, o.flat ? 1 : 0);
      gl.uniform1f(U.useTex, o.tex ? 1 : 0);
      gl.uniform1f(U.receive, o.receive ? 1 : 0);
      gl.uniform1f(U.ink, ink || 0);
      if (o.tex) gl.bindTexture(gl.TEXTURE_2D, o.tex);
      gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0);
    }
    var vp = null, size = [1, 1];
    /* cam: {p: eye, t: target}; lift moves the picture up, and aside moves it left, out from under the card */
    R.render = function (cam, lift, sky, aside, inset) {
      var dpr = Math.min(2, window.devicePixelRatio || 1), w = Math.max(1, Math.round(canvas.clientWidth * dpr)), h = Math.max(1, Math.round(canvas.clientHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      size = [canvas.clientWidth, canvas.clientHeight];
      var shading = R.shadows && canShade;
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(true);
      if (shading) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
        gl.viewport(0, 0, 1024, 1024);
        gl.clearColor(1, 1, 1, 1);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.useProgram(depth.p);
        gl.uniformMatrix4fv(depth.U.lvp, false, SUN);
        parts.reduce(function (all, q) { return all.concat(q.items); }, solid).forEach(function (item) {
          var o = item[3];
          if (o.receive || o.flat || o.tex || o.nocast) return;
          var m = meshOf(item[0]);
          corners(m);
          gl.uniformMatrix4fv(depth.U.m, false, item[1]);
          gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0);
        });
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      }
      var aspect = w / h, fov = Math.max(0.72, 2 * Math.atan(0.34 / aspect)), f = 1 / Math.tan(fov / 2), near = 0.1, far = 80;
      var proj = new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, aside || 0, -(lift || 0), (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0]);
      var e = cam.p;
      vp = mul(proj, view(e, cam.t));
      gl.viewport(0, 0, w, h);
      gl.clearColor(sky[0], sky[1], sky[2], 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      scene(vp, e, shading);
      /* a second, closer look painted into a box of the screen: {x, y, w, h in css pixels, cam, fov} */
      if (inset && inset.w > 0 && inset.h > 0) {
        var bx = Math.round(inset.x * dpr), bw = Math.round(inset.w * dpr), bh = Math.round(inset.h * dpr), by = h - Math.round(inset.y * dpr) - bh;
        var g = 1 / Math.tan(inset.fov / 2);
        var close = new Float32Array([g * bh / bw, 0, 0, 0, 0, g, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0]);
        gl.viewport(bx, by, bw, bh);
        gl.enable(gl.SCISSOR_TEST); gl.scissor(bx, by, bw, bh);
        gl.disable(gl.BLEND); gl.depthMask(true);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        scene(mul(close, view(inset.cam.p, inset.cam.t)), inset.cam.p, shading);
        gl.disable(gl.SCISSOR_TEST);
      }
      solid = []; clear = []; parts = []; part = null; used = 0;
    };
    function scene(through, eye, shading) {
      gl.useProgram(main.p);
      gl.uniformMatrix4fv(U.vp, false, through);
      gl.uniformMatrix4fv(U.lvp, false, SUN);
      gl.uniform3f(U.eye, eye[0], eye[1], eye[2]);
      gl.uniform1i(U.tex, 0); gl.uniform1i(U.sun, 1);
      gl.uniform1f(U.shadows, shading ? 1 : 0);
      /* outlines: the back of a slightly fatter copy peeks out around each shape */
      var outline = function (items, pick) {
        gl.enable(gl.CULL_FACE);
        items.forEach(function (item) {
          if (!item[4] || !pick(item[3])) return;
          gl.cullFace(meshOf(item[0]).cw ? gl.BACK : gl.FRONT);
          paint(item, item[4]);
        });
        gl.disable(gl.CULL_FACE);
      };
      solid.forEach(function (item) { paint(item); });
      outline(solid, function () { return true; });
      /* bodies, far to near: the outline goes down first without depth, so the body's own shapes cover every line inside it */
      var far = function (q) { return Math.hypot(q.where[0] - eye[0], q.where[1] - eye[1], q.where[2] - eye[2]); };
      parts.slice().sort(function (a, b) { return far(b) - far(a) || a.n - b.n; }).forEach(function (q) {
        gl.depthMask(false);
        outline(q.items, function (o) { return !o.edge; });
        gl.depthMask(true);
        q.items.forEach(function (item) { paint(item); });
        outline(q.items, function (o) { return o.edge; });
      });
      gl.enable(gl.BLEND); gl.depthMask(false);
      clear.forEach(function (item) { gl.blendFunc(gl.SRC_ALPHA, item[3].add ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA); paint(item); });
      gl.depthMask(true);
    }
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
    slate: hex('#c3cde0'), slate2: hex('#9eabc6'), blue: hex('#2f6fed'), mat: hex('#1f8a63'), mat2: hex('#177452'),
    pink: hex('#ff9aa8'), rose: hex('#ffd3e2'), rose2: hex('#f7bcd2'), bow: hex('#ff3d8b'), line: hex('#ffffff'), steel: hex('#cfd6e4'), yellow: hex('#ffd23f'), frame: hex('#ffcc00'), grip: hex('#2b2b30'), wall: hex('#232a44'), stand: hex('#343e63') };
  G.colors = C;
  G.hex = hex;

  G.scenery = function (R) {
    var tex = {};
    tex.floor = R.texture(512, 512, function (g, w, h) {
      var tones = ['#c98f52', '#bf8449', '#d29b5c', '#b97d44', '#c68a4e'];
      for (var i = 0; i < 20; i++) {
        var x = i * w / 20;
        g.fillStyle = tones[(i * 7) % 5]; g.fillRect(x, 0, w / 20, h);
        for (var k = 0; k < 7; k++) { g.fillStyle = 'rgba(80,40,10,.12)'; g.fillRect(x + 3 + (k * 11 + i * 5) % (w / 20 - 6), (i * 97 + k * 71) % h, 1.5, 40 + (k * 23) % 60); }
        g.fillStyle = 'rgba(55,26,8,.5)'; g.fillRect(x, (i * 131) % h, w / 20, 2); g.fillRect(x, 0, 1.5, h);
      }
    });
    tex.mat = R.texture(256, 512, function (g, w, h) {
      g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
      for (var i = 0; i < 2600; i++) { var v = 238 + (i * 37) % 17; g.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; g.fillRect((i * 83) % w, (i * 149 + i / 7) % h, 2, 2); }
    });
    tex.wall = R.texture(512, 256, function (g, w, h) {
      var sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#101530'); sky.addColorStop(1, '#2d3763'); g.fillStyle = sky; g.fillRect(0, 0, w, h);
      for (var i = 0; i < 8; i++) { g.fillStyle = 'rgba(255,255,255,.045)'; g.fillRect(i * w / 8 + 10, h * 0.16, w / 8 - 20, h * 0.5); }
      g.fillStyle = '#e5484d'; g.fillRect(0, h * 0.9, w, h * 0.035); g.fillStyle = '#ffd23f'; g.fillRect(0, h * 0.94, w, h * 0.02);
    });
    tex.banner = R.texture(1024, 128, function (g, w, h) {
      var gold = g.createLinearGradient(0, 0, 0, h); gold.addColorStop(0, '#ffe27a'); gold.addColorStop(1, '#ffbf1f'); g.fillStyle = gold; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#1d1d22'; g.lineWidth = 8; g.strokeRect(6, 6, w - 12, h - 12);
      g.fillStyle = '#1d1d22'; g.font = 'bold 60px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('VM BADMINTON  ·  BIRDIE CREW', w / 2, h / 2 + 3, w - 60);
    });
    tex.net = R.texture(1024, 128, function (g, w, h) {
      g.strokeStyle = 'rgba(20,22,35,.85)'; g.lineWidth = 2;
      for (var x = 0; x <= w; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
      for (var y = 0; y <= h; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    });
    tex.glow = R.texture(128, 128, function (g, w) {
      var r = g.createRadialGradient(w / 2, w / 2, 2, w / 2, w / 2, w / 2);
      r.addColorStop(0, 'rgba(255,250,225,1)'); r.addColorStop(0.18, 'rgba(255,236,170,.75)'); r.addColorStop(1, 'rgba(255,220,130,0)');
      g.fillStyle = r; g.fillRect(0, 0, w, w);
    });
    tex.strings = R.texture(128, 128, function (g, w) {
      g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 2, 0, 7); g.clip();
      g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 2;
      for (var i = 6; i < w; i += 12) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, w); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); }
    });
    tex.flag = R.texture(64, 64, function (g, w, h) {
      g.fillStyle = '#da251d'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffde00'; g.beginPath();
      for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 8 : 20; g.lineTo(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r); }
      g.fill();
    });
    return tex;
  };

  var WHITE = [1, 1, 1];
  /* the hall and the court. P is the card geometry, so the lines drawn are the lines judged */
  /* mood: { mat, edge, wall } colours for the goose's level, and party (0 to 1) for the disco lights */
  G.court = function (R, P, tex, t, cheer, netShake, mood, push) {
    var wallTint = mood.wall;
    R.draw('plane', M(0, -0.02, 0, 18, 1, 24), WHITE, { tex: tex.floor, receive: 1 });
    R.draw('plane', M(0, -0.008, 0, 7.1, 1, 14.4), mood.edge, { tex: tex.mat, receive: 1 });
    R.draw('plane', M(0, -0.004, 0, P.WIDTH, 1, P.DEPTH * 2), mood.mat, { tex: tex.mat, receive: 1 });
    var L = P.LINE, hw = P.WIDTH / 2, lay = function (x0, x1, z0, z1) { R.draw('plane', M((x0 + x1) / 2, 0.004, (z0 + z1) / 2, x1 - x0, 1, z1 - z0), C.line, { flat: 1, receive: 1 }); };
    [-hw, -hw + P.ALLEY, hw - P.ALLEY - L, hw - L].forEach(function (x) { lay(x, x + L, -P.DEPTH, P.DEPTH); });
    [-1, 1].forEach(function (s) {
      [P.SHORT, P.DOUBLES_LONG - L, P.DEPTH - L].forEach(function (y) { lay(-hw, hw, Math.min(s * y, s * (y + L)), Math.max(s * y, s * (y + L))); });
      lay(-L / 2, L / 2, Math.min(s * P.SHORT, s * P.DEPTH), Math.max(s * P.SHORT, s * P.DEPTH));
    });
    /* net and posts: always the whole width, from the side too */
    var shake = netShake ? Math.sin(t * 38) * 0.05 * netShake : 0;
    if (push) {
      /* a goose leans on the net: it bows with the goose, deepest at the cord, where the head is */
      var bowed = function (x, y) {
        var k = Math.max(0, Math.min(1, (Math.abs(x - push.x) - 0.3) / 1.1)), high = Math.max(0, Math.min(1, (y - 1.08) / 0.12));
        return shake + Math.max(0, push.z + 0.57 + 0.36 * high) * (1 - k * k * (3 - 2 * k));
      };
      R.sheet(P.WIDTH, 0.77, 1.53, bowed, WHITE, { tex: tex.net, flat: 1, see: 1 });
      var cord = [], thin = [];
      for (var n = 0; n <= 32; n++) { var cx = (n / 32 - 0.5) * P.WIDTH; cord.push([cx, 1.525, bowed(cx, 1.525)]); thin.push([0.0275, 0.0125]); }
      R.loft(cord, thin, C.white, { flat: 1, side: [0, 1, 0] });
    } else {
    R.draw('wall', M(0, 1.15, shake, P.WIDTH, 0.76, 1), WHITE, { tex: tex.net, flat: 1, see: 1 });
    R.draw('box', M(0, 1.525, shake, P.WIDTH, 0.055, 0.025), C.white, { flat: 1 });
    }
    [-hw - 0.04, hw + 0.04].forEach(function (x) {
      R.draw('tube', M(x, 0.775, 0, 0.045, 1.55, 0.045), C.steel);
      R.draw('sphere', M(x, 1.56, 0, 0.072, 0.072, 0.072), C.red, { ink: 0.01 });
      R.draw('box', M(x, 0.04, 0, 0.3, 0.08, 0.5), C.grip);
    });

    /* the walls, the banners, the bunting and the lamps */
    R.draw('wall', M(0, 3.1, -10.6, 20, 7.4, 1), wallTint, { tex: tex.wall, flat: 1 });
    R.draw('wall', M(-8.9, 3.1, 0, 24, 7.4, 1, Math.PI / 2), wallTint, { tex: tex.wall, flat: 1 });
    R.draw('wall', M(8.9, 3.1, 0, 24, 7.4, 1, -Math.PI / 2), wallTint, { tex: tex.wall, flat: 1 });
    /* on fire: coloured beams sweep the hall and cameras flash in the stand */
    if (mood.party) {
      var lamps = ['#ff3d8b', '#4cc9f0', '#ffd23f', '#7ae582'];
      [-5.4, -1.8, 1.8, 5.4].forEach(function (x, k) {
        var sweep = Math.sin(t * 2.4 + k * 1.9) * 2.6, tint = hex(lamps[(k + Math.floor(t * 3)) % 4]);
        R.draw('flare', between([x, 5.1, -10.2], [x * 0.5 + sweep, 0, -5 + Math.cos(t * 1.7 + k) * 2.5], 0.16), tint, { flat: 1, add: 1, alpha: 0.13 * mood.party });
      });
      for (var f = 0; f < 6; f++) if ((t * 7 + f * 3.7) % 5 < 0.35)
        R.draw('wall', M((f - 2.5) * 1.45 + Math.sin(f * 9) * 0.4, 0.9 + (f % 2) * 0.6, -7.8, 0.7, 0.7, 1), WHITE, { tex: tex.glow, flat: 1, add: 1, alpha: mood.party });
    }
    R.draw('wall', M(0, 2.85, -10.5, 7.6, 0.95, 1), WHITE, { tex: tex.banner, flat: 1 });
    R.draw('wall', M(-8.8, 2.4, -1.6, 7, 0.875, 1, Math.PI / 2), WHITE, { tex: tex.banner, flat: 1 });
    var pennant = [C.red, C.yellow, hex('#4cc9f0'), hex('#7ae582'), hex('#ff5d8f')];
    for (var i = -14; i <= 14; i++) {
      var sag = 0.42 * (1 - Math.pow((i % 7) / 3.5, 2)), sway = Math.sin(t * 1.7 + i) * 0.05;
      R.draw('cone', M(i * 0.34, 4.35 - Math.abs(sag), -10.35, 0.14, 0.3, 0.02, 0, Math.PI, sway), pennant[(i + 20) % 5], { flat: 1 });
    }
    [-5.4, -1.8, 1.8, 5.4].forEach(function (x, k) {
      R.draw('wall', M(x, 5.1, -10.3, 2.3, 2.3, 1), WHITE, { tex: tex.glow, flat: 1, add: 1, alpha: 0.85 + Math.sin(t * 2.2 + k) * 0.05 });
      R.draw('box', M(x, 5.1, -10.45, 0.55, 0.22, 0.1), C.white, { flat: 1 });
    });

    /* the chicks in the stand; some wave a flag */
    for (var row = 0; row < 2; row++) {
      var z = -8.3 - row * 0.9, y = 0.25 + row * 0.55;
      R.draw('box', M(0, y / 2, z, 8.4, y, 0.8), C.stand);
      R.draw('box', M(0, y - 0.015, z + 0.41, 8.4, 0.05, 0.02), C.yellow, { flat: 1 });
      for (var j = 0; j < 9; j++) {
        var x = (j - 4) * 0.82 + (row ? 0.4 : 0), hop = cheer > 0 ? Math.abs(Math.sin(t * 9 + j * 1.7 + row)) * 0.3 * Math.min(1, cheer) : Math.max(0, Math.sin(t * 1.6 + j * 2.3 + row * 4)) * 0.03;
        var body = [C.yellow, C.white, C.orange, C.yellow][(j + row * 3) % 4], by = y + 0.22 + hop;
        R.draw('sphere', M(x, by, z, 0.22, 0.24, 0.2), body, { ink: 0.014 });
        R.draw('sphere', M(x, by + 0.3, z + 0.03, 0.15, 0.15, 0.15), body, { ink: 0.014 });
        R.draw('cone', M(x, by + 0.28, z + 0.21, 0.05, 0.1, 0.05, 0, Math.PI / 2), C.dorange);
        R.draw('sphere', M(x - 0.06, by + 0.34, z + 0.16, 0.024, 0.026, 0.024), C.black);
        R.draw('sphere', M(x + 0.06, by + 0.34, z + 0.16, 0.024, 0.026, 0.024), C.black);
        if ((j + row * 2) % 4 === 1) {
          var wave = Math.sin(t * (cheer > 0 ? 11 : 2.5) + j) * (cheer > 0 ? 0.45 : 0.12), px = x + 0.24, top = by + 0.62;
          R.draw('tube', between([px, by, z + 0.1], [px + wave * 0.3, top, z + 0.1], 0.012), C.white);
          R.draw('wall', M(px + wave * 0.3 + 0.17, top - 0.1, z + 0.1, 0.32, 0.21, 1, 0, 0, wave * 0.25), WHITE, { tex: tex.flag, flat: 1 });
        }
      }
    }
  };

  /* a duckling on the court, walking towards +x (the same bird as in the stand) */
  G.chick = function (R, x, z, t, walking) {
    var step = walking ? Math.sin(t * 16) : 0, y = 0.3 + Math.abs(step) * 0.05;
    G.shadow(R, x, z, 0.24, 0.3);
    R.draw('sphere', M(x, y, z, 0.24, 0.23, 0.2), C.yellow, { ink: 0.014 });
    R.draw('sphere', M(x + 0.08, y + 0.3, z, 0.16, 0.16, 0.16), C.yellow, { ink: 0.014 });
    R.draw('cone', M(x + 0.27, y + 0.28, z, 0.055, 0.12, 0.055, Math.PI / 2, Math.PI / 2), C.dorange);
    [-1, 1].forEach(function (s) {
      R.draw('sphere', M(x + 0.19, y + 0.35, z + s * 0.09, 0.026, 0.028, 0.026), C.black);
      R.draw('sphere', M(x + s * step * 0.08, 0.035, z + s * 0.09, 0.09, 0.02, 0.055), C.orange);
    });
  };
  G.shadow = function (R, x, z, r, a) { R.draw('disc', M(x, 0.008, z, r, 1, r), [0, 0, 0], { flat: 1, alpha: a || 0.28 }); };

  function racket(R, tex, hand, head, facing) {
    var d = norm(sub(head, hand)), neck = [head[0] - d[0] * 0.17, head[1] - d[1] * 0.17, head[2] - d[2] * 0.17];
    R.draw('tube', between(hand, neck, 0.022), C.grip);
    R.draw('tube', between([hand[0] - d[0] * 0.07, hand[1] - d[1] * 0.07, hand[2] - d[2] * 0.07], [hand[0] + d[0] * 0.13, hand[1] + d[1] * 0.13, hand[2] + d[2] * 0.13], 0.034), C.red);
    var up = d, fwd = norm(facing || [0, 0, 1]), side = norm(cross(up, fwd)), n = cross(side, up);
    var m = new Float32Array([side[0] * 0.14, side[1] * 0.14, side[2] * 0.14, 0, up[0] * 0.18, up[1] * 0.18, up[2] * 0.18, 0, n[0] * 0.14, n[1] * 0.14, n[2] * 0.14, 0, head[0], head[1], head[2], 1]);
    R.draw('ring', m, C.frame);
    R.draw('wall', mul(m, M(0, 0, 0, 1.9, 1.9, 1)), WHITE, { tex: tex.strings, flat: 1, see: 1 });
  }
  /* feather fingers curled round something that runs along `along` */
  function grip(R, at, along, col) {
    var a = norm(cross(along, Math.abs(along[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), b = cross(along, a);
    [-0.04, 0.012, 0.064].forEach(function (k, i) {
      var c = [at[0] + along[0] * k, at[1] + along[1] * k, at[2] + along[2] * k], way = i % 2 ? b : a;
      var p = function (u, v) { return [c[0] + a[0] * u + b[0] * v, c[1] + a[1] * u + b[1] * v, c[2] + a[2] * u + b[2] * v]; };
      R.loft([p(-0.05, -0.02), p(-0.012, 0.052), p(0.048, 0.022), p(0.04, -0.035)], [[0.028, 0.028], [0.027, 0.027], [0.022, 0.022], [0.008, 0.008]], col, { side: way });
    });
  }
  /* what each goose did last frame, so that feet step when it moves */
  var walked = {};
  function steps(id, x, z) {
    var m = walked[id] || (walked[id] = { x: x, z: z, ph: 0, amp: 0 }), d = Math.hypot(x - m.x, z - m.z);
    if (d < 0.4) { m.ph += d * 7; m.amp += ((d > 0.003 ? 1 : 0) - m.amp) * 0.2; }
    else { m.amp = 0; m.t = undefined; }                                       /* a new card: it did not walk there */
    m.x = x; m.z = z;
    return m;
  }

  /* the goose, facing +z. o: x, z, hop, lean (fall), flap, hand, head (racket), hold (where the cork of a shuttle pinched in the other wing is, holdS its size, holdK 0 to 1),
     look (a point to watch), face (which way the strings look), wave (how far the hand is up, 0 to 1), mad, honk, id, t (time) */
  G.goose = function (R, tex, o) {
    var x = o.x, z = o.z, h = o.hop || 0, lean = o.lean || 0, t = o.t || 0, lady = o.lady;
    var rival = o.rival, coat = rival ? C.slate : lady ? C.rose : C.white, shade = rival ? C.slate2 : lady ? C.rose2 : C.cream;
    var band = rival ? C.blue : C.red, bow = rival ? C.blue : C.bow;
    /* away: facing the other way. Hand, racket and other points are given where they are on court, so turn them back first */
    var turn = function (p) { return o.away && p ? [2 * x - p[0], p[1], 2 * z - p[2]] : p; };
    var gait = steps(o.id || 0, x, z), roll = lean + Math.sin(gait.ph) * 0.06 * gait.amp;
    h += Math.abs(Math.sin(gait.ph)) * 0.035 * gait.amp;
    var hand = turn(o.hand), head = turn(o.head), look = turn(o.look);
    /* the body goes with the stroke: it leans and rises after the racket hand */
    var bend = hand ? [(hand[0] - x - 0.55) * 0.17, (hand[1] - h - 0.95) * 0.08, (hand[2] - z - 0.2) * 0.22] : [0, 0, 0];
    /* at the net a goose stays upright: leaning after its racket would put its head in the mesh */
    var toNet = o.away ? z : -z; if (toNet > 0 && Math.abs(x) < 3.4 && bend[2] > 0) bend[2] *= Math.max(0, Math.min(1, (toNet - 1.2) / 0.4));
    var breathe = 1 + Math.sin(t * 3) * 0.012;
    if (o.away) R.about = [x, z];
    /* a point of the body, tipped over sideways about the feet; w is how much it follows the stroke */
    function at(px, py, pz, w) {
      var c = Math.cos(roll), s = Math.sin(roll); w = w || 0;
      return [x + px * c - py * s + bend[0] * w, Math.max(0.1, px * s + py * c) + h + bend[1] * w, z + pz + bend[2] * w];
    }
    G.shadow(R, x, z, 0.45 - Math.min(0.2, h * 0.3), 0.18);
    R.ink = 0.013;
    R.part([x, 0.8, z]);
    /* legs and webbed feet */
    [-0.17, 0.17].forEach(function (s) {
      var lift = Math.max(0, Math.sin(gait.ph + (s > 0 ? Math.PI : 0))) * 0.1 * gait.amp;
      var foot = function (px, py, pz) { var p = at(px, py, pz); p[1] += lift; return p; };
      var cl = Math.cos(lean), sl = Math.sin(lean), flat = function (px, py, pz) { return lean ? foot(px, py, pz) : [x + px, py + h + lift, z + pz]; };
      R.loft([flat(s, 0.04, 0.02), flat(s * 0.96, 0.22, -0.035), at(s * 0.9, 0.46, 0)], [[0.036, 0.036], [0.04, 0.04], [0.085, 0.085]], C.orange);
      [-0.45, 0, 0.45].forEach(function (toe) {
        R.loft([flat(s, 0.04, -0.01), flat(s + Math.sin(toe) * 0.12, 0.03, Math.cos(toe) * 0.13), flat(s + Math.sin(toe) * 0.2, 0.022, Math.cos(toe) * 0.25)],
          [[0.05, 0.032], [0.045, 0.026], [0.028, 0.018]], C.orange);
      });
      R.draw('sphere', M(flat(s, 0.02, 0.1)[0], flat(s, 0.02, 0.1)[1], flat(s, 0.02, 0.1)[2], 0.09, 0.012, 0.11), C.dorange);
    });
    /* one skin from the tip of the tail to the chest, then one up the neck */
    R.loft([at(0, 0.94, -0.76), at(0, 0.8, -0.57), at(0, 0.69, -0.32), at(0, 0.66, -0.03), at(0, 0.685, 0.23, 0.15), at(0, 0.75, 0.42, 0.25), at(0, 0.8, 0.5, 0.25)],
      [[0.02, 0.012], [0.17 * breathe, 0.1], [0.36, 0.3 * breathe], [0.43, 0.37 * breathe], [0.37, 0.34 * breathe], [0.23, 0.24], [0.02, 0.02]], coat);
    /* a small fan of tail feathers, so that from behind it is a tail and not a button */
    [-1, 1].forEach(function (s) { R.loft([at(s * 0.07, 0.75, -0.52), at(s * 0.15, 0.85, -0.67), at(s * 0.23, 0.96, -0.77)], [[0.085, 0.045], [0.06, 0.028], [0.008, 0.008]], shade); });
    /* the head turns to watch */
    var base = at(0, 1.45 + (o.nod || 0), 0.45, 1), yaw = 0, pitch = 0;
    if (look) {
      var dx = look[0] - base[0], dy = look[1] - base[1], dz = look[2] - base[2];
      yaw = Math.max(-0.75, Math.min(0.75, Math.atan2(dx, Math.max(0.15, dz)) * 0.75));
      pitch = Math.max(-0.5, Math.min(0.32, -Math.atan2(dy, Math.hypot(dx, dz)) * 0.7));
    }
    /* it turns there, and does not jump there */
    var since = t - gait.t;
    if (since >= 0 && since < 0.2) { var ease = 1 - Math.exp(-since * 14); yaw = gait.yaw + (yaw - gait.yaw) * ease; pitch = gait.pitch + (pitch - gait.pitch) * ease; }
    gait.t = t; gait.yaw = yaw; gait.pitch = pitch;
    var hx = base[0] + Math.sin(yaw) * 0.05, hy = base[1] - pitch * 0.07, hz = base[2];
    var cp = Math.cos(pitch), sp = Math.sin(pitch), cw = Math.cos(yaw), sw = Math.sin(yaw);
    /* a point of the head, turned with it */
    function hp(px, py, pz) { var y1 = py * cp - pz * sp, z1 = py * sp + pz * cp; return [hx + px * cw + z1 * sw, hy + y1, hz - px * sw + z1 * cw]; }
    function ball(c, sx, sy, sz, col, opt, rz) { R.draw('sphere', M(c[0], c[1], c[2], sx, sy, sz, yaw, pitch, rz || 0), col, opt); }
    R.loft([at(0, 0.7, 0.24, 0.1), at(0, 0.95, 0.43, 0.35), at(0, 1.15, 0.46, 0.6), at(0, 1.31, 0.42, 0.85), [hx, hy - 0.02, hz - 0.02]],
      [[0.19, 0.19], [0.122, 0.122], [0.098, 0.098], [0.1, 0.1], [0.13, 0.13]], coat);
    ball([hx, hy, hz], 0.215, 0.205, 0.222, coat);
    /* a coach's whistle, on a cord round the neck */
    if (o.whistle) {
      [-1, 1].forEach(function (s) { R.loft([at(s * 0.105, 1.19, 0.47, 0.6), at(s * 0.1, 1.04, 0.57, 0.4), at(s * 0.02, 0.93, 0.68, 0.25)], [[0.017, 0.017], [0.017, 0.017], [0.017, 0.017]], C.black); });
      var w = at(0, 0.87, 0.71, 0.25);
      R.draw('sphere', M(w[0], w[1], w[2], 0.085, 0.085, 0.07), C.frame);
      R.draw('box', M(w[0] + 0.095, w[1] + 0.035, w[2], 0.13, 0.055, 0.06), C.frame);
    }
    /* a rounded bill, open when it honks */
    var gape = o.honk ? 1 : 0;
    R.loft([hp(0, -0.025, 0.13), hp(0, -0.045, 0.3), hp(0, -0.072 + gape * 0.04, 0.45), hp(0, -0.082 + gape * 0.05, 0.505)],
      [[0.125, 0.085], [0.088, 0.052], [0.056, 0.028], [0.01, 0.008]], C.orange);
    R.loft([hp(0, -0.075, 0.12), hp(0, -0.09 - gape * 0.07, 0.27), hp(0, -0.1 - gape * 0.15, 0.4), hp(0, -0.102 - gape * 0.17, 0.435)],
      [[0.09, 0.045], [0.066, 0.028], [0.042, 0.02], [0.008, 0.006]], C.dorange);
    if (o.honk) ball(hp(0, -0.105, 0.17), 0.06, 0.045, 0.06, C.red, { flat: 1 });
    if (lady) {
      /* a big bow */
      [-1, 1].forEach(function (s) { R.draw('cone', between(hp(s * 0.34, 0.3, -0.02), hp(0, 0.22, -0.02), 0.15, 0.07), bow); });
      ball(hp(0, 0.22, -0.02), 0.085, 0.085, 0.085, bow);
    } else {
      /* headband, with two ribbons flying */
      var bandAt = hp(0, 0.072, 0);
      R.draw('ring', M(bandAt[0], bandAt[1], bandAt[2], 0.2, 0.2, 0.3, yaw, Math.PI / 2 - 0.12 + pitch, lean), band);
      [-1, 1].forEach(function (s) {
        var f = Math.sin(t * 9 + s) * 0.05, g2 = Math.sin(t * 9 + s - 1.4) * 0.06;
        R.loft([hp(s * 0.03, 0.07, -0.19), hp(s * 0.08 + f * 0.5, 0.04 + f * 0.6, -0.31), hp(s * 0.13 + g2, -0.04 + g2, -0.47)],
          [[0.045, 0.012], [0.04, 0.009], [0.02, 0.005]], band);
      });
    }
    R.ink = 0;
    var blink = (t % 3.4) > 3.28;
    [-1, 1].forEach(function (s) {
      ball(hp(s * 0.03, -0.012, 0.315), 0.012, 0.008, 0.02, C.black, { flat: 1 });
      ball(hp(s * 0.166, -0.052, 0.11), 0.046, 0.032, 0.046, C.pink, { flat: 1 });
      var ex = s * 0.093, ey = 0.038, ez = 0.176;
      ball(hp(ex, ey, ez), 0.062, blink ? 0.011 : 0.07, 0.045, C.white, { ink: 0.007, edge: true });
      if (!blink) {
        ball(hp(ex - s * 0.012, ey - 0.008, ez + 0.036), 0.032, 0.038, 0.018, C.black, { flat: 1 });
        ball(hp(ex - s * 0.022, ey + 0.01, ez + 0.054), 0.011, 0.012, 0.006, C.white, { flat: 1 });
      }
      if (lady) [0, 1, 2].forEach(function (k) { R.draw('sphere', between(hp(ex + s * (0.012 + k * 0.018), ey + 0.056 - k * 0.012, ez + 0.036), hp(ex + s * (0.05 + k * 0.035), ey + 0.128 - k * 0.028, ez + 0.034), 0.009), C.black, { flat: 1 }); });
      else {
        var tip = (o.mad === false ? -0.15 : 0.34) * 0.065;
        R.loft([hp(ex - s * 0.068, ey + 0.085 - tip, ez + 0.03), hp(ex, ey + 0.092, ez + 0.047), hp(ex + s * 0.068, ey + 0.085 + tip, ez + 0.022)],
          [[0.012, 0.012], [0.019, 0.017], [0.008, 0.008]], C.black, { flat: 1 });
      }
    });
    R.ink = 0.013;
    if (o.cape) R.draw('cone', between(at(0, 0.3 + Math.sin(t * 7) * 0.06, -0.85), at(0, 1.08, 0.08), 0.5, 0.07), C.red);
    if (o.crown) {
      var gold = C.frame, mid = hp(0, 0.23, -0.03);
      R.draw('tube', M(mid[0], mid[1], mid[2], 0.12, 0.08, 0.12), gold);
      [0, 1, 2, 3, 4].forEach(function (k) { var a = k * Math.PI * 0.4 + 0.3, c = hp(Math.cos(a) * 0.095, 0.32, -0.03 + Math.sin(a) * 0.095); R.draw('cone', M(c[0], c[1], c[2], 0.04, 0.11, 0.04), gold); });
      ball(hp(0, 0.24, 0.09), 0.03, 0.03, 0.02, C.red, { flat: 1 });
    }
    if (o.shades) {
      [-1, 1].forEach(function (s) {
        var l = hp(s * 0.095, 0.035, 0.236), g3 = hp(s * 0.11, 0.055, 0.252);
        R.draw('box', M(l[0], l[1], l[2], 0.15, 0.085, 0.025, yaw + s * 0.25, pitch), C.black, { flat: 1 });
        R.draw('box', M(g3[0], g3[1], g3[2], 0.05, 0.014, 0.008, yaw + s * 0.25, pitch, -0.4), C.white, { flat: 1 });
      });
      var br = hp(0, 0.06, 0.249);
      R.draw('box', M(br[0], br[1], br[2], 0.07, 0.018, 0.015, yaw, pitch), C.black, { flat: 1 });
    }
    /* wings: smooth and bending, one shape with the body: outlined together, so no line shows where a wing grows out */
    var flap = o.flap || 0, hold = o.hold ? turn(o.hold) : null, holdK = hold ? (o.holdK === undefined ? 1 : o.holdK) : 0;
    var join = function (a, b, k) { return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; };
    /* a wing that reaches from the shoulder to a point, with the elbow out and low */
    var reach = function (shoulder, to, out, ahead, lift) {
      var elbow = join(shoulder, to, 0.52); elbow[0] += out * (0.13 + (lift || 0)); elbow[1] += (lift || 0) - 0.11; elbow[2] += ahead === undefined ? -0.05 : ahead;
      var root = join(shoulder, at(0, 0.72, 0.05), 0.55);       /* it starts inside the body: there is no end to see */
      R.loft([root, shoulder, elbow, join(elbow, to, 0.72), to], [[0.02, 0.02], [0.14, 0.17], [0.09, 0.11], [0.06, 0.068], [0.038, 0.042]], coat, { side: [0, 0, 1] });
    };
    /* the racket wing */
    var rest = at(0.62, 0.85, 0.2);
    hand = hand || [rest[0], rest[1] + Math.sin(t * 3) * 0.012, rest[2]];
    head = head || at(0.84, 1.32, 0.32);
    reach(at(0.28, 0.86, 0.12, 0.2), hand, 1, undefined, o.elbow);   /* elbow: raised and out, as for a backhand */
    if (o.wave > 0.02) {
      R.part([x, 0.8, z]);                                            /* the raised wing has to be seen against the head */
      /* "not ready": the wing is raised clear of the head, broad and open, its feathers spread like a hand. o.wave is how far up, 0 to 1 */
      var up = o.wave, sway = Math.sin(t * 5) * 0.045 * up;
      var lift = function (dx, dy, dz, px, py, pz) { return at(dx + (px - dx) * up, dy + (py - dy) * up, dz + (pz - dz) * up); };
      var elbow = lift(-0.45, 0.8, -0.05, -0.72, 1.12, 0.08), wrist = lift(-0.45, 0.76, -0.25, -0.86 + sway * 0.5, 1.47, 0.1);
      var px = -0.87 + sway, palm = lift(-0.43, 0.76, -0.4, px, 1.7, 0.1), heel = lift(-0.42, 0.76, -0.46, px, 1.84, 0.1);
      /* every loft here starts and ends in a point, tucked inside what it grows from: an open end shows as a pale band, like a cuff */
      R.loft([at(-0.08, 0.82, 0.08), at(-0.3, 0.87, 0.08), elbow, wrist, palm, heel], [[0.01, 0.01], [0.16, 0.15], [0.15, 0.1], [0.11, 0.075], [0.19, 0.075], [0.02, 0.02]], coat, { side: [1, 0, 0] });
      /* four long feathers and a thumb, fanned: each starts on the side of the palm it points to, so none cross */
      [[-0.72, 0.45, -0.12], [-0.24, 0.53, -0.045], [0.24, 0.52, 0.045], [0.72, 0.43, 0.12], [1.5, 0.32, 0.13]].forEach(function (f, i) {
        var thumb = i === 4, sx = Math.sin(f[0]), sy = Math.cos(f[0]), y0 = thumb ? 1.65 : 1.76;
        var on = function (far) { return lift(-0.43, 0.76, -0.46, px + f[2] + sx * f[1] * far, y0 + sy * f[1] * far, 0.1); };
        R.loft([on(-0.22), on(0.12), on(0.6), on(1)], [[0.008, 0.008], [0.07, 0.048], [0.055, 0.038], [0.028, 0.022]], coat, { side: [1, 0, 0] });
      });
    } else if (holdK > 0.05) {
      /* finger tips over the rim of the feathers, two of them reaching round to the far side, so it is seen to be held */
      var size = o.holdS || 1.15, rim = 0.15 * size, top = [hold[0], hold[1] + 0.25 * size, hold[2]];
      var shoulder = at(-0.24, 0.86, 0.3, 0.2), side = norm([shoulder[0] - top[0], 0, shoulder[2] - top[2] + 0.001]);
      var wrist = [top[0] + side[0] * (rim + 0.06), top[1] + 0.05, top[2] + side[2] * (rim + 0.06)];
      var now = join(at(-0.4, 0.74, -0.2), wrist, holdK), off = [now[0] - wrist[0], now[1] - wrist[1], now[2] - wrist[2]];
      reach(shoulder, now, -1, 0.2);
      [-2.3, -0.85, 0.85, 2.3].forEach(function (a) {
        var dx = side[0] * Math.cos(a) - side[2] * Math.sin(a), dz = side[0] * Math.sin(a) + side[2] * Math.cos(a);
        var p = function (far, up) { return [top[0] + off[0] + dx * far, top[1] + off[1] + up, top[2] + off[2] + dz * far]; };
        R.loft([now, p(rim * 1.08, 0.055), p(rim * 1.02, -0.05)], [[0.042, 0.042], [0.032, 0.032], [0.018, 0.018]], coat, { side: [0, 1, 0] });
      });
    } else {
      /* folded along the body, or beating */
      var wing = function (px, py, pz, far) { return at(px - flap * 0.5 * far, py + flap * 0.36 * far, pz + flap * 0.24 * far); };
      R.loft([wing(-0.28, 0.87, 0.22, 0), wing(-0.43, 0.81, 0.04, 0.35), wing(-0.45, 0.75, -0.24, 0.65), wing(-0.37, 0.76, -0.47, 0.85), wing(-0.27, 0.86, -0.66, 1)],
        [[0.03, 0.04], [0.085, 0.18], [0.07, 0.14 + flap * 0.04], [0.045, 0.075 + flap * 0.05], [0.008 + flap * 0.016, 0.008 + flap * 0.03]], coat);
      [0, 1].forEach(function (k) {
        R.loft([wing(-0.45, 0.72 - k * 0.07, -0.16, 0.6), wing(-0.42, 0.7 - k * 0.075, -0.42 - k * 0.03, 0.85), wing(-0.32, 0.72 - k * 0.07, -0.6 - k * 0.03, 1)],
          [[0.04, 0.045], [0.03, 0.034], [0.006, 0.006]], k ? coat : shade);
      });
    }
    R.part([x, 0.8, z]);
    racket(R, tex, hand, head, o.face && turn([x + o.face[0], o.face[1], z + o.face[2]]).map(function (v, i) { return v - [x, 0, z][i]; }));
    grip(R, hand, norm(sub(head, hand)), coat);
    R.end();
    R.ink = 0;
    R.about = null;
  };

  /* The rings a shuttle is made of, [how far behind the cork, radius]: none of them may go under the floor. */
  var SKIRT = [[0.06, 0.07], [0.27, 0.152]], CORK = 0.075;
  /* Where a shuttle at p, cork first along dir, really is: never partly under the floor, and tipped over on its side
     as it comes down. part is 'cork' or 'skirt' for one that has come apart; p is then where the cork would be. */
  G.settle = function (p, dir, k, part) {
    var s = k || 1, d = norm(dir), rings = part === 'cork' ? [] : SKIRT;
    var flat = part === 'cork' ? 0 : -(SKIRT[1][1] - SKIRT[0][1]) / (SKIRT[1][0] - SKIRT[0][0]);
    var low = (part === 'skirt' ? SKIRT[0][1] + flat * SKIRT[0][0] : CORK) * s;
    var y = Math.max(low, p[1]), h = Math.hypot(d[0], d[2]), hx = h > 0.05 ? d[0] / h : 0.6, hz = h > 0.05 ? d[2] / h : 0.8;
    var aim = function (dy) { var c = Math.sqrt(Math.max(0, 1 - dy * dy)); return [hx * c, dy, hz * c]; };
    if (part !== 'cork') {
      var down = Math.max(0, Math.min(1, 1 - (y - low) / (0.1 * s)));      /* the last little way, it tips over */
      if (down > 0) d = norm([d[0] + (aim(flat)[0] - d[0]) * down, d[1] + (flat - d[1]) * down, d[2] + (aim(flat)[2] - d[2]) * down]);
    }
    var clear = function (dy) { return rings.every(function (r) { return y - dy * r[0] * s - r[1] * s * Math.sqrt(Math.max(0, 1 - dy * dy)) >= -0.002; }); };
    if (!clear(d[1])) {
      var good = -1, bad = d[1];                                            /* tail higher until it is clear */
      for (var i = 0; i < 12; i++) { var mid = (good + bad) / 2; if (clear(mid)) good = mid; else bad = mid; }
      d = aim(good);
    }
    return { p: [p[0], y, p[2]], d: d };
  };
  /* a shuttle at p, cork first along dir */
  G.shuttle = function (R, p, dir, k, part) {
    var s = k || 1, now = G.settle(p, dir, s, part), d = now.d;
    p = now.p;
    var at = function (t) { return [p[0] - d[0] * t * s, p[1] - d[1] * t * s, p[2] - d[2] * t * s]; };
    if (part !== 'skirt') {
      R.draw('sphere', M(p[0], p[1], p[2], CORK * s, CORK * s, CORK * s), C.cream, { ink: 0.008 * s });
      R.draw('tube', between(at(0.03), at(0.072), 0.079 * s), C.red);
    }
    if (part !== 'cork') {
      var m = between(at(SKIRT[0][0]), at(SKIRT[1][0]), 0.069 * s);
      R.draw('vanes', m, C.white, { ink: 0 });
      R.draw('vanes2', m, [0.84, 0.87, 0.93], { ink: 0 });
      R.draw('quills', m, [0.87, 0.78, 0.58], { ink: 0 });
      R.draw('tube', between(at(0.098), at(0.108), 0.089 * s), C.red, { ink: 0 });      /* the two threads that hold them */
      R.draw('tube', between(at(0.138), at(0.146), 0.104 * s), C.red, { ink: 0 });
    }
  };
  window.PLAY3D = G;
})();
