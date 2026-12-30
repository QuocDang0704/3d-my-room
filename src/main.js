import * as THREE from 'three';

// ---------- Renderer / scene ----------
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, 1, 0.05, 50);
camera.rotation.order = 'YXZ';
camera.position.set(1.0, 1.6, 0.9);

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

// ---------- Helpers ----------
const ROOM = { x: 3, z: 2.5, h: 3 };
const colliders = [];
const clickables = [];

const mat = (color, rough = 0.8, metal = 0) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });

function box(w, h, d, material, x, y, z, parent = scene, shadow = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof material === 'number' ? mat(material) : material);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
function cyl(rt, rb, h, material, x, y, z, parent = scene, seg = 24) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), typeof material === 'number' ? mat(material) : material);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
function collider(minx, maxx, minz, maxz) { colliders.push({ minx, maxx, minz, maxz }); }
function interactive(obj, label, fn) {
  obj.userData.interact = { label: typeof label === 'function' ? label : () => label, fn };
  clickables.push(obj);
}
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return { tex: t, ctx, w, h };
}
function screenPlane(w, h, tex, x, y, z, rotY, parent = scene) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  m.position.set(x, y, z);
  m.rotation.y = rotY;
  parent.add(m);
  return m;
}

const toastEl = document.getElementById('toast');
let toastTimer;
function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2600);
}

// ---------- Lights ----------
const hemi = new THREE.HemisphereLight(0xdfeaff, 0x8a7a6a, 0.9);
scene.add(hemi);

const ceiling = new THREE.PointLight(0xfff0d6, 30, 0, 2);
ceiling.position.set(0, 2.7, 0);
scene.add(ceiling);

const sun = new THREE.SpotLight(0xfff1d0, 80, 0, 0.5, 0.6, 1.5);
sun.position.set(0.2, 2.4, -6.5);
sun.target.position.set(0.2, 0, 0);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.bias = -0.0005;
scene.add(sun, sun.target);

// ---------- Room shell ----------
function woodTexture() {
  const { tex } = canvasTex(512, 512, (ctx, w, h) => {
    const planks = 8;
    for (let i = 0; i < planks; i++) {
      const l = 40 + Math.random() * 14;
      ctx.fillStyle = `hsl(28, 45%, ${l}%)`;
      ctx.fillRect(0, (i * h) / planks, w, h / planks);
      for (let k = 0; k < 40; k++) {
        ctx.strokeStyle = `rgba(60,30,10,${Math.random() * 0.12})`;
        const y = (i * h) / planks + Math.random() * (h / planks);
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y + (Math.random() - 0.5) * 4); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(0,0,0,.45)';
      ctx.fillRect(0, (i * h) / planks, w, 2);
      const off = Math.random() * w;
      ctx.fillRect(off, (i * h) / planks, 2, h / planks);
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2.5);
  return tex;
}
const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.x * 2, ROOM.z * 2), new THREE.MeshStandardMaterial({ map: woodTexture(), roughness: 0.6 }));
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

const ceilMesh = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.x * 2, ROOM.z * 2), mat(0xf4f1ea));
ceilMesh.rotation.x = Math.PI / 2;
ceilMesh.position.y = ROOM.h;
scene.add(ceilMesh);

const wallMat = mat(0xe9e2d3, 0.95);
const T = 0.1;
const wallH = ROOM.h;
// back wall, left wall, right wall
box(ROOM.x * 2 + 2 * T, wallH, T, wallMat, 0, wallH / 2, -ROOM.z - T / 2, scene, false);
box(T, wallH, ROOM.z * 2, wallMat, -ROOM.x - T / 2, wallH / 2, 0, scene, false);
box(T, wallH, ROOM.z * 2, wallMat, ROOM.x + T / 2, wallH / 2, 0, scene, false);
// front wall with door opening at x 1.55..2.45, height 2.1
box(1.55 + ROOM.x, wallH, T, wallMat, (-ROOM.x + 1.55) / 2, wallH / 2, ROOM.z + T / 2, scene, false);
box(ROOM.x - 2.45, wallH, T, wallMat, (ROOM.x + 2.45) / 2, wallH / 2, ROOM.z + T / 2, scene, false);
box(0.9, wallH - 2.1, T, wallMat, 2.0, 2.1 + (wallH - 2.1) / 2, ROOM.z + T / 2, scene, false);
// baseboards
const baseMat = mat(0xffffff, 0.6);
box(ROOM.x * 2, 0.12, 0.03, baseMat, 0, 0.06, -ROOM.z + 0.015, scene, false);
box(0.03, 0.12, ROOM.z * 2, baseMat, -ROOM.x + 0.015, 0.06, 0, scene, false);
box(0.03, 0.12, ROOM.z * 2, baseMat, ROOM.x - 0.015, 0.06, 0, scene, false);

// hallway behind door
const hall = new THREE.Group();
scene.add(hall);
box(1.6, 0.05, 2, mat(0x9a8a78), 2.0, -0.025, ROOM.z + 1, hall, false);
box(1.6, 0.05, 2, mat(0xe0d6c4), 2.0, 2.9, ROOM.z + 1, hall, false);
box(1.6, 3, 0.05, new THREE.MeshStandardMaterial({ color: 0xd8cdb8, emissive: 0x55402a, emissiveIntensity: 0.6 }), 2.0, 1.5, ROOM.z + 2, hall, false);
box(0.05, 3, 2, wallMat, 1.2, 1.5, ROOM.z + 1, hall, false);
box(0.05, 3, 2, wallMat, 2.8, 1.5, ROOM.z + 1, hall, false);
const hallLight = new THREE.PointLight(0xffd9a0, 6, 6, 2);
hallLight.position.set(2.0, 2.4, ROOM.z + 1.2);
scene.add(hallLight);

