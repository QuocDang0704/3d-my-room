import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { scene, ROOM, box, plane, group, rand, scaleUV } from './core.js';
import { M, solid } from './materials.js';

const skyVert = /* glsl */ `
varying vec3 vDir;
void main(){ vDir = position; vec4 p = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * p; }
`;
const skyFrag = /* glsl */ `
varying vec3 vDir;
uniform vec3 sunDir; uniform float uDay; uniform float uTime;
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float a=0.5, s=0.0; for(int i=0;i<5;i++){ s+=a*n2(p); p*=2.03; a*=0.5; } return s; }
void main(){
  vec3 d = normalize(vDir);
  float h = d.y;
  float sunH = sunDir.y;
  float sd = max(dot(d, sunDir), 0.0);
  vec3 zenithDay = vec3(0.07, 0.24, 0.62);
  vec3 horizDay  = vec3(0.55, 0.74, 0.95);
  vec3 col = mix(horizDay, zenithDay, pow(clamp(h, 0.0, 1.0), 0.5));
  float low = 1.0 - smoothstep(0.0, 0.45, sunH);
  vec3 warm = vec3(1.0, 0.52, 0.22);
  col = mix(col, warm * 0.9, pow(sd, 3.0) * low * 0.8 * (1.0 - clamp(h*1.5,0.0,1.0)));
  col = mix(col, vec3(0.9,0.55,0.4) * 0.6, low * 0.25 * (1.0 - clamp(h*3.0,0.0,1.0)));
  vec3 night = mix(vec3(0.02,0.035,0.08), vec3(0.004,0.008,0.03), clamp(h,0.0,1.0));
  float dayAmt = smoothstep(-0.12, 0.2, sunH);
  col = mix(night, col, dayAmt);
  // stars
  vec2 sp = d.xz / (abs(d.y) + 0.3) * 60.0;
  float st = step(0.985, h21(floor(sp))) * (1.0 - dayAmt) * smoothstep(0.0, 0.2, h);
  col += vec3(st) * 1.2;
  // sun & moon
  col += vec3(1.0, 0.85, 0.6) * (pow(sd, 600.0) * 40.0 + pow(sd, 12.0) * 0.35) * dayAmt;
  vec3 moonDir = normalize(vec3(-0.35, 0.55, -0.75));
  float md = max(dot(d, moonDir), 0.0);
  col += vec3(0.85,0.9,1.0) * pow(md, 2500.0) * 6.0 * (1.0 - dayAmt) + vec3(0.2,0.25,0.4) * pow(md, 40.0) * 0.3 * (1.0 - dayAmt);
  // clouds
  if (h > 0.0) {
    vec2 cp = d.xz / (h + 0.18) * 1.4 + vec2(uTime * 0.004, uTime * 0.0015);
    float c = fbm(cp);
    float cov = smoothstep(0.5, 0.78, c);
    float fade = smoothstep(0.0, 0.18, h);
    float light = 0.55 + 0.45 * smoothstep(0.35, 0.75, fbm(cp * 1.7 + 3.0));
    vec3 cc = mix(vec3(0.6,0.65,0.75), vec3(1.0), light) * (0.25 + 0.75 * dayAmt);
    cc = mix(cc, vec3(1.0,0.7,0.5), low * pow(sd, 2.0) * 0.6);
    cc = mix(cc, vec3(0.03,0.04,0.08), 1.0 - dayAmt);
    col = mix(col, cc, cov * fade * 0.92);
  }
  if (h < 0.0) { col = mix(col, vec3(0.32,0.38,0.3) * (0.15 + 0.85*dayAmt), smoothstep(0.0, -0.08, h)); }
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export const sky = {
  sunDir: new THREE.Vector3(0.4, 0.6, -0.6).normalize(),
  hour: 15.5,
};

export function createSky(renderer) {
  const mat = new THREE.ShaderMaterial({
    vertexShader: skyVert, fragmentShader: skyFrag, side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { sunDir: { value: sky.sunDir }, uDay: { value: 1 }, uTime: { value: 0 } },
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1000, 48, 24), mat);
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  scene.add(dome);

  const envScene = new THREE.Scene();
  const envDome = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), mat);
  envScene.add(envDome);
  // Warm ground bounce for env map
  const gnd = new THREE.Mesh(new THREE.CircleGeometry(60, 24), new THREE.MeshBasicMaterial({ color: 0xe4ddd2 }));
  gnd.rotation.x = -Math.PI / 2; gnd.position.y = -1;
  const pmrem = new THREE.PMREMGenerator(renderer);
  let envRT = null;

  // Sun + moon directional light
  const sun = new THREE.DirectionalLight(0xfff0d8, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -11; sc.right = 11; sc.top = 11; sc.bottom = -11; sc.near = 1; sc.far = 90;
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  sun.target.position.set(0, 0, 0);
  scene.add(sun, sun.target);

  const fogColor = new THREE.Color(0xb8d0e6);
  scene.fog = new THREE.Fog(fogColor, 120, 700);

  function rebuildEnv() {
    envRT?.dispose();
    envScene.add(gnd);
    envRT = pmrem.fromScene(envScene, 0, 0.1, 200);
    scene.environment = envRT.texture;
  }
  let envTimer = 0;

  function setHour(hour, immediate = false) {
    sky.hour = hour;
    const t = (hour - 6) / 12;
    let elev, az;
    if (t >= 0 && t <= 1) { elev = Math.sin(t * Math.PI) * 58; az = (t - 0.5) * 150; }
    else { elev = -20; az = 0; }
    const er = (elev * Math.PI) / 180, ar = (az * Math.PI) / 180;
    // sun lies to the north (-z) beyond the glass wall
    sky.sunDir.set(Math.sin(ar) * Math.cos(er), Math.sin(er), -Math.cos(ar) * Math.cos(er)).normalize();
    const day = THREE.MathUtils.smoothstep(sky.sunDir.y, -0.05, 0.18);
    const low = 1 - THREE.MathUtils.smoothstep(sky.sunDir.y, 0.0, 0.5);
    if (day > 0.02) {
      sun.position.copy(sky.sunDir).multiplyScalar(40);
      sun.color.setRGB(1, 0.93 - low * 0.3, 0.82 - low * 0.5);
      sun.intensity = 3.4 * day;
    } else {
      sun.position.set(-0.35, 0.55, -0.75).normalize().multiplyScalar(40);
      sun.color.set(0x8fa8ff);
      sun.intensity = 0.35;
    }
    scene.environmentIntensity = 0.12 + 0.75 * day;
    scene.environmentRotation?.set?.(0, 0, 0);
    mat.uniforms.uDay.value = day;
    fogColor.setRGB(0.55 * day + 0.02, 0.72 * day + 0.03, 0.9 * day + 0.06);
    if (day > 0.02 && low > 0.2) fogColor.lerp(new THREE.Color(0xf0b890), low * 0.4 * day);
    clearTimeout(envTimer);
    if (immediate) rebuildEnv();
    else envTimer = setTimeout(rebuildEnv, 250);
    return { day };
  }
  function update(time) { mat.uniforms.uTime.value = time; }
  function setShadowSize(n) {
    sun.shadow.mapSize.set(n, n);
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
  }
  return { dome, sun, setHour, update, setShadowSize, fogColor };
}

// ---------- Garden / landscape ----------
export function createGarden() {
  const out = group(scene);
  // Terrain bowl with distant hills
  const SEG = 160, SIZE = 1800;
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const r = rand(5);
  const nz = (x, z) => Math.sin(x * 0.011 + 1.3) * Math.cos(z * 0.014) + 0.5 * Math.sin(x * 0.031 + z * 0.027) + 0.25 * Math.sin(x * 0.07 - z * 0.06);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const d = Math.hypot(x, z);
    const ridge = THREE.MathUtils.smoothstep(d, 140, 520);
    let y = -0.3 + ridge * (60 + nz(x, z) * 40) + Math.max(0, nz(x * 1.7, z * 1.7)) * 1.8 * THREE.MathUtils.smoothstep(d, 30, 120);
    if (z > -4) y = -0.3; // under the house: flat
    pos.setY(i, y);
    const f = THREE.MathUtils.smoothstep(d, 60, 600);
    const g = 0.75 + r() * 0.25;
    col[i * 3] = THREE.MathUtils.lerp(g, 0.62, f); col[i * 3 + 1] = THREE.MathUtils.lerp(g, 0.74, f); col[i * 3 + 2] = THREE.MathUtils.lerp(g, 0.82, f);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  scaleUV(geo, SIZE / 5, SIZE / 5);
  geo.computeVertexNormals();
  const gm = M.grass.clone();
  gm.vertexColors = true;
  const terrain = new THREE.Mesh(geo, gm);
  terrain.receiveShadow = true;
  out.add(terrain);

  // Wooden terrace deck
  const deckMat = M.oak.clone();
  deckMat.color.set(0xb8aa98);
  deckMat.userData.tile = 1.14;
  box(out, 13.6, 0.12, 4.2, deckMat, 0, -0.06, -ROOM.hz - 2.1);
  box(out, 13.6, 0.2, 0.1, solid(0x2a2623, 0.7), 0, -0.1, -ROOM.hz - 4.25);

  // Stone stepping path in the lawn
  const stoneM = solid(0x9b978d, 0.9);
  for (let i = 0; i < 9; i++) {
    const s = box(out, 0.9, 0.05, 0.7, stoneM, 2 + Math.sin(i * 0.7) * 1.2 + i * 0.5, -0.27, -10.2 - i * 1.1, { rot: [0, Math.sin(i) * 0.3, 0] });
    s.castShadow = false;
  }

  // Pond
  const water = new THREE.Mesh(new THREE.CircleGeometry(6, 48), new THREE.MeshPhysicalMaterial({ color: 0x1d3b3a, roughness: 0.04, metalness: 0, envMapIntensity: 1.6, clearcoat: 1 }));
  water.rotation.x = -Math.PI / 2; water.position.set(-16, -0.22, -24);
  out.add(water);
  const rim = new THREE.Mesh(new THREE.RingGeometry(6, 6.7, 48), solid(0x6f6a60, 0.95));
  rim.rotation.x = -Math.PI / 2; rim.position.set(-16, -0.21, -24);
  out.add(rim);

  // Trees: alpha-tested leaf-card crowns, drawn procedurally
  const rr = rand(11);
  const leafTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const ctx = c.getContext('2d');
    const r0 = rand(99);
    for (let i = 0; i < 190; i++) {
      const a = r0() * 6.283, rad = Math.sqrt(r0()) * 108;
      const x = 128 + Math.cos(a) * rad, y = 128 + Math.sin(a) * rad * 0.92;
      const l = 22 + (1 - y / 256) * 24 + r0() * 14;
      ctx.fillStyle = `hsl(${88 + r0() * 30}, ${36 + r0() * 20}%, ${l}%)`;
      ctx.save(); ctx.translate(x, y); ctx.rotate(r0() * 6.283);
      ctx.beginPath(); ctx.ellipse(0, 0, 10 + r0() * 6, 4.5 + r0() * 3, 0, 0, 7); ctx.fill();
      ctx.restore();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return t;
  })();
  const leafMat = new THREE.MeshStandardMaterial({ map: leafTex, vertexColors: true, roughness: 0.85, side: THREE.DoubleSide, alphaTest: 0.35, alphaToCoverage: true });
  const UP = new THREE.Vector3(0, 1, 0), RIGHT = new THREE.Vector3(1, 0, 0);
  function crown(seed, lobes, tint) {
    const r = rand(seed);
    const pos = [], nor = [], uv = [], col = [], idx = [];
    const lc = [[0, 4.4, 0, 1.9]];
    for (let l = 1; l < lobes; l++) lc.push([(r() - 0.5) * 2.6, 3.1 + r() * 2.0, (r() - 0.5) * 2.6, 1.2 + r() * 0.5]);
    lc.forEach(([cx, cy, cz, R], li) => {
      const n = li === 0 ? 80 : 40;
      for (let q = 0; q < n; q++) {
        let dx, dy, dz, len;
        do { dx = r() * 2 - 1; dy = r() * 2 - 1; dz = r() * 2 - 1; len = dx * dx + dy * dy + dz * dz; } while (len > 1 || len < 0.08);
        const c = new THREE.Vector3(cx + dx * R * 1.15, cy + dy * R * 0.85, cz + dz * R * 1.15);
        const half = (0.95 + r() * 0.7) / 2;
        const axis = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize();
        const u0 = new THREE.Vector3().crossVectors(axis, Math.abs(axis.y) < 0.9 ? UP : RIGHT).normalize();
        const v0 = new THREE.Vector3().crossVectors(axis, u0);
        const ang = r() * 6.283;
        const u = u0.clone().multiplyScalar(Math.cos(ang)).addScaledVector(v0, Math.sin(ang)).multiplyScalar(half);
        const v = new THREE.Vector3().crossVectors(axis, u).normalize().multiplyScalar(half);
        const nm = new THREE.Vector3(dx, dy * 0.8 + 0.25, dz).normalize();
        const shade = 0.5 + 0.5 * THREE.MathUtils.clamp((dy + 1) / 2, 0, 1);
        const k = shade * (0.85 + r() * 0.3);
        [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]].forEach(([su, sv, tu, tv]) => {
          pos.push(c.x + u.x * su + v.x * sv, c.y + u.y * su + v.y * sv, c.z + u.z * su + v.z * sv);
          nor.push(nm.x, nm.y, nm.z); uv.push(tu, tv);
          col.push(k * tint[0], k * tint[1], k * tint[2]);
        });
        const o = pos.length / 3 - 4;
        idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    return g;
  }
  function trunkGeo() {
    const parts = [];
    const t = new THREE.CylinderGeometry(0.1, 0.22, 3.8, 8); t.translate(0, 1.9, 0); parts.push(t);
    [[0.7, 3.0, 0.9], [-0.6, 3.4, -0.5]].forEach(([rz, y, ry]) => {
      const b = new THREE.CylinderGeometry(0.035, 0.09, 1.7, 6);
      b.translate(0, 0.85, 0); b.rotateZ(rz); b.rotateY(ry); b.translate(0, y, 0); parts.push(b);
    });
    return mergeGeometries(parts);
  }
  const variants = [[1, 3, [1.0, 1.0, 0.95]], [2, 4, [0.92, 1.05, 0.88]], [3, 3, [1.1, 1.02, 0.8]]].map(([s, l, tint]) => ({ foliage: crown(s * 17, l, tint), trunk: trunkGeo() }));
  const trunkMat = solid(0x4a3a2c, 1);
  const placed = [];
  for (let v = 0; v < 3; v++) {
    const n = 14;
    const fi = new THREE.InstancedMesh(variants[v].foliage, leafMat, n);
    const ti = new THREE.InstancedMesh(variants[v].trunk, trunkMat, n);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      let x, z, tries = 0;
      do {
        const ang = rr() * Math.PI * 2, dist = 16 + rr() * 110;
        x = Math.cos(ang) * dist * 1.6; z = -ROOM.hz - 9 - Math.abs(Math.sin(ang)) * dist;
        tries++;
      } while (tries < 20 && (Math.hypot(x + 16, z + 24) < 9 || placed.some(([px, pz]) => Math.hypot(px - x, pz - z) < 8)));
      placed.push([x, z]);
      const sc = 1.2 + rr() * 1.6 + (Math.abs(z) > 60 ? 1.5 : 0);
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rr() * 6.28);
      m4.compose(p.set(x, -0.3, z), q, s.set(sc, sc * (0.9 + rr() * 0.3), sc));
      fi.setMatrixAt(i, m4); ti.setMatrixAt(i, m4);
    }
    fi.castShadow = false; fi.frustumCulled = false; ti.frustumCulled = false;
    out.add(fi, ti);
  }
  // A few closer hero trees flanking the terrace
  [[-8.5, -13, 1.0, 0], [9.5, -15, 1.25, 1], [-3, -22, 1.5, 2], [14, -9.5, 0.95, 2]].forEach(([x, z, sc, v]) => {
    const f = new THREE.Mesh(variants[v].foliage, leafMat);
    const t = new THREE.Mesh(variants[v].trunk, trunkMat);
    [f, t].forEach((o) => { o.position.set(x, -0.3, z); o.scale.setScalar(sc); o.castShadow = true; out.add(o); });
  });
  // Shrubs and flower beds
  const bushGeo = mergeVertices((() => { const g0 = new THREE.IcosahedronGeometry(1, 3); g0.deleteAttribute('uv'); g0.deleteAttribute('normal'); return g0; })());
  const bp = bushGeo.attributes.position;
  for (let i = 0; i < bp.count; i++) {
    const x = bp.getX(i), y = bp.getY(i), z = bp.getZ(i);
    const n = 1 + 0.2 * Math.sin(x * 6) * Math.sin(y * 5 + 1) * Math.sin(z * 6);
    bp.setXYZ(i, x * n, Math.max(y * n, -0.2), z * n);
  }
  bushGeo.computeVertexNormals();
  const bushes = new THREE.InstancedMesh(bushGeo, new THREE.MeshStandardMaterial({ roughness: 0.9 }), 46);
  const m4 = new THREE.Matrix4(), c = new THREE.Color();
  for (let i = 0; i < 46; i++) {
    const x = (rr() - 0.5) * 34, z = -ROOM.hz - 5.5 - rr() * 9;
    const sc = 0.4 + rr() * 0.7;
    m4.compose(new THREE.Vector3(x, -0.25 + sc * 0.3, z), new THREE.Quaternion(), new THREE.Vector3(sc * 1.3, sc, sc * 1.3));
    bushes.setMatrixAt(i, m4);
    const flower = rr() < 0.14;
    c.setHSL(flower ? [0.0, 0.08, 0.85, 0.12][i % 4] : 0.28 + rr() * 0.05, flower ? 0.6 : 0.45, flower ? 0.52 : 0.11 + rr() * 0.06);
    bushes.setColorAt(i, c);
  }
  bushes.castShadow = true;
  out.add(bushes);

  // Terrace planters
  const plant = solid(0x2d3a26, 1);
  [[-6.2, -8.4], [6.2, -8.4]].forEach(([x, z]) => {
    box(out, 0.9, 0.5, 0.9, solid(0x3b3a38, 0.8), x, 0.25, z);
    const b = new THREE.Mesh(bushGeo, plant);
    b.position.set(x, 0.85, z); b.scale.set(0.6, 0.5, 0.6); b.castShadow = true; out.add(b);
  });
  return out;
}
