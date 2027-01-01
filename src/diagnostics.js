import * as THREE from 'three';
import { ROOM, colliders, pickables } from './core.js';

/** FPS meter (F3 or ?fps) + adaptive resolution. */
export function createPerf(renderer, onDowngrade) {
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;right:10px;top:8px;padding:4px 8px;border-radius:6px;background:rgba(0,0,0,.6);font:12px monospace;color:#9f9;z-index:3;display:none;white-space:pre';
  document.body.appendChild(el);
  let frames = 0, acc = 0, slow = 0, shown = false, fps = 60;
  addEventListener('keydown', (e) => { if (e.code === 'F3') { e.preventDefault(); shown = !shown; el.style.display = shown ? 'block' : 'none'; } });
  if (new URLSearchParams(location.search).has('fps')) { shown = true; el.style.display = 'block'; }
  return {
    get fps() { return fps; },
    tick(dt) {
      frames++; acc += dt;
      if (acc >= 1) {
        fps = frames / acc;
        frames = 0; acc = 0;
        // 3 consecutive slow seconds -> ask for lower quality
        slow = fps < 28 ? slow + 1 : 0;
        if (slow >= 3) { slow = 0; onDowngrade(); }
        if (shown) {
          const i = renderer.info;
          el.textContent = `${fps.toFixed(0)} fps\ncalls ${i.render.calls}\ntris ${(i.render.triangles / 1000).toFixed(0)}k\ntex ${i.memory.textures}`;
        }
      }
    },
  };
}