// ---------- Rug ----------
{
  const { tex } = canvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#3b5b7a'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#f0d9a8'; ctx.lineWidth = 8; ctx.strokeRect(14, 14, w - 28, h - 28);
    ctx.strokeStyle = '#c9553d'; ctx.lineWidth = 4; ctx.strokeRect(34, 34, w - 68, h - 68);
    ctx.fillStyle = '#f0d9a8';
    ctx.beginPath(); ctx.arc(w / 2, h / 2, 40, 0, 7); ctx.fill();
    ctx.fillStyle = '#c9553d';
    ctx.beginPath(); ctx.arc(w / 2, h / 2, 22, 0, 7); ctx.fill();
  });
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.8), new THREE.MeshStandardMaterial({ map: tex, roughness: 1 }));
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(0.1, 0.01, 0.3);
  rug.receiveShadow = true;
  scene.add(rug);
}

// ---------- Window (day / night) ----------
let isNight = false;
const skyCanvas = canvasTex(256, 256, () => {});
function drawSky() {
  const { ctx, w, h } = skyCanvas;
  const g = ctx.createLinearGradient(0, 0, 0, h);
  if (isNight) { g.addColorStop(0, '#05081a'); g.addColorStop(1, '#1a2448'); }
  else { g.addColorStop(0, '#6ab7ff'); g.addColorStop(1, '#d6efff'); }
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  if (isNight) {
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 60; i++) ctx.fillRect(Math.random() * w, Math.random() * h * 0.8, 1.5, 1.5);
    ctx.fillStyle = '#f5f1cf'; ctx.beginPath(); ctx.arc(190, 60, 20, 0, 7); ctx.fill();
    ctx.fillStyle = '#05081a'; ctx.beginPath(); ctx.arc(198, 54, 18, 0, 7); ctx.fill();
  } else {
    ctx.fillStyle = '#fff3a0'; ctx.beginPath(); ctx.arc(190, 60, 22, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.9)';
    [[60, 80], [110, 110], [150, 90]].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x, y, 20, 0, 7); ctx.arc(x + 20, y + 4, 16, 0, 7); ctx.arc(x - 18, y + 5, 14, 0, 7); ctx.fill(); });
    ctx.fillStyle = '#6fae5a'; ctx.fillRect(0, h * 0.85, w, h * 0.15);
  }
  skyCanvas.tex.needsUpdate = true;
}
drawSky();
{
  const g = new THREE.Group();
  g.position.set(0.2, 1.7, -ROOM.z + 0.02);
  scene.add(g);
  const frame = mat(0xffffff, 0.5);
  screenPlane(1.6, 1.2, skyCanvas.tex, 0, 0, 0.0, 0, g);
  box(1.76, 0.08, 0.1, frame, 0, 0.64, 0.04, g, false);
  box(1.76, 0.08, 0.1, frame, 0, -0.64, 0.04, g, false);
  box(0.08, 1.28, 0.1, frame, -0.84, 0, 0.04, g, false);
  box(0.08, 1.28, 0.1, frame, 0.84, 0, 0.04, g, false);
  box(0.04, 1.2, 0.06, frame, 0, 0, 0.04, g, false);
  box(1.8, 0.05, 0.2, frame, 0, -0.67, 0.1, g, false);
  const curtainMat = mat(0xb3473d, 1);
  box(0.3, 1.5, 0.08, curtainMat, -0.95, 0, 0.1, g, false);
  box(0.3, 1.5, 0.08, curtainMat, 0.95, 0, 0.1, g, false);
  const hit = box(1.6, 1.2, 0.12, new THREE.MeshBasicMaterial({ visible: false }), 0, 0, 0.05, g, false);
  hit.userData.hit = true;
  interactive(g, () => (isNight ? 'Nhìn ra ngoài: ban đêm (đổi sang ban ngày)' : 'Nhìn ra ngoài: ban ngày (đổi sang ban đêm)'), () => {
    isNight = !isNight;
    drawSky();
    hemi.intensity = isNight ? 0.25 : 0.9;
    hemi.color.set(isNight ? 0x6677aa : 0xdfeaff);
    sun.color.set(isNight ? 0x8fa6ff : 0xfff1d0);
    sun.intensity = isNight ? 12 : 80;
    toast(isNight ? '🌙 Trời đã tối' : '☀️ Trời đã sáng');
  });
}

