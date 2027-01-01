import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { softShadowTexture } from './textures.js';

export const ROOM = { w: 12, d: 10, h: 3.8, hx: 6, hz: 5 };
export const scene = new THREE.Scene();
export const colliders = [];
export const pickables = [];
export const updaters = [];
export const hooks = { toast: () => {}, lampChanged: () => {} };
export const toast = (m) => hooks.toast(m);

const HIDDEN = new THREE.MeshBasicMaterial({ visible: false });

function boxUV(geo, w, h, d, tile) {
  const uv = geo.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) {
    const i = f * 4 + k;
    uv.setXY(i, (uv.getX(i) * dims[f][0]) / tile, (uv.getY(i) * dims[f][1]) / tile);
  }
}
export function scaleUV(geo, su, sv = su) {
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
}
function finish(m, parent, x, y, z, o) {
  m.position.set(x, y, z);
  m.castShadow = o.cast ?? true;
  m.receiveShadow = o.receive ?? true;
  if (o.rot) m.rotation.set(...o.rot);
  parent.add(m);
  return m;
}

export function box(parent, w, h, d, mat, x = 0, y = 0, z = 0, o = {}) {
  const geo = new THREE.BoxGeometry(w, h, d);
  if (mat.userData.tile) boxUV(geo, w, h, d, mat.userData.tile);
  return finish(new THREE.Mesh(geo, mat), parent, x, y, z, o);
}
export function rbox(parent, w, h, d, r, mat, x = 0, y = 0, z = 0, o = {}) {
  const geo = new RoundedBoxGeometry(w, h, d, o.seg ?? 4, r);
  if (mat.userData.tile) scaleUV(geo, Math.max(w, d) / mat.userData.tile, Math.max(h, d) / mat.userData.tile);
  return finish(new THREE.Mesh(geo, mat), parent, x, y, z, o);
}
export function cyl(parent, rt, rb, h, mat, x = 0, y = 0, z = 0, o = {}) {
  const geo = new THREE.CylinderGeometry(rt, rb, h, o.seg ?? 40, 1, o.open ?? false);
  return finish(new THREE.Mesh(geo, mat), parent, x, y, z, o);
}
export function sphere(parent, r, mat, x = 0, y = 0, z = 0, o = {}) {
  const geo = new THREE.SphereGeometry(r, o.seg ?? 32, o.seg ? o.seg / 2 : 16);
  const m = finish(new THREE.Mesh(geo, mat), parent, x, y, z, o);
  if (o.scale) m.scale.set(...o.scale);
  return m;
}
export function lathe(parent, pts, mat, x = 0, y = 0, z = 0, o = {}) {
  const geo = new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), o.seg ?? 48);
  return finish(new THREE.Mesh(geo, mat), parent, x, y, z, o);
}
export function plane(parent, w, h, mat, x, y, z, rot = [0, 0, 0], o = {}) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.rotation.set(...rot);
  m.receiveShadow = o.receive ?? true;
  m.castShadow = o.cast ?? false;
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
export function group(parent, x = 0, y = 0, z = 0, ry = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  parent.add(g);
  return g;
}

export function collide(minx, maxx, minz, maxz, top) {
  colliders.push({ minx, maxx, minz, maxz, top });
}
/** Collider from a group-local box (supports groups rotated by multiples of 90deg). */
export function collideLocal(g, cx, cz, w, d, top) {
  g.updateWorldMatrix(true, false);
  const p = new THREE.Vector3(cx, 0, cz).applyMatrix4(g.matrixWorld);
  const rot = Math.round(g.rotation.y / (Math.PI / 2)) % 2 !== 0;
  const hw = (rot ? d : w) / 2, hd = (rot ? w : d) / 2;
  collide(p.x - hw, p.x + hw, p.z - hd, p.z + hd, top);
}

export function interactive(obj, label, action) {
  obj.userData.interact = { label: typeof label === 'function' ? label : () => label, action };
  pickables.push(obj);
  return obj;
}
export function pick(parent, [w, h, d], [x, y, z], label, action) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), HIDDEN);
  m.position.set(x, y, z);
  parent.add(m);
  return interactive(m, label, action);
}

const shadowTex = () => (shadowTex.t ??= softShadowTexture());
export function blob(parent, w, d, x, z, y = 0.004, opacity = 0.5, ry = 0) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, d),
    new THREE.MeshBasicMaterial({ map: shadowTex(), transparent: true, opacity, depthWrite: false, color: 0x000000, polygonOffset: true, polygonOffsetFactor: -2 })
  );
  m.rotation.set(-Math.PI / 2, 0, ry);
  m.position.set(x, y, z);
  m.renderOrder = 1;
  parent.add(m);
  return m;
}

export function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
export function rand(seed) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}
