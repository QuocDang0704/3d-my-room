import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { ROOM } from './core.js';

const QUAD_VERT = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const AO_FRAG = /* glsl */ `
uniform sampler2D tDepth;
uniform mat4 proj;
uniform vec2 invP;
uniform vec2 res;
uniform float near, far, radius, bias;
varying vec2 vUv;
float viewZ(vec2 uv){ float d = texture2D(tDepth, uv).x; return (near * far) / ((far - near) * d - far); }
vec3 posAt(vec2 uv){ float z = viewZ(uv); return vec3((uv * 2.0 - 1.0) * invP * (-z), z); }
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
void main(){
  float d0 = texture2D(tDepth, vUv).x;
  if (d0 >= 0.99999) { gl_FragColor = vec4(1.0); return; }
  vec3 P = posAt(vUv);
  float ang = ign(gl_FragCoord.xy) * 6.2831853;
  float jit = ign(gl_FragCoord.yx + 17.0);
  float bias2 = bias + 0.0009 * P.z * P.z;
  float occ = 0.0;
  for (int i = 0; i < SAMPLES; i++) {
    float fi = float(i);
    float r = (fi + 0.5) / float(SAMPLES);
    float a = ang + fi * 2.39996;
    float zz = 1.0 - 2.0 * fract(r + jit);
    float rr = sqrt(max(0.0, 1.0 - zz * zz));
    vec3 dir = vec3(cos(a) * rr, sin(a) * rr, zz);
    vec3 S = P + dir * radius * mix(0.25, 1.0, fract(fi * 0.618 + jit));
    vec4 c = proj * vec4(S, 1.0);
    vec2 suv = c.xy / c.w * 0.5 + 0.5;
    float sz = viewZ(suv);
    float range = smoothstep(0.0, 1.0, radius / abs(P.z - sz));
    occ += (sz >= S.z + bias2 ? 1.0 : 0.0) * range;
  }
  // a flat wall occludes about half of a full-sphere kernel, so only the excess counts
  float ao = 1.0 - clamp((occ / float(SAMPLES) - 0.52) * 2.2, 0.0, 1.0);
  gl_FragColor = vec4(vec3(ao), 1.0);
}
`;

const BLUR_FRAG = /* glsl */ `
uniform sampler2D tAO;
uniform sampler2D tDepth;
uniform vec2 texel;
uniform float near, far;
varying vec2 vUv;
float viewZ(vec2 uv){ float d = texture2D(tDepth, uv).x; return (near * far) / ((far - near) * d - far); }
void main(){
  float cz = viewZ(vUv);
  float sum = 0.0, wsum = 0.0;
  for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) {
    vec2 uv = vUv + vec2(float(x), float(y)) * texel;
    float z = viewZ(uv);
    float w = exp(-abs(z - cz) * 6.0 / max(0.5, -cz * 0.3 + 0.5));
    sum += texture2D(tAO, uv).x * w; wsum += w;
  }
  gl_FragColor = vec4(vec3(sum / max(wsum, 1e-4)), 1.0);
}
`;

const COMP_FRAG = /* glsl */ `
uniform sampler2D tColor;
uniform sampler2D tAO;
uniform float strength;
uniform float debug;
varying vec2 vUv;
void main(){
  vec4 c = texture2D(tColor, vUv);
  float ao = texture2D(tAO, vUv).x;
  if (debug > 0.5) { gl_FragColor = vec4(vec3(ao), 1.0); return; }
  gl_FragColor = vec4(c.rgb * mix(1.0, pow(ao, 1.25), strength), c.a);
}
`;

