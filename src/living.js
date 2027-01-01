import * as THREE from 'three';
import { scene, ROOM, box, rbox, cyl, sphere, lathe, group, collide, collideLocal, interactive, pick, toast, blob, updaters } from './core.js';
import { M, solid, fabric, leather, rug } from './materials.js';
import { books, vase, tableLamp, plant, statue } from './props.js';
import { canvasTexture } from './textures.js';
import { lampToggle } from './shell.js';

const { hz, h } = ROOM;

export function buildLiving() {
  // ----- Stone feature wall + TV -----
  const CX = 1.3;
  box(scene, 4.4, h, 0.07, M.stone, CX, h / 2, hz - 0.035);
  // brass inlay lines
  box(scene, 0.015, h, 0.08, M.brass, CX - 2.2, h / 2, hz - 0.035, { cast: false });
  box(scene, 0.015, h, 0.08, M.brass, CX + 2.2, h / 2, hz - 0.035, { cast: false });

  const tv = group(scene, CX, 0, hz - 0.07, Math.PI);
  tv.updateMatrixWorld(true);
  const tvW = 1.45, tvH = 0.82, tvY = 1.5;
  rbox(tv, tvW + 0.02, tvH + 0.02, 0.035, 0.008, solid(0x0b0b0c, 0.4, 0.5), 0, tvY, 0.025);
  const offMat = new THREE.MeshStandardMaterial({ color: 0x060607, roughness: 0.06, metalness: 0.6, envMapIntensity: 1.5 });
  const scr = canvasTexture(640, 360, () => {});
  const onMat = new THREE.MeshBasicMaterial({ map: scr.tex, toneMapped: false });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(tvW, tvH), offMat);
  screen.position.set(0, tvY, 0.044);
  tv.add(screen);
  // ambilight glow behind the TV
  const amb = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.02, 0.02, 0.02) });
  box(tv, tvW + 0.1, 0.02, 0.01, amb, 0, tvY + tvH / 2 + 0.02, 0.0, { cast: false });
  box(tv, tvW + 0.1, 0.02, 0.01, amb, 0, tvY - tvH / 2 - 0.02, 0.0, { cast: false });
  const tvLight = new THREE.PointLight(0x88aaff, 0, 5, 2);
  tvLight.position.set(0, tvY - 0.2, 0.6);
  tv.add(tvLight);

  // Console (floating, walnut) with LED underglow
  box(tv, 2.3, 0.3, 0.4, M.walnutSatin, 0, 0.5, 0.25);
  box(tv, 2.2, 0.01, 0.01, solid(0x120d09, 1), 0, 0.5, 0.45, { cast: false });
  for (let i = -1; i <= 1; i++) box(tv, 0.01, 0.26, 0.38, M.blackMetal, i * 0.74, 0.5, 0.25, { cast: false });
  const underglow = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.3, 0.8, 0.4) });
  box(tv, 2.2, 0.01, 0.3, underglow, 0, 0.345, 0.25, { cast: false });
  // Decor on the console
  rbox(tv, 0.9, 0.06, 0.1, 0.02, solid(0x151517, 0.4), -0.05, 0.68, 0.18);
  vase(tv, -0.9, 0.65, 0.2, { h: 0.32, r: 0.08, color: 0xcfc4b0, flowers: 0, kind: 'tall' });
  vase(tv, 0.95, 0.65, 0.22, { h: 0.22, r: 0.07, color: 0x3d4a45, flowers: 7, seed: 9 });
  books(tv, 4, 0.72, 0.65, 0.2, 0.15, 21);
  statue(tv, -0.55, 0.65, 0.2, 0xe3dccf).scale.setScalar(0.45);
  collideLocal(tv, 0, 0.25, 2.3, 0.4, 0.65);
  blob(tv, 2.6, 0.7, 0, 0.25, 0.003, 0.25);

  const modes = ['off', 'aurora', 'fire'];
  let mode = 0;
  const drawTV = (t) => {
    const { ctx, w, h: H } = scr;
    if (mode === 1) {
      ctx.fillStyle = '#04101f'; ctx.fillRect(0, 0, w, H);
      for (let i = 0; i < 70; i++) { ctx.fillStyle = `rgba(255,255,255,${(i % 7) / 14})`; ctx.fillRect((i * 97) % w, (i * 53) % (H * 0.6), 2, 2); }
      for (let b = 0; b < 4; b++) {
        const g = ctx.createLinearGradient(0, 0, 0, H * 0.7);
        const hue = 120 + b * 40 + Math.sin(t + b) * 20;
        g.addColorStop(0, `hsla(${hue},90%,60%,0)`); g.addColorStop(0.5, `hsla(${hue},90%,60%,0.5)`); g.addColorStop(1, `hsla(${hue},90%,60%,0)`);
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, H);
        for (let x = 0; x <= w; x += 10) ctx.lineTo(x, 70 + b * 28 + Math.sin(x * 0.012 + t * (0.5 + b * 0.2) + b) * 55);
        ctx.lineTo(w, H); ctx.fill();
      }
      ctx.fillStyle = '#05080c'; ctx.beginPath(); ctx.moveTo(0, H);
      for (let x = 0; x <= w; x += 20) ctx.lineTo(x, H - 50 - Math.abs(Math.sin(x * 0.03)) * 40);
      ctx.lineTo(w, H); ctx.fill();
    } else if (mode === 2) {
      ctx.fillStyle = '#120905'; ctx.fillRect(0, 0, w, H);
      ctx.fillStyle = '#2a1a10'; ctx.fillRect(0, H - 60, w, 60);
      for (let i = 0; i < 26; i++) {
        const x = w / 2 + (Math.sin(t * 3 + i * 1.7) * 90) * (i / 26) + (i - 13) * 11;
        const hh = 90 + Math.sin(t * 7 + i) * 40 + 80 * (1 - Math.abs(i - 13) / 13);
        const g = ctx.createLinearGradient(0, H - 70, 0, H - 70 - hh);
        g.addColorStop(0, 'rgba(255,200,60,0.9)'); g.addColorStop(0.5, 'rgba(255,100,20,0.7)'); g.addColorStop(1, 'rgba(120,20,0,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, H - 70 - hh / 2, 18, hh / 2, 0, 0, 7); ctx.fill();
      }
      ctx.fillStyle = '#3a2412'; ctx.fillRect(w / 2 - 150, H - 78, 300, 22); ctx.fillRect(w / 2 - 120, H - 98, 240, 20);
    }
    scr.tex.needsUpdate = true;
  };
  const setMode = (m) => {
    mode = m;
    screen.material = m ? onMat : offMat;
    tvLight.intensity = m ? 2.2 : 0;
    tvLight.color.set(m === 2 ? 0xff8a3a : 0x6fb4ff);
    const c = m === 2 ? [1.4, 0.6, 0.15] : [0.3, 0.9, 1.2];
    amb.color.setRGB(...(m ? c : [0.02, 0.02, 0.02]));
    if (m) drawTV(0);
  };
  const tvTarget = pick(tv, [1.6, 1.0, 0.3], [0, tvY, 0.1], () => (mode === 0 ? 'Bật TV' : `Đổi kênh (đang: ${['', 'Cực quang', 'Lò sưởi'][mode]})`), () => {
    setMode((mode + 1) % 3);
    toast(['📺 Đã tắt TV', '📺 Kênh: Cực quang thư giãn', '🔥 Kênh: Lò sưởi'][mode]);
  });
  let acc = 0;
  updaters.push((dt, t) => { if (!mode) return; acc += dt; if (acc > 0.1) { acc = 0; drawTV(t); } });

  // ----- Living rug -----
  const rm = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 3.0), rug(0xc4baa8, 0x8d7f6a, 0x5d5446));
  rm.rotation.x = -Math.PI / 2; rm.position.set(CX, 0.012, 3.0); rm.receiveShadow = true;
  scene.add(rm);

  // ----- Sofa (3-seat, bouclé greige) -----
  const sofa = group(scene, CX, 0, 1.6);
  sofa.updateMatrixWorld(true);
  const sf = fabric(0xb6ab9a, 1, 0.5);
  box(sofa, 2.7, 0.08, 0.9, M.blackMetal, 0, 0.1, 0.02);
  for (const x of [-1.25, 1.25]) for (const z of [-0.38, 0.4]) cyl(sofa, 0.025, 0.02, 0.06, M.brass, x, 0.03, z, { seg: 12 });
  rbox(sofa, 2.9, 0.22, 1.0, 0.07, sf, 0, 0.26, 0, { seg: 6 });
  rbox(sofa, 2.9, 0.62, 0.22, 0.09, sf, 0, 0.62, -0.4, { seg: 6 });
  for (const s of [-1, 1]) rbox(sofa, 0.22, 0.52, 1.0, 0.09, sf, s * 1.34, 0.44, 0, { seg: 6 });
  for (let i = -1; i <= 1; i++) {
    rbox(sofa, 0.82, 0.16, 0.8, 0.06, sf, i * 0.84, 0.46, 0.08, { seg: 6 });
    const bk = rbox(sofa, 0.8, 0.46, 0.2, 0.08, sf, i * 0.84, 0.74, -0.24, { seg: 6 });
    bk.rotation.x = -0.18;
  }
  const pil = [[-1.0, 0xc7a874, 0.5], [-0.6, 0x5d6a62, -0.4], [1.0, 0x8f5a43, -0.5], [0.62, 0xe7e0d2, 0.45]];
  pil.forEach(([x, col, r]) => {
    const p = rbox(sofa, 0.4, 0.4, 0.13, 0.05, fabric(col, 1, 0.4), x, 0.72, -0.05, { seg: 5 });
    p.rotation.set(-0.35, r * 0.5, r * 0.15);
  });
  rbox(sofa, 0.5, 0.05, 0.9, 0.02, fabric(0x7e6f60, 1, 0.5), 1.0, 0.56, 0.08, { seg: 3 }).rotation.z = 0.05;
  blob(sofa, 3.4, 1.7, 0, 0, 0.003, 0.5);
  collide(CX - 1.5, CX + 1.5, 1.6 - 0.55, 1.6 + 0.55, 0.55);
  pick(sofa, [3.0, 0.9, 1.1], [0, 0.55, 0], 'Chạm vào sofa', () => toast('🛋️ Sofa vải bouclé, khung gỗ sồi, đệm mút D40 êm ái.'));

  // ----- Coffee table -----
  const ct = group(scene, CX, 0, 3.1);
  rbox(ct, 1.3, 0.04, 0.7, 0.015, M.marble, 0, 0.36, 0, { seg: 3 });
  for (const x of [-0.58, 0.58]) { box(ct, 0.025, 0.34, 0.6, M.brass, x, 0.17, 0); box(ct, 0.025, 0.02, 0.6, M.brass, x, 0.0, 0); }
  box(ct, 1.2, 0.02, 0.03, M.brass, 0, 0.1, 0);
  box(ct, 0.5, 0.012, 0.3, M.walnut, -0.25, 0.386, 0.05);
  const candle = cyl(ct, 0.035, 0.035, 0.07, solid(0xe8dfcf, 0.7), -0.35, 0.426, 0.05, { seg: 20 });
  vase(ct, -0.15, 0.392, 0.05, { h: 0.12, r: 0.045, color: 0x7d8f86, flowers: 0, kind: 'tall' });
  books(ct, 3, 0.3, 0.38, -0.05, 0.2, 31);
  sphere(ct, 0.05, M.brass, 0.3, 0.50, -0.05, { seg: 20 });
  blob(ct, 1.6, 1.0, 0, 0, 0.014, 0.35);
  collide(CX - 0.68, CX + 0.68, 3.1 - 0.38, 3.1 + 0.38, 0.4);
  pick(ct, [1.4, 0.4, 0.8], [0, 0.3, 0], 'Xem bàn trà đá marble', () => toast('🪨 Bàn trà mặt đá marble Carrara, chân đồng thau.'));

  // ----- Armchairs -----
  const chair = (x, ry) => {
    const a = group(scene, x, 0, 3.1, ry);
    const lt = leather(0x8d5b37);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const leg = cyl(a, 0.016, 0.012, 0.22, M.walnut, sx * 0.3, 0.11, sz * 0.28, { seg: 10 });
      leg.rotation.set(sz * -0.12, 0, sx * 0.12);
    }
    rbox(a, 0.78, 0.14, 0.76, 0.06, lt, 0, 0.3, 0, { seg: 6 });
    rbox(a, 0.7, 0.14, 0.7, 0.07, lt, 0, 0.4, 0.02, { seg: 6 });
    const bk = rbox(a, 0.78, 0.55, 0.14, 0.07, lt, 0, 0.68, -0.34, { seg: 6 });
    bk.rotation.x = -0.2;
    for (const s of [-1, 1]) rbox(a, 0.11, 0.2, 0.7, 0.05, lt, s * 0.38, 0.55, 0.02, { seg: 5 });
    rbox(a, 0.38, 0.38, 0.1, 0.05, fabric(0xdad2c2, 1, 0.4), 0.0, 0.62, -0.15, { seg: 4 }).rotation.x = -0.35;
    blob(a, 1.1, 1.1, 0, 0, 0.003, 0.5);
    pick(a, [0.9, 0.9, 0.9], [0, 0.45, 0], 'Chạm vào ghế thư giãn', () => toast('🪑 Ghế bành bọc da bò thuộc thảo mộc, ngồi rất êm.'));
    return a;
  };
  chair(-0.5, Math.PI / 2);
  chair(3.1, -Math.PI / 2);
  collide(-0.95, -0.05, 2.65, 3.55, 0.5);
  collide(2.65, 3.55, 2.65, 3.55, 0.5);

  // ----- Side table next to sofa + floor arc lamp -----
  const st = group(scene, 3.25, 0, 1.55);
  cyl(st, 0.26, 0.26, 0.03, M.marble, 0, 0.5, 0, { seg: 40 });
  cyl(st, 0.02, 0.02, 0.48, M.brass, 0, 0.25, 0, { seg: 12 });
  cyl(st, 0.17, 0.17, 0.015, M.brass, 0, 0.01, 0, { seg: 28 });
  const cup = lathe(st, [[0.001, 0], [0.032, 0], [0.036, 0.075], [0.032, 0.075]], solid(0xefe9de, 0.3), 0.08, 0.515, 0.05);
  books(st, 2, -0.04, 0.515, -0.05, 0.6, 12);
  collide(3.0, 3.5, 1.3, 1.8, 0.52);

  const fl = group(scene, -0.45, 0, 1.45);
  cyl(fl, 0.17, 0.18, 0.05, M.marble, 0, 0.025, 0, { seg: 40 });
  const curve = new THREE.CatmullRomCurve3([[0, 0.05, 0], [0, 1.3, 0], [0.12, 1.85, 0], [0.5, 2.05, 0.12], [0.85, 1.95, 0.4], [0.95, 1.8, 0.55]].map((p) => new THREE.Vector3(...p)));
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.01, 10), M.brass);
  tube.castShadow = true; fl.add(tube);
  const shadeMat = new THREE.MeshStandardMaterial({ color: 0xf2e6d2, emissive: 0xffc885, emissiveIntensity: 0.9, roughness: 1, side: THREE.DoubleSide });
  const shade = lathe(fl, [[0.001, 0.14], [0.06, 0.13], [0.13, 0.08], [0.18, 0.0], [0.17, -0.0]], shadeMat, 0.95, 1.75, 0.55, { cast: false });
  shade.position.y = 1.62;
  const fl_light = new THREE.PointLight(0xffc885, 6, 7, 2);
  fl_light.position.set(0.95, 1.72, 0.55);
  fl.add(fl_light);
  const flamp = lampToggle('Đèn cây', [fl_light], [shadeMat], [6], 0.9);
  pick(fl, [0.5, 2.0, 0.5], [0, 1.0, 0], () => (flamp.on ? 'Tắt đèn đứng' : 'Bật đèn đứng'), () => {
    flamp.set(!flamp.on); toast(flamp.on ? '💡 Đèn đứng: bật' : '💡 Đèn đứng: tắt');
  });
  collide(-0.65, -0.25, 1.25, 1.65, 1.0);

  // ----- Plants -----
  const p1 = plant(scene, 3.05, 4.5, 'fig', 1.1, 3);
  pick(p1, [0.8, 2, 0.8], [0, 1.0, 0], 'Chăm sóc cây cảnh', () => toast('🌿 Cây bàng Singapore: ưa sáng, tưới nước mỗi tuần.'));
  collide(2.75, 3.35, 4.2, 4.8, 0.45);
  const p2 = plant(scene, -0.5, 4.55, 'olive', 1.0, 6);
  pick(p2, [0.9, 2, 0.9], [0, 1.0, 0], 'Chăm sóc cây ô liu', () => toast('🫒 Cây ô liu trong chậu gốm đen.'));
  collide(-0.8, -0.2, 4.25, 4.85, 0.45);
}
