import * as THREE from 'three';
import { scene, hooks, updaters } from './core.js';
import { initTextures } from './textures.js';
import { initMaterials } from './materials.js';
import { createSky, createGarden } from './sky.js';
import { buildShell } from './shell.js';
import { buildSleeping } from './sleeping.js';
import { buildWork } from './work.js';
import { buildLiving } from './living.js';
import { buildWardrobe } from './wardrobe.js';
import { buildDecor } from './decor.js';
import { createPlayer } from './player.js';
import { music } from './audio.js';
import { createPerf, runSelfTest } from './diagnostics.js';
import { createPost, createGlassReflection } from './post.js';

const $ = (id) => document.getElementById(id);
const canvas = $('scene');
const overlay = $('overlay');
const startBtn = $('start');
const params = new URLSearchParams(location.search);

// ---------- Settings ----------
const defaults = { hour: 15.5, sens: 1, fov: 72, exp: 1, vol: 0.5, quality: 'mid', mirror: true, bob: true };
let settings = { ...defaults };
try { settings = { ...defaults, ...JSON.parse(localStorage.getItem('room-settings') || '{}') }; } catch { /* ignore */ }
if (params.has('hour')) settings.hour = parseFloat(params.get('hour'));
if (params.has('q')) settings.quality = params.get('q');
const save = () => { try { localStorage.setItem('room-settings', JSON.stringify(settings)); } catch { /* ignore */ } };

// ---------- Renderer ----------
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const camera = new THREE.PerspectiveCamera(settings.fov, 1, 0.1, 2500);
camera.rotation.order = 'YXZ';
scene.add(camera);

const QUALITY = {
  low: { pr: 0.75, shadow: 1024, post: false },
  mid: { pr: 1, shadow: 2048, post: true, ao: true, aoScale: 0.5, samples: 10, bloom: true },
  high: { pr: Math.min(devicePixelRatio, 2), shadow: 4096, post: true, ao: true, aoScale: 0.85, samples: 16, bloom: true },
};
let sky, wardrobe, post, glassRefl;
function applyQuality() {
  const q = QUALITY[settings.quality] || QUALITY.mid;
  renderer.setPixelRatio(q.pr);
  if (post && q.post) post.setQuality({ ao: q.ao && params.get('ao') !== '0', aoScale: q.aoScale, samples: q.samples, bloomOn: q.bloom });
  resize();
  sky?.setShadowSize(q.shadow);
  wardrobe?.setMirror(settings.mirror && settings.quality !== 'low');
  glassRefl?.setAllowed(settings.mirror && settings.quality !== 'low');
}
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  post?.resize(innerWidth, innerHeight, renderer.getPixelRatio());
}
addEventListener('resize', resize);

// ---------- HUD ----------
const toastEl = $('toast');
let toastTimer;
hooks.toast = (msg) => {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2800);
};
const promptEl = $('prompt'), crosshair = $('crosshair');

function applyHour(v, immediate = false) {
  const r = sky.setHour(v, immediate);
  glassRefl?.setNight(r.day < 0.4);
}

// ---------- Settings UI ----------
function bindUI() {
  const bind = (id, key, fmt, apply) => {
    const el = $(id);
    if (el.type === 'checkbox') el.checked = settings[key]; else el.value = settings[key];
    const out = $('o-' + key);
    const upd = () => {
      settings[key] = el.type === 'checkbox' ? el.checked : el.type === 'range' ? parseFloat(el.value) : el.value;
      if (out) out.textContent = fmt ? fmt(settings[key]) : '';
      apply?.(settings[key]);
      save();
    };
    el.addEventListener('input', upd);
    if (out) out.textContent = fmt ? fmt(settings[key]) : '';
  };
  const hh = (v) => `${String(Math.floor(v) % 24).padStart(2, '0')}:${v % 1 ? String(Math.round((v % 1) * 60)).padStart(2, '0') : '00'}`;
  bind('s-hour', 'hour', hh, (v) => { if (sky) applyHour(v); });
  bind('s-sens', 'sens');
  bind('s-fov', 'fov', null, (v) => { camera.fov = v; camera.updateProjectionMatrix(); });
  bind('s-exp', 'exp', null, (v) => { renderer.toneMappingExposure = v; });
  bind('s-vol', 'vol', null, (v) => music.setVolume(v));
  bind('s-quality', 'quality', null, applyQuality);
  bind('s-mirror', 'mirror', null, applyQuality);
  bind('s-bob', 'bob');
}