// ---------- Light switch + door ----------
{
  const sw = new THREE.Group();
  sw.position.set(1.2, 1.3, ROOM.z - 0.02);
  scene.add(sw);
  box(0.12, 0.18, 0.03, mat(0xffffff), 0, 0, 0, sw, false);
  const rocker = box(0.05, 0.09, 0.03, mat(0xcccccc), 0, 0.02, -0.02, sw, false);
  box(0.4, 0.4, 0.2, new THREE.MeshBasicMaterial({ visible: false }), 0, 0, -0.05, sw, false);
  let on = true;
  interactive(sw, () => (on ? 'Tắt đèn trần' : 'Bật đèn trần'), () => {
    on = !on;
    ceiling.intensity = on ? 30 : 0;
    rocker.position.y = on ? 0.02 : -0.02;
    toast(on ? '💡 Đèn trần: bật' : '💡 Đèn trần: tắt');
  });
}
const doorPivot = new THREE.Group();
doorPivot.position.set(1.55, 0, ROOM.z + 0.02);
scene.add(doorPivot);
{
  box(0.9, 2.1, 0.05, mat(0x7a4a2b, 0.6), 0.45, 1.05, 0, doorPivot);
  box(0.7, 0.8, 0.02, mat(0x6a3d21, 0.6), 0.45, 1.5, -0.03, doorPivot, false);
  box(0.7, 0.8, 0.02, mat(0x6a3d21, 0.6), 0.45, 0.55, -0.03, doorPivot, false);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 12), mat(0xd4af37, 0.3, 1));
  knob.position.set(0.8, 1.0, -0.05);
  doorPivot.add(knob);
  let open = false, target = 0;
  interactive(doorPivot, () => (open ? 'Đóng cửa' : 'Mở cửa'), () => {
    open = !open;
    target = open ? -Math.PI * 0.55 : 0;
    toast(open ? '🚪 Hành lang bên ngoài' : '🚪 Đã đóng cửa');
  });
  doorPivot.userData.update = (dt) => {
    doorPivot.rotation.y += (target - doorPivot.rotation.y) * Math.min(1, dt * 5);
  };
}

// ---------- Bed + cat ----------
const updaters = [];
{
  const g = new THREE.Group();
  g.position.set(-2.0, 0, -1.4);
  scene.add(g);
  box(1.6, 0.25, 2.2, mat(0x6b4426, 0.7), 0, 0.2, 0, g);
  box(1.5, 0.2, 2.1, mat(0xf2f2f2, 1), 0, 0.42, 0, g);
  box(1.52, 0.1, 1.5, mat(0x4a6fa5, 1), 0, 0.5, 0.3, g);
  box(1.6, 1.0, 0.1, mat(0x6b4426, 0.7), 0, 0.7, -1.1, g);
  box(0.6, 0.12, 0.35, mat(0xffffff, 1), -0.38, 0.58, -0.8, g);
  box(0.6, 0.12, 0.35, mat(0xffffff, 1), 0.38, 0.58, -0.8, g);
  [[-0.75, 1.05], [0.75, 1.05]].forEach(([x, z]) => box(0.1, 0.1, 0.1, mat(0x4a2c15), x, 0.05, z, g));
  collider(-2.8, -1.2, -2.5, -0.3);

  // cat
  const cat = new THREE.Group();
  cat.position.set(0.35, 0.58, 0.55);
  cat.rotation.y = -0.5;
  g.add(cat);
  const fur = mat(0xe0883a, 0.9);
  box(0.3, 0.2, 0.5, fur, 0, 0.1, 0, cat);
  box(0.2, 0.18, 0.2, fur, 0, 0.2, 0.3, cat);
  box(0.05, 0.07, 0.04, fur, -0.07, 0.33, 0.3, cat);
  box(0.05, 0.07, 0.04, fur, 0.07, 0.33, 0.3, cat);
  box(0.03, 0.03, 0.02, mat(0x111111), -0.05, 0.22, 0.4, cat, false);
  box(0.03, 0.03, 0.02, mat(0x111111), 0.05, 0.22, 0.4, cat, false);
  const tail = new THREE.Group();
  tail.position.set(0, 0.12, -0.25);
  cat.add(tail);
  box(0.06, 0.06, 0.3, fur, 0, 0, -0.15, tail);
  box(0.9, 0.5, 0.9, new THREE.MeshBasicMaterial({ visible: false }), 0, 0.2, 0.1, cat, false);
  let wag = 0;
  const msgs = ['Meo meo~ 🐱', 'Mèo kêu gừ gừ... purrr', 'Mèo đang muốn ngủ tiếp 😴', 'Mèo dụi đầu vào tay bạn'];
  interactive(cat, 'Vuốt ve mèo', () => { wag = 2; toast(msgs[Math.floor(Math.random() * msgs.length)]); });
  updaters.push((dt, t) => {
    wag = Math.max(0, wag - dt);
    tail.rotation.y = Math.sin(t * (wag > 0 ? 12 : 1.5)) * (wag > 0 ? 0.7 : 0.25);
    cat.position.y = 0.58 + Math.sin(t * 1.6) * 0.004;
  });
}

