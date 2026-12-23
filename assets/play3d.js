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

  var HEAD = '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n';
  var VS = 'attribute vec3 p;attribute vec3 n;attribute vec2 t;uniform mat4 vp,m,lvp;uniform mat3 nm;uniform mediump float ink;varying vec3 N,W;varying vec2 T;varying vec4 S;' +
    'void main(){vec4 w=m*vec4(p,1.);N=nm*n;if(ink>0.)w.xyz+=normalize(N)*ink;W=w.xyz;T=t;S=lvp*w;gl_Position=vp*w;}';
  var FS = HEAD + 'varying vec3 N,W;varying vec2 T;varying vec4 S;uniform vec3 col,eye;uniform float alpha,flatly,useTex,receive,shadows;uniform mediump float ink;uniform sampler2D tex,sun;' +
    'float unpack(vec4 c){return dot(c,vec4(1.,1./255.,1./65025.,1./16581375.));}' +
    'float lit(vec2 o,vec3 q){return step(q.z-.0025,unpack(texture2D(sun,q.xy+o/1024.)));}' +
    'void main(){if(ink>0.){gl_FragColor=vec4(.09,.07,.13,1.);return;}' +
    'vec4 c=vec4(col,alpha);if(useTex>.5){c=texture2D(tex,T)*vec4(col,alpha);if(c.a<.02)discard;}' +
    'if(flatly<.5){vec3 n=normalize(N),v=normalize(eye-W),L=normalize(vec3(.45,.9,.5));if(dot(n,v)<0.)n=-n;float d=dot(n,L);' +
    'float l=.55+.28*smoothstep(-.15,.3,d)+.2*smoothstep(.45,.85,d);float rim=pow(1.-max(dot(n,v),0.),3.);' +
    'vec3 sky=mix(vec3(.93,.9,1.04),vec3(1.05,1.01,.93),n.y*.5+.5);c.rgb=c.rgb*l*sky+rim*vec3(.14,.16,.24);' +
    'if(receive<.5)c.rgb+=pow(max(dot(n,normalize(L+v)),0.),40.)*.22;}' +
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
      ring: mesh(ring(0.09)), plane: mesh(plane()), wall: mesh(wall()), box: mesh(box()) } };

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

    var solid = [], clear = [];
    /* queue one shape; see-through ones are drawn last. R.ink outlines what is queued while it is set */
    R.draw = function (shape, matrix, color, o) {
      o = o || {};
      var see = o.alpha !== undefined || o.see || o.add;
      (see ? clear : solid).push([shape, matrix, color, o, see || o.flat || o.tex || o.receive ? 0 : o.ink !== undefined ? o.ink : R.ink]);
    };
    function corners(m) {
      gl.bindBuffer(gl.ARRAY_BUFFER, m.v);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 32, 12);
      gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 32, 24);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.i);
    }
    function paint(item, ink) {
      var m = R.meshes[item[0]], x = item[1], o = item[3], c = item[2];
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
        solid.forEach(function (item) {
          var o = item[3];
          if (o.receive || o.flat || o.tex || o.nocast) return;
          var m = R.meshes[item[0]];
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
      solid = []; clear = [];
    };
    function scene(through, eye, shading) {
      gl.useProgram(main.p);
      gl.uniformMatrix4fv(U.vp, false, through);
      gl.uniformMatrix4fv(U.lvp, false, SUN);
      gl.uniform3f(U.eye, eye[0], eye[1], eye[2]);
      gl.uniform1i(U.tex, 0); gl.uniform1i(U.sun, 1);
      gl.uniform1f(U.shadows, shading ? 1 : 0);
      solid.forEach(function (item) { paint(item); });
      /* outlines: the back of a slightly fatter copy peeks out around each shape */
      gl.enable(gl.CULL_FACE);
      solid.forEach(function (item) {
        if (!item[4]) return;
        gl.cullFace(R.meshes[item[0]].cw ? gl.BACK : gl.FRONT);
        paint(item, item[4]);
      });
      gl.disable(gl.CULL_FACE);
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
    skin: hex('#f2bd91'), hair: hex('#3a2a24'), shirt: hex('#2f6fed'), shorts: hex('#20305c'), shoe: hex('#f7f7f7'), mat: hex('#1f8a63'), mat2: hex('#177452'),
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
    tex.shirt = R.texture(128, 64, function (g, w, h) {
      g.fillStyle = '#fff'; g.font = 'bold 46px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('VM', w / 2, h / 2 + 2);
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
  G.court = function (R, P, tex, t, cheer, netShake, netEnd, mood) {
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
    /* net and posts; netEnd cuts the net short, so a side view is not looking through it */
    var shake = netShake ? Math.sin(t * 38) * 0.05 * netShake : 0, end = netEnd === undefined ? hw : netEnd;
    R.draw('wall', M((end - hw) / 2, 1.15, shake, end + hw, 0.76, 1), WHITE, { tex: tex.net, flat: 1, see: 1 });
    R.draw('box', M((end - hw) / 2, 1.525, shake, end + hw, 0.055, 0.025), C.white, { flat: 1 });
    [-hw - 0.04, netEnd === undefined ? hw + 0.04 : end].forEach(function (x) {
      var r = x === netEnd ? 0.025 : 0.045;
      R.draw('tube', M(x, 0.775, 0, r, 1.55, r), C.steel);
      R.draw('sphere', M(x, 1.56, 0, r * 1.6, r * 1.6, r * 1.6), C.red, { ink: 0.01 });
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

  G.shadow = function (R, x, z, r, a) { R.draw('disc', M(x, 0.008, z, r, 1, r), [0, 0, 0], { flat: 1, alpha: a || 0.28 }); };

  function racket(R, tex, hand, head, facing) {
    var d = norm(sub(head, hand)), neck = [head[0] - d[0] * 0.17, head[1] - d[1] * 0.17, head[2] - d[2] * 0.17];
    R.draw('tube', between(hand, neck, 0.022), C.grip);
    R.draw('tube', between(hand, [hand[0] + d[0] * 0.12, hand[1] + d[1] * 0.12, hand[2] + d[2] * 0.12], 0.034), C.red);
    var up = d, fwd = norm(facing || [0, 0, 1]), side = norm(cross(up, fwd)), n = cross(side, up);
    var m = new Float32Array([side[0] * 0.14, side[1] * 0.14, side[2] * 0.14, 0, up[0] * 0.18, up[1] * 0.18, up[2] * 0.18, 0, n[0] * 0.14, n[1] * 0.14, n[2] * 0.14, 0, head[0], head[1], head[2], 1]);
    R.draw('ring', m, C.frame);
    R.draw('wall', mul(m, M(0, 0, 0, 1.9, 1.9, 1)), WHITE, { tex: tex.strings, flat: 1, see: 1 });
  }

  /* the goose, facing +z. o: x, z, hop, lean (fall), flap, hand, head (racket), mad, honk, t (time) */
  G.goose = function (R, tex, o) {
    var x = o.x, z = o.z, h = o.hop || 0, lean = o.lean || 0, t = o.t || 0, lady = o.lady;
    var coat = lady ? C.rose : C.white, shade = lady ? C.rose2 : C.cream;
    /* a point of the body, tipped over sideways about the feet */
    function at(px, py, pz) { var c = Math.cos(lean), s = Math.sin(lean); return [x + px * c - py * s, Math.max(0.1, px * s + py * c) + h, z + pz]; }
    function ball(p, sx, sy, sz, col, ry, rx, rz) { R.draw('sphere', M(p[0], p[1], p[2], sx, sy, sz, ry || 0, rx || 0, (rz || 0) + lean), col); }
    G.shadow(R, x, z, 0.45 - Math.min(0.2, h * 0.3), 0.18);
    R.ink = 0.016;
    /* legs and webbed feet */
    [-0.17, 0.17].forEach(function (s) {
      R.draw('tube', between(at(s, 0.06, 0.02), at(s, 0.42, 0), 0.042), C.orange);
      [-0.45, 0, 0.45].forEach(function (toe) {
        R.draw('sphere', between(at(s, 0.035, 0), at(s + Math.sin(toe) * 0.2, 0.03, Math.cos(toe) * 0.24), 0.05, 0.03), C.orange);
      });
    });
    ball(at(0, 0.68, -0.05), 0.42, 0.37, 0.52, coat, 0, -0.12);
    ball(at(0, 0.63, 0.1), 0.34, 0.31, 0.4, coat);
    [-0.3, 0, 0.3].forEach(function (s) { R.draw('cone', between(at(s * 0.3, 0.76, -0.45), at(s, 0.96 + (s ? -0.05 : 0.05), -0.82), 0.13, 0.05), s ? coat : shade); });
    var headAt = at(0, 1.45 + (o.nod || 0), 0.45), hx = headAt[0], hy = headAt[1], hz = headAt[2];
    R.draw('tube', between(at(0, 0.82, 0.28), headAt, 0.11), coat);
    ball(headAt, 0.21, 0.2, 0.21, coat);
    if (lady) {
      /* a big bow */
      [-1, 1].forEach(function (s) { R.draw('cone', between([hx + s * 0.34, hy + 0.3, hz - 0.02], [hx, hy + 0.22, hz - 0.02], 0.15, 0.07), C.bow); });
      R.draw('sphere', M(hx, hy + 0.22, hz - 0.02, 0.085, 0.085, 0.085), C.bow);
    } else {
      /* headband, with two ribbons flying */
      R.draw('ring', M(hx, hy + 0.07, hz, 0.195, 0.195, 0.3, 0, Math.PI / 2 - 0.12, lean), C.red);
      [-1, 1].forEach(function (s) {
        var f = Math.sin(t * 9 + s) * 0.05;
        R.draw('box', between([hx + s * 0.04, hy + 0.07, hz - 0.19], [hx + s * 0.13 + f, hy - 0.04 + f, hz - 0.46], 0.075, 0.018), C.red);
      });
    }
    /* beak, nostrils and cheeks */
    R.draw('cone', between([hx, hy - 0.025, hz + 0.15], [hx, hy - 0.075 + (o.honk ? 0.05 : 0), hz + 0.5], 0.115, 0.07), C.orange);
    R.draw('cone', between([hx, hy - 0.085, hz + 0.13], [hx, hy - (o.honk ? 0.27 : 0.11), hz + 0.4], 0.085, 0.045), C.dorange);
    if (o.honk) R.draw('sphere', M(hx, hy - 0.11, hz + 0.17, 0.06, 0.05, 0.06), C.red, { flat: 1 });
    R.ink = 0;
    var blink = (t % 3.4) > 3.28;
    [-1, 1].forEach(function (s) {
      R.draw('sphere', M(hx + s * 0.028, hy - 0.022, hz + 0.31, 0.012, 0.009, 0.018), C.black, { flat: 1 });
      R.draw('sphere', M(hx + s * 0.165, hy - 0.055, hz + 0.1, 0.045, 0.032, 0.045), C.pink, { flat: 1 });
      var ex = hx + s * 0.092, ey = hy + 0.035, ez = hz + 0.172;
      R.draw('sphere', M(ex, ey, ez, 0.06, blink ? 0.01 : 0.068, 0.042), C.white, { flat: 1, ink: 0.008 });
      if (!blink) {
        R.draw('sphere', M(ex - s * 0.012, ey - 0.008, ez + 0.033, 0.031, 0.037, 0.018), C.black, { flat: 1 });
        R.draw('sphere', M(ex - s * 0.022, ey + 0.009, ez + 0.05, 0.01, 0.011, 0.006), C.white, { flat: 1 });
      }
      if (lady) [0, 1, 2].forEach(function (k) { R.draw('box', between([ex + s * (0.015 + k * 0.018), ey + 0.055 - k * 0.012, ez + 0.035], [ex + s * (0.05 + k * 0.035), ey + 0.125 - k * 0.028, ez + 0.035], 0.012), C.black, { flat: 1 }); });
      else R.draw('box', M(ex, ey + 0.085, ez + 0.03, 0.13, 0.032, 0.035, 0, 0, s * (o.mad === false ? -0.15 : 0.42) + lean), C.black);
    });
    R.ink = 0.016;
    if (o.cape) R.draw('cone', between(at(0, 0.3 + Math.sin(t * 7) * 0.06, -0.85), at(0, 1.08, 0.08), 0.5, 0.07), C.red);
    if (o.crown) {
      var cy = hy + 0.2, gold = C.frame;
      R.draw('tube', M(hx, cy + 0.03, hz - 0.03, 0.12, 0.08, 0.12), gold);
      [0, 1, 2, 3, 4].forEach(function (k) { var a = k * Math.PI * 0.4 + 0.3; R.draw('cone', M(hx + Math.cos(a) * 0.095, cy + 0.12, hz - 0.03 + Math.sin(a) * 0.095, 0.04, 0.11, 0.04), gold); });
      R.draw('sphere', M(hx, cy + 0.04, hz + 0.09, 0.03, 0.03, 0.02), C.red, { flat: 1 });
    }
    if (o.shades) {
      [-1, 1].forEach(function (s) {
        R.draw('box', M(hx + s * 0.095, hy + 0.035, hz + 0.232, 0.15, 0.085, 0.025, s * 0.25), C.black, { flat: 1 });
        R.draw('box', M(hx + s * 0.11, hy + 0.055, hz + 0.248, 0.05, 0.014, 0.008, s * 0.25, 0, -0.4), C.white, { flat: 1 });
      });
      R.draw('box', M(hx, hy + 0.06, hz + 0.245, 0.07, 0.018, 0.015), C.black, { flat: 1 });
    }
    /* left wing flaps, right wing holds the racket */
    var flap = o.flap || 0;
    [0, 1, 2].forEach(function (k) {
      ball(at(-0.43 - flap * (0.1 + k * 0.04) - k * 0.02, 0.76 + flap * (0.2 + k * 0.07) - k * 0.085, -0.02 - k * 0.11), 0.075, 0.13 - k * 0.012, 0.3, k === 1 ? coat : shade, 0, -0.3 - k * 0.1, -0.2 - flap * 1.1);
    });
    var hand = o.hand || at(0.6, 0.85, 0.2), head = o.head || at(0.82, 1.3, 0.3);
    R.draw('tube', between(at(0.34, 0.82, 0.05), hand, 0.1, 0.06), shade);
    ball(hand, 0.085, 0.07, 0.08, shade);
    racket(R, tex, hand, head);
    R.ink = 0;
  };

  /* you, seen from behind, facing -z. swing 0..1 */
  G.player = function (R, tex, o) {
    var x = o.x, z = o.z, y = o.hop || 0, s = o.swing || 0, shirt = o.mate ? C.bow : C.shirt;
    G.shadow(R, x, z, 0.34, 0.18);
    R.ink = 0.013;
    [-0.13, 0.13].forEach(function (k) {
      R.draw('tube', between([x + k * 1.3, y + 0.08, z], [x + k, y + 0.55, z], 0.07), C.skin);
      R.draw('tube', between([x + k * 1.27, y + 0.11, z], [x + k * 1.2, y + 0.23, z], 0.075), C.white);
      R.draw('sphere', M(x + k * 1.3, y + 0.07, z - 0.04, 0.1, 0.07, 0.15), C.shoe);
      R.draw('sphere', M(x + k * 1.3, y + 0.075, z + 0.07, 0.07, 0.035, 0.05), C.red);
    });
    R.draw('sphere', M(x, y + 0.58, z, 0.23, 0.17, 0.18), C.shorts);
    R.draw('sphere', M(x, y + 0.86, z, 0.25, 0.32, 0.18), shirt);
    if (o.mate) {
      R.draw('sphere', M(x, y + 1.36, z + 0.29, 0.09, 0.09, 0.09), C.hair);
      R.draw('cone', between([x, y + 1.34, z + 0.29], [x, y + 0.99, z + 0.36], 0.09, 0.09), C.hair);
    }
    R.draw('wall', M(x, y + 0.92, z + 0.19, 0.3, 0.15, 1), [1, 1, 1], { tex: tex.shirt, flat: 1, see: 1 });
    R.draw('sphere', M(x, y + 1.34, z, 0.23, 0.23, 0.23), C.skin);
    R.draw('sphere', M(x, y + 1.39, z + 0.03, 0.245, 0.215, 0.245), C.hair);
    [-1, 1].forEach(function (k) { R.draw('sphere', M(x + k * 0.235, y + 1.32, z, 0.045, 0.065, 0.04), C.skin); });
    R.draw('ring', M(x, y + 1.41, z + 0.03, 0.245, 0.245, 0.28, 0, Math.PI / 2), o.mate ? C.yellow : C.red);
    /* the free hand, or raised high: "wait!" */
    var free = o.wave ? [x - 0.42, y + 1.82, z - 0.05] : [x - 0.45, y + 0.8 + s * 0.3, z - 0.15];
    R.draw('tube', between([x - 0.2, y + 1.02, z], free, 0.055), o.wave ? C.skin : shirt);
    R.draw('sphere', M(free[0], free[1], free[2], o.wave ? 0.11 : 0.07, o.wave ? 0.13 : 0.07, 0.07), C.skin);
    var hand = [x + 0.4 - s * 0.25, y + 0.85 + s * 0.55, z - 0.1 - s * 0.35];
    R.draw('tube', between([x + 0.2, y + 1.02, z], hand, 0.06), shirt);
    R.draw('sphere', M(hand[0], hand[1], hand[2], 0.07, 0.07, 0.07), C.skin);
    racket(R, tex, hand, [hand[0] + 0.25 - s * 0.45, hand[1] + 0.45 - s * 0.15, hand[2] - s * 0.5]);
    R.ink = 0;
  };

  /* a shuttle at p, cork first along dir */
  G.shuttle = function (R, p, dir, k) {
    var d = norm(dir), s = k || 1;
    var at = function (t) { return [p[0] - d[0] * t * s, p[1] - d[1] * t * s, p[2] - d[2] * t * s]; };
    var ink = 0.008 * s;
    R.draw('sphere', M(p[0], p[1], p[2], 0.075 * s, 0.075 * s, 0.075 * s), C.cream, { ink: ink });
    R.draw('tube', between(at(0.03), at(0.075), 0.079 * s), C.red);
    R.draw('flare', between(at(0.07), at(0.25), 0.068 * s), C.white, { ink: ink });
    R.draw('tube', between(at(0.165), at(0.18), 0.114 * s), C.red);
  };
  window.PLAY3D = G;
})();
