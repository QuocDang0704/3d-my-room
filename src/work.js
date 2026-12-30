import * as THREE from 'three';
import { scene, ROOM, box, rbox, cyl, sphere, lathe, group, collide, collideLocal, interactive, pick, toast, blob, updaters } from './core.js';
import { M, solid, fabric, leather, rug } from './materials.js';
import { books, vase, plant, pictureFrame } from './props.js';
import { canvasTexture, artTexture } from './textures.js';
import { lampToggle } from './shell.js';
import { music } from './audio.js';

const { hx } = ROOM;
export const state = { pcOn: true };

export function buildWork() {
  const D = group(scene, hx - 0.8, 0, -2.75, -Math.PI / 2);
  D.updateMatrixWorld(true);
  const top = 0.75;
  // rug under chair area
  const rm = rug(0x4b5258, 0x2f3438, 0x8a8f90);
  const rugM = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.2), rm);
  rugM.rotation.x = -Math.PI / 2; rugM.rotation.z = Math.PI / 2;
  rugM.position.set(hx - 1.9, 0.012, -2.75); rugM.receiveShadow = true; scene.add(rugM);

  // desk top and frame
  box(D, 1.9, 0.04, 0.75, M.walnutSatin, 0, top - 0.02, -0.4);
  for (const s of [-1, 1]) {
    box(D, 0.04, top - 0.04, 0.7, M.blackMetal, s * 0.9, (top - 0.04) / 2, -0.4);
    box(D, 0.05, 0.03, 0.72, M.blackMetal, s * 0.9, 0.015, -0.4);
  }
  box(D, 1.76, 0.3, 0.02, M.walnut, 0, 0.52, -0.7);
  box(D, 1.76, 0.03, 0.03, M.blackMetal, 0, 0.64, -0.2, { cast: false });
  collideLocal(D, 0, -0.4, 1.95, 0.78, top);
  // LED under desk
  const edge = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.9, 0.5, 1.4) });
  box(D, 1.7, 0.008, 0.01, edge, 0, top - 0.045, -0.04, { cast: false });
  // desk mat
  box(D, 0.95, 0.005, 0.4, fabric(0x25282b, 1), 0, top + 0.0025, -0.2, { cast: false });

  // ---- Monitors ----
  const screens = [];
  const mkScreen = (draw) => {
    const t = canvasTexture(640, 360, () => {});
    const s = { ...t, draw, on: true };
    screens.push(s);
    return s;
  };
  const code = ['import { Room } from "./house";', 'const bed = new King();', 'const light = warm(2700);', 'room.add(bed, desk, sofa);', 'function relax() {', '  tv.play("fireplace");', '  lamp.dim(0.4);', '}', 'while (day) { work(); }', '// quiet focus mode', 'npm run build -- --prod', '✔ built in 151ms', 'git push origin main'];
  const left = mkScreen((ctx, w, h, t) => {
    ctx.fillStyle = '#10151c'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#1a222d'; ctx.fillRect(0, 0, w, 26);
    ctx.fillStyle = '#ff5f56'; ctx.beginPath(); ctx.arc(14, 13, 5, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffbd2e'; ctx.beginPath(); ctx.arc(32, 13, 5, 0, 7); ctx.fill();
    ctx.fillStyle = '#27c93f'; ctx.beginPath(); ctx.arc(50, 13, 5, 0, 7); ctx.fill();
    ctx.font = '17px monospace';
    const off = Math.floor(t * 1.2);
    for (let i = 0; i < 14; i++) {
      const line = code[(off + i) % code.length];
      ctx.fillStyle = '#4b5563'; ctx.fillText(String((off + i) % 99 + 1).padStart(2, ' '), 10, 52 + i * 22);
      ctx.fillStyle = ['#7fd6ff', '#a5e075', '#e6c07b', '#c792ea'][(off + i) % 4];
      ctx.fillText(line, 44, 52 + i * 22);
    }
    if (Math.floor(t * 2) % 2) { ctx.fillStyle = '#fff'; ctx.fillRect(44, h - 40, 9, 17); }
  });
  const right = mkScreen((ctx, w, h, t) => {
    ctx.fillStyle = '#0d1117'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#e6edf3'; ctx.font = 'bold 22px sans-serif'; ctx.fillText('Dashboard', 20, 38);
    for (let b = 0; b < 3; b++) { ctx.fillStyle = '#161b22'; ctx.fillRect(20 + b * 200, 56, 180, 80); ctx.fillStyle = ['#58a6ff', '#3fb950', '#d29922'][b]; ctx.font = 'bold 30px sans-serif'; ctx.fillText(String(Math.round(40 + 30 * Math.sin(t + b))), 34 + b * 200, 108); }
    ctx.strokeStyle = '#58a6ff'; ctx.lineWidth = 3; ctx.beginPath();
    for (let x = 0; x <= 600; x += 6) { const y = 250 + Math.sin(x * 0.02 + t * 1.5) * 38 + Math.sin(x * 0.07 + t) * 12; x ? ctx.lineTo(20 + x, y) : ctx.moveTo(20, y); }
    ctx.stroke();
  });
  const monM = solid(0x0e0e10, 0.5);
  const mons = [];
  [[-0.36, 0.17, left], [0.36, -0.17, right]].forEach(([x, ry, scr]) => {
    const g = group(D, x, top, -0.5);
    g.rotation.y = ry;
    box(g, 0.2, 0.012, 0.17, M.blackMetal, 0, 0.006, 0.02);
    box(g, 0.035, 0.22, 0.02, M.blackMetal, 0, 0.12, -0.01);
    rbox(g, 0.63, 0.37, 0.022, 0.006, monM, 0, 0.3, -0.03, { seg: 3 });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.34), new THREE.MeshBasicMaterial({ map: scr.tex, toneMapped: false }));
    mesh.position.set(0, 0.3, -0.018);
    g.add(mesh);
    scr.mesh = mesh;
    mons.push(g);
    pick(g, [0.7, 0.5, 0.3], [0, 0.3, 0], () => (state.pcOn ? 'Tắt máy tính' : 'Bật máy tính'), togglePC);
  });

  // ---- Keyboard (mechanical, RGB underglow), mouse ----
  const kb = group(D, 0, top + 0.005, -0.2);
  rbox(kb, 0.44, 0.022, 0.14, 0.006, solid(0x1c1d20, 0.5, 0.2), 0, 0.011, 0);
  const keyGeo = new THREE.BoxGeometry(0.0265, 0.013, 0.0265);
  const keys = new THREE.InstancedMesh(keyGeo, solid(0xd6d3cc, 0.6), 5 * 15);
  const m4 = new THREE.Matrix4();
  let ki = 0;
  for (let r = 0; r < 5; r++) for (let c = 0; c < 15; c++) {
    m4.makeTranslation(-0.2 + c * 0.0285, 0.027, -0.05 + r * 0.0275);
    keys.setMatrixAt(ki++, m4);
  }
  keys.castShadow = true; kb.add(keys);
  const kbGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.3, 1) });
  box(kb, 0.43, 0.004, 0.005, kbGlow, 0, 0.004, 0.07, { cast: false });
  rbox(D, 0.065, 0.03, 0.11, 0.014, solid(0x1c1d20, 0.45), 0.4, top + 0.02, -0.22, { seg: 6 });

  // ---- PC tower with RGB (on the floor, glass panel facing the room) ----
  const pc = group(D, -1.27, 0, -0.33);
  rbox(pc, 0.22, 0.48, 0.46, 0.012, solid(0x141416, 0.45, 0.4), 0, 0.26, 0, { seg: 3 });
  for (let i = 0; i < 2; i++) box(pc, 0.22, 0.02, 0.46, solid(0x141416, 0.5), 0, 0.02, 0, { cast: false });
  const rgbM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 0.9, 1.2) });
  const rgbMats = [rgbM];
  for (let i = 0; i < 3; i++) {
    const fan = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.006, 8, 28), rgbM);
    fan.rotation.y = Math.PI / 2; fan.position.set(0.0, 0.14 + i * 0.16, -0.14);
    // fans face +x (glass side is +x in the tower's frame): rotate tower later
    pc.add(fan);
    const hub = new THREE.Mesh(new THREE.CircleGeometry(0.075, 20), solid(0x0a0a0c, 0.6));
    hub.rotation.y = Math.PI / 2; hub.position.set(0.1, 0.14 + i * 0.16, -0.14);
    fan.position.x = 0.105; pc.add(hub);
  }
  box(pc, 0.012, 0.05, 0.3, solid(0x050505, 0.4), 0.105, 0.2, 0.08, { cast: false });
  box(pc, 0.005, 0.006, 0.3, rgbM, 0.113, 0.18, 0.08, { cast: false });
  box(pc, 0.005, 0.5, 0.006, rgbM, 0.113, 0.26, 0.205, { cast: false });
  const glassPanel = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.46), new THREE.MeshPhysicalMaterial({ color: 0x050505, roughness: 0.05, transparent: true, opacity: 0.35, envMapIntensity: 1.5 }));
  glassPanel.rotation.y = Math.PI / 2; glassPanel.position.set(0.111, 0.26, 0);
  pc.add(glassPanel);
  pc.rotation.y = -Math.PI / 2; // glass side faces the room (+z of desk frame)
  pc.position.set(-1.27, 0, -0.33);
  collideLocal(D, -1.27, -0.33, 0.5, 0.26, 0.5);
  const pcLight = new THREE.PointLight(0x55ccff, 0.6, 2.2, 2);
  pcLight.position.set(-1.27, 0.35, 0.05);
  D.add(pcLight);
  pick(pc, [0.6, 0.6, 0.4], [0.1, 0.3, 0], () => (state.pcOn ? 'Tắt máy tính' : 'Bật máy tính'), togglePC);

  // ---- Speakers ----
  const spk = (x) => {
    const g = group(D, x, top, -0.5);
    rbox(g, 0.13, 0.24, 0.16, 0.012, solid(0x161618, 0.5), 0, 0.12, 0);
    const w1 = cyl(g, 0.045, 0.045, 0.01, solid(0x303034, 0.6), 0, 0.075, 0.082, { seg: 28 }); w1.rotation.x = Math.PI / 2;
    const w2 = cyl(g, 0.02, 0.02, 0.01, solid(0x303034, 0.6), 0, 0.185, 0.082, { seg: 20 }); w2.rotation.x = Math.PI / 2;
    return g;
  };
  const sL = spk(-0.84), sR = spk(0.84);
  [sL, sR].forEach((s) => pick(s, [0.3, 0.4, 0.3], [0, 0.15, 0], () => (music.playing ? 'Tắt nhạc' : 'Phát nhạc thư giãn'), () => {
    music.toggle(); toast(music.playing ? '🎵 Đang phát nhạc thư giãn' : '🎵 Đã tắt nhạc');
  }));

  // ---- Headphone stand ----
  const hs = group(D, 0.68, top, -0.18);
  cyl(hs, 0.07, 0.08, 0.012, M.brushed, 0, 0.006, 0, { seg: 24 });
  cyl(hs, 0.008, 0.008, 0.22, M.brushed, 0, 0.12, 0, { seg: 8 });
  const hp = group(hs, 0, 0.2, 0);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.009, 10, 32, Math.PI), solid(0x141416, 0.6));
  band.position.y = 0.0; band.castShadow = true; hp.add(band);
  for (const s of [-1, 1]) {
    const cup = cyl(hp, 0.052, 0.052, 0.04, solid(0x1a1a1c, 0.5), s * 0.085, -0.01, 0, { seg: 32 });
    cup.rotation.z = Math.PI / 2;
    const pad = cyl(hp, 0.048, 0.05, 0.02, leather(0x2a2a2a), s * 0.07, -0.01, 0, { seg: 28 });
    pad.rotation.z = Math.PI / 2;
  }
  pick(hs, [0.3, 0.4, 0.3], [0, 0.2, 0], 'Xem tai nghe', () => toast('🎧 Tai nghe chống ồn đặt trên giá đỡ nhôm.'));

  // ---- Desk lamp (articulated) ----
  const dl = group(D, -0.8, top, -0.33);
  cyl(dl, 0.07, 0.075, 0.02, M.blackMetal, 0, 0.01, 0, { seg: 28 });
  const a1 = group(dl, 0, 0.02, 0); a1.rotation.z = -0.35;
  cyl(a1, 0.007, 0.007, 0.36, M.blackMetal, 0, 0.18, 0, { seg: 10 });
  const a2 = group(a1, 0, 0.36, 0); a2.rotation.z = 1.1;
  cyl(a2, 0.007, 0.007, 0.32, M.blackMetal, 0, 0.16, 0, { seg: 10 });
  const head = group(a2, 0, 0.32, 0); head.rotation.z = 0.9;
  const headM = new THREE.MeshStandardMaterial({ color: 0xfff1d4, emissive: 0xffe2b0, emissiveIntensity: 1.5, roughness: 0.6 });
  const cone = cyl(head, 0.025, 0.06, 0.1, M.blackMetal, 0, 0.03, 0, { seg: 24, open: true });
  cyl(head, 0.055, 0.055, 0.004, headM, 0, -0.02, 0, { seg: 24, cast: false });
  const dls = new THREE.SpotLight(0xffe0b5, 8, 4, 0.7, 0.7, 2);
  head.add(dls); dls.position.set(0, -0.02, 0);
  const tgt = new THREE.Object3D(); head.add(tgt); tgt.position.set(0, -1, 0); dls.target = tgt;
  const deskLamp = lampToggle('Đèn bàn', [dls], [headM], [8], 1.5);
  pick(dl, [0.3, 0.6, 0.3], [0, 0.3, 0], () => (deskLamp.on ? 'Tắt đèn bàn' : 'Bật đèn bàn'), () => {
    deskLamp.set(!deskLamp.on); toast(deskLamp.on ? '💡 Đèn bàn: bật' : '💡 Đèn bàn: tắt');
  });

  // ---- Small desk items ----
  const mug = lathe(D, [[0.001, 0], [0.036, 0], [0.04, 0.09], [0.036, 0.09], [0.034, 0.005]], solid(0xefe9de, 0.3), 0.55, top, -0.08);
  mug.position.set(0.6, top, 0.0 - 0.0);
  const nb = group(D, 0.78, top, -0.4);
  box(nb, 0.2, 0.02, 0.28, solid(0xd8d0c0, 0.8), 0, 0.01, 0, { rot: [0, 0.3, 0] });
  box(nb, 0.2, 0.012, 0.28, leather(0x30363b), 0.0, 0.026, 0, { rot: [0, 0.3, 0] });
  // plant on the desk
  const succ = group(D, -0.95 + 0.08, top, -0.62);
  cyl(succ, 0.045, 0.035, 0.07, M.ceramic, 0, 0.035, 0, { seg: 20 });
  for (let i = 0; i < 9; i++) {
    const l = sphere(succ, 0.03, solid(0x5f8f5a, 0.7), Math.cos(i) * 0.02, 0.095, Math.sin(i) * 0.02, { seg: 8, scale: [0.4, 1.6, 0.3] });
    l.rotation.set(Math.sin(i) * 0.7, 0, -Math.cos(i) * 0.7);
  }

  // ---- Ergonomic chair ----
  const ch = group(scene, 4.75, 0, -2.7);
  ch.rotation.y = Math.PI / 2 - 0.2;
  const fab = fabric(0x232629, 1, 0.3);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const leg = box(ch, 0.34, 0.03, 0.05, M.blackMetal, Math.cos(a) * 0.17, 0.07, Math.sin(a) * 0.17);
    leg.rotation.y = -a;
    const cas = sphere(ch, 0.025, solid(0x101010, 0.5), Math.cos(a) * 0.33, 0.035, Math.sin(a) * 0.33, { seg: 12 });
  }
  cyl(ch, 0.03, 0.03, 0.34, M.brushed, 0, 0.26, 0, { seg: 16 });
  cyl(ch, 0.05, 0.05, 0.06, M.blackMetal, 0, 0.42, 0, { seg: 16 });
  rbox(ch, 0.52, 0.09, 0.5, 0.04, fab, 0, 0.5, 0, { seg: 6 });
  const back = group(ch, 0, 0.55, -0.24);
  back.rotation.x = -0.15;
  rbox(back, 0.48, 0.58, 0.05, 0.02, fab, 0, 0.3, 0, { seg: 4 });
  rbox(back, 0.36, 0.16, 0.06, 0.03, fabric(0x3c4144, 1, 0.3), 0, 0.2, 0.05, { seg: 4 });
  rbox(back, 0.28, 0.16, 0.06, 0.04, fab, 0, 0.69, 0.0, { seg: 4 });
  cyl(back, 0.01, 0.01, 0.12, M.blackMetal, 0, 0.62, -0.01, { seg: 8 });
  for (const s of [-1, 1]) {
    box(ch, 0.03, 0.2, 0.04, M.blackMetal, s * 0.27, 0.62, -0.12);
    rbox(ch, 0.07, 0.03, 0.26, 0.012, fab, s * 0.27, 0.74, -0.04, { seg: 3 });
  }
  blob(ch, 0.9, 0.9, 0, 0, 0.003, 0.45);
  collide(4.4, 5.1, -3.05, -2.35, 0.5);
  pick(ch, [0.7, 1.1, 0.7], [0, 0.6, 0], 'Xem ghế công thái học', () => toast('💺 Ghế công thái học: tựa lưng lưới, đỡ thắt lưng, tay vịn 3D.'));

  // ---- State / toggling ----
  function togglePC() {
    state.pcOn = !state.pcOn;
    screens.forEach((s) => (s.on = state.pcOn));
    pcLight.intensity = state.pcOn ? 0.6 : 0;
    rgbMats.forEach((m) => (m.userData.visible = state.pcOn));
    toast(state.pcOn ? '💻 Máy tính: bật' : '💻 Máy tính: tắt');
  }
  let acc = 0, tt = 0;
  updaters.push((dt, t) => {
    tt = t; acc += dt;
    const c = new THREE.Color().setHSL((t * 0.08) % 1, 0.85, 0.5);
    const k = state.pcOn ? 1.4 : 0.02;
    rgbM.color.copy(c).multiplyScalar(k);
    edge.color.copy(c).multiplyScalar(state.pcOn ? 1.1 : 0.1);
    kbGlow.color.copy(c).offsetHSL(0.3, 0, 0).multiplyScalar(state.pcOn ? 1.2 : 0.05);
    pcLight.color.copy(c);
    if (acc > 0.25) {
      acc = 0;
      screens.forEach((s) => {
        const { ctx, w, h } = s;
        if (s.on) s.draw(ctx, w, h, t); else { ctx.fillStyle = '#050506'; ctx.fillRect(0, 0, w, h); }
        s.tex.needsUpdate = true;
      });
    }
  });
}