// ---------- Nightstand + lamp ----------
{
  const g = new THREE.Group();
  g.position.set(-0.8, 0, -2.25);
  scene.add(g);
  box(0.5, 0.5, 0.5, mat(0x8a5a35), 0, 0.25, 0, g);
  box(0.4, 0.02, 0.02, mat(0xd4af37, 0.3, 1), 0, 0.35, 0.26, g, false);
  collider(-1.05, -0.55, -2.5, -2.0);
  cyl(0.09, 0.11, 0.04, mat(0x333333), 0, 0.52, 0, g);
  cyl(0.02, 0.02, 0.25, mat(0x333333), 0, 0.65, 0, g);
  const shadeMat = new THREE.MeshStandardMaterial({ color: 0xfff0c8, emissive: 0xffc870, emissiveIntensity: 1.2, side: THREE.DoubleSide });
  const shade = cyl(0.1, 0.16, 0.2, shadeMat, 0, 0.85, 0, g);
  const light = new THREE.PointLight(0xffc870, 6, 5, 2);
  light.position.set(0, 0.85, 0);
  g.add(light);
  let on = true;
  interactive(g, () => (on ? 'Tắt đèn ngủ' : 'Bật đèn ngủ'), () => {
    on = !on;
    light.intensity = on ? 6 : 0;
    shadeMat.emissiveIntensity = on ? 1.2 : 0;
    toast(on ? '🛏️ Đèn ngủ: bật' : '🛏️ Đèn ngủ: tắt');
  });
}

// ---------- Floor lamp ----------
{
  const g = new THREE.Group();
  g.position.set(-2.6, 0, 2.1);
  scene.add(g);
  collider(-2.8, -2.4, 1.9, 2.3);
  cyl(0.18, 0.2, 0.04, mat(0x222222, 0.4, 0.6), 0, 0.02, 0, g);
  cyl(0.02, 0.02, 1.5, mat(0x222222, 0.4, 0.6), 0, 0.78, 0, g);
  const shadeMat = new THREE.MeshStandardMaterial({ color: 0xfff6e0, emissive: 0xffd9a0, emissiveIntensity: 1, side: THREE.DoubleSide });
  cyl(0.17, 0.26, 0.34, shadeMat, 0, 1.7, 0, g);
  const light = new THREE.PointLight(0xffd9a0, 8, 6, 2);
  light.position.set(0, 1.7, 0);
  g.add(light);
  let on = false;
  const apply = () => { light.intensity = on ? 8 : 0; shadeMat.emissiveIntensity = on ? 1 : 0; };
  apply();
  interactive(g, () => (on ? 'Tắt đèn cây' : 'Bật đèn cây'), () => { on = !on; apply(); toast(on ? '🪔 Đèn cây: bật' : '🪔 Đèn cây: tắt'); });
}

// ---------- Desk, monitor, chair, radio ----------
{
  const g = new THREE.Group();
  g.position.set(2.65, 0, -1.2);
  scene.add(g);
  const wood = mat(0xb98a57, 0.6);
  box(0.7, 0.05, 1.6, wood, 0, 0.75, 0, g);
  [[-0.3, -0.72], [0.3, -0.72], [-0.3, 0.72], [0.3, 0.72]].forEach(([x, z]) => box(0.05, 0.73, 0.05, mat(0x333333, 0.5, 0.5), x, 0.365, z, g));
  collider(2.25, 3, -2.0, -0.4);

  // monitor (faces -x)
  const mon = new THREE.Group();
  mon.position.set(0.15, 0.775, 0);
  g.add(mon);
  box(0.04, 0.3, 0.04, mat(0x222222), 0.05, 0.15, 0, mon);
  box(0.2, 0.02, 0.3, mat(0x222222), 0.05, 0.01, 0, mon);
  box(0.04, 0.4, 0.7, mat(0x111111), 0, 0.5, 0, mon);
  const code = [
    'const room = new Room();', 'room.add(bed, desk, cat);', 'while (true) {', '  me.explore(room);',
    '  if (tired) me.sleep();', '  else me.code();', '}', '// 3D is fun', 'git commit -m "home"', 'npm run build',
  ];
  const scr = canvasTex(512, 292, () => {});
  let scroll = 0, monitorOn = true;
  function drawMonitor() {
    const { ctx, w, h } = scr;
    ctx.fillStyle = monitorOn ? '#0d1a26' : '#050505';
    ctx.fillRect(0, 0, w, h);
    if (monitorOn) {
      ctx.font = '20px monospace';
      for (let i = 0; i < 12; i++) {
        const idx = (Math.floor(scroll) + i) % code.length;
        ctx.fillStyle = i % 3 === 0 ? '#7fd6ff' : i % 3 === 1 ? '#9bff9b' : '#ffd479';
        ctx.fillText(code[idx], 14, 26 + i * 24 - (scroll % 1) * 24);
      }
      if (Math.floor(performance.now() / 500) % 2) { ctx.fillStyle = '#fff'; ctx.fillRect(14, h - 24, 10, 18); }
    }
    scr.tex.needsUpdate = true;
  }
  screenPlane(0.64, 0.36, scr.tex, -0.025, 0.5, 0, -Math.PI / 2, mon);
  const mHit = box(0.1, 0.5, 0.8, new THREE.MeshBasicMaterial({ visible: false }), -0.03, 0.45, 0, mon, false);
  interactive(mon, () => (monitorOn ? 'Tắt máy tính' : 'Bật máy tính'), () => { monitorOn = !monitorOn; drawMonitor(); toast(monitorOn ? '💻 Máy tính: bật' : '💻 Máy tính: tắt'); });
  let acc = 0;
  updaters.push((dt) => { if (!monitorOn) return; scroll += dt * 1.2; acc += dt; if (acc > 0.1) { acc = 0; drawMonitor(); } });
  drawMonitor();
  // keyboard + mouse
  box(0.18, 0.015, 0.45, mat(0x2b2b2b), -0.12, 0.7825 + 0.0, 0.0, g);
  box(0.06, 0.02, 0.1, mat(0x2b2b2b), -0.12, 0.79, 0.4, g);
  // mug
  const mug = cyl(0.04, 0.04, 0.09, mat(0xffffff), -0.1, 0.82, -0.62, g);
  // radio
  const radio = new THREE.Group();
  radio.position.set(0.05, 0.775, -0.6 - 0.12);
  radio.position.z = -0.7;
  g.add(radio);
  box(0.2, 0.16, 0.34, mat(0x2d6a4f, 0.5), 0, 0.08, 0, radio);
  const grille = new THREE.Mesh(new THREE.CircleGeometry(0.06, 20), mat(0x111111));
  grille.rotation.y = -Math.PI / 2; grille.position.set(-0.101, 0.08, -0.08); radio.add(grille);
  box(0.01, 0.02, 0.1, mat(0xffd54a), 0, 0.15, 0.1, radio, false);
  const ant = cyl(0.004, 0.004, 0.3, mat(0xcccccc, 0.3, 1), 0.05, 0.3, 0.12, radio, 6);
  ant.rotation.z = -0.3;
  box(0.5, 0.3, 0.5, new THREE.MeshBasicMaterial({ visible: false }), 0, 0.15, 0, radio, false);
  const radioLed = new THREE.Mesh(new THREE.SphereGeometry(0.01, 8, 8), new THREE.MeshBasicMaterial({ color: 0x330000 }));
  radioLed.position.set(-0.101, 0.14, 0.1); radio.add(radioLed);
  const music = createMusic();
  interactive(radio, () => (music.playing ? 'Tắt radio' : 'Bật radio'), () => {
    music.toggle();
    radioLed.material.color.set(music.playing ? 0xff3030 : 0x330000);
    toast(music.playing ? '📻 Đang phát nhạc' : '📻 Đã tắt radio');
  });

  // chair
  const ch = new THREE.Group();
  ch.position.set(-0.85, 0, 0.1);
  ch.rotation.y = 0;
  g.add(ch);
  const cm = mat(0x333a45, 0.7);
  box(0.45, 0.06, 0.45, cm, 0, 0.48, 0, ch);
  box(0.06, 0.5, 0.45, cm, -0.2, 0.75, 0, ch);
  cyl(0.03, 0.03, 0.4, mat(0x888888, 0.3, 1), 0, 0.25, 0, ch, 8);
  cyl(0.22, 0.22, 0.03, mat(0x222222), 0, 0.03, 0, ch, 5);
  ch.position.set(-0.85, 0, 0.1);
  collider(1.55, 2.0, -1.2, -0.65);
}

