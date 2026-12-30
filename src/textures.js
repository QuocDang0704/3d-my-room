import * as THREE from 'three';

// ---------- Tileable noise ----------
function hash(x, y, s) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}
const wrap = (a, p) => ((a % p) + p) % p;
function vnoise(x, y, px, py, s) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const x0 = wrap(xi, px), x1 = wrap(xi + 1, px), y0 = wrap(yi, py), y1 = wrap(yi + 1, py);
  const a = hash(x0, y0, s), b = hash(x1, y0, s), c = hash(x0, y1, s), d = hash(x1, y1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(u, v, fx, fy, oct, s) {
  let amp = 0.5, sum = 0, norm = 0, px = fx, py = fy;
  for (let o = 0; o < oct; o++) {
    sum += amp * vnoise(u * px, v * py, px, py, s + o * 17);
    norm += amp; amp *= 0.5; px *= 2; py *= 2;
  }
  return sum / norm;
}
const mix = (a, b, t) => a + (b - a) * t;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const tick = () => new Promise((r) => setTimeout(r, 0));

// ---------- Texture builder ----------
function build(size, fn, { aniso = 8 } = {}) {
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'); return [c, x, x.createImageData(size, size)]; };
  const [cc, cx, ci] = mk(), [rc, rx, ri] = mk(), [bc, bx, bi] = mk();
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const o = (y * size + x) * 4;
      const [r, g, b, ro, h] = fn(x / size, y / size);
      ci.data[o] = clamp(r) * 255; ci.data[o + 1] = clamp(g) * 255; ci.data[o + 2] = clamp(b) * 255; ci.data[o + 3] = 255;
      const rv = clamp(ro) * 255; ri.data[o] = ri.data[o + 1] = ri.data[o + 2] = rv; ri.data[o + 3] = 255;
      const hv = clamp(h) * 255; bi.data[o] = bi.data[o + 1] = bi.data[o + 2] = hv; bi.data[o + 3] = 255;
    }
  }
  cx.putImageData(ci, 0, 0); rx.putImageData(ri, 0, 0); bx.putImageData(bi, 0, 0);
  const tex = (c, srgb) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = aniso;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    return t;
  };
  return { map: tex(cc, true), rough: tex(rc, false), bump: tex(bc, false) };
}

// ---------- Wood (planks / veneer / slats) ----------
function woodFn({ light, dark, rows, joints, seed, vertical, grooveW = 0.012, ring = 0 }) {
  return (u0, v0) => {
    const u = vertical ? v0 : u0, v = vertical ? u0 : v0;
    const r = Math.floor(v * rows), rv = v * rows - r;
    const joint = joints ? hash(r, 1, seed) : 2;
    const seg = u < joint ? 0 : 1;
    const pid = r * 2 + seg;
    const tone = hash(pid, 2, seed);
    const ou = u + pid * 0.31, ov = v + pid * 0.17;
    const g = fbm(ou, ov, 3, 140, 4, seed + pid);
    const pores = fbm(u, v, 1, 600, 2, seed + 91);
    let f = g;
    if (ring) f = 0.5 + 0.5 * Math.sin((ov * ring + fbm(ou, ov, 2, 6, 3, seed + 5) * 4) * Math.PI * 2);
    const t = clamp(f * 1.15 - 0.1 + (tone - 0.5) * 0.35);
    let col = [mix(light[0], dark[0], t), mix(light[1], dark[1], t), mix(light[2], dark[2], t)];
    const k = 0.93 + tone * 0.14 - pores * 0.07;
    col = col.map((c) => c * k);
    let h = 0.55 + g * 0.25 - pores * 0.1;
    let ro = 0.5 + g * 0.2;
    const eu = joints ? Math.min(Math.abs(u - joint), Math.abs(u - joint + 1), Math.abs(u - joint - 1)) : 1;
    const gr = Math.min(rv, 1 - rv);
    if (gr < grooveW || eu < 0.0035) {
      const gd = 1 - smooth(0, grooveW, gr) * smooth(0, 0.0035, eu * (grooveW / 0.0035));
      col = col.map((c) => c * (1 - 0.55 * gd));
      h = mix(h, 0.05, gd); ro = 0.8;
    }
    return [col[0], col[1], col[2], ro, h];
  };
}

