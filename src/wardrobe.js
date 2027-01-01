import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { scene, ROOM, box, rbox, cyl, sphere, lathe, group, collide, collideLocal, interactive, pick, toast, blob, updaters, rand } from './core.js';
import { M, solid, fabric, leather, rug } from './materials.js';
import { lampToggle } from './shell.js';
import { vase } from './props.js';

// HDR-safe mirror shader: the default Reflector shader uses an overlay blend that breaks above 1.0.
const MirrorShader = {
  name: 'MirrorShader',
  uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix;
    varying vec4 vUv;
    void main() {
      vUv = textureMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform vec3 color;
    uniform sampler2D tDiffuse;
    varying vec4 vUv;
    void main() {
      vec3 base = max(texture2DProj(tDiffuse, vUv).rgb, vec3(0.0));
      gl_FragColor = vec4(min(base * color, vec3(60.0)), 1.0);
    }`,
};
const { hx, hz } = ROOM;
const H = 3.62;
const CLOTH = [0xf1ede4, 0x1f2a38, 0xcfc6b4, 0x3d3a37, 0x7b8a8c, 0xa27a5c, 0xe6dfd0, 0x2b3c33, 0x8c6b5a, 0xb9b6ae, 0x5a6577, 0xd8c9ad];

const clothGeo = new RoundedBoxGeometry(0.04, 1, 0.5, 2, 0.012);
const hangerGeo = new THREE.BoxGeometry(0.008, 0.03, 0.42);

function hangSection(parent, bw, railY, len, seed) {
  cyl(parent, 0.011, 0.011, bw - 0.04, M.brushed, 0, railY, 0, { seg: 10, rot: [0, 0, Math.PI / 2], cast: false }).rotation.z = Math.PI / 2;
  const n = Math.floor((bw - 0.14) / 0.055);
  const inst = new THREE.InstancedMesh(clothGeo, fabric(0xffffff, 1, 0.3), n);
  const hang = new THREE.InstancedMesh(hangerGeo, solid(0x1a1a1a, 0.5), n);
  const r = rand(seed), m4 = new THREE.Matrix4(), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const hl = len * (0.85 + r() * 0.2);
    const x = -bw / 2 + 0.08 + i * ((bw - 0.16) / (n - 1));
    m4.compose(new THREE.Vector3(x, railY - 0.05 - hl / 2, 0), new THREE.Quaternion(), new THREE.Vector3(1, hl, 0.5 + r() * 0.12));
    inst.setMatrixAt(i, m4);
    m4.makeTranslation(x, railY - 0.03, 0); hang.setMatrixAt(i, m4);
    c.setHex(CLOTH[Math.floor(r() * CLOTH.length)]); inst.setColorAt(i, c);
  }
  inst.castShadow = true; inst.receiveShadow = true;
  parent.add(inst, hang);
}
function foldedStack(parent, x, y, z, w, d, cnt, seed) {
  const r = rand(seed);
  let yy = y;
  for (let i = 0; i < cnt; i++) {
    const hh = 0.03 + r() * 0.025;
    rbox(parent, w, hh, d, 0.01, fabric(CLOTH[Math.floor(r() * CLOTH.length)], 1, 0.3), x + (r() - 0.5) * 0.01, yy + hh / 2, z, { seg: 2 });
    yy += hh;
  }
}
function shoes(parent, y, bw, seed) {
  const r = rand(seed);
  const n = 4;
  const sg = new RoundedBoxGeometry(0.1, 0.075, 0.29, 3, 0.03);
  const inst = new THREE.InstancedMesh(sg, leather(0xffffff), n * 2);
  const sole = new THREE.InstancedMesh(new THREE.BoxGeometry(0.105, 0.012, 0.3), solid(0xe9e4da, 0.8), n * 2);
  const m4 = new THREE.Matrix4(), c = new THREE.Color();
  const cols = [0x1b1b1d, 0x5a3b26, 0xe9e5dc, 0x2c3947, 0x8a6a48, 0x111111];
  for (let i = 0; i < n * 2; i++) {
    const x = -bw / 2 + 0.14 + (i % n) * ((bw - 0.28) / (n - 1)) + (Math.floor(i / n) ? 0.0 : 0), z = Math.floor(i / n) ? -0.1 : 0.0;
    m4.makeTranslation(x, y + 0.05, 0.02 + (i % 2) * 0.0); inst.setMatrixAt(i, m4);
    m4.makeTranslation(x, y + 0.006, 0.02); sole.setMatrixAt(i, m4);
    c.setHex(cols[(i + Math.floor(r() * 3)) % cols.length]); inst.setColorAt(i, c);
  }
  inst.castShadow = true; parent.add(inst, sole);
}

function bay(parent, cx, bw, type, seed, doorSign) {
  const g = group(parent, cx, 0, 0);
  const inner = M.walnut;
  box(g, 0.025, H, 0.6, inner, -bw / 2, H / 2 + 0.08, 0);
  box(g, bw, 0.03, 0.6, inner, 0, H + 0.08, 0);
  box(g, bw, 0.08, 0.56, solid(0x0e0e0e, 0.6), 0, 0.04, 0.02);
  box(g, bw - 0.02, H, 0.02, solid(0x3a2c20, 0.9), 0, H / 2 + 0.08, -0.29, { cast: false });
  const ledM = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.25, 0.8) });
  ledM.userData.onColor = ledM.color.clone(); ledM.userData.offColor = new THREE.Color(0.05, 0.05, 0.05);
  box(g, 0.012, H - 0.1, 0.012, ledM, -bw / 2 + 0.03, H / 2 + 0.08, 0.26, { cast: false });
  box(g, 0.012, H - 0.1, 0.012, ledM, bw / 2 - 0.03, H / 2 + 0.08, 0.26, { cast: false });
  const shelf = (y, d = 0.55) => box(g, bw - 0.02, 0.025, d, M.walnut, 0, y, -0.01);
  if (type === 'hang') {
    shelf(1.95);
    hangSection(g, bw, 3.4, 0.95, seed);
    hangSection(g, bw, 1.85, 1.35, seed + 3);
    shelf(3.55);
    foldedStack(g, 0, 3.57, -0.05, 0.4, 0.3, 4, seed + 1);
    foldedStack(g, 0, 0.1, 0.0, 0.3, 0.4, 0, seed);
    rbox(g, 0.4, 0.2, 0.35, 0.02, leather(0xa88360), 0, 0.2, 0.0, { seg: 3 }); // bags / boxes on floor
  } else if (type === 'shelf') {
    for (let i = 0; i < 8; i++) {
      const y = 0.42 + i * 0.38;
      shelf(y);
      foldedStack(g, -0.22, y + 0.013, 0, 0.36, 0.34, 4 + (i % 3), seed + i);
      foldedStack(g, 0.22, y + 0.013, 0, 0.36, 0.34, 3 + ((i + 1) % 4), seed + 20 + i);
    }
  } else {
    for (let i = 0; i < 4; i++) { const y = 0.3 + i * 0.28; shelf(y); shoes(g, y + 0.013, bw, seed + i); }
    for (let i = 0; i < 5; i++) {
      const y = 1.5 + i * 0.42;
      const gl = box(g, bw - 0.02, 0.015, 0.5, M.glass, 0, y, 0.0, { cast: false });
      // accessories on display shelves
      const r = rand(seed + i * 7);
      if (i % 2 === 0) {
        rbox(g, 0.28, 0.2, 0.12, 0.03, leather([0x2a2420, 0xa07a54, 0xdcd2c0][i % 3]), -0.2, y + 0.11, 0.05, { seg: 4 });
        cyl(g, 0.045, 0.045, 0.03, M.brass, 0.2, y + 0.02, 0.1, { seg: 20 });
        cyl(g, 0.07, 0.07, 0.025, fabric(0xc9bfa9, 1, 0.3), 0.18, y + 0.03, -0.05, { seg: 24 });
      } else {
        for (let k = 0; k < 3; k++) { const bt = lathe(g, [[0.001, 0], [0.025, 0], [0.026, 0.07], [0.012, 0.09], [0.012, 0.12], [0.001, 0.12]], M.glass, -0.22 + k * 0.1, y + 0.01, 0.05); }
        rbox(g, 0.2, 0.05, 0.12, 0.012, solid(0x1d1d1d, 0.5), 0.2, y + 0.03, 0.0, { seg: 3 });
        for (let k = 0; k < 4; k++) cyl(g, 0.026, 0.026, 0.02, solid(0xe6e0d4, 0.4), 0.2 - 0.05 + (k % 2) * 0.1, y + 0.07 + Math.floor(k / 2) * 0.0, 0, { seg: 16 });
      }
    }
  }
  // glass door with bronze frame (hinged)
  const hinge = group(g, doorSign * (bw / 2 - 0.005), 0.08, 0.305);
  const door = group(hinge, -doorSign * (bw / 2 - 0.01), 0, 0);
  const dw = bw - 0.02;
  const fm = M.bronze;
  box(door, dw, 0.04, 0.025, fm, 0, 0.02, 0); box(door, dw, 0.04, 0.025, fm, 0, H - 0.02, 0);
  box(door, 0.04, H, 0.025, fm, -dw / 2 + 0.02, H / 2, 0); box(door, 0.04, H, 0.025, fm, dw / 2 - 0.02, H / 2, 0);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(dw - 0.06, H - 0.06), M.glassDark);
  glass.position.set(0, H / 2, 0); glass.renderOrder = 4; door.add(glass);
  box(door, 0.015, 0.4, 0.03, M.brass, -doorSign * (dw / 2 - 0.06), H * 0.5, 0.025, { cast: false });
  let open = false, target = 0;
  pick(door, [dw, H * 0.8, 0.3], [0, H * 0.5, 0.1], () => (open ? 'Đóng cửa tủ' : 'Mở cửa tủ kính'), () => {
    open = !open; target = open ? doorSign * 1.9 : 0; toast(open ? '👔 Cửa tủ đã mở' : '👔 Đã đóng cửa tủ');
  });
  updaters.push((dt) => { hinge.rotation.y += (target - hinge.rotation.y) * Math.min(1, dt * 5); });
  return { g, ledM };
}

export function buildWardrobe(renderer) {
  const leds = [];
  const types = ['hang', 'shelf', 'shoes'];
  // West segment (z 1.5 .. 4.4)
  const bw = 0.97;
  const W = group(scene, -hx + 0.3, 0, 1.5 + (bw * 3) / 2, Math.PI / 2);
  W.updateMatrixWorld(true);
  types.forEach((t, i) => leds.push(bay(W, (i - 1) * bw, bw, t, 10 + i * 5, i % 2 ? 1 : -1).ledM));
  box(W, bw * 3 + 0.03, 0.03, 0.6, M.walnut, 0, H + 0.1, 0);
  box(W, 0.025, H, 0.6, M.walnut, bw * 1.5 + 0.0, H / 2 + 0.08, 0);
  collide(-hx, -hx + 0.62, 1.5, 1.5 + bw * 3, 3.6);
  // South segment (x -5.4 .. -2.4)
  const bw2 = 1.0;
  const S = group(scene, -3.9, 0, hz - 0.3, Math.PI);
  S.updateMatrixWorld(true);
  ['shoes', 'hang', 'shelf'].forEach((t, i) => leds.push(bay(S, (i - 1) * bw2, bw2, t, 40 + i * 5, i % 2 ? 1 : -1).ledM));
  box(S, bw2 * 3 + 0.03, 0.03, 0.6, M.walnut, 0, H + 0.1, 0);
  box(S, 0.025, H, 0.6, M.walnut, bw2 * 1.5, H / 2 + 0.08, 0);
  collide(-5.4, -2.4, hz - 0.62, hz, 3.6);
  // corner filler
  box(scene, 0.6, H + 0.1, 0.6, M.walnut, -hx + 0.3, (H + 0.1) / 2, hz - 0.3);

  // Wardrobe LED lighting (toggle on island)
  const lw = new THREE.PointLight(0xffd8a0, 3.5, 5, 2); lw.position.set(-5.1, 2.0, 2.95); scene.add(lw);
  const ls = new THREE.PointLight(0xffd8a0, 3.5, 5, 2); ls.position.set(-3.9, 2.0, 4.3); scene.add(ls);
  const led = lampToggle('Đèn LED tủ', [lw, ls], leds, [3.5, 3.5], 0);

  // ----- Island with accessories display -----
  const isl = group(scene, -3.7, 0, 2.85);
  box(isl, 1.5, 0.82, 0.62, M.walnutSatin, 0, 0.43, 0);
  box(isl, 1.54, 0.04, 0.66, M.marble, 0, 0.86, 0);
  for (let i = 0; i < 3; i++) { box(isl, 0.46, 0.22, 0.01, M.walnut, -0.5 + i * 0.5, 0.62, 0.315); box(isl, 0.12, 0.012, 0.012, M.brass, -0.5 + i * 0.5, 0.7, 0.325, { cast: false }); }
  box(isl, 1.5, 0.05, 0.6, solid(0x0e0e0e, 0.6), 0, 0.025, 0, { cast: false });
  rbox(isl, 0.5, 0.05, 0.3, 0.012, leather(0x2b2623), -0.4, 0.905, 0.0, { seg: 3 });
  for (let i = 0; i < 4; i++) cyl(isl, 0.022, 0.022, 0.014, i % 2 ? M.brass : solid(0xcfd2d4, 0.25, 1), -0.52 + i * 0.07, 0.94, 0.0, { seg: 20 });
  vase(isl, 0.4, 0.88, 0.0, { h: 0.18, r: 0.06, color: 0xd9d0c0, flowers: 5, seed: 2 });
  rbox(isl, 0.22, 0.07, 0.16, 0.012, solid(0x151515, 0.35), 0.1, 0.92, 0.12, { seg: 3 });
  blob(isl, 1.9, 1.0, 0, 0, 0.003, 0.4);
  collide(-3.7 - 0.78, -3.7 + 0.78, 2.85 - 0.33, 2.85 + 0.33, 0.88);
  pick(isl, [1.6, 0.5, 0.7], [0, 0.65, 0], () => (led.on ? 'Tắt đèn LED tủ quần áo' : 'Bật đèn LED tủ quần áo'), () => {
    led.set(!led.on); toast(led.on ? '✨ Đèn LED tủ: bật' : '✨ Đèn LED tủ: tắt');
  });
  const wr = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.1), rug(0xcfc5b2, 0xa89b84, 0x7b6f5c));
  wr.rotation.x = -Math.PI / 2; wr.rotation.z = Math.PI / 2; wr.position.set(-3.7, 0.012, 2.85); wr.receiveShadow = true; scene.add(wr);

  // ----- Full-length mirror (planar reflection) -----
  const mx = -1.85, mw = 0.95, mh = 2.3, my = 1.3;
  const mir = group(scene, mx, my, hz - 0.03, Math.PI);
  box(mir, mw + 0.1, mh + 0.1, 0.04, M.brass, 0, 0, -0.015);
  const refl = new Reflector(new THREE.PlaneGeometry(mw, mh), {
    clipBias: 0.003, textureWidth: 512, textureHeight: 1024, color: 0xd5d5d5, shader: MirrorShader,
  });
  refl.position.z = 0.012;
  mir.add(refl);
  const fallback = new THREE.Mesh(new THREE.PlaneGeometry(mw, mh), new THREE.MeshStandardMaterial({ color: 0xcfd6da, metalness: 1, roughness: 0.04 }));
  fallback.position.z = 0.012; fallback.visible = false; mir.add(fallback);
  pick(mir, [mw, mh, 0.3], [0, 0, 0.2], 'Soi gương', () => toast('🪞 Gương toàn thân viền đồng thau.'));
  return { setMirror(on) { refl.visible = on; fallback.visible = !on; } };
}