// ---------- Boot ----------
async function boot() {
  const bar = $('bar'), txt = $('loadtext');
  resize();
  await initTextures((p) => { bar.style.width = `${Math.round(p * 80)}%`; });
  initMaterials();
  txt.textContent = 'Đang dựng nội thất...';
  await new Promise((r) => setTimeout(r, 0));

  sky = createSky(renderer);
  createGarden();
  buildShell();
  buildSleeping();
  buildWork();
  buildLiving();
  wardrobe = buildWardrobe(renderer);
  buildDecor();
  bar.style.width = '100%';

  bindUI();
  renderer.toneMappingExposure = settings.exp;
  camera.fov = settings.fov; camera.updateProjectionMatrix();
  music.setVolume(settings.vol);
  post = createPost(renderer, scene, camera);
  glassRefl = createGlassReflection(scene);
  applyHour(settings.hour, true);
  applyQuality();

  const player = createPlayer(camera, canvas, settings);
  const st = player.state;

  // ---------- Pointer lock / menu ----------
  const lockChanged = () => {
    const locked = document.pointerLockElement === canvas;
    st.active = locked;
    overlay.classList.toggle('hidden', locked);
    startBtn.textContent = 'Tiếp tục';
  };
  document.addEventListener('pointerlockchange', lockChanged);
  startBtn.addEventListener('click', () => canvas.requestPointerLock());
  startBtn.disabled = false;
  $('loading').classList.add('done');

  // Debug / screenshot helpers
  window.__room = {
    player, camera, sky, scene, renderer,
    go(x, z, yaw, pitch = 0, y = 0) { st.x = x; st.z = z; st.y = y; player.setLook(yaw, pitch); },
    start() { st.active = true; overlay.classList.add('hidden'); },
  };
  if (params.has('cam')) {
    const [x, z, yaw, pitch, y] = params.get('cam').split(',').map(Number);
    window.__room.go(x, z, yaw, pitch || 0, y || 0);
  }
  if (params.has('shot')) window.__room.start();
  if (params.has('test')) runSelfTest(window.__room);

  const downgrade = () => {
    const order = ['high', 'mid', 'low'];
    const i = order.indexOf(settings.quality);
    if (i >= 0 && i < order.length - 1) {
      settings.quality = order[i + 1];
      $('s-quality').value = settings.quality;
      applyQuality();
      hooks.toast('⚙️ Máy chậm: tự hạ chất lượng xuống ' + (settings.quality === 'low' ? 'Thấp' : 'Trung bình'));
    }
  };
  const perf = createPerf(renderer, downgrade);

  const clock = new THREE.Clock();
  function loop() {
    requestAnimationFrame(loop);
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    for (const u of updaters) u(dt, t);
    sky.update(t);
    player.update(dt);
    if (st.active) {
      const label = player.updateFocus();
      if (label) {
        promptEl.innerHTML = `<kbd>E</kbd>${label}`;
        promptEl.classList.add('show'); crosshair.classList.add('active');
      } else { promptEl.classList.remove('show'); crosshair.classList.remove('active'); }
    } else promptEl.classList.remove('show');
    if (QUALITY[settings.quality]?.post) post.render(dt); else renderer.render(scene, camera);
    perf.tick(dt);
  }
  loop();
}
boot().catch((e) => { console.error(e); $('loadtext').textContent = 'Lỗi tải: ' + e.message; });