/** Renders the scene (MSAA) + depth, computes SSAO, composites. */
class ScenePass extends Pass {
  constructor(scene, camera) {
    super();
    this.scene = scene; this.camera = camera;
    this.aoEnabled = true; this.aoScale = 0.5; this.strength = 0.9;
    const depth = new THREE.DepthTexture(1, 1, THREE.FloatType);
    this.rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4, depthTexture: depth });
    const lin = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
    this.aoRT = new THREE.WebGLRenderTarget(1, 1, lin);
    this.blurRT = new THREE.WebGLRenderTarget(1, 1, lin);
    this.white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    this.white.needsUpdate = true;
    const mk = (frag, uniforms, defines = {}) => new THREE.ShaderMaterial({ vertexShader: QUAD_VERT, fragmentShader: frag, uniforms, defines, depthTest: false, depthWrite: false });
    this.aoMat = mk(AO_FRAG, {
      tDepth: { value: depth }, proj: { value: new THREE.Matrix4() }, invP: { value: new THREE.Vector2() }, res: { value: new THREE.Vector2(1, 1) },
      near: { value: 0.06 }, far: { value: 2500 }, radius: { value: 0.7 }, bias: { value: 0.025 },
    }, { SAMPLES: 16 });
    this.blurMat = mk(BLUR_FRAG, { tAO: { value: null }, tDepth: { value: depth }, texel: { value: new THREE.Vector2() }, near: { value: 0.06 }, far: { value: 2500 } });
    this.compMat = mk(COMP_FRAG, { tColor: { value: this.rt.texture }, tAO: { value: this.white }, strength: { value: 0.9 }, debug: { value: new URLSearchParams(location.search).has('aodebug') ? 1 : 0 } });
    this.quad = new FullScreenQuad(this.aoMat);
  }
  setSamples(n) { this.aoMat.defines.SAMPLES = n; this.aoMat.needsUpdate = true; }
  setSize(w, h) {
    this.rt.setSize(w, h);
    const aw = Math.max(1, Math.round(w * this.aoScale)), ah = Math.max(1, Math.round(h * this.aoScale));
    this.aoRT.setSize(aw, ah); this.blurRT.setSize(aw, ah);
    this.size = [w, h];
  }
  setAOScale(s) { this.aoScale = s; if (this.size) this.setSize(...this.size); }
  render(renderer, writeBuffer) {
    renderer.setRenderTarget(this.rt);
    renderer.clear();
    renderer.render(this.scene, this.camera);
    const cam = this.camera;
    if (this.aoEnabled) {
      const u = this.aoMat.uniforms;
      u.proj.value.copy(cam.projectionMatrix);
      u.invP.value.set(1 / cam.projectionMatrix.elements[0], 1 / cam.projectionMatrix.elements[5]);
      u.res.value.set(this.rt.width, this.rt.height);
      u.near.value = cam.near; u.far.value = cam.far;
      this.quad.material = this.aoMat;
      renderer.setRenderTarget(this.aoRT); this.quad.render(renderer);
      const b = this.blurMat.uniforms;
      b.tAO.value = this.aoRT.texture; b.texel.value.set(1 / this.aoRT.width, 1 / this.aoRT.height);
      b.near.value = cam.near; b.far.value = cam.far;
      this.quad.material = this.blurMat;
      renderer.setRenderTarget(this.blurRT); this.quad.render(renderer);
      this.compMat.uniforms.tAO.value = this.blurRT.texture;
    } else this.compMat.uniforms.tAO.value = this.white;
    this.compMat.uniforms.strength.value = this.aoEnabled ? this.strength : 0;
    this.quad.material = this.compMat;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.quad.render(renderer);
  }
  dispose() { this.rt.dispose(); this.aoRT.dispose(); this.blurRT.dispose(); this.quad.dispose(); }
}

export function createPost(renderer, scene, camera) {
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }));
  const sp = new ScenePass(scene, camera);
  const bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.3, 0.55, 0.92);
  composer.addPass(sp);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const api = {
    enabled: true,
    resize(w, h, pr) { composer.setPixelRatio(pr); composer.setSize(w, h); },
    setQuality({ ao, aoScale, samples, bloomOn }) {
      sp.aoEnabled = ao; sp.setAOScale(aoScale); sp.setSamples(samples);
      bloom.enabled = bloomOn;
    },
    render(dt) { composer.render(dt); },
  };
  return api;
}

/**
 * Planar reflection of the interior on the glass wall. Added on top of the scene (additive) with a Fresnel
 * factor, so it only shows when the outside is darker than the room (night). Rendered only while in view.
 */
const GlassReflectShader = {
  name: 'GlassReflectShader',
  uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, strength: { value: 1 } },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix;
    varying vec4 vUv;
    varying vec3 vWorld;
    void main() {
      vUv = textureMatrix * vec4(position, 1.0);
      vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float strength;
    varying vec4 vUv;
    varying vec3 vWorld;
    void main() {
      vec3 base = clamp(texture2DProj(tDiffuse, vUv).rgb, 0.0, 8.0);
      float c = clamp(abs(normalize(cameraPosition - vWorld).z), 0.0, 1.0);
      float fres = 0.05 + 0.6 * pow(1.0 - c, 4.0);
      gl_FragColor = vec4(base * fres * strength, 1.0);
    }`,
};

export function createGlassReflection(scene) {
  const refl = new Reflector(new THREE.PlaneGeometry(ROOM.w, ROOM.h - 0.2), {
    clipBias: 0.003, textureWidth: 1024, textureHeight: 512, shader: GlassReflectShader, color: 0xffffff,
  });
  refl.position.set(0, ROOM.h / 2, -ROOM.hz + 0.004);
  refl.renderOrder = 6;
  refl.material.transparent = true;
  refl.material.blending = THREE.AdditiveBlending;
  refl.material.depthWrite = false;
  refl.visible = false;
  scene.add(refl);
  let want = false, allowed = true;
  const apply = () => { refl.visible = want && allowed; };
  return {
    setNight(on) { want = on; apply(); },
    setAllowed(on) { allowed = on; apply(); },
  };
}