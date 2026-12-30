import * as THREE from 'three';
import { box, rbox, cyl, sphere, lathe, group, rand, pick, toast } from './core.js';
import { M, solid, fabric, leather } from './materials.js';
import { lampToggle } from './shell.js';

const BOOK_COLORS = [0x2e3f4f, 0x8a3b2f, 0xd9cfbd, 0x4f6b57, 0xb59255, 0x1f1f22, 0x6b4f6f, 0xe8e2d4, 0x3d5a73];

export function books(parent, n, x, y, z, rot = 0, seed = 1) {
  const r = rand(seed);
  let yy = y;
  for (let i = 0; i < n; i++) {
    const w = 0.2 + r() * 0.08, d = 0.14 + r() * 0.06, hh = 0.025 + r() * 0.02;
    const b = box(parent, w, hh, d, solid(BOOK_COLORS[Math.floor(r() * BOOK_COLORS.length)], 0.8), x + (r() - 0.5) * 0.02, yy + hh / 2, z, { rot: [0, rot + (r() - 0.5) * 0.25, 0] });
    box(parent, w - 0.01, hh - 0.006, d + 0.004, solid(0xf0e8d6, 0.9), b.position.x, b.position.y, b.position.z, { rot: [0, rot + (b.rotation.y - rot), 0], cast: false });
    yy += hh;
  }
  return yy;
}

export function vase(parent, x, y, z, { h = 0.3, r = 0.08, color = 0xe9e4da, flowers = 0, seed = 3, kind = 'round' } = {}) {
  const pts = kind === 'round'
    ? [[0.001, 0], [r * 0.7, 0], [r, h * 0.35], [r * 0.9, h * 0.65], [r * 0.45, h * 0.88], [r * 0.5, h], [r * 0.42, h], [r * 0.38, h * 0.9]]
    : [[0.001, 0], [r * 0.8, 0], [r * 0.85, h * 0.5], [r * 0.7, h * 0.95], [r * 0.66, h], [r * 0.6, h * 0.95]];
  const g = group(parent, x, y, z);
  lathe(g, pts, solid(color, 0.28), 0, 0, 0, { seg: 40 });
  if (flowers) {
    const rr = rand(seed);
    const stem = solid(0x4d6b3a, 0.8);
    for (let i = 0; i < flowers; i++) {
      const a = rr() * Math.PI * 2, tilt = 0.1 + rr() * 0.45, len = h * (1.3 + rr() * 0.9);
      const s = group(g, 0, h * 0.8, 0);
      s.rotation.set(Math.cos(a) * tilt, 0, Math.sin(a) * tilt);
      cyl(s, 0.004, 0.004, len, stem, 0, len / 2, 0, { seg: 5, cast: false });
      const petal = solid([0xf4eee6, 0xf0c5cc, 0xe9a9b3, 0xfbe3a1][i % 4], 0.8);
      sphere(s, 0.032 + rr() * 0.015, petal, 0, len, 0, { seg: 12, scale: [1, 0.7, 1] });
      sphere(s, 0.01, solid(0xd2a33a, 0.7), 0, len + 0.012, 0, { seg: 6, cast: false });
      const leaf = sphere(s, 0.03, stem, 0.012, len * 0.5, 0, { seg: 8, scale: [0.35, 1.4, 0.15], cast: false });
      leaf.rotation.z = -0.5;
    }
  }
  return g;
}

/** Table lamp with ceramic base and linen shade. Returns the lamp toggle. */
export function tableLamp(parent, x, y, z, name, { intensity = 5, color = 0xffc983, scale = 1 } = {}) {
  const g = group(parent, x, y, z);
  g.scale.setScalar(scale);
  lathe(g, [[0.001, 0], [0.07, 0], [0.095, 0.05], [0.1, 0.14], [0.06, 0.24], [0.025, 0.3], [0.02, 0.34]], solid(0xd9d0c0, 0.35));
  cyl(g, 0.012, 0.012, 0.12, M.brass, 0, 0.38, 0, { seg: 12 });
  const shadeMat = new THREE.MeshStandardMaterial({ color: 0xf3e6cf, emissive: color, emissiveIntensity: 0.9, roughness: 1, side: THREE.DoubleSide });
  cyl(g, 0.11, 0.17, 0.2, shadeMat, 0, 0.47, 0, { open: true, cast: false });
  const light = new THREE.PointLight(color, intensity, 7, 2);
  light.position.set(0, 0.46, 0);
  light.castShadow = false;
  g.add(light);
  const lamp = lampToggle(name, [light], [shadeMat], [intensity], 0.9);
  pick(g, [0.4, 0.6, 0.4], [0, 0.3, 0], () => (lamp.on ? `Tắt ${name.toLowerCase()}` : `Bật ${name.toLowerCase()}`), () => {
    lamp.set(!lamp.on); toast(`${lamp.on ? '💡 Bật' : '💡 Tắt'} ${name.toLowerCase()}`);
  });
  return lamp;
}

