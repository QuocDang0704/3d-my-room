import * as THREE from 'three';
import { ROOM, colliders, pickables } from './core.js';

const R = 0.28;          // body radius
const EYE = 1.65;
const GRAVITY = 15;
const JUMP_V = 4.6;

export function createPlayer(camera, canvas, settings) {
  const p = {
    x: 4.9, z: 2.4, y: 0, vy: 0, vx: 0, vz: 0, yaw: Math.PI * 0.12, pitch: -0.03, active: false,
    keys: {}, onGround: true, bob: 0, focus: null,
  };
  let tYaw = p.yaw, tPitch = p.pitch;
  const ray = new THREE.Raycaster();
  ray.far = 2.8;
  let focused = null;

  // ----- Input -----
  addEventListener('keydown', (e) => {
    p.keys[e.code] = true;
    if (!p.active) return;
    if (e.code === 'KeyE' && !e.repeat) interact();
    if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
  });
  addEventListener('keyup', (e) => { p.keys[e.code] = false; });
  addEventListener('blur', () => { for (const k in p.keys) p.keys[k] = false; });
  document.addEventListener('mousemove', (e) => {
    if (document.pointerLockElement !== canvas) return;
    if (Math.abs(e.movementX) > 300 || Math.abs(e.movementY) > 300) return;
    const s = 0.0021 * settings.sens;
    tYaw -= e.movementX * s;
    tPitch = Math.max(-1.5, Math.min(1.5, tPitch - e.movementY * s));
  });
  canvas.addEventListener('mousedown', () => { if (p.active) interact(); });

  function interact() { if (focused) focused.userData.interact.action(); }

  // ----- Collision -----
  function blocked(x, z, y) {
    if (x < -ROOM.hx + R || x > ROOM.hx - R || z > ROOM.hz - R || z < -ROOM.hz + 0.5) return true;
    for (const c of colliders) {
      if (y < c.top - 0.05 && x > c.minx - R && x < c.maxx + R && z > c.minz - R && z < c.maxz + R) return true;
    }
    return false;
  }
  function groundAt(x, z, y) {
    let g = 0;
    for (const c of colliders) {
      if (c.top <= y + 0.08 && c.top > g && x > c.minx - R && x < c.maxx + R && z > c.minz - R && z < c.maxz + R) g = c.top;
    }
    return g;
  }

  // If the body ended up inside a collider's margin (e.g. fell off a ledge), slide it out along the shortest axis.
  function pushOut() {
    for (let it = 0; it < 3; it++) {
      let moved = false;
      for (const c of colliders) {
        if (p.y >= c.top - 0.05) continue;
        const l = c.minx - R, r = c.maxx + R, t = c.minz - R, b = c.maxz + R;
        if (p.x <= l || p.x >= r || p.z <= t || p.z >= b) continue;
        const d = [p.x - l, r - p.x, p.z - t, b - p.z];
        const m = Math.min(...d);
        const e = 0.002;
        if (m === d[0]) p.x = l - e; else if (m === d[1]) p.x = r + e; else if (m === d[2]) p.z = t - e; else p.z = b + e;
        moved = true;
      }
      if (!moved) break;
    }
    p.x = Math.max(-ROOM.hx + R, Math.min(ROOM.hx - R, p.x));
    p.z = Math.min(ROOM.hz - R, Math.max(-ROOM.hz + 0.5, p.z));
  }

  function update(dt) {
    // smooth look
    const k = 1 - Math.exp(-dt * 40);
    p.yaw += (tYaw - p.yaw) * k;
    p.pitch += (tPitch - p.pitch) * k;

    if (p.active) {
      let f = (p.keys.KeyW || p.keys.ArrowUp ? 1 : 0) - (p.keys.KeyS || p.keys.ArrowDown ? 1 : 0);
      let s = (p.keys.KeyD || p.keys.ArrowRight ? 1 : 0) - (p.keys.KeyA || p.keys.ArrowLeft ? 1 : 0);
      const l = Math.hypot(f, s);
      if (l > 1) { f /= l; s /= l; }
      const run = p.keys.ShiftLeft || p.keys.ShiftRight;
      const speed = (run ? 3.6 : 1.8) * (p.onGround ? 1 : 0.85);
      const tx = (-Math.sin(p.yaw) * f + Math.cos(p.yaw) * s) * speed;
      const tz = (-Math.cos(p.yaw) * f - Math.sin(p.yaw) * s) * speed;
      const a = 1 - Math.exp(-dt * (p.onGround ? 11 : 2.5));
      p.vx += (tx - p.vx) * a;
      p.vz += (tz - p.vz) * a;

      const dx = p.vx * dt, dz = p.vz * dt;
      if (!blocked(p.x + dx, p.z, p.y)) p.x += dx; else p.vx = 0;
      if (!blocked(p.x, p.z + dz, p.y)) p.z += dz; else p.vz = 0;

      if (p.keys.Space && p.onGround) { p.vy = JUMP_V; p.onGround = false; }
      const prevY = p.y;
      p.vy -= GRAVITY * dt;
      p.y += p.vy * dt;
      const g = groundAt(p.x, p.z, prevY);
      if (p.y <= g) { p.y = g; p.vy = 0; p.onGround = true; } else p.onGround = false;
      pushOut();

      const moving = Math.hypot(p.vx, p.vz);
      if (p.onGround && settings.bob) p.bob += moving * dt * 5.2;
    } else {
      p.vx = p.vz = 0;
    }
    const mv = Math.hypot(p.vx, p.vz);
    const bobY = p.onGround && settings.bob ? Math.sin(p.bob * 2) * 0.012 * Math.min(1, mv / 1.8) : 0;
    const bobX = p.onGround && settings.bob ? Math.cos(p.bob) * 0.008 * Math.min(1, mv / 1.8) : 0;
    camera.position.set(p.x + Math.cos(p.yaw) * bobX, p.y + EYE + bobY, p.z - Math.sin(p.yaw) * bobX);
    camera.rotation.set(p.pitch, p.yaw, 0, 'YXZ');
  }

  // ----- Interaction focus -----
  function updateFocus() {
    ray.setFromCamera({ x: 0, y: 0 }, camera);
    const hits = ray.intersectObjects(pickables, true);
    let found = null;
    for (const h of hits) {
      let o = h.object;
      while (o && !o.userData.interact) o = o.parent;
      if (o) { found = o; break; }
    }
    focused = found;
    p.focus = found;
    return found ? found.userData.interact.label() : null;
  }

  return { state: p, update, updateFocus, setLook(y, pt) { tYaw = p.yaw = y; tPitch = p.pitch = pt; } };
}
