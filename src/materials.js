import * as THREE from 'three';
import { T, rugTexture } from './textures.js';

export const M = {};
const cache = new Map();

function std(map, p = {}, tile = 1, bump = 1) {
  const m = new THREE.MeshStandardMaterial({
    map: map.map, roughnessMap: map.rough, bumpMap: map.bump, bumpScale: bump, roughness: 1, metalness: 0, ...p,
  });
  m.userData.tile = tile;
  return m;
}

export function fabric(hex, rough = 1, tile = 0.45) {
  const key = 'f' + hex + rough;
  if (!cache.has(key)) {
    const m = std(T.fabric, { color: hex }, tile, 1.2);
    m.roughness = rough;
    cache.set(key, m);
  }
  return cache.get(key);
}
export function leather(hex, tile = 0.5) {
  const key = 'l' + hex;
  if (!cache.has(key)) {
    const m = std(T.leather, { color: hex, roughness: 0.8 }, tile, 1.5);
    cache.set(key, m);
  }
  return cache.get(key);
}
export function solid(hex, rough = 0.6, metal = 0, extra = {}) {
  const key = `s${hex}_${rough}_${metal}_${JSON.stringify(extra)}`;
  if (!cache.has(key)) cache.set(key, new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: metal, ...extra }));
  return cache.get(key);
}
export function rug(base, accent, line) {
  const r = rugTexture(base, accent, line).tex;
  r.wrapS = r.wrapT = THREE.RepeatWrapping;
  const m = new THREE.MeshStandardMaterial({ map: r, roughness: 1, bumpMap: T.wool.bump, bumpScale: 1.5 });
  m.userData.tile = 1;
  return m;
}
export function emissive(hex, intensity = 1.5) {
  const c = new THREE.Color(hex).multiplyScalar(intensity);
  return new THREE.MeshBasicMaterial({ color: c, toneMapped: true });
}

export function initMaterials() {
  M.oak = std(T.oak, { roughness: 1 }, 1.5, 1.2);
  M.walnut = std(T.walnut, {}, 0.8, 1);
  M.walnutSatin = std(T.walnut, { clearcoat: 0.15, clearcoatRoughness: 0.5 }, 0.8, 1);
  M.slats = std(T.slats, {}, 0.48, 2.5);
  M.marble = new THREE.MeshPhysicalMaterial({ map: T.marble.map, roughnessMap: T.marble.rough, bumpMap: T.marble.bump, bumpScale: 0.2, roughness: 1, clearcoat: 0.4, clearcoatRoughness: 0.15 });
  M.marble.userData.tile = 1.2;
  M.stone = std(T.stone, { color: 0xffffff }, 1.6, 4);
  M.plaster = std(T.plaster, { color: 0xfff1de }, 2, 0.6);
  M.ceiling = std(T.plaster, { color: 0xfaf3e8 }, 2, 0.4);
  M.grass = std(T.grass, {}, 5, 1);
  M.brushed = std(T.brushed, { metalness: 1, color: 0xcfcfcf }, 0.6, 0.6);
  M.brass = std(T.brushed, { metalness: 1, color: 0xc9a25a, roughness: 1 }, 0.6, 0.4);
  M.blackMetal = std(T.brushed, { metalness: 0.9, color: 0x232323 }, 0.6, 0.4);
  M.bronze = std(T.brushed, { metalness: 0.85, color: 0x3a3029 }, 0.6, 0.4);
  M.white = solid(0xf3f1ec, 0.7);
  M.linen = fabric(0xefe9dd, 1);
  M.cream = fabric(0xe6dccb, 1);
  M.trim = solid(0xf1eee8, 0.5);
  M.ceramic = solid(0xf0ede6, 0.25, 0, { });
  M.plastic = solid(0x1b1b1d, 0.55);
  M.glass = new THREE.MeshPhysicalMaterial({
    color: 0xe8f2f6, roughness: 0.02, metalness: 0, transparent: true, opacity: 0.16, envMapIntensity: 2.2,
    depthWrite: false, side: THREE.DoubleSide, clearcoat: 1, specularIntensity: 1,
  });
  M.glassDark = M.glass.clone();
  M.glassDark.color.set(0x9fb0b4); M.glassDark.opacity = 0.2;
}
