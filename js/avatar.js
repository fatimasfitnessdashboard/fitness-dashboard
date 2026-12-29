// The 3D body: shapes one neutral model to the given measurements and draws it with WebGL.
// The model is built from MakeHuman's public-domain (CC0) assets by tools/body/build.py.
const Avatar = (() => {
  let model = null, loading = null;
  const load = () => (loading ||= fetch('models/body.bin').then(r => { if (!r.ok) throw Error('model'); return r.arrayBuffer(); }).then(b => {
    const len = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, len))); let o = 4 + len;
    const take = (T, n) => { const a = new T(b, o, n); o += Math.ceil(n * T.BYTES_PER_ELEMENT / 4) * 4; return a; };
    const base = Float32Array.from(take(Int16Array, h.n * 3), v => v / h.s), tri = take(Uint16Array, h.t * 3), hair = take(Uint8Array, h.n), morphs = {};
    for (const [k, i, n] of h.morphs) (morphs[k] ||= [])[i] = { ix: take(Uint16Array, n), d: Float32Array.from(take(Int16Array, n * 3), v => v / h.s / 8) };
    return (model = { n: h.n, base, tri, hair, morphs, tape: h.tape });
  }).catch(e => { loading = null; throw e; }));
  const add = (p, name, w) => { if (!w) return; const m = model.morphs[name][w > 0 ? 0 : 1], a = Math.abs(w); for (let i = 0; i < m.ix.length; i++) { const v = m.ix[i] * 3; p[v] += m.d[i * 3] * a; p[v + 1] += m.d[i * 3 + 1] * a; p[v + 2] += m.d[i * 3 + 2] * a; } };
  // Length of a tape pulled round the body at one of the measuring points.
  function tape(p, k) {
    const q = model.tape[k].map(([a, b, t]) => [0, 1, 2].map(c => p[a * 3 + c] * (1 - t) + p[b * 3 + c] * t));
    const flat = k === 'arm' ? (() => { const n = q.length, m = [0, 1, 2].map(c => q.reduce((s, v) => s + v[c], 0) / n), ax = model.armAxis, u = norm(cross(ax, [0, 0, 1])), w = cross(ax, u); return q.map(v => { const d = v.map((x, c) => x - m[c]); return [dot(d, u), dot(d, w)]; }); })() : q.map(v => [v[0], v[2]]);
    flat.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const half = l => { const s = []; for (const v of l) { while (s.length > 1 && (s[s.length - 1][0] - s[s.length - 2][0]) * (v[1] - s[s.length - 2][1]) - (s[s.length - 1][1] - s[s.length - 2][1]) * (v[0] - s[s.length - 2][0]) <= 0) s.pop(); s.push(v); } return s.slice(0, -1); };
    const c = [...half(flat), ...half(flat.reverse())]; return c.reduce((s, v, i) => { const w = c[(i + 1) % c.length]; return s + Math.hypot(v[0] - w[0], v[1] - w[1]); }, 0);
  }
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = a => { const l = Math.hypot(...a); return a.map(x => x / l); };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), FIT = ['hip', 'waist', 'chest', 'thigh', 'arm'];
  // m: height, waist, hip, thigh, arm, chest in cm, fat in %, lean in kg. look: hand-set sliders from -1 to 1.
  // Body fat and lean mass set the overall softness and muscle, then each girth is adjusted until the tape reads the wanted value.
  function shape(m, look = {}) {
    model.armAxis ||= norm([.62, -.78, 0]);
    const p0 = Float32Array.from(model.base), h = m.height || 165;
    add(p0, 'fat', clamp(((m.fat ?? 28) - 27) / 20, -.9, 1.1)); if (m.lean) add(p0, 'muscle', clamp((m.lean / (h / 100) ** 2 - 15.8) / 4.5, -.8, 1));
    for (const k of ['shoulders', 'glutes', 'armsoft', 'tummy', 'hipwidth', 'calf', 'muscle']) add(p0, k, clamp(look[k] || 0, -1.2, 1.2));
    const w = Object.fromEntries(FIT.map(k => [k, 0])), build = () => { const p = Float32Array.from(p0); for (const k of FIT) add(p, k, w[k]); return p; };
    let p = p0;
    for (let i = 0; i < 9; i++) {
      let off = 0; const at = Object.fromEntries(FIT.map(k => [k, tape(p, k) * h]));
      for (const k of FIT) if (m[k]) {
        const e = m[k] - at[k]; off = Math.max(off, Math.abs(e)); if (Math.abs(e) < .1) continue;
        const q = Float32Array.from(p), s = e > 0 ? .5 : -.5; add(q, k, s); const g = (tape(q, k) * h - at[k]) / s; if (g > .5) w[k] = clamp(w[k] + e / g * .9, -3, 3);
      }
      p = build(); if (off < .15) break;
    }
    return { p, h, got: Object.fromEntries(FIT.map(k => [k, tape(p, k) * h])) };
  }
  function normals(p) {
    const t = model.tri, n = new Float32Array(p.length);
    for (let i = 0; i < t.length; i += 3) { const a = t[i] * 3, b = t[i + 1] * 3, c = t[i + 2] * 3, x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2], u = p[c] - p[a], v = p[c + 1] - p[a + 1], w = p[c + 2] - p[a + 2], X = y * w - z * v, Y = z * u - x * w, Z = x * v - y * u; for (const q of [a, b, c]) { n[q] += X; n[q + 1] += Y; n[q + 2] += Z; } }
    return n;
  }

  const VS = `attribute vec3 p,n,r;attribute float h;uniform mat4 m;uniform float ry,sc;varying vec3 vn,vr,vp;varying float vh;void main(){float c=cos(ry),s=sin(ry);vec3 q=vec3(p.x,p.y-.5,p.z-.015)*sc;q=vec3(c*q.x+s*q.z,q.y,-s*q.x+c*q.z);vec3 k=normalize(n);vn=vec3(c*k.x+s*k.z,k.y,-s*k.x+c*k.z);vr=r;vh=h;vp=q;gl_Position=m*vec4(q,1.);}`;
  const FS = `precision highp float;varying vec3 vn,vr,vp;varying float vh;uniform vec3 tint;uniform vec3 eye;
  float line(float d){return 1.-smoothstep(.0008,.0022,abs(d));}
  void main(){vec3 n=normalize(vn),v=normalize(eye-vp);float ax=abs(vr.x);
  float neck=vr.z>.02?.795+ax*ax*9.:.800+ax*ax*5.;float top=max(vr.y-neck,max(.690-vr.y,ax-mix(.101,.070,smoothstep(.722,.765,vr.y))));
  float strap=max(max(ax-.070,.042-ax),max(.76-vr.y,vr.y-.86));top=min(top,strap);if(vr.y<.762)top=max(top,ax-(.070+(.787-vr.y)*.397));if(ax>.125)top=1.;
  float leg=.470-ax*.12;float bot=max(vr.y-.575,leg-.045-vr.y);if(ax>.13)bot=1.;
  float d=min(top,bot),cloth=1.-smoothstep(-.0006,.0006,d);
  vec3 skin=vec3(.50,.50,.515),wear=vec3(.235,.235,.25),hr=vec3(.15,.148,.16);vec3 c=mix(skin,wear,cloth);c=mix(c,hr,smoothstep(.25,.6,vh));c*=1.-.35*line(d)*(1.-vh);c*=1.+.16*vh*sin(atan(vr.x,vr.y-.945)*46.+vr.z*60.);
  vec3 L1=normalize(vec3(-.45,.75,.65)),L2=normalize(vec3(.8,.25,.35)),L3=normalize(vec3(.0,.35,-1.));
  float a=max(dot(n,L1),0.),b=max(dot(n,L2),0.),k=max(dot(n,L3),0.),f=pow(1.-max(dot(n,v),0.),3.);
  vec3 o=c*(.17+.12*n.y+a*1.05+b*.34)+tint*(k*.30+f*.22)*.8+vec3(.9)*f*.10;float s=pow(max(dot(n,normalize(L1+v)),0.),mix(26.,12.,vh))*.20;o+=s*(1.-.5*cloth);
  gl_FragColor=vec4(pow(o,vec3(.88)),1.);}`;
  function persp(f, asp, near, far) { const t = 1 / Math.tan(f / 2); return [t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0]; }
  function mul(a, b) { const o = Array(16).fill(0); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) o[j * 4 + i] += a[k * 4 + i] * b[j * 4 + k]; return o; }
  // One canvas, one or two bodies side by side, turned and zoomed together.
  function viewer(cv) {
    const gl = cv.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true }); if (!gl) return null;
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) throw Error(gl.getShaderInfoLog(o)); return o; };
    let pr, loc, ib, stat, bodies = [], raf = 0;
    const V = { ry: .35, zoom: 1, up: 0, tint: [.9, .45, .36], gone: false };
    function init() {
      pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
      loc = {}; for (const k of ['p', 'n', 'r', 'h']) loc[k] = gl.getAttribLocation(pr, k); for (const k of ['m', 'ry', 'sc', 'tint', 'eye']) loc['u' + k] = gl.getUniformLocation(pr, k);
      ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, model.tri, gl.STATIC_DRAW);
      stat = [model.base, Float32Array.from(model.hair, v => v / 255)].map(d => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); return b; });
      gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); bodies.forEach(b => { b.pb = b.nb = null; up(b); });
    }
    const up = b => { b.pb ||= gl.createBuffer(); b.nb ||= gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b.pb); gl.bufferData(gl.ARRAY_BUFFER, b.p, gl.DYNAMIC_DRAW); gl.bindBuffer(gl.ARRAY_BUFFER, b.nb); gl.bufferData(gl.ARRAY_BUFFER, b.nn, gl.DYNAMIC_DRAW); };
    V.set = list => { list.forEach((s, i) => { const b = (bodies[i] ||= {}); b.p = s.p; b.h = s.h; b.nn = normals(s.p); up(b); }); bodies.slice(list.length).forEach(b => { gl.deleteBuffer(b.pb); gl.deleteBuffer(b.nb); }); bodies.length = list.length; V.draw(); };
    V.now = () => {
      raf = 0; if (V.gone || gl.isContextLost() || !cv.clientWidth) return; const dpr = Math.min(devicePixelRatio || 1, 2.5), W = Math.round(cv.clientWidth * dpr), H = Math.round(cv.clientHeight * dpr); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
      gl.clearColor(0, 0, 0, 0); gl.viewport(0, 0, W, H); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); const n = bodies.length, w = Math.floor(W / (n || 1)), big = Math.max(...bodies.map(b => b.h), 1);
      const at = (l, size, b, off) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, 0, 0); };
      bodies.forEach((b, i) => {
        const f = .42, asp = w / H, need = Math.max(1.10 / 2 / Math.tan(f / 2), .56 / 2 / Math.tan(f / 2) / asp), dist = need / V.zoom + .12; gl.viewport(i * w, 0, w, H);
        const lim = Math.max(0, .5 - .5 / V.zoom); V.up = clamp(V.up, -lim, lim);
        gl.uniformMatrix4fv(loc.um, false, mul(persp(f, asp, .1, 20), [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, -V.up, -dist, 1])); gl.uniform3f(loc.ueye, 0, V.up, dist); gl.uniform1f(loc.ury, V.ry); gl.uniform1f(loc.usc, b.h / big); gl.uniform3fv(loc.utint, V.tint);
        at(loc.p, 3, b.pb); at(loc.n, 3, b.nb); at(loc.r, 3, stat[0]); at(loc.h, 1, stat[1]); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.drawElements(gl.TRIANGLES, model.tri.length, gl.UNSIGNED_SHORT, 0);
      });
    };
    V.draw = () => { if (!raf) raf = requestAnimationFrame(V.now); };
    V.turn = (to, ms = 450) => { const a = V.ry, d = Math.atan2(Math.sin(to - a), Math.cos(to - a)), t0 = performance.now(); V.spin = t0; const f = t => { if (V.spin !== t0) return; const k = Math.min(1, (t - t0) / ms), e = 1 - (1 - k) ** 3; V.ry = a + d * e; V.now(); if (k < 1) requestAnimationFrame(f); }; matchMedia('(prefers-reduced-motion:reduce)').matches ? (V.ry = to, V.draw()) : requestAnimationFrame(f); };
    cv.addEventListener('webglcontextlost', e => e.preventDefault()); cv.addEventListener('webglcontextrestored', () => { init(); V.draw(); });
    // One finger turns the body (up and down still scrolls the page until zoomed in), two fingers zoom.
    const fin = new Map(); let gap = 0;
    cv.addEventListener('pointerdown', e => { fin.set(e.pointerId, [e.clientX, e.clientY]); V.spin = 0; try { cv.setPointerCapture(e.pointerId); } catch { /* already gone */ } gap = 0; });
    cv.addEventListener('pointermove', e => { const o = fin.get(e.pointerId); if (!o) return; const n = [e.clientX, e.clientY]; fin.set(e.pointerId, n); if (fin.size === 1) { V.ry += (n[0] - o[0]) * .011; if (V.zoom > 1) V.up += (n[1] - o[1]) / cv.clientHeight * 1.1 / V.zoom; } else { const [a, b] = [...fin.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) V.setZoom(V.zoom * g / gap); gap = g; } V.draw(); });
    const end = e => { fin.delete(e.pointerId); gap = 0; }; cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
    V.setZoom = z => { V.zoom = clamp(z, 1, 4); cv.style.touchAction = V.zoom > 1.02 ? 'none' : 'pan-y'; V.draw(); }; cv.style.touchAction = 'pan-y';
    cv.addEventListener('wheel', e => { if (e.ctrlKey || V.zoom > 1.02) { e.preventDefault(); V.setZoom(V.zoom * Math.exp(-e.deltaY * .003)); } }, { passive: false });
    init(); return V;
  }
  return { load, shape, viewer, ready: () => !!model };
})();