/** Deterministic checks of collision / movement / interaction. Result is written to #selftest. */
export function runSelfTest(room) {
  const { player, camera, renderer, scene } = room;
  const st = player.state;
  const out = { pass: true, checks: [] };
  const check = (name, ok, info = '') => { out.checks.push(`${ok ? 'OK  ' : 'FAIL'} ${name} ${info}`); if (!ok) out.pass = false; };
  const R = 0.28;
  const inside = (x, z, y) =>
    x < -ROOM.hx + R - 1e-3 || x > ROOM.hx - R + 1e-3 || z > ROOM.hz - R + 1e-3 ||
    colliders.some((c) => y < c.top - 0.05 && x > c.minx - R + 1e-3 && x < c.maxx + R - 1e-3 && z > c.minz - R + 1e-3 && z < c.maxz + R - 1e-3);

  st.active = true;
  const reset = (x, z, yaw) => { st.x = x; st.z = z; st.y = 0; st.vx = st.vz = st.vy = 0; st.onGround = true; player.setLook(yaw, 0); for (const k in st.keys) st.keys[k] = false; };
  const run = (n, fn) => { for (let i = 0; i < n; i++) { fn?.(i); player.update(1 / 60); } };

  check('spawn point is free', !inside(st.x, st.z, 0), `(${st.x}, ${st.z})`);

  // walk into each wall
  [['west', Math.PI / 2], ['east', -Math.PI / 2], ['south', Math.PI], ['north', 0]].forEach(([name, yaw]) => {
    reset(0.5, -1, yaw);
    st.keys.KeyW = true;
    run(600);
    check(`wall ${name} stops player`, !inside(st.x, st.z, 0) && Math.abs(st.x) <= ROOM.hx && st.z <= ROOM.hz && st.z >= -ROOM.hz, `(${st.x.toFixed(2)}, ${st.z.toFixed(2)})`);
  });

  // run into each furniture collider from 4 directions; player must never end up inside it
  let bad = 0, tested = 0; const badInfo = [];
  colliders.forEach((c) => {
    if (c.top < 0.2) return;
    const cx = (c.minx + c.maxx) / 2, cz = (c.minz + c.maxz) / 2;
    [[0, 1.6, Math.PI], [0, -1.6, 0], [1.6, 0, Math.PI / 2 * -1], [-1.6, 0, Math.PI / 2]].forEach(([ox, oz, yaw]) => {
      const sx = cx + ox + Math.sign(ox) * (c.maxx - c.minx) / 2, sz = cz + oz + Math.sign(oz) * (c.maxz - c.minz) / 2;
      if (inside(sx, sz, 0) || sz < -ROOM.hz + 0.5 || sx < -ROOM.hx + R || sx > ROOM.hx - R) return;
      reset(sx, sz, yaw);
      st.keys.KeyW = true;
      run(200);
      tested++;
      if (inside(st.x, st.z, st.y)) { bad++; badInfo.push(`c${colliders.indexOf(c)} from (${sx.toFixed(2)},${sz.toFixed(2)}) yaw ${yaw.toFixed(2)} end (${st.x.toFixed(2)},${st.z.toFixed(2)},y${st.y.toFixed(2)}) ${JSON.stringify(c)}`); }
    });
  });
  check('furniture blocks player', bad === 0, `${tested} runs, ${bad} penetrations; ${badInfo.join(' || ')}`);

  // random walk stress
  let seed = 12345;
  const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  reset(4.9, 2.4, 0);
  let pen = 0;
  for (let i = 0; i < 12000; i++) {
    if (i % 90 === 0) { player.setLook(rnd() * 6.28, 0); st.keys.KeyW = rnd() < 0.85; st.keys.KeyA = rnd() < 0.2; st.keys.KeyD = rnd() < 0.2; st.keys.ShiftLeft = rnd() < 0.4; st.keys.Space = rnd() < 0.15; }
    player.update(1 / 60);
    // camera updates look smoothly; use state only
    if (inside(st.x, st.z, st.y)) { pen++; if (!out.firstPen) { const c = colliders.findIndex((c) => st.y < c.top - 0.05 && st.x > c.minx - R && st.x < c.maxx + R && st.z > c.minz - R && st.z < c.maxz + R); out.firstPen = `frame ${i} pos (${st.x.toFixed(3)},${st.z.toFixed(3)},y${st.y.toFixed(2)}) collider ${c} ${c >= 0 ? JSON.stringify(colliders[c]) : 'none(wall?)'}`; } }
  }
  check('random walk 12000 frames never penetrates', pen === 0, `${pen} bad frames; ${out.firstPen || ''}`);

  // jump
  reset(0.5, -1, 0);
  st.keys.Space = true;
  let peak = 0;
  run(120, () => { peak = Math.max(peak, st.y); });
  st.keys.Space = false;
  run(120);
  check('jump rises and lands', peak > 0.4 && peak < 1.0 && st.y === 0 && st.onGround, `peak ${peak.toFixed(2)} m`);

  // every pickable can be focused from some standing position
  scene.updateMatrixWorld(true);
  const box3 = new THREE.Box3(), ctr = new THREE.Vector3();
  const unreachable = [], missing = [], reachedLabels = new Set();
  pickables.forEach((o) => {
    box3.setFromObject(o);
    if (box3.isEmpty()) { unreachable.push('(empty) ' + o.userData.interact.label()); return; }
    box3.getCenter(ctr);
    let ok = false;
    for (const r of [1.0, 1.4, 2.0]) {
      for (let a = 0; a < 16 && !ok; a++) {
        const sx = ctr.x + Math.cos((a / 16) * 6.283) * r, sz = ctr.z + Math.sin((a / 16) * 6.283) * r;
        if (inside(sx, sz, 0)) continue;
        reset(sx, sz, 0);
        const dx = ctr.x - sx, dz = ctr.z - sz, hd = Math.hypot(dx, dz);
        player.setLook(Math.atan2(-dx, -dz), Math.atan2(ctr.y - 1.65, hd));
        player.update(1 / 60);
        camera.updateMatrixWorld(true);
        player.updateFocus();
        let f = st.focus;
        if (f === o) ok = true;
      }
      if (ok) break;
    }
    if (ok) reachedLabels.add(o.userData.interact.label()); else missing.push(o);
  });
  missing.forEach((o) => { if (!reachedLabels.has(o.userData.interact.label())) unreachable.push(o.userData.interact.label()); });
  check('every pickable can be targeted', unreachable.length === 0, `${pickables.length - unreachable.length}/${pickables.length}` + (unreachable.length ? ' missing: ' + unreachable.join(' | ') : ''));
  // every pickable is reachable: no pickable has zero-size bounding box
  let empty = 0;
  pickables.forEach((o) => { if (!o.parent) empty++; });
  check('pickables attached to scene', empty === 0, `${empty} orphans`);

  // render stats
  renderer.info.reset();
  renderer.render(scene, camera);
  const info = renderer.info;
  let lights = 0, shadowLights = 0;
  scene.traverse((o) => { if (o.isLight) { lights++; if (o.castShadow) shadowLights++; } });
  out.stats = { drawCalls: info.render.calls, triangles: info.render.triangles, textures: info.memory.textures, geometries: info.memory.geometries, lights, shadowLights, programs: info.programs?.length };
  out.warn = info.render.calls > 600 ? `draw calls ${info.render.calls} (target < 600)` : '';
  check('lights under 30', lights < 30, `${lights} (${shadowLights} cast shadows)`);

  reset(4.9, 2.4, 0.4);
  st.active = false;
  const el = document.createElement('pre');
  el.id = 'selftest';
  el.style.cssText = 'position:fixed;left:0;top:0;right:0;bottom:0;margin:0;padding:10px;background:#000e;color:#7f7;font:13px/1.35 monospace;z-index:99;overflow:auto;white-space:pre-wrap';
  el.textContent = (out.pass ? 'SELFTEST PASS' : 'SELFTEST FAIL') + '\n' + out.checks.join('\n') + (out.warn ? '\nWARN ' + out.warn : '') + '\n' + JSON.stringify(out.stats);
  document.body.appendChild(el);
  return out;
}