// ---------- Bookshelf ----------
{
  const g = new THREE.Group();
  g.position.set(1.0, 0, -2.3);
  scene.add(g);
  const wood = mat(0x7a5230, 0.7);
  box(1.2, 2.0, 0.04, mat(0x5e3f24), 0, 1.0, -0.13, g);
  box(0.04, 2.0, 0.3, wood, -0.58, 1.0, 0, g);
  box(0.04, 2.0, 0.3, wood, 0.58, 1.0, 0, g);
  [0.02, 0.5, 0.95, 1.4, 1.98].forEach((y) => box(1.2, 0.04, 0.3, wood, 0, y, 0, g));
  const palette = [0xc0392b, 0x2980b9, 0x27ae60, 0xf1c40f, 0x8e44ad, 0xe67e22, 0x16a085, 0xecf0f1];
  [0.04, 0.52, 0.97, 1.42].forEach((y, row) => {
    let x = -0.52;
    while (x < 0.5) {
      const w = 0.04 + Math.random() * 0.04, h = 0.28 + Math.random() * 0.12;
      if (Math.random() < 0.12) { x += 0.08; continue; }
      box(w, h, 0.2, mat(palette[Math.floor(Math.random() * palette.length)], 0.8), x + w / 2, y + h / 2 + 0.02, 0, g);
      x += w + 0.005;
    }
  });
  // small trophy on top
  cyl(0.05, 0.05, 0.02, mat(0xd4af37, 0.3, 1), -0.3, 2.03, 0, g);
  cyl(0.02, 0.02, 0.1, mat(0xd4af37, 0.3, 1), -0.3, 2.09, 0, g);
  cyl(0.06, 0.03, 0.1, mat(0xd4af37, 0.3, 1), -0.3, 2.19, 0, g);
  collider(0.4, 1.6, -2.5, -2.1);
  const quotes = [
    '📖 "Hành trình vạn dặm bắt đầu từ một bước chân."',
    '📖 Cuốn sách "Clean Code" đã sờn gáy vì đọc nhiều.',
    '📖 Một tấm ảnh kẹp trong sách: bạn bè ngày xưa.',
    '📖 "Học, học nữa, học mãi."',
    '🏆 Chiếc cúp nhỏ: giải nhất cuộc thi lập trình!',
  ];
  let qi = 0;
  interactive(g, 'Xem sách', () => toast(quotes[qi++ % quotes.length]));
}

