// The picture chain: scene (4x anti-aliased) > showroom gloss > bloom > tone mapping > SMAA.
// Only the scene is drawn into a multisampled buffer; everything after it works on plain ones, and the last step adds the bloom,
// removes bad pixels, tone maps and converts to sRGB in a single pass.
import * as THREE from 'three';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { GlossPass } from './gloss.js';

const CLEAN = 'vec3 clean(vec3 c){bvec3 ok=equal(c,c);return ok.x&&ok.y&&ok.z?clamp(c,0.,40.):vec3(0.);}'; // one NaN would be smeared over the whole frame by the blur
const X = new THREE.Vector2(1, 0), Y = new THREE.Vector2(0, 1);

export class Post {
  constructor(renderer, cam, phone) {
    this.r = renderer; this.cam = cam; this.phone = phone; const T = THREE.HalfFloatType;
    this.main = new THREE.WebGLRenderTarget(4, 4, { type: T, samples: 4, depthTexture: new THREE.DepthTexture(4, 4) });
    this.flat = new THREE.WebGLRenderTarget(4, 4, { type: T, depthBuffer: false }); this.ldr = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });
    this.gloss = new GlossPass(cam, phone); this.smaa = new SMAAPass(4, 4); this.smaa.enabled = false; for (const k of ['edgesRT', 'weightsRT']) this.smaa[k].texture.type = THREE.UnsignedByteType;
    const b = this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .45, .5, .92); for (const t of [b.renderTargetBright, ...b.renderTargetsHorizontal, ...b.renderTargetsVertical]) t.depthBuffer = false;
    const hp = b.materialHighPassFilter; hp.fragmentShader = hp.fragmentShader.replace('void main()', `${CLEAN}\nvoid main()`).replace(/vec4 texel = texture2D\( tDiffuse, vUv \);/, 'vec4 texel = texture2D( tDiffuse, vUv ); texel.rgb = clean( texel.rgb );');
    this.out = new THREE.ShaderMaterial({
      uniforms: { tDiffuse: { value: null }, tBloom: { value: b.renderTargetsHorizontal[0].texture }, k: { value: 1 }, toneMappingExposure: { value: 1 } }, depthTest: false, depthWrite: false, toneMapped: false,
      vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `uniform sampler2D tDiffuse,tBloom;uniform float k;varying vec2 vUv;
#ifndef saturate
#define saturate(a) clamp(a,0.,1.)
#endif
#include <tonemapping_pars_fragment>
${CLEAN}
void main(){vec3 c=clean(texture2D(tDiffuse,vUv).rgb)+texture2D(tBloom,vUv).rgb*k;gl_FragColor=sRGBTransferOETF(vec4(ACESFilmicToneMapping(c),1.));}`.replace('uniform float k;', 'uniform float k;')
    });
    this.quad = new FullScreenQuad(this.out); this.useBloom = true;
  }
  setSize(w, h, reduced = false) {
    w = Math.max(1, Math.floor(w)); h = Math.max(1, Math.floor(h));
    const samples = reduced ? 0 : 4;
    if (this.main.samples !== samples) {
      this.main.dispose();
      this.main.samples = samples;
    }
    this.main.setSize(w, h); this.flat.setSize(w, h); this.ldr.setSize(w, h);
    this.gloss.setSize(w, h); this.smaa.setSize(w, h);
    // Bloom is already blurred. Keep the full-resolution image for edges.
    const k = Math.min(1, 1280 / w, 800 / h);
    this.bloom.setSize(Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k)));
  }
  pass(m, target) { this.quad.material = m; this.r.setRenderTarget(target); this.quad.render(this.r); }
  glow(src) {
    const b = this.bloom, U = b.highPassUniforms; U.tDiffuse.value = src; U.luminosityThreshold.value = b.threshold; this.pass(b.materialHighPassFilter, b.renderTargetBright); let from = b.renderTargetBright;
    for (let i = 0; i < b.nMips; i++) { const m = b.separableBlurMaterials[i], u = m.uniforms; u.colorTexture.value = from.texture; u.direction.value = X; this.pass(m, b.renderTargetsHorizontal[i]); u.colorTexture.value = b.renderTargetsHorizontal[i].texture; u.direction.value = Y; this.pass(m, from = b.renderTargetsVertical[i]); }
    const c = b.compositeMaterial.uniforms; c.bloomStrength.value = b.strength; c.bloomRadius.value = b.radius; c.bloomTintColors.value = b.bloomTintColors; this.pass(b.compositeMaterial, b.renderTargetsHorizontal[0]);
  }
  render(scene) {
    const r = this.r, gloss = this.gloss.enabled, aa = this.smaa.enabled; this.main.resolveDepthBuffer = gloss; // only the reflections read depth
    r.setRenderTarget(this.main); r.render(scene, this.cam); let src = this.main;
    if (gloss) { this.gloss.renderToScreen = false; this.gloss.render(r, this.flat, src); src = this.flat; }
    const b = this.useBloom && this.bloom.strength > 0; if (b) this.glow(src.texture);
    const u = this.out.uniforms; u.tDiffuse.value = src.texture; u.k.value = b ? 1 : 0; u.toneMappingExposure.value = r.toneMappingExposure; this.pass(this.out, aa ? this.ldr : null);
    if (aa) { this.smaa.renderToScreen = true; this.smaa.render(r, null, this.ldr); } r.setRenderTarget(null);
  }
}