/** Potted plants. kind: 'fig' | 'olive' | 'palm' */
export function plant(parent, x, z, kind = 'fig', s = 1, seed = 4) {
  const g = group(parent, x, 0, z);
  g.scale.setScalar(s);
  const rr = rand(seed);
  const potColor = kind === 'fig' ? 0xe5ded2 : 0x2c2c2e;
  lathe(g, [[0.001, 0], [0.17, 0], [0.22, 0.4], [0.24, 0.42], [0.22, 0.42], [0.2, 0.38]], solid(potColor, 0.55), 0, 0, 0);
  cyl(g, 0.2, 0.2, 0.02, solid(0x2e2218, 1), 0, 0.4, 0, { seg: 24, cast: false });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, side: THREE.DoubleSide });
  const leafGeo = new THREE.SphereGeometry(1, 14, 8);
  const count = kind === 'olive' ? 120 : 34;
  const inst = new THREE.InstancedMesh(leafGeo, leafMat, count);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
  const trunkH = kind === 'fig' ? 1.35 : kind === 'olive' ? 1.1 : 0.5;
  if (kind !== 'palm') cyl(g, 0.018, 0.03, trunkH, solid(0x5b4630, 0.9), 0, 0.4 + trunkH / 2, 0, { seg: 8 });
  for (let i = 0; i < count; i++) {
    const t = i / count;
    let px, py, pz, sx, sy, sz;
    if (kind === 'fig') {
      const a = i * 2.4, ht = 0.65 + t * 1.15;
      px = Math.cos(a) * (0.12 + 0.2 * (1 - t)); pz = Math.sin(a) * (0.12 + 0.2 * (1 - t)); py = ht;
      sx = 0.12; sy = 0.02; sz = 0.19;
    } else if (kind === 'olive') {
      const a = i * 2.4, rad = 0.12 + Math.sqrt(rr()) * 0.4;
      px = Math.cos(a) * rad; pz = Math.sin(a) * rad; py = 0.9 + rr() * 0.85;
      sx = 0.035; sy = 0.008; sz = 0.11;
    } else {
      const a = i * 2.4;
      px = Math.cos(a) * 0.12; pz = Math.sin(a) * 0.12; py = 0.55 + t * 0.4;
      sx = 0.04; sy = 0.008; sz = 0.55;
    }
    const a = Math.atan2(pz, px);
    e.set(0.5 + rr() * 0.6, -a + Math.PI / 2, (rr() - 0.5) * 0.4, 'YXZ');
    q.setFromEuler(e);
    const lo = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
    m4.compose(new THREE.Vector3(px + lo.x * sz * 0.5, py + 0.4, pz + lo.z * sz * 0.5), q, new THREE.Vector3(sx, sy, sz));
    inst.setMatrixAt(i, m4);
    const base = kind === 'olive' ? [0.38, 0.45, 0.32] : [0.13, 0.33, 0.12];
    c.setRGB(base[0] * (0.8 + rr() * 0.4), base[1] * (0.8 + rr() * 0.4), base[2] * (0.8 + rr() * 0.4));
    inst.setColorAt(i, c);
  }
  inst.castShadow = true; inst.receiveShadow = true;
  g.add(inst);
  return g;
}

/** Abstract sculpture on a plinth. */
export function statue(parent, x, y, z, color = 0xd8d1c4) {
  const g = group(parent, x, y, z);
  const mat = solid(color, 0.45);
  lathe(g, [[0.001, 0], [0.16, 0], [0.18, 0.03], [0.18, 0.04], [0.1, 0.07], [0.09, 0.14], [0.14, 0.2], [0.12, 0.3], [0.05, 0.4], [0.07, 0.46], [0.001, 0.5]], mat);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.018, 16, 48), M.brass);
  ring.position.set(0, 0.34, 0); ring.rotation.set(0.4, 0.7, 0); ring.castShadow = true;
  g.add(ring);
  return g;
}

export function pictureFrame(parent, w, h, tex, x, y, z, ry = 0, frameMat = M.blackMetal, matte = true) {
  const g = group(parent, x, y, z, ry);
  const fw = 0.035;
  box(g, w, h, 0.035, frameMat, 0, 0, 0);
  if (matte) box(g, w - fw * 2, h - fw * 2, 0.04, solid(0xf2eee6, 0.9), 0, 0, 0.003, { cast: false });
  const m = matte ? 0.07 : 0;
  const art = new THREE.Mesh(new THREE.PlaneGeometry(w - fw * 2 - m * 2, h - fw * 2 - m * 2), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 }));
  art.position.z = 0.0245;
  art.receiveShadow = true;
  g.add(art);
  return g;
}