function marbleFn() {
  return (u, v) => {
    const warp = fbm(u, v, 3, 3, 5, 11);
    const cloud = fbm(u, v, 2, 2, 5, 5);
    const a = 1 - Math.abs(Math.sin((u * 1 + v * 2 + warp * 1.7) * Math.PI * 2));
    const b = 1 - Math.abs(Math.sin((u * 3 - v * 1 + warp * 2.4 + 0.3) * Math.PI * 2));
    const vein = Math.pow(a, 18) * 0.9 + Math.pow(b, 30) * 0.5;
    const haze = Math.pow(clamp(cloud * 1.6 - 0.5), 2) * 0.35;
    const k = clamp(vein + haze);
    const r = mix(0.93, 0.42, k), g = mix(0.925, 0.43, k), bl = mix(0.9, 0.46, k);
    let col = [r, g, bl], h = 0.5 + k * 0.03, ro = 0.2 + k * 0.1;
    const e = Math.min(u, v, 1 - u, 1 - v);
    if (e < 0.0035) { col = [0.55, 0.54, 0.51]; h = 0.1; ro = 0.8; }
    return [col[0], col[1], col[2], ro, h];
  };
}

function stoneFn() {
  const rows = 8;
  const bounds = [];
  for (let r = 0; r < rows; r++) {
    const n = 4 + (r % 2);
    const cuts = [];
    let acc = 0;
    for (let k = 0; k < n; k++) { acc += 0.6 + hash(r, k, 77); cuts.push(acc); }
    cuts.forEach((_, i) => (cuts[i] /= acc));
    bounds.push(cuts);
  }
  return (u, v) => {
    const r = Math.floor(v * rows), rv = v * rows - r;
    const cuts = bounds[r];
    let k = 0; while (k < cuts.length - 1 && u > cuts[k]) k++;
    const start = k === 0 ? 0 : cuts[k - 1], end = cuts[k];
    const du = Math.min(u - start, end - u);
    const dv = Math.min(rv, 1 - rv) / rows;
    const e = Math.min(du, dv);
    const sid = r * 10 + k;
    const tone = hash(sid, 3, 5);
    const n = fbm(u, v, 24, 24, 4, 31 + sid % 5);
    const base = [mix(0.5, 0.72, tone), mix(0.47, 0.67, tone), mix(0.42, 0.6, tone)];
    const nk = 0.82 + n * 0.3;
    let col = base.map((c) => c * nk);
    let h = 0.75 + (n - 0.5) * 0.3 - (1 - smooth(0, 0.012, e)) * 0.35;
    let ro = 0.88;
    if (e < 0.0045) { col = [0.16, 0.15, 0.14]; h = 0.05; ro = 1; }
    return [col[0], col[1], col[2], ro, h];
  };
}

function plasterFn(base) {
  return (u, v) => {
    const n = fbm(u, v, 48, 48, 3, 21);
    const m = fbm(u, v, 4, 4, 2, 22);
    const k = 0.96 + (n - 0.5) * 0.06 + (m - 0.5) * 0.04;
    return [base[0] * k, base[1] * k, base[2] * k, 0.92, 0.5 + (n - 0.5) * 0.5];
  };
}

function fabricFn() {
  const f = 110;
  return (u, v) => {
    const cu = Math.floor(u * f), cv = Math.floor(v * f);
    const fu = u * f - cu, fv = v * f - cv;
    const over = (cu + cv) & 1;
    const t = over ? Math.sin(fu * Math.PI) : Math.sin(fv * Math.PI);
    const n = hash(cu, cv, 3);
    const k = 0.8 + 0.14 * t + (n - 0.5) * 0.08 + (fbm(u, v, 12, 12, 3, 4) - 0.5) * 0.1;
    return [k, k, k, 0.95, 0.35 + 0.5 * t];
  };
}

