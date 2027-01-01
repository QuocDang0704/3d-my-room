import * as THREE from 'three';
import { scene, hooks, ROOM, box, plane, group, cyl, rbox, scaleUV, interactive, pick, toast, updaters, collide } from './core.js';
import { M, solid, emissive } from './materials.js';

const { hx, hz, h } = ROOM;
export const lamps = { ceiling: { on: true, spots: [], mats: [] }, registry: [] };

/** Register a lamp that can be toggled. */
export function lampToggle(name, lights, mats, onIntensity, onEmissive) {
  const lamp = { name, on: true, lights, mats, onIntensity, onEmissive };
  lamp.set = (on) => {
    lamp.on = on;
    hooks.lampChanged();
    lights.forEach((l, i) => (l.intensity = on ? onIntensity[i] ?? onIntensity[0] : 0));
    mats.forEach((m) => {
      if (m.isMeshBasicMaterial) m.color.copy(on ? m.userData.onColor : m.userData.offColor);
      else m.emissiveIntensity = on ? onEmissive : 0;
    });
  };
  lamps.registry.push(lamp);
  return lamp;
}

export function buildShell() {
  scene.add(new THREE.HemisphereLight(0xfff4e6, 0xe9e1d6, 0.5));
  const wallM = M.plaster;
  const T = 0.2;
  // ----- Floor -----
  const floorGeo = new THREE.PlaneGeometry(ROOM.w, ROOM.d);
  scaleUV(floorGeo, ROOM.w / 1.5, ROOM.d / 1.5);
  const floor = new THREE.Mesh(floorGeo, M.oak);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // Marble entrance inset + brass border
  const ix = 4.8, iz = 4.05, iw = 2.4, id = 1.9;
  box(scene, iw, 0.012, id, M.marble, ix, 0.006, iz, { cast: false });
  const brass = M.brass;
  box(scene, iw + 0.04, 0.014, 0.02, brass, ix, 0.007, iz - id / 2, { cast: false });
  box(scene, iw + 0.04, 0.014, 0.02, brass, ix, 0.007, iz + id / 2, { cast: false });
  box(scene, 0.02, 0.014, id, brass, ix - iw / 2, 0.007, iz, { cast: false });

  // ----- Ceiling slab (casts shadow for sun) + inner paint plane -----
  box(scene, ROOM.w + 0.6, 0.3, ROOM.d + 1.4, M.ceiling, 0, h + 0.15, -0.4, { receive: false });
  const ceilGeo = new THREE.PlaneGeometry(ROOM.w, ROOM.d);
  scaleUV(ceilGeo, ROOM.w / 2, ROOM.d / 2);
  const ceil = new THREE.Mesh(ceilGeo, M.ceiling);
  ceil.rotation.x = Math.PI / 2;
  ceil.position.y = h;
  ceil.receiveShadow = true;
  scene.add(ceil);

  // ----- Walls (outer boxes, inner faces are plaster) -----
  const wallH = h + 0.3;
  box(scene, T, wallH, ROOM.d + 0.4, wallM, -hx - T / 2, wallH / 2, 0);                // west
  box(scene, T, wallH, ROOM.d + 0.4, wallM, hx + T / 2, wallH / 2, 0);                 // east
  // south wall with door opening x 4.45..5.55, height 2.5
  const doorX0 = 4.45, doorX1 = 5.55, doorH = 2.5;
  box(scene, doorX0 + hx, wallH, T, wallM, (-hx + doorX0) / 2, wallH / 2, hz + T / 2);
  box(scene, hx - doorX1, wallH, T, wallM, (hx + doorX1) / 2, wallH / 2, hz + T / 2);
  box(scene, doorX1 - doorX0, wallH - doorH, T, wallM, (doorX0 + doorX1) / 2, doorH + (wallH - doorH) / 2, hz + T / 2);
  // Door frame
  const frame = M.walnut;
  box(scene, 0.07, doorH, 0.24, frame, doorX0 + 0.035, doorH / 2, hz + 0.1);
  box(scene, 0.07, doorH, 0.24, frame, doorX1 - 0.035, doorH / 2, hz + 0.1);
  box(scene, doorX1 - doorX0, 0.07, 0.24, frame, (doorX0 + doorX1) / 2, doorH - 0.035, hz + 0.1);

  // Corridor behind door
  const hall = group(scene);
  box(hall, 3, 0.1, 3, solid(0x7c756b, 0.8), 5, -0.05, hz + 1.7, { cast: false });
  box(hall, 3, 0.1, 3, M.ceiling, 5, doorH + 0.5, hz + 1.7, { cast: false });
  box(hall, 3, 3, 0.1, solid(0xd6c7ab, 0.9, 0, { emissive: 0x6a5233, emissiveIntensity: 0.6 }), 5, 1.5, hz + 3.2, { cast: false });
  box(hall, 0.1, 3, 3, wallM, 3.5, 1.5, hz + 1.7, { cast: false });
  box(hall, 0.1, 3, 3, wallM, 6.5, 1.5, hz + 1.7, { cast: false });
  const hl = new THREE.PointLight(0xffd7a0, 4, 8, 2);
  hl.position.set(5, 2.2, hz + 1.6);
  scene.add(hl);

  // Door leaf
  const hinge = group(scene, doorX0 + 0.04, 0, hz + 0.05);
  const leaf = group(hinge);
  box(leaf, 1.02, 2.42, 0.05, M.walnutSatin, 0.51, 1.21, 0);
  for (let i = 0; i < 9; i++) box(leaf, 0.015, 2.38, 0.058, M.walnut, 0.1 + i * 0.105, 1.21, 0, { cast: false });
  box(leaf, 0.03, 0.36, 0.03, M.brass, 0.93, 1.05, 0.06);
  box(leaf, 0.03, 0.36, 0.03, M.brass, 0.93, 1.05, -0.06);
  box(leaf, 0.03, 0.03, 0.12, M.brass, 0.93, 1.2, 0);
  let doorOpen = false, doorTarget = 0;
  pick(leaf, [1.0, 2.3, 0.3], [0.5, 1.2, 0], () => (doorOpen ? 'Đóng cửa ra vào' : 'Mở cửa ra vào'), () => {
    doorOpen = !doorOpen; doorTarget = doorOpen ? -1.75 : 0; toast(doorOpen ? '🚪 Hành lang bên ngoài' : '🚪 Đã đóng cửa');
  });
  updaters.push((dt) => { hinge.rotation.y += (doorTarget - hinge.rotation.y) * Math.min(1, dt * 4); });

  // ----- North glass wall -----
  const glassGroup = group(scene);
  const panes = 4, pw = ROOM.w / panes;
  const frameM = M.bronze;
  box(glassGroup, ROOM.w + 0.1, 0.1, 0.16, frameM, 0, 0.05, -hz);
  box(glassGroup, ROOM.w + 0.1, 0.12, 0.16, frameM, 0, h - 0.06, -hz);
  for (let i = 0; i <= panes; i++) box(glassGroup, 0.09, h, 0.14, frameM, -hx + i * pw, h / 2, -hz);
  // sliding door extra stiles + handle
  box(glassGroup, 0.05, h - 0.2, 0.1, frameM, -hx + 2 * pw - 0.35, h / 2, -hz + 0.07);
  box(glassGroup, 0.05, h - 0.2, 0.1, frameM, -hx + 2 * pw + 0.35, h / 2, -hz - 0.07);
  box(glassGroup, 0.03, 0.5, 0.04, M.brushed, -hx + 2 * pw - 0.38, 1.1, -hz + 0.14);
  for (let i = 0; i < panes; i++) {
    const g = plane(glassGroup, pw - 0.09, h - 0.2, M.glass, -hx + (i + 0.5) * pw, h / 2, -hz, [0, 0, 0], { receive: false });
    g.renderOrder = 5;
  }
  // west/east/south walls inner baseboards
  const bb = M.trim;
  box(scene, ROOM.w, 0.1, 0.02, bb, 0, 0.05, hz - 0.01, { cast: false });
  box(scene, 0.02, 0.1, ROOM.d, bb, hx - 0.01, 0.05, 0, { cast: false });

  // ----- Ceiling lights -----
  const spotPositions = [
    [-4.2, -1.5], [-3.6, 3.2], [1.2, 2.8], [4.6, -2.7], [0.5, -2.2], [4.8, 3.6],
  ];
  const discMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.35, 1.0) });
  discMat.userData.onColor = discMat.color.clone();
  discMat.userData.offColor = new THREE.Color(0.1, 0.1, 0.1);
  const ringGeo = new THREE.RingGeometry(0.075, 0.1, 40);
  const discGeo = new THREE.CircleGeometry(0.075, 32);
  const gridX = [-4.8, -2.4, 0, 2.4, 4.8], gridZ = [-3.4, -0.9, 1.6, 4.0];
  gridX.forEach((x) => gridZ.forEach((z) => {
    const d = new THREE.Mesh(discGeo, discMat); d.rotation.x = Math.PI / 2; d.position.set(x, h - 0.004, z); scene.add(d);
    const r = new THREE.Mesh(ringGeo, M.brushed); r.rotation.x = Math.PI / 2; r.position.set(x, h - 0.004, z); scene.add(r);
  }));
  const spots = spotPositions.map(([x, z]) => {
    const s = new THREE.SpotLight(0xffe2b8, 38, 0, 0.95, 0.9, 2);
    s.position.set(x, h - 0.1, z);
    s.target.position.set(x, 0, z);
    scene.add(s, s.target);
    return s;
  });
  // LED cove strips along the ceiling perimeter
  const coveM = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.0, 0.55) });
  coveM.userData.onColor = coveM.color.clone();
  coveM.userData.offColor = new THREE.Color(0.08, 0.07, 0.06);
  box(scene, ROOM.w - 0.1, 0.025, 0.05, coveM, 0, h - 0.015, hz - 0.12, { cast: false });
  box(scene, 0.05, 0.025, ROOM.d - 0.1, coveM, -hx + 0.12, h - 0.015, 0, { cast: false });
  box(scene, 0.05, 0.025, ROOM.d - 0.1, coveM, hx - 0.12, h - 0.015, 0, { cast: false });
  box(scene, ROOM.w - 0.1, 0.025, 0.05, coveM, 0, h - 0.015, -hz + 0.9, { cast: false });
  // soffit lips hiding the strips
  box(scene, ROOM.w, 0.07, 0.08, M.ceiling, 0, h - 0.035, hz - 0.04, { cast: false });
  box(scene, 0.08, 0.07, ROOM.d, M.ceiling, -hx + 0.04, h - 0.035, 0, { cast: false });
  box(scene, 0.08, 0.07, ROOM.d, M.ceiling, hx - 0.04, h - 0.035, 0, { cast: false });
  const ceilingLamp = lampToggle('Đèn trần', spots, [discMat, coveM], [38], 0);

  // Light switch panel by the door
  const sw = group(scene, 4.05, 1.25, hz - 0.01);
  box(sw, 0.16, 0.2, 0.02, solid(0xf0ede6, 0.4), 0, 0, 0);
  box(sw, 0.05, 0.1, 0.02, M.brushed, -0.035, 0, -0.012);
  box(sw, 0.05, 0.1, 0.02, M.brushed, 0.035, 0, -0.012);
  pick(sw, [0.3, 0.35, 0.3], [0, 0, -0.1], () => (ceilingLamp.on ? 'Tắt đèn trần' : 'Bật đèn trần'), () => {
    ceilingLamp.set(!ceilingLamp.on); toast(ceilingLamp.on ? '💡 Đèn âm trần: bật' : '💡 Đèn âm trần: tắt');
  });

  // ----- Curtains (sheer + heavy), pleated -----
  function pleated(width, height, folds, amp, mat, pivotX, z) {
    const geo = new THREE.PlaneGeometry(width, height, folds * 10, 1);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) / width) * folds * Math.PI * 2) * amp);
    geo.computeVertexNormals();
    scaleUV(geo, width / 0.6, height / 0.6);
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true; m.receiveShadow = true;
    const g = group(scene, pivotX, height / 2 + 0.05, z);
    m.position.x = pivotX > 0 ? -width / 2 : width / 2;
    g.add(m);
    return { g, m };
  }
  const sheerM = new THREE.MeshStandardMaterial({ color: 0xf6f1e8, roughness: 1, transparent: true, opacity: 0.38, side: THREE.DoubleSide, depthWrite: false, alphaMap: undefined });
  const heavy = new THREE.MeshStandardMaterial({ color: 0x8c7b68, roughness: 1, side: THREE.DoubleSide, map: null });
  const fab = M.linen.map; heavy.map = fab; heavy.bumpMap = M.linen.bumpMap; heavy.bumpScale = 1.2;
  const cur = [];
  for (const side of [-1, 1]) {
    const s = pleated(hx - 0.1, h - 0.15, 14, 0.07, sheerM, side * (hx - 0.1), -hz + 0.2);
    const hvy = pleated(hx - 0.1, h - 0.15, 9, 0.1, heavy, side * (hx - 0.1), -hz + 0.34);
    cur.push(s, hvy);
  }
  // Curtain rail
  box(scene, ROOM.w - 0.1, 0.03, 0.04, M.brushed, 0, h - 0.07, -hz + 0.2, { cast: false });
  box(scene, ROOM.w - 0.1, 0.03, 0.04, M.brushed, 0, h - 0.07, -hz + 0.34, { cast: false });
  let open = true, k = 0.16, kTarget = 0.16;
  updaters.push((dt) => {
    k += (kTarget - k) * Math.min(1, dt * 2.5);
    const sheer = 0.25 + ((k - 0.16) / 0.84) * 0.75;
    cur.forEach((c, i) => { c.g.scale.x = i % 2 === 0 ? sheer : k; });
  });
  const toggleCurtain = () => { open = !open; kTarget = open ? 0.16 : 1; toast(open ? '🪟 Rèm đã mở' : '🪟 Rèm đã đóng'); };
  cur.forEach((c) => interactive(c.m, () => (open ? 'Đóng rèm' : 'Mở rèm'), toggleCurtain));
  cur.forEach((c, i) => { c.g.scale.x = i % 2 === 0 ? 0.25 : 0.16; });
  return { ceilingLamp };
}
