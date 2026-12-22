// The paper stage: every cut-out is a flat card, written into one buffer each frame and drawn in a handful of calls.
// x is right, y is up, z is towards you; the run goes to -z. The far end of the yard curves down like a rolled sheet.
export const CURVE = 0.00125;
const VS = `#version 300 es
layout(location=0) in vec3 p;layout(location=1) in vec2 t;layout(location=2) in vec4 c;layout(location=3) in vec2 e;layout(location=4) in uint i;uniform mat4 m;out highp vec2 vt;out mediump vec4 vc;out mediump vec2 ve;flat out lowp uint vi;
void main(){vec3 q=p;float d=min(0.,p.z+2.);q.y-=${CURVE}*d*d;vt=t;vc=c;ve=e;vi=i;gl_Position=m*vec4(q,1.);}`;
// sheet 0 is the one that's always there; 1 to 3 belong to the yards in sight, so cards from all of them can go in one call
const FS = `#version 300 es
precision mediump float;uniform sampler2D s0,s1,s2,s3;uniform vec3 night;in highp vec2 vt;in vec4 vc;in vec2 ve;flat in lowp uint vi;out vec4 o;
void main(){vec4 a;if(vi==0u)a=texture(s0,vt);else if(vi==1u)a=texture(s1,vt);else if(vi==2u)a=texture(s2,vt);else a=texture(s3,vt);if(a.a<.3)discard;vec3 k=mix(a.rgb,vc.rgb*a.a,vc.a);k*=mix(night,vec3(1.),ve.y);o=vec4(k,a.a)*ve.x;}`;
const MAX = 6000, SIZE = 28, SETS = { back: 0, ground: 1, deco: 2, cards: 3 }, NONE = {};

