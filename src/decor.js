import * as THREE from 'three';
import { scene, ROOM, box, rbox, cyl, sphere, lathe, group, collide, collideLocal, interactive, pick, toast, blob, updaters, rand } from './core.js';
import { M, solid, fabric, leather } from './materials.js';
import { vase, plant, statue, pictureFrame, books } from './props.js';
import { artTexture, canvasTexture } from './textures.js';

const { hx, hz, h } = ROOM;
const QUOTES = [
  '📖 "Nhà là nơi trái tim ở lại."',
  '📖 Một cuốn sách kiến trúc nội thất đã được đánh dấu nhiều trang.',
  '📖 "Đơn giản là đỉnh cao của sự tinh tế." - Leonardo da Vinci',
  '🏺 Chiếc bình gốm thủ công đặt giữa kệ.',
];

export function buildDecor() {
  // ----- Tall bookcase on east wall -----
  const B = group(scene, hx - 0.2, 0, 0.9, -Math.PI / 2);
  B.updateMatrixWorld(true);
  const bw = 2.4, bh = 2.5, bd = 0.38;
  const wood = M.walnutSatin;
  box(B, 0.03, bh, bd, wood, -bw / 2, bh / 2, 0);
  box(B, 0.03, bh, bd, wood, bw / 2, bh / 2, 0);
  box(B, bw + 0.03, 0.03, bd, wood, 0, bh, 0);
  box(B, bw, bh, 0.02, solid(0x2a1f17, 0.9), 0, bh / 2, -bd / 2 + 0.01, { cast: false });
  // base cabinet with doors
  box(B, bw, 0.08, bd, solid(0x0e0e0e, 0.6), 0, 0.04, 0);
  box(B, bw, 0.03, bd, wood, 0, 0.83, 0);
  for (let i = 0; i < 4; i++) {
    box(B, bw / 4 - 0.01, 0.72, 0.02, wood, -bw / 2 + bw / 8 + (i * bw) / 4, 0.46, bd / 2 - 0.01);
    box(B, 0.012, 0.16, 0.014, M.brass, -bw / 2 + bw / 8 + (i * bw) / 4 + (i % 2 ? -0.1 : 0.1), 0.6, bd / 2 + 0.01, { cast: false });
  }
  const shelfYs = [1.25, 1.65, 2.05];
  shelfYs.forEach((y) => box(B, bw, 0.025, bd, wood, 0, y, 0));
  const ledM = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.05, 0.6) });
  [0.83, ...shelfYs, bh].forEach((y) => box(B, bw - 0.1, 0.008, 0.01, ledM, 0, y - 0.02, bd / 2 - 0.04, { cast: false }));
  // vertical dividers
  box(B, 0.02, bh - 0.85, bd, wood, -0.4, 0.85 + (bh - 0.85) / 2, 0);
  box(B, 0.02, bh - 0.85, bd, wood, 0.8, 0.85 + (bh - 0.85) / 2, 0);

  // Books (instanced) on the 4 open shelves
  const rows = [0.845, 1.265, 1.665, 2.065];
  const bookGeo = new THREE.BoxGeometry(1, 1, 1);
  const maxBooks = 160;
  const bi = new THREE.InstancedMesh(bookGeo, new THREE.MeshStandardMaterial({ roughness: 0.75 }), maxBooks);
  const r = rand(77);
  const m4 = new THREE.Matrix4(), c = new THREE.Color(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const pal = [0x2e3f4f, 0x8a3b2f, 0xd9cfbd, 0x4f6b57, 0xb59255, 0x1f1f22, 0x6b4f6f, 0xe8e2d4, 0x3d5a73, 0xa58f6f];
  let n = 0;
  const gaps = []; // places for decor objects: [row, x]
  rows.forEach((y, ri) => {
    const clear = (ri === 3 ? 0.4 : 0.34);
    [[-bw / 2 + 0.03, -0.41], [-0.39, 0.79], [0.81, bw / 2 - 0.03]].forEach(([x0, x1], si) => {
      let x = x0 + 0.02;
      const limit = x1 - 0.02;
      const bookEnd = limit - ((ri + si) % 2 ? 0.34 : 0.18);
      while (x < bookEnd && n < maxBooks) {
        const w = 0.028 + r() * 0.035, hh = 0.2 + r() * (clear - 0.2) - 0.02, d = 0.22 + r() * 0.06;
        m4.compose(new THREE.Vector3(x + w / 2, y + hh / 2 + 0.013, 0.0), q.identity(), new THREE.Vector3(w, hh, d));
        bi.setMatrixAt(n, m4); c.setHex(pal[Math.floor(r() * pal.length)]); bi.setColorAt(n, c); n++;
        x += w + 0.002;
      }
      gaps.push([ri, (bookEnd + limit) / 2, y]);
    });
  });
  bi.count = n; bi.castShadow = true; bi.receiveShadow = true;
  B.add(bi);
  // Decor objects in the gaps
  gaps.forEach(([ri, x, y], i) => {
    const t = (ri * 3 + i) % 6;
    const yy = y + 0.013;
    if (t === 0) vase(B, x, yy, 0.0, { h: 0.26, r: 0.07, color: 0xd7cdb9, kind: 'round' });
    else if (t === 1) statue(B, x, yy, 0.0, 0xe0d8c8).scale.setScalar(0.55);
    else if (t === 2) { books(B, 3, x, yy, 0.0, 0.2, 5 + i); }
    else if (t === 3) vase(B, x, yy, 0.0, { h: 0.2, r: 0.06, color: 0x3a4a47, flowers: 6, seed: i });
    else if (t === 4) { const g = group(B, x, yy, 0); cyl(g, 0.07, 0.05, 0.1, M.ceramic, 0, 0.05, 0, { seg: 24 }); for (let k = 0; k < 7; k++) { const l = sphere(g, 0.05, solid(0x4f8a4f, 0.7), Math.cos(k * 1.1) * 0.07, 0.16 + (k % 3) * 0.04, Math.sin(k * 1.1) * 0.07, { seg: 8, scale: [1.2, 0.35, 0.7] }); l.rotation.y = -k * 1.1; } }
    else pictureFrame(B, 0.2, 0.26, artTexture('abstract').tex, x, yy + 0.13, 0.05, 0, M.brass, false).rotation.x = -0.1;
  });
  collideLocal(B, 0, 0, bw + 0.04, bd, bh);
  pick(B, [bw, bh, 0.5], [0, bh / 2, 0.1], 'Xem kệ sách', (() => { let i = 0; return () => toast(QUOTES[i++ % QUOTES.length]); })());

  // ----- Wall clock above bookcase -----
  const clk = canvasTexture(512, 512, () => {});
  const drawClock = () => {
    const { ctx } = clk;
    ctx.clearRect(0, 0, 512, 512);
    ctx.fillStyle = '#f3efe6'; ctx.beginPath(); ctx.arc(256, 256, 250, 0, 7); ctx.fill();
    ctx.strokeStyle = '#1a1a1a'; ctx.lineWidth = 6;
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(256 + Math.sin(a) * 215, 256 - Math.cos(a) * 215); ctx.lineTo(256 + Math.sin(a) * 235, 256 - Math.cos(a) * 235); ctx.stroke(); }
    const d = new Date();
    const hand = (ang, len, wd, col) => { ctx.strokeStyle = col; ctx.lineWidth = wd; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(256 - Math.sin(ang) * 30, 256 + Math.cos(ang) * 30); ctx.lineTo(256 + Math.sin(ang) * len, 256 - Math.cos(ang) * len); ctx.stroke(); };
    hand(((d.getHours() % 12) + d.getMinutes() / 60) / 12 * Math.PI * 2, 120, 14, '#1a1a1a');
    hand((d.getMinutes() + d.getSeconds() / 60) / 60 * Math.PI * 2, 185, 9, '#1a1a1a');
    hand(d.getSeconds() / 60 * Math.PI * 2, 200, 3, '#b5523b');
    ctx.fillStyle = '#c9a25a'; ctx.beginPath(); ctx.arc(256, 256, 11, 0, 7); ctx.fill();
    clk.tex.needsUpdate = true;
  };
  drawClock(); setInterval(drawClock, 1000);
  const ck = group(scene, hx - 0.03, 3.05, 0.9, -Math.PI / 2);
  cyl(ck, 0.28, 0.28, 0.04, M.brass, 0, 0, 0.0, { seg: 48 }).rotation.x = Math.PI / 2;
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.25, 48), new THREE.MeshBasicMaterial({ map: clk.tex, toneMapped: false }));
  face.position.z = 0.022; ck.add(face);
  pick(ck, [0.6, 0.6, 0.2], [0, 0, 0.1], 'Xem đồng hồ', () => toast('🕒 Bây giờ là ' + new Date().toLocaleTimeString('vi-VN')));

  // ----- Art over the desk (wide) -----
  const art1 = pictureFrame(scene, 1.5, 0.95, artTexture('wide').tex, hx - 0.03, 2.35, -2.75, -Math.PI / 2, M.walnut);
  pick(art1, [1.5, 0.95, 0.3], [0, 0, 0.1], 'Ngắm tranh phong cảnh', () => toast('🖼️ "Hoàng hôn trên đồi": tranh sơn dầu khổ lớn.'));

  // ----- Sideboard + art on east wall near the door -----
  const sb = group(scene, hx - 0.25, 0, 3.55, -Math.PI / 2);
  sb.updateMatrixWorld(true);
  box(sb, 1.7, 0.5, 0.44, M.walnutSatin, 0, 0.5, 0);
  box(sb, 1.7, 0.2, 0.4, solid(0x0e0e0e, 0.6), 0, 0.1, 0);
  for (let i = 0; i < 3; i++) box(sb, 0.5, 0.42, 0.01, M.walnut, -0.55 + i * 0.55, 0.5, 0.222);
  box(sb, 1.7, 0.03, 0.44, M.marble, 0, 0.765, 0);
  vase(sb, -0.55, 0.78, 0.0, { h: 0.36, r: 0.09, color: 0xe3dccd, flowers: 11, seed: 21 });
  statue(sb, 0.55, 0.78, 0.0, 0xcfc7b7);
  books(sb, 3, 0.1, 0.78, 0.0, 0.4, 44);
  collideLocal(sb, 0, 0, 1.7, 0.46, 0.8);
  pick(sb, [1.7, 0.9, 0.5], [0, 0.45, 0], 'Xem tủ trang trí', () => toast('🏺 Tủ trang trí gỗ óc chó, mặt đá marble.'));
  const art2 = pictureFrame(scene, 0.9, 1.25, artTexture('abstract').tex, hx - 0.03, 1.85, 3.55, -Math.PI / 2, M.brass);
  pick(art2, [0.9, 1.25, 0.3], [0, 0, 0.1], 'Ngắm tranh trừu tượng', () => toast('🖼️ "Sắc màu"- tranh trừu tượng treo khung đồng.'));

  // ----- Statue on a marble plinth near the glass -----
  const pl = group(scene, -2.4, 0, -4.1);
  box(pl, 0.4, 0.95, 0.4, M.marble, 0, 0.475, 0);
  const st = statue(pl, 0, 0.95, 0, 0xd9d0bf); st.scale.setScalar(1.6);
  blob(pl, 0.9, 0.9, 0, 0, 0.003, 0.4);
  collide(-2.62, -2.18, -4.32, -3.88, 1.0);
  pick(pl, [0.6, 1.6, 0.6], [0, 0.8, 0], 'Ngắm tượng nghệ thuật', () => toast('🗿 Tác phẩm điêu khắc trừu tượng đặt trên bệ đá marble.'));

  // ----- Floor vase with branches, plants by the glass -----
  const fv = group(scene, -5.1, 0, -4.2);
  lathe(fv, [[0.001, 0], [0.12, 0], [0.18, 0.3], [0.14, 0.7], [0.08, 0.85], [0.1, 0.9], [0.08, 0.9]], solid(0x3c3a37, 0.4), 0, 0, 0);
  const rr = rand(3);
  for (let i = 0; i < 7; i++) {
    const s = group(fv, 0, 0.8, 0);
    s.rotation.set((rr() - 0.5) * 0.7, rr() * 6, (rr() - 0.5) * 0.7);
    cyl(s, 0.006, 0.01, 1.1 + rr() * 0.4, solid(0x5a4632, 0.9), 0, 0.6, 0, { seg: 5 });
    for (let k = 0; k < 4; k++) sphere(s, 0.05, solid(0x6d8f58, 0.7), (rr() - 0.5) * 0.12, 0.7 + k * 0.18, (rr() - 0.5) * 0.12, { seg: 8, scale: [1.6, 0.3, 0.9] });
  }
  blob(fv, 0.7, 0.7, 0, 0, 0.003, 0.4);
  collide(-5.3, -4.9, -4.4, -4.0, 0.9);
  const p3 = plant(scene, 3.4, -4.3, 'palm', 1.0, 8);
  pick(p3, [1, 1.6, 1], [0, 0.8, 0], 'Chăm sóc cây', () => toast('🌴 Cây cau tiểu trâm đặt cạnh cửa kính.'));
  collide(3.1, 3.7, -4.6, -4.0, 0.45);
}