// ---------- TV, stand, sofa ----------
{
  const g = new THREE.Group();
  g.position.set(-1.0, 0, ROOM.z - 0.25);
  scene.add(g);
  box(1.8, 0.4, 0.4, mat(0x2b2b2b, 0.6), 0, 0.2, 0, g);
  box(0.02, 0.2, 0.02, mat(0xaaaaaa, 0.3, 1), 0, 0.5, 0, g);
  box(1.3, 0.75, 0.05, mat(0x0a0a0a, 0.3), 0, 0.92, 0.05, g);
  collider(-1.9, -0.1, 2.05, 2.5);

  const tv = canvasTex(320, 180, () => {});
  let tvOn = false, ch = 0;
  const channels = ['Bản tin', 'Hoạt hình', 'Phim'];
  function drawTV(t = 0) {
    const { ctx, w, h } = tv;
    if (!tvOn) { ctx.fillStyle = '#080808'; ctx.fillRect(0, 0, w, h); tv.tex.needsUpdate = true; return; }
    if (ch === 0) {
      const cols = ['#ddd', '#dd0', '#0dd', '#0d0', '#d0d', '#d00', '#00d'];
      cols.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect((i * w) / 7, 0, w / 7 + 1, h * 0.75); });
      ctx.fillStyle = '#123'; ctx.fillRect(0, h * 0.75, w, h * 0.25);
      ctx.fillStyle = '#fff'; ctx.font = '20px sans-serif'; ctx.fillText('BẢN TIN 24H', 10, h * 0.75 + 28);
    } else if (ch === 1) {
      ctx.fillStyle = '#7ed6ff'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#58b34a'; ctx.fillRect(0, h * 0.7, w, h * 0.3);
      ctx.fillStyle = '#ff5a5a'; ctx.beginPath(); ctx.arc(160 + Math.sin(t * 2) * 100, 110 - Math.abs(Math.sin(t * 4)) * 60, 18, 0, 7); ctx.fill();
    } else {
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 400; i++) { const v = Math.random() * 255; ctx.fillStyle = `rgb(${v},${v},${v})`; ctx.fillRect(Math.random() * w, Math.random() * h, 3, 3); }
      ctx.fillStyle = '#fff'; ctx.font = '16px sans-serif'; ctx.fillText('~ Phim ~', 120, h / 2);
    }
    tv.tex.needsUpdate = true;
  }
  drawTV();
  screenPlane(1.2, 0.675, tv.tex, 0, 0.92, 0.02, Math.PI, g);
  box(1.5, 1.0, 0.5, new THREE.MeshBasicMaterial({ visible: false }), 0, 0.7, -0.05, g, false);
  interactive(g, () => (!tvOn ? 'Bật TV' : `Đổi kênh (đang: ${channels[ch]}) / giữ Q để tắt`), () => {
    if (!tvOn) { tvOn = true; ch = 0; toast('📺 Kênh: ' + channels[ch]); }
    else { ch = (ch + 1) % 3; toast('📺 Kênh: ' + channels[ch]); }
    drawTV();
  });
  g.userData.off = () => { tvOn = false; drawTV(); toast('📺 Đã tắt TV'); };
  window.__tv = g;
  let acc = 0;
  updaters.push((dt, t) => { if (!tvOn) return; acc += dt; if (acc > 0.1) { acc = 0; drawTV(t); } });
  const tvLight = new THREE.PointLight(0x88aaff, 0, 4, 2);
  tvLight.position.set(0, 1, -0.5);
  g.add(tvLight);
  updaters.push(() => { tvLight.intensity = tvOn ? 1.5 : 0; });

  // sofa facing +z (toward TV)
  const s = new THREE.Group();
  s.position.set(-1.0, 0, 0.9);
  scene.add(s);
  const fab = mat(0x5f7a61, 1);
  box(2.0, 0.35, 0.9, fab, 0, 0.3, 0, s);
  box(2.0, 0.5, 0.2, fab, 0, 0.7, -0.35, s);
  box(0.2, 0.25, 0.9, fab, -0.9, 0.55, 0, s);
  box(0.2, 0.25, 0.9, fab, 0.9, 0.55, 0, s);
  box(0.4, 0.4, 0.12, mat(0xe0b44c, 1), -0.55, 0.6, -0.2, s).rotation.x = -0.2;
  [[-0.9, -0.35], [0.9, -0.35], [-0.9, 0.35], [0.9, 0.35]].forEach(([x, z]) => box(0.06, 0.1, 0.06, mat(0x2a1a0e), x, 0.05, z, s));
  collider(-2.0, 0.0, 0.45, 1.35);
  interactive(s, 'Ngồi nghỉ', () => toast('🛋️ Ghế sofa rất êm...'));
}