export class Stage {
  constructor(canvas, opts) {
    const gl = this.gl = canvas.getContext('webgl2', { alpha: false, antialias: true, stencil: true, powerPreference: 'high-performance', ...opts }); if (!gl) throw new Error('no WebGL 2');
    this.buf = new ArrayBuffer(MAX * 4 * SIZE); this.f = new Float32Array(this.buf); this.b = new Uint8Array(this.buf);
    // what was asked for this frame, in plain arrays that are used again and again, so there's nothing for the browser to tidy up in the middle of a hop
    this.Q = new Float32Array(MAX * 12); this.U = new Float32Array(MAX * 4); this.K = new Float64Array(MAX); this.E = new Float32Array(MAX * 5); this.C = new Uint32Array(MAX); this.I = new Uint8Array(MAX); this.T = new Array(MAX).fill(null); this.lists = [[], [], [], []];
    this.n = 0; this.M = new Float32Array(16); this.night = [1, 1, 1]; this.sky = [0.3, 0.75, 1]; this.calls = this.count = 0; this.slots = [null, null, null, null]; this.texs = 0; this.runs = []; this.byKey = (a, b) => this.K[a] - this.K[b]; this.F = new Float32Array(12); this.init();
  }
  init() {
    const gl = this.gl, sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const P = gl.createProgram(); gl.attachShader(P, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(P); gl.useProgram(P);
    this.um = gl.getUniformLocation(P, 'm'); this.un = gl.getUniformLocation(P, 'night'); for (let i = 0; i < 4; i++) gl.uniform1i(gl.getUniformLocation(P, 's' + i), i);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, 65536, gl.STREAM_DRAW);
    const ix = new Uint16Array(MAX * 6); for (let i = 0; i < MAX; i++) { const k = i * 4, j = i * 6; ix[j] = ix[j + 3] = k; ix[j + 1] = k + 1; ix[j + 2] = ix[j + 4] = k + 2; ix[j + 5] = k + 3; }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW);
    for (let i = 0; i < 5; i++) gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, SIZE, 0); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, SIZE, 12); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, SIZE, 20); gl.vertexAttribPointer(3, 2, gl.UNSIGNED_BYTE, true, SIZE, 24); gl.vertexAttribIPointer(4, 1, gl.UNSIGNED_BYTE, SIZE, 26);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthFunc(gl.LEQUAL); this.aniso = gl.getExtension('EXT_texture_filter_anisotropic'); this.slots.fill(null); this.texs = 0;
    const dot = document.createElement('canvas'); dot.width = dot.height = 1; this.blank = this.texture(dot); for (let i = 0; i < 4; i++) this.put(i, this.blank);
  }
  texture(img, repeat) {
    const gl = this.gl, t = gl.createTexture(); this.texs++; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); const w = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w);
    if (this.aniso && this.fine) gl.texParameterf(gl.TEXTURE_2D, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, repeat ? 8 : 4); this.slots[0] = null; return t;
  }
  put(i, t) { if (this.slots[i] === t) return; const gl = this.gl; this.slots[i] = t; gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); }
  size(w, h, r) { const c = this.gl.canvas, W = Math.max(1, Math.floor(w * r)), H = Math.max(1, Math.floor(h * r)); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } this.asp = w / h; }
  camera(ex, ey, ez, tx, ty, tz, fov, ox = 0, oy = 0) { // ox, oy: slide the whole picture sideways or up (as a part of the screen)
    let fx = tx - ex, fy = ty - ey, fz = tz - ez, l = Math.hypot(fx, fy, fz); fx /= l; fy /= l; fz /= l; let sx = -fz, sz = fx; l = Math.hypot(sx, sz); sx /= l; sz /= l; const ux = -sz * fy, uy = sz * fx - sx * fz, uz = sx * fy;
    const near = 0.6, far = 190, f = 1 / Math.tan(fov * Math.PI / 360), a = f / this.asp, A = (far + near) / (near - far), B = 2 * far * near / (near - far), tX = -(sx * ex + sz * ez), tY = -(ux * ex + uy * ey + uz * ez), tZ = fx * ex + fy * ey + fz * ez, M = this.M;
    const col = (i, r0, r1, r2, b) => { M[i * 4] = a * r0 - ox * r2; M[i * 4 + 1] = f * r1 - oy * r2; M[i * 4 + 2] = A * r2 + b; M[i * 4 + 3] = -r2; }; col(0, sx, ux, -fx, 0); col(1, 0, uy, -fy, 0); col(2, sz, uz, -fz, 0); col(3, tX, tY, tZ, B);
  }
  // one card: twelve numbers for its corners (bottom left, bottom right, top right, top left), where it is on its sheet, and how it's coloured
  quad(set, key, q, u, o = NONE) {
    if (!u || this.n >= MAX) return; const n = this.n++, e = n * 5, U = this.U, k = n * 4; this.Q.set(q, n * 12); U[k] = u.u0; U[k + 1] = u.v0; U[k + 2] = u.u1; U[k + 3] = u.v1; this.I[n] = u.i || 0; this.K[n] = key;
    this.E[e] = o.mix || 0; this.E[e + 1] = o.a === undefined ? 1 : o.a; this.E[e + 2] = o.glow || 0; this.E[e + 3] = o.shadow || 0; this.E[e + 4] = o.floor || 0; this.C[n] = o.rgb || 0; this.T[n] = o.tex || null; this.lists[SETS[set]].push(n);
  }
  write(at, n, q, o, rgb, mix, a, glow) {
    let i = at * SIZE, b = i * 4; const f = this.f, B = this.b, U = this.U, k = n * 4, R = rgb >> 16 & 255, G = rgb >> 8 & 255, L = rgb & 255, X = mix * 255, A = a * 255, W = glow * 255, I = this.I[n];
    for (let c = 0; c < 4; c++) { f[i] = q[o]; f[i + 1] = q[o + 1]; f[i + 2] = q[o + 2]; f[i + 3] = U[c === 1 || c === 2 ? k + 2 : k]; f[i + 4] = U[c < 2 ? k + 3 : k + 1]; B[b + 20] = R; B[b + 21] = G; B[b + 22] = L; B[b + 23] = X; B[b + 24] = A; B[b + 25] = W; B[b + 26] = I; o += 3; i += SIZE / 4; b += SIZE; }
  }
  lay(kind, at) { const { Q, E, C, T, runs } = this; let tex = null, from = at; for (const n of this.lists[kind]) { if (at >= MAX) break; const t = T[n]; if (t !== tex) { if (at > from) runs.push(from, at - from, tex, kind); from = at; tex = t; } const e = n * 5; this.write(at++, n, Q, n * 12, C[n], E[e], E[e + 1], E[e + 2]); } if (at > from) runs.push(from, at - from, tex, kind); return at; }
  render(sheet, show = true) {
    const gl = this.gl, { Q, E, runs, F, lists } = this; runs.length = 0; let n = 0;
    if (show) {
      lists[3].sort(this.byKey); n = this.lay(0, n); n = this.lay(1, n); n = this.lay(2, n); const s0 = n;
      for (const c of lists[3]) { const dark = E[c * 5 + 3]; if (!dark || n >= MAX) continue; const y = E[c * 5 + 4], q = c * 12; for (let k = 0; k < 12; k += 3) { const h = Math.max(0, Q[q + k + 1] - y); F[k] = Q[q + k] + h * 0.5; F[k + 1] = y + 0.015; F[k + 2] = Q[q + k + 2] - h * 0.42; } this.write(n++, c, F, 0, 0x1b1230, 1, 0.3 * dark, 1); } // the same card lying on the grass, all in ink
      if (n > s0) runs.push(s0, n - s0, null, 4);
      n = this.lay(3, n);
      gl.bufferData(gl.ARRAY_BUFFER, this.b, gl.STREAM_DRAW, 0, Math.max(SIZE, n * 4 * SIZE));
      gl.viewport(0, 0, gl.canvas.width, gl.canvas.height); gl.clearColor(...this.sky, 1); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT); gl.uniformMatrix4fv(this.um, false, this.M); gl.uniform3fv(this.un, this.night);
      for (let r = 0; r < runs.length; r += 4) {
        const kind = runs[r + 3], shadow = kind === 4;
        if (kind === 0) gl.disable(gl.DEPTH_TEST); else gl.enable(gl.DEPTH_TEST);
        gl.depthMask(kind === 3 || kind === 1);
        if (kind === 2 || shadow) { gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -4); } else gl.disable(gl.POLYGON_OFFSET_FILL);
        if (shadow) { gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 0, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR); } else gl.disable(gl.STENCIL_TEST);
        this.put(0, runs[r + 2] || sheet || this.blank); gl.drawElements(gl.TRIANGLES, runs[r + 1] * 6, gl.UNSIGNED_SHORT, runs[r] * 12);
      }
      this.calls = runs.length / 4; this.count = n;
    }
    this.n = 0; for (const l of lists) l.length = 0;
  }
}
