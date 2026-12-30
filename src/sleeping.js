import * as THREE from 'three';
import { scene, ROOM, box, rbox, cyl, sphere, plane, group, collide, collideLocal, interactive, pick, toast, blob, updaters } from './core.js';
import { M, solid, fabric, leather, rug } from './materials.js';
import { books, vase, tableLamp, plant, pictureFrame, statue } from './props.js';
import { artTexture, canvasTexture } from './textures.js';

const { hx, hz, h } = ROOM;

export function buildSleeping() {
  // ----- Walnut slat feature wall behind the bed (west wall) -----
  const wallZ0 = -4.9, wallZ1 = 1.45;
  const wl = wallZ1 - wallZ0;
  box(scene, 0.03, h, wl, solid(0x120d09, 1), -hx + 0.015, h / 2, (wallZ0 + wallZ1) / 2, { cast: false });
  box(scene, 0.03, h, wl, M.slats, -hx + 0.045, h / 2, (wallZ0 + wallZ1) / 2);
  // warm wall washer LED at the top and a vertical lit niche
  const ledM = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.05, 0.55) });
  box(scene, 0.03, 0.03, wl, ledM, -hx + 0.1, h - 0.3, (wallZ0 + wallZ1) / 2, { cast: false });
  const wash = new THREE.SpotLight(0xffc27a, 14, 6, 1.1, 1, 2);
  wash.position.set(-hx + 0.25, h - 0.25, -1.5);
  wash.target.position.set(-hx, 1.4, -1.5);
  scene.add(wash, wash.target);

  // ----- Area rug -----
  const rugM = rug(0xd9d0c0, 0xa89a82, 0x7d6f5a);
  const rg = new THREE.PlaneGeometry(3.9, 3.7);
  const rugMesh = new THREE.Mesh(rg, rugM);
  rugMesh.rotation.x = -Math.PI / 2; rugMesh.rotation.z = -Math.PI / 2;
  rugMesh.position.set(-3.9, 0.012, -1.5);
  rugMesh.receiveShadow = true;
  scene.add(rugMesh);

  // ----- King bed (head at west wall) -----
  const bed = group(scene, -hx, 0, -1.5);
  bed.updateMatrixWorld(true);
  const wood = M.walnutSatin;
  // headboard: upholstered panel
  rbox(bed, 0.14, 1.35, 2.5, 0.04, fabric(0x8a7e70, 1), 0.07, 0.675, 0);
  for (let i = 0; i < 4; i++) rbox(bed, 0.05, 1.1, 0.5, 0.02, fabric(0x8a7e70, 1), 0.16, 0.7, -0.9 + i * 0.6);
  // base frame
  box(bed, 2.25, 0.12, 2.1, M.blackMetal, 1.22, 0.12, 0, { cast: false });
  box(bed, 2.3, 0.2, 2.16, wood, 1.2, 0.28, 0);
  // under-bed LED glow
  const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.3, 0.85, 0.45) });
  box(bed, 2.1, 0.01, 1.96, glow, 1.18, 0.06, 0, { cast: false });
  blob(bed, 3.0, 2.8, 1.3, 0, 0.003, 0.55);
  // mattress
  rbox(bed, 2.08, 0.26, 1.96, 0.07, fabric(0xf0ebe2, 1), 1.18, 0.51, 0, { seg: 6 });
  // duvet with overhang
  const duv = rbox(bed, 1.7, 0.15, 2.12, 0.06, fabric(0xf4f0e8, 1, 0.6), 1.5, 0.67, 0, { seg: 8 });
  box(bed, 0.001, 0.001, 0.001, M.white, 0, 0, 0, { cast: false }).visible = false;
  // folded duvet roll
  const roll = cyl(bed, 0.085, 0.085, 2.0, fabric(0xf4f0e8, 1, 0.6), 0.7, 0.78, 0, { seg: 24 });
  roll.rotation.x = Math.PI / 2;
  // throw blanket at the foot
  rbox(bed, 0.5, 0.05, 2.0, 0.02, fabric(0xa68e72, 1), 2.1, 0.76, 0, { seg: 6 });
  rbox(bed, 0.1, 0.1, 2.0, 0.04, fabric(0xa68e72, 1), 2.35, 0.7, 0, { seg: 6 });
  // pillows
  const pw = fabric(0xfbf8f2, 1, 0.6);
  for (const s of [-1, 1]) {
    const eu = rbox(bed, 0.16, 0.6, 0.6, 0.07, fabric(0xf4f0e8, 1, 0.6), 0.25, 0.98, s * 0.52, { seg: 8 });
    eu.rotation.z = 0.12;
    const sl = rbox(bed, 0.48, 0.14, 0.7, 0.06, pw, 0.5, 0.71, s * 0.52, { seg: 8 });
    sl.rotation.y = s * 0.04; sl.rotation.z = -0.06;
  }
  const c1 = rbox(bed, 0.12, 0.38, 0.38, 0.05, fabric(0x8f8a6b, 1), 0.7, 0.83, -0.2, { seg: 6 });
  c1.rotation.set(0.1, 0.35, -0.55);
  const c2 = rbox(bed, 0.12, 0.34, 0.5, 0.05, fabric(0x4f5d63, 1), 0.78, 0.83, 0.38, { seg: 6 });
  c2.rotation.set(0, -0.4, -0.5);
  collide(-hx, -hx + 2.42, -1.5 - 1.1, -1.5 + 1.1, 0.7);
  collide(-hx, -hx + 0.2, -1.5 - 1.25, -1.5 + 1.25, 1.35);
  pick(bed, [2.4, 0.8, 2.2], [1.2, 0.7, 0], 'Chạm vào chăn ga', () => toast('🛏️ Chăn ga cotton mềm mại, gối lông vũ êm ái.'));

  // ----- Nightstands (floating, walnut) -----
  const ns = (zSign, lampName) => {
    const g = group(scene, -hx, 0, -1.5 + zSign * 1.45);
    box(g, 0.42, 0.34, 0.56, wood, 0.25, 0.43, 0);
    box(g, 0.405, 0.012, 0.545, solid(0x1a1410, 1), 0.25, 0.255, 0, { cast: false });
    box(g, 0.01, 0.1, 0.34, M.brass, 0.47, 0.5, 0);
    box(g, 0.01, 0.1, 0.34, M.brass, 0.47, 0.36, 0, { cast: false }).visible = true;
    const glowM = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.3, 0.85, 0.45) });
    box(g, 0.38, 0.008, 0.5, glowM, 0.25, 0.24, 0, { cast: false });
    collideLocal(g, 0.25, 0, 0.42, 0.56, 0.6);
    const lamp = tableLamp(g, 0.2, 0.6, zSign * 0.1, lampName, { intensity: 5 });
    return g;
  };
  const left = ns(-1, 'Đèn ngủ trái');
  const right = ns(1, 'Đèn ngủ phải');
  // left: books + digital clock
  books(left, 3, 0.3, 0.6, 0.18, 0.3, 4);
  const clock = canvasTexture(128, 64, () => {});
  const drawClock = () => {
    const { ctx } = clock;
    ctx.fillStyle = '#0a0a0a'; ctx.fillRect(0, 0, 128, 64);
    ctx.fillStyle = '#ffb35a'; ctx.font = 'bold 40px monospace'; ctx.textAlign = 'center';
    const d = new Date();
    ctx.fillText(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`, 64, 46);
    clock.tex.needsUpdate = true;
  };
  drawClock(); setInterval(drawClock, 10000);
  const cb = rbox(left, 0.14, 0.07, 0.06, 0.015, solid(0x222, 0.4), 0.32, 0.645, -0.1);
  const cs = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.045), new THREE.MeshBasicMaterial({ map: clock.tex, toneMapped: false }));
  cs.position.set(0, 0, 0.031); cb.add(cs);
  cb.rotation.y = -1.2;
  // right: vase of flowers + book
  vase(right, 0.28, 0.6, 0.12, { h: 0.2, r: 0.06, color: 0xe9e4da, flowers: 9, seed: 5 });
  books(right, 2, 0.3, 0.6, -0.12, -0.3, 8);

  // ----- Art above bed (triptych) -----
  [[-0.62, 'abstract'], [0, 'line'], [0.62, 'abstract']].forEach(([dz, k], i) => {
    const tex = artTexture(k).tex;
    const f = pictureFrame(scene, 0.52, 0.8, tex, -hx + 0.12, 2.15, -1.5 + dz * 1.3, Math.PI / 2, M.blackMetal);
    f.rotation.y = Math.PI / 2;
  });
  const artG = group(scene, -hx + 0.15, 2.15, -1.5);
  pick(artG, [0.2, 0.9, 2.2], [0, 0, 0], 'Ngắm tranh nghệ thuật', () => toast('🖼️ Bộ ba tranh trừu tượng đặt riêng cho phòng ngủ.'));

  // ----- Bench at the foot of the bed -----
  const bench = group(scene, -hx + 2.95, 0, -1.5);
  rbox(bench, 0.45, 0.14, 1.7, 0.05, leather(0x6b4a32), 0, 0.42, 0, { seg: 6 });
  for (const z of [-0.75, 0.75]) { box(bench, 0.4, 0.34, 0.04, M.blackMetal, 0, 0.17, z); }
  box(bench, 0.04, 0.04, 1.5, M.blackMetal, 0, 0.1, 0);
  blob(bench, 0.9, 2.1, 0, 0, 0.003, 0.5);
  collideLocal(bench, 0, 0, 0.46, 1.72, 0.5);
  pick(bench, [0.6, 0.6, 1.9], [0, 0.4, 0], 'Chạm vào ghế băng da', () => toast('🪑 Ghế băng bọc da bò thật, chân thép đen.'));
}