function leatherFn() {
  const g = 52;
  return (u, v) => {
    const x = u * g, y = v * g;
    const cx = Math.floor(x), cy = Math.floor(y);
    let f1 = 9, f2 = 9;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const gx = cx + i, gy = cy + j;
      const px = gx + hash(wrap(gx, g), wrap(gy, g), 1), py = gy + hash(wrap(gx, g), wrap(gy, g), 2);
      const d = Math.hypot(px - x, py - y);
      if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
    }
    const e = smooth(0, 0.22, f2 - f1);
    const k = 0.78 + e * 0.16 + (fbm(u, v, 20, 20, 3, 9) - 0.5) * 0.12;
    return [k, k, k, 0.55 + (1 - e) * 0.25, 0.25 + e * 0.7];
  };
}

function brushedFn() {
  return (u, v) => {
    const s = fbm(u, v, 2, 300, 3, 61);
    const s2 = fbm(u, v, 1, 700, 2, 62);
    const k = 0.7 + s * 0.2 + s2 * 0.08;
    return [k, k, k * 1.01, 0.3 + s * 0.22, 0.4 + s * 0.4];
  };
}

function grassFn() {
  return (u, v) => {
    const a = fbm(u, v, 12, 12, 5, 41);
    const b = fbm(u, v, 160, 160, 2, 42);
    const k = clamp(a * 0.9 + b * 0.35);
    const col = [mix(0.12, 0.3, k), mix(0.26, 0.5, k), mix(0.07, 0.15, k)];
    return [col[0], col[1], col[2], 0.95, 0.3 + b * 0.7];
  };
}

function woolFn() {
  return (u, v) => {
    const a = hash(Math.floor(u * 256), Math.floor(v * 256), 8);
    const b = fbm(u, v, 40, 40, 3, 9);
    const k = 0.85 + (a - 0.5) * 0.22 + (b - 0.5) * 0.12;
    return [k, k, k, 1, 0.3 + a * 0.7];
  };
}

export const T = {};

export async function initTextures(progress = () => {}) {
  const steps = [
    ['oak', () => build(1024, woodFn({ light: [0.78, 0.62, 0.44], dark: [0.56, 0.4, 0.26], rows: 8, joints: true, seed: 3 }))],
    ['walnut', () => build(512, woodFn({ light: [0.36, 0.23, 0.14], dark: [0.2, 0.12, 0.07], rows: 2, joints: false, seed: 8, ring: 3, grooveW: 0.002 }))],
    ['slats', () => build(512, woodFn({ light: [0.4, 0.26, 0.16], dark: [0.2, 0.12, 0.07], rows: 8, joints: false, seed: 14, vertical: true, grooveW: 0.1 }))],
    ['marble', () => build(1024, marbleFn())],
    ['stone', () => build(1024, stoneFn())],
    ['plaster', () => build(512, plasterFn([0.9, 0.88, 0.84]))],
    ['fabric', () => build(512, fabricFn())],
    ['leather', () => build(512, leatherFn())],
    ['brushed', () => build(512, brushedFn())],
    ['grass', () => build(512, grassFn())],
    ['wool', () => build(512, woolFn())],
  ];
  let i = 0;
  for (const [name, fn] of steps) {
    T[name] = fn();
    progress(++i / steps.length);
    await tick();
  }
}

// ---------- Drawn textures ----------
export function canvasTexture(w, h, draw, srgb = true) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 8;
  return { tex: t, ctx, canvas: c, w, h };
}