// ---------- Posters / clock / plant ----------
{
  const poster = canvasTex(256, 360, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#1b1f3a'); g.addColorStop(1, '#ff7e5f');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#fff2b0'; ctx.beginPath(); ctx.arc(128, 170, 55, 0, 7); ctx.fill();
    ctx.fillStyle = '#1b1f3a';
    ctx.beginPath(); ctx.moveTo(0, 260); ctx.lineTo(70, 190); ctx.lineTo(130, 240); ctx.lineTo(190, 180); ctx.lineTo(256, 260); ctx.lineTo(256, 360); ctx.lineTo(0, 360); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 26px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('DREAM BIG', 128, 50);
  });
  const g = new THREE.Group();
  g.position.set(-ROOM.x + 0.03, 1.7, 0.9);
  g.rotation.y = Math.PI / 2;
  scene.add(g);
  box(0.64, 0.9, 0.03, mat(0x222222), 0, 0, 0, g, false);
  screenPlane(0.56, 0.8, poster.tex, 0, 0, 0.017, 0, g);
  box(0.7, 0.95, 0.1, new THREE.MeshBasicMaterial({ visible: false }), 0, 0, 0.03, g, false);
  const lines = ['🌄 "Dream Big" - tấm poster yêu thích của bạn.', '🌄 Hoàng hôn nơi núi xa...'];
  let pi = 0;
  interactive(g, 'Ngắm poster', () => toast(lines[pi++ % lines.length]));

  // clock
  const clk = canvasTex(256, 256, () => {});
  function drawClock() {
    const { ctx, w, h } = clk;
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#222'; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(128, 128, 120, 0, 7); ctx.stroke();
    ctx.fillStyle = '#222'; ctx.font = 'bold 26px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let i = 1; i <= 12; i++) { const a = (i / 12) * Math.PI * 2; ctx.fillText(i, 128 + Math.sin(a) * 92, 128 - Math.cos(a) * 92); }
    const d = new Date();
    const hand = (ang, len, wd, col) => { ctx.strokeStyle = col; ctx.lineWidth = wd; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(128, 128); ctx.lineTo(128 + Math.sin(ang) * len, 128 - Math.cos(ang) * len); ctx.stroke(); };
    hand(((d.getHours() % 12) + d.getMinutes() / 60) / 12 * Math.PI * 2, 55, 8, '#222');
    hand((d.getMinutes() + d.getSeconds() / 60) / 60 * Math.PI * 2, 85, 5, '#222');
    hand(d.getSeconds() / 60 * Math.PI * 2, 95, 2, '#d33');
    clk.tex.needsUpdate = true;
  }
  drawClock();
  setInterval(drawClock, 1000);
  const c = new THREE.Group();
  c.position.set(ROOM.x - 0.03, 2.2, 0.8);
  c.rotation.y = -Math.PI / 2;
  scene.add(c);
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.22, 32), new THREE.MeshBasicMaterial({ map: clk.tex, toneMapped: false }));
  face.position.z = 0.02; c.add(face);
  cyl(0.24, 0.24, 0.03, mat(0x222222), 0, 0, 0.005, c, 32).rotation.x = Math.PI / 2;
  box(0.5, 0.5, 0.1, new THREE.MeshBasicMaterial({ visible: false }), 0, 0, 0.03, c, false);
  interactive(c, 'Xem giờ', () => toast('🕒 Bây giờ là ' + new Date().toLocaleTimeString('vi-VN')));

  // plant
  const p = new THREE.Group();
  p.position.set(2.6, 0, 1.9);
  scene.add(p);
  collider(2.35, 2.85, 1.65, 2.15);
  cyl(0.22, 0.16, 0.4, mat(0xb5532f, 0.9), 0, 0.2, 0, p);
  cyl(0.2, 0.2, 0.02, mat(0x3b2a1a), 0, 0.4, 0, p);
  const leaf = mat(0x2f8f4e, 0.8);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), leaf);
    l.scale.set(0.5, 1.6, 0.25);
    l.position.set(Math.cos(a) * 0.14, 0.75 + (i % 3) * 0.12, Math.sin(a) * 0.14);
    l.rotation.set(Math.sin(a) * 0.5, -a, -Math.cos(a) * 0.5);
    l.castShadow = true;
    p.add(l);
  }
  box(0.6, 1.3, 0.6, new THREE.MeshBasicMaterial({ visible: false }), 0, 0.65, 0, p, false);
  let watered = 0;
  interactive(p, 'Tưới cây', () => { watered++; toast(watered % 3 ? '🌱 Cây xanh tươi hơn rồi!' : '🌿 Cây đã đủ nước, đừng tưới nữa!'); });
}

// ---------- Music (WebAudio, procedural) ----------
function createMusic() {
  let ctx, master, timer, step = 0;
  const scale = [0, 2, 4, 7, 9, 12, 14, 16];
  const chords = [[0, 4, 7], [-3, 0, 4], [-5, -1, 2], [-7, -3, 0]];
  const api = { playing: false };
  const note = (semi, when, dur, type, vol) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.value = 261.63 * Math.pow(2, semi / 12);
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(vol, when + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    o.connect(g); g.connect(master);
    o.start(when); o.stop(when + dur + 0.05);
  };
  function tick() {
    const now = ctx.currentTime + 0.05;
    const bar = Math.floor(step / 8) % chords.length;
    if (step % 8 === 0) chords[bar].forEach((s) => note(s - 12, now, 1.8, 'sine', 0.12));
    if (Math.random() < 0.75) note(scale[Math.floor(Math.random() * scale.length)], now, 0.5, 'triangle', 0.1);
    step++;
  }
  api.toggle = () => {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    }
    ctx.resume();
    api.playing = !api.playing;
    clearInterval(timer);
    if (api.playing) timer = setInterval(tick, 300);
  };
  return api;
}

// ---------- Input ----------
const keys = {};
let yaw = 0, pitch = 0, active = false;
const overlay = document.getElementById('overlay');
const promptEl = document.getElementById('prompt');
const crosshair = document.getElementById('crosshair');
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
if (isTouch) document.body.classList.add('is-touch');

addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (!active) return;
  if (e.code === 'KeyE') interact();
  if (e.code === 'KeyQ' && window.__tv) window.__tv.userData.off();
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

document.getElementById('start').addEventListener('click', () => {
  overlay.classList.add('hidden');
  active = true;
  if (!isTouch) canvas.requestPointerLock?.();
});
document.addEventListener('pointerlockchange', () => {
  if (isTouch) return;
  if (document.pointerLockElement !== canvas) { active = false; overlay.classList.remove('hidden'); }
});
document.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement !== canvas) return;
  yaw -= e.movementX * 0.0022;
  pitch = Math.max(-1.45, Math.min(1.45, pitch - e.movementY * 0.0022));
});
canvas.addEventListener('mousedown', () => { if (active && !isTouch) interact(); });

// touch controls
const joy = { x: 0, y: 0 };
{
  const stick = document.getElementById('stick'), knob = document.getElementById('knob');
  let sid = null;
  const move = (t) => {
    const r = stick.getBoundingClientRect();
    let dx = (t.clientX - (r.left + r.width / 2)) / 50, dy = (t.clientY - (r.top + r.height / 2)) / 50;
    const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
    joy.x = dx; joy.y = dy;
    knob.style.transform = `translate(${dx * 40}px, ${dy * 40}px)`;
  };
  stick.addEventListener('touchstart', (e) => { e.preventDefault(); sid = e.changedTouches[0].identifier; move(e.changedTouches[0]); }, { passive: false });
  stick.addEventListener('touchmove', (e) => { e.preventDefault(); for (const t of e.changedTouches) if (t.identifier === sid) move(t); }, { passive: false });
  const end = (e) => { for (const t of e.changedTouches) if (t.identifier === sid) { sid = null; joy.x = joy.y = 0; knob.style.transform = ''; } };
  stick.addEventListener('touchend', end); stick.addEventListener('touchcancel', end);
  let lid = null, lx = 0, ly = 0;
  canvas.addEventListener('touchstart', (e) => { const t = e.changedTouches[0]; lid = t.identifier; lx = t.clientX; ly = t.clientY; }, { passive: true });
  canvas.addEventListener('touchmove', (e) => {
    for (const t of e.changedTouches) if (t.identifier === lid && active) {
      yaw -= (t.clientX - lx) * 0.005;
      pitch = Math.max(-1.45, Math.min(1.45, pitch - (t.clientY - ly) * 0.005));
      lx = t.clientX; ly = t.clientY;
    }
  }, { passive: true });
  document.getElementById('act').addEventListener('touchstart', (e) => { e.preventDefault(); if (active) interact(); }, { passive: false });
}

// ---------- Interaction ----------
const raycaster = new THREE.Raycaster();
raycaster.far = 3.2;
let focused = null;
function findFocus() {
  raycaster.setFromCamera({ x: 0, y: 0 }, camera);
  const hits = raycaster.intersectObjects(scene.children, true);
  for (const h of hits) {
    if (h.object.isLight) continue;
    let o = h.object;
    while (o) {
      if (o.userData.interact) return o;
      o = o.parent;
    }
    return null; // first solid thing is not interactive
  }
  return null;
}
function interact() { if (focused) focused.userData.interact.fn(); }

// ---------- Movement ----------
const RADIUS = 0.28;
function blocked(x, z) {
  if (Math.abs(x) > ROOM.x - RADIUS || z < -ROOM.z + RADIUS || z > ROOM.z - RADIUS) return true;
  return colliders.some((c) => x > c.minx - RADIUS && x < c.maxx + RADIUS && z > c.minz - RADIUS && z < c.maxz + RADIUS);
}

const clock = new THREE.Clock();
let bob = 0;
function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  if (active) {
    let f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - joy.y;
    let s = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + joy.x;
    const len = Math.hypot(f, s);
    if (len > 1) { f /= len; s /= len; }
    if (isTouch && (keys.ArrowLeft || keys.ArrowRight)) { /* arrows move strafe */ }
    const speed = (keys.ShiftLeft || keys.ShiftRight ? 4.5 : 2.4) * dt;
    const dx = (-Math.sin(yaw) * f + Math.cos(yaw) * s) * speed;
    const dz = (-Math.cos(yaw) * f - Math.sin(yaw) * s) * speed;
    const p = camera.position;
    if (!blocked(p.x + dx, p.z)) p.x += dx;
    if (!blocked(p.x, p.z + dz)) p.z += dz;
    bob += Math.hypot(dx, dz) * 9;
    p.y = 1.6 + Math.sin(bob) * 0.015 * Math.min(1, Math.hypot(dx, dz) / (0.03));
  }
  camera.rotation.set(pitch, yaw, 0);

  updaters.forEach((u) => u(dt, t));
  doorPivot.userData.update(dt);

  if (active) {
    focused = findFocus();
    if (focused) {
      promptEl.innerHTML = `<kbd>E</kbd>${focused.userData.interact.label()}`;
      promptEl.classList.add('show');
      crosshair.classList.add('active');
    } else {
      promptEl.classList.remove('show');
      crosshair.classList.remove('active');
    }
  } else {
    promptEl.classList.remove('show');
  }
  renderer.render(scene, camera);
}
loop();