export function rugTexture(base, accent, line) {
  return canvasTexture(1024, 1024, (ctx, w, h) => {
    const img = ctx.createImageData(w, h);
    const b = new THREE.Color(base), a = new THREE.Color(accent), l = new THREE.Color(line);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const u = x / w, v = y / h;
      const n = fbm(u, v, 30, 30, 3, 5) * 0.4 + hash(x, y, 2) * 0.25;
      const border = Math.min(u, v, 1 - u, 1 - v);
      let c = b;
      if (border < 0.05) c = a;
      else if (border > 0.08 && border < 0.095) c = l;
      else if (border > 0.12 && border < 0.14) c = l;
      else {
        const inner = fbm(u, v, 6, 6, 4, 33);
        if (inner > 0.58) c = new THREE.Color().copy(b).lerp(a, 0.25);
      }
      const k = 0.8 + n * 0.4;
      const o = (y * w + x) * 4;
      const col = new THREE.Color().copy(c).convertLinearToSRGB();
      img.data[o] = clamp(col.r * k) * 255; img.data[o + 1] = clamp(col.g * k) * 255; img.data[o + 2] = clamp(col.b * k) * 255; img.data[o + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  });
}

export function artTexture(kind) {
  return canvasTexture(768, kind === 'wide' ? 480 : 1024, (ctx, w, h) => {
    const rnd = (a, b) => a + Math.random() * (b - a);
    if (kind === 'wide') {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#e9d8c4'); g.addColorStop(0.55, '#d9a77c'); g.addColorStop(1, '#6a4a3a');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#f3e3c9'; ctx.beginPath(); ctx.arc(w * 0.68, h * 0.38, h * 0.15, 0, 7); ctx.fill();
      const layers = ['#b98563', '#8f5e48', '#5f3f35', '#3a2a28'];
      layers.forEach((c, i) => {
        ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(0, h);
        const base = h * (0.52 + i * 0.12);
        for (let x = 0; x <= w; x += 8) ctx.lineTo(x, base - Math.sin(x * 0.008 + i * 2) * 28 - Math.sin(x * 0.02 + i) * 10);
        ctx.lineTo(w, h); ctx.fill();
      });
    } else if (kind === 'abstract') {
      ctx.fillStyle = '#efe7da'; ctx.fillRect(0, 0, w, h);
      const cols = ['#1f3b4d', '#c9753d', '#e7c27d', '#6b8f71', '#a63d2f'];
      for (let i = 0; i < 9; i++) {
        ctx.globalAlpha = rnd(0.55, 0.95);
        ctx.fillStyle = cols[i % cols.length];
        ctx.beginPath();
        ctx.ellipse(rnd(0.1, 0.9) * w, rnd(0.1, 0.9) * h, rnd(40, 200), rnd(60, 240), rnd(0, 3), 0, 7);
        ctx.fill();
      }
      ctx.globalAlpha = 1; ctx.strokeStyle = '#1b1b1b'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(60, h * 0.8); ctx.bezierCurveTo(w * 0.3, h * 0.2, w * 0.6, h * 0.95, w - 60, h * 0.25); ctx.stroke();
    } else {
      ctx.fillStyle = '#f4f1ea'; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#222'; ctx.lineWidth = 4;
      for (let i = 0; i < 26; i++) {
        ctx.beginPath();
        const y0 = (i / 26) * h;
        ctx.moveTo(0, y0);
        for (let x = 0; x <= w; x += 12) ctx.lineTo(x, y0 + Math.sin(x * 0.012 + i * 0.4) * 30 * Math.sin(i * 0.2 + 1));
        ctx.stroke();
      }
      ctx.fillStyle = '#b5523b'; ctx.beginPath(); ctx.arc(w * 0.5, h * 0.42, w * 0.18, 0, 7); ctx.fill();
    }
  });
}

export function softShadowTexture() {
  return canvasTexture(128, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.filter = 'blur(10px)';
    ctx.fillStyle = '#000';
    ctx.fillRect(24, 24, w - 48, h - 48);
  }).tex;
}
