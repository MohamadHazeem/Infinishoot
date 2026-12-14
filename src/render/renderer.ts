import * as THREE from 'three';
import type { GPURenderer } from './rendererGPU';
import { backendStatus, hasRowSamplingTies, rendererPreference, type RendererPreference } from './rendererBackend';
import { cluster, initializeCluster } from './lightCluster';
import { Horizon, horizonTuning } from './v3Horizon';
import { integratedLighting, KeyLight } from './stylisedLight';
import { prepareShadows } from './shadows';
import { shadowRigs, type RigOverlay } from './rigOverlay';
import { filterPaint, retroGlobals } from './retroMaterial';
import { internalHeight, MANUAL_LEVELS, renderQuality, useFXAA } from './quality';
import { setOutlines } from './outlines';
import { gfxPostUniforms } from './graphicsPost';
import { blurFrag, brightFrag, compositeFrag, fullscreenVert, postfx, postfxTuning } from './postfx';

/**
 * MODERN shades at viewport resolution on HIGH. RETRO keeps its fixed
 * drawing buffer and nearest CSS upscale. Both share one linear scene,
 * a half-resolution light buffer and a single display transform.
 */
export const postSettings = {
  /** Fixed height for RETRO, POTATO and debug overrides. */
  resolution: 0,
  scale: renderQuality.scale,
  retro: false,
  tiltShift: true,
  exposure: 1.32,
  ambientOcclusion: 0.98,
  colorBits: 8,
  dither: 0,
  saturation: 1.02,
  /** Glow / bloom strength around bright pixels (0 = off). */
  glow: 0.4,
  /** CRT look: scanlines and a vignette (0 = off, 1 = full). */
  crt: 0,
};

function fullscreen(frag: string, uniforms: Record<string, THREE.IUniform>): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: fullscreenVert,
    fragmentShader: frag,
    depthTest: false,
    depthWrite: false,
    uniforms,
  });
}

export function targetType(level: number, hdr: boolean) {
  return hdr && level >= MANUAL_LEVELS[1] ? THREE.HalfFloatType : THREE.UnsignedByteType;
}

export class RetroRenderer {
  private readonly hdr: boolean;
  readonly gl: THREE.WebGLRenderer | GPURenderer;
  static async create(canvas: HTMLCanvasElement, preference: RendererPreference): Promise<RetroRenderer> {
    const query = new URLSearchParams(location.search);
    if (query.has('test') && query.has('renderer')) preference = rendererPreference(query.get('renderer'));
    // AUTO stays on WebGL2: on this renderer WebGPU costs more GPU time (p95 5.8 ms vs 3.1 ms at 1080p HIGH)
    // for the same picture and lights, so it is opt-in until it is faster (Gate 6 review, 2026-11-23).
    if (preference === 'webgpu' && navigator.gpu) {
      try {
        const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
        if (adapter) {
          const { createGPU } = await import('./rendererGPU');
          // Canvas context types are exclusive. Keep the original available
          // until device initialization and the first resize have succeeded.
          const candidate = canvas.cloneNode(false) as HTMLCanvasElement;
          const gpu = await createGPU(candidate, adapter);
          const renderer = new RetroRenderer(candidate, gpu);
          backendStatus.name = 'WebGPU';
          const info = adapter.info;
          backendStatus.adapter = [info?.vendor, info?.architecture, info?.description].filter(Boolean).join(' ');
          candidate.dataset.backend = backendStatus.name;
          candidate.dataset.adapter = backendStatus.adapter;
          canvas.replaceWith(candidate);
          return renderer;
        }
      } catch (error) {
        console.warn('WebGPU initialization failed. Starting WebGL2.', error);
      }
    }
    backendStatus.adapter = '';
    canvas.dataset.backend = backendStatus.name = 'WebGL2';
    return new RetroRenderer(canvas);
  }

  get draws(): number {
    const info = this.gl.info.render;
    return 'drawCalls' in info ? info.drawCalls : info.calls;
  }
  get localLightCount(): number {
    return cluster.transform.w > 0 ? cluster.count : 0;
  }
  readonly width = { value: 0 };
  readonly height = { value: 0 };
  private target: THREE.WebGLRenderTarget;
  private bloomA: THREE.WebGLRenderTarget;
  private bloomB: THREE.WebGLRenderTarget;
  private horizon = new Horizon();
  private keyLight = new KeyLight();
  private postScene = new THREE.Scene();
  private postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private quad: THREE.Mesh;
  private postMat: THREE.ShaderMaterial;
  private brightMat: THREE.ShaderMaterial;
  private blurMat: THREE.ShaderMaterial;
  /** Empty instanced pools hidden for this frame (three.js still binds their program and uniforms). */
  private idle: THREE.Object3D[] = [];
  private decalScene?: THREE.Scene;
  private pixelDecals = false;
  private scarPaint = new WeakMap<THREE.Color, THREE.Color>();

  // Legacy shadow planes and the persistent scorch map bypass the sprite
  // pools. Adapt their samplers on scene / LOOK changes, never rebuild them.
  private syncDecals(scene: THREE.Scene): void {
    const retro = postSettings.retro;
    if (this.decalScene === scene && this.pixelDecals === retro) return;
    this.decalScene = scene;
    this.pixelDecals = retro;
    for (const child of scene.children) {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh || mesh.geometry.type !== 'PlaneGeometry') continue;
      const mat = mesh.material;
      if (Array.isArray(mat) || !mat.transparent || mat.depthWrite) continue;
      if (mat instanceof THREE.MeshBasicMaterial && mat.map) filterPaint(mat.map, retro);
      if (!(mat instanceof THREE.ShaderMaterial) || !mat.uniforms.uScar) continue;
      // Scar ink bypasses linearPaint. Keep the authored display-space
      // colour for RETRO and decode it once per switch for linear blending.
      const ink = mat.uniforms.uScorchCol?.value as THREE.Color | undefined;
      if (ink) {
        if (!this.scarPaint.has(ink)) this.scarPaint.set(ink, ink.clone());
        ink.copy(this.scarPaint.get(ink)!);
        if (!retro) ink.convertSRGBToLinear();
      }
      const filter = retro ? THREE.NearestFilter : THREE.LinearFilter;
      for (const slot of [mat.uniforms.uScar, mat.uniforms.uCrack]) {
        const map = slot.value as THREE.DataTexture;
        if (map.magFilter === filter) continue;
        map.clearUpdateRanges();
        map.magFilter = map.minFilter = filter;
        map.needsUpdate = true;
      }
    }
  }
  private batchedPlates: RigOverlay[] = [];
  private batchedShadows: RigOverlay[] = [];

  constructor(canvas: HTMLCanvasElement, gpu?: GPURenderer) {
    THREE.ColorManagement.enabled = false;
    this.gl = gpu ?? new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    initializeCluster();
    this.gl.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.gl.setPixelRatio(1);
    this.gl.info.autoReset = false;

    this.hdr = 'renderSun' in this.gl || this.gl.extensions.has('EXT_color_buffer_float') ||
      this.gl.extensions.has('EXT_color_buffer_half_float');
    const type = targetType(renderQuality.level, this.hdr);
    this.target = new THREE.WebGLRenderTarget(1, 1, {
      type,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
    });
    integratedLighting.add(this.target);
    this.target.depthTexture = new THREE.DepthTexture(1, 1);
    gfxPostUniforms.tDepth.value = this.target.depthTexture;
    const half = { type, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
    this.bloomA = new THREE.WebGLRenderTarget(1, 1, half);
    this.bloomB = new THREE.WebGLRenderTarget(1, 1, half);

    this.postMat = fullscreen(compositeFrag, {
      tScene: { value: this.target.texture },
      tBloom: { value: this.bloomA.texture },
      uBits: { value: postSettings.colorBits },
      uExposure: { value: postSettings.exposure },
      uAA: { value: 0 },
      uFocus: { value: 0 },
      uBackdrop: { value: new THREE.Vector2(1, 0) },
      uAO: { value: 0 },
      uDither: { value: postSettings.dither },
      uSaturation: { value: postSettings.saturation },
      uGlow: { value: postSettings.glow },
      uGlowMode: { value: 1 },
      uCrt: { value: postSettings.crt },
      uTexel: { value: new THREE.Vector2(1, 1) },
      uAspect: { value: 16 / 9 },
      uTime: retroGlobals.uTime,
      uWaves: { value: postfx.waves },
      uWaveCount: { value: 0 },
      uHeat: { value: postfx.heat },
      uHeatCount: { value: 0 },
      uWaveWidth: { value: postfxTuning.waveWidth },
      uWavePx: { value: postfxTuning.wavePx },
      uHeatPx: { value: postfxTuning.heatPx },
      uLift: { value: postfx.lift },
      uGamma: { value: postfx.gamma },
      uGain: { value: postfx.gain },
      uNight: { value: 0 },
      ...gfxPostUniforms,
    });
    this.brightMat = fullscreen(brightFrag, {
      tScene: { value: this.target.texture },
      uTexel: { value: new THREE.Vector2(1, 1) },
      uThreshold: { value: postfxTuning.bloomThreshold },
      uKnee: { value: postfxTuning.bloomKnee },
      tDepth: gfxPostUniforms.tDepth,
      uNearFar: gfxPostUniforms.uNearFar,
      uAO: this.postMat.uniforms.uAO,
      uRadius: { value: 1 },
    });
    if (gpu) {
      this.postMat.defines.V3_INLINE_LIGHT = 1;
      for (const key of ['uThreshold', 'uKnee', 'uRadius'])
        this.postMat.uniforms[key] = this.brightMat.uniforms[key];
    }
    this.blurMat = fullscreen(blurFrag, {
      tSrc: { value: this.bloomA.texture },
      uDir: { value: new THREE.Vector2(1, 0) },
    });
    // Single full-screen triangle; its material is swapped per pass.
    const tri = new THREE.BufferGeometry();
    tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.quad = new THREE.Mesh(tri, this.postMat);
    this.quad.frustumCulled = false;
    this.postScene.add(this.quad);

    window.addEventListener('resize', () => this.resize());
    this.resize();
  }

  resize(): void {
    const cw = Math.max(1, window.innerWidth);
    const ch = Math.max(1, window.innerHeight);
    const h = internalHeight(ch, renderQuality.level, postSettings.scale, postSettings.resolution);
    const w = Math.max(1, Math.round((h * cw) / ch));
    this.width.value = w;
    this.height.value = h;
    this.gl.setSize(w, h, false);
    // The two native canvas origins round nearest-neighbor ties in opposite
    // directions. Bias the compositor by 1/1024 device pixel on those sizes.
    const dpr = window.devicePixelRatio || 1;
    this.gl.domElement.style.imageRendering = postSettings.retro ? 'pixelated' : 'auto';
    this.gl.domElement.style.translate = postSettings.retro && hasRowSamplingTies(h, Math.round(ch * dpr))
      ? `0 ${1 / (1024 * dpr)}px` : '';
    const filter = postSettings.retro ? THREE.NearestFilter : THREE.LinearFilter;
    // AUTO can cross MEDIUM without a size change (e.g. fixed resolution).
    // Keep the texture objects already bound to the composite and bright pass.
    const type = targetType(renderQuality.level, this.hdr);
    for (const rt of [this.target, this.bloomA, this.bloomB]) {
      const sampler = rt === this.target ? filter : THREE.LinearFilter;
      if (type === rt.texture.type && sampler === rt.texture.magFilter) continue;
      rt.dispose();
      rt.texture.type = type;
      rt.texture.magFilter = rt.texture.minFilter = sampler;
    }
    this.target.setSize(w, h);
    const bw = Math.max(1, Math.ceil(w / 2));
    const bh = Math.max(1, Math.ceil(h / 2));
    this.bloomA.setSize(bw, bh);
    this.bloomB.setSize(bw, bh);
    this.postMat.uniforms.uTexel.value.set(1 / w, 1 / h);
    this.postMat.uniforms.uAspect.value = w / h;
    this.brightMat.uniforms.uTexel.value.set(1 / w, 1 / h);
    retroGlobals.uSnapRes.value.set(w, h);
  }

  get aspect(): number {
    return this.width.value / this.height.value;
  }

  private pass(mat: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget | null): void {
    this.quad.material = mat;
    this.gl.setRenderTarget(target);
    this.gl.render(this.postScene, this.postCam);
  }

  render(scene: THREE.Scene, camera: THREE.Camera): void {
    this.gl.info.reset();
    retroGlobals.uRetro.value = postSettings.retro;
    this.syncDecals(scene);
    let shadowUpdate = false;
    if ('renderSun' in this.gl) this.gl.renderSun(scene);
    else shadowUpdate = prepareShadows(this.gl, scene);
    setOutlines(renderQuality.outlines, this.height.value, postSettings.retro);
    const u = this.postMat.uniforms;
    const glowMode = postSettings.glow > 0 ? renderQuality.glow : 0;
    const high = renderQuality.level === 4;
    u.uAO.value = high ? postSettings.ambientOcclusion : 0;
    u.uFocus.value = high && postSettings.tiltShift && !postSettings.retro ? camera.userData.followDistance ?? 0 : 0;
    u.uAA.value = useFXAA(renderQuality.level, postSettings.retro) ? 1 : 0;
    u.uExposure.value = postSettings.exposure;
    u.uBits.value = postSettings.colorBits;
    u.uDither.value = postSettings.dither;
    u.uSaturation.value = postSettings.saturation * postfx.saturation;
    u.uGlow.value = glowMode === 2 ? postSettings.glow * postfxTuning.bloomStrength : glowMode ? postSettings.glow : 0;
    u.uGlowMode.value = glowMode;
    u.uCrt.value = postSettings.crt;
    const distort = renderQuality.distortion && postfx.distortion;
    u.uWaveCount.value = distort ? postfx.waveCount : 0;
    u.uHeatCount.value = distort ? postfx.heatCount : 0;
    u.uWaveWidth.value = postfxTuning.waveWidth;
    u.uWavePx.value = postfxTuning.wavePx * (this.height.value / 270);
    u.uHeatPx.value = postfxTuning.heatPx * (this.height.value / 270);
    u.uNight.value = postfx.night * postfxTuning.nightVignette;
    const pc = camera as THREE.PerspectiveCamera;
    if (pc.isPerspectiveCamera) {
      gfxPostUniforms.uNearFar.value.set(pc.near, pc.far);
      this.horizon.update(scene, pc);
      if (u.uFocus.value > 0 && pc.userData.followPitch) {
        const slope = 1 / (Math.tan(pc.userData.followPitch) * pc.projectionMatrix.elements[5]);
        u.uBackdrop.value.set(1 - horizonTuning.fraction, slope);
      } else u.uFocus.value = 0;
    }

    this.gl.setRenderTarget(this.target);
    this.gl.setClearAlpha(0); // alpha is the bloom mask: the background doesn't glow
    const kids = scene.children;
    // WebGPU renders the sun before this point. On WebGL batch the shadow
    // proxy before switching off individual plate layers for the colour draw.
    for (let i = 0; i < kids.length; i++) {
      const o = kids[i] as THREE.InstancedMesh;
      if (o.visible && (kids[i] as THREE.Group).isGroup) {
        const rig = shadowRigs.get(o);
        if (rig) {
          const proxy = shadowUpdate && rig.batchShadow();
          if (proxy) this.batchedShadows.push(rig);
          if (proxy || !shadowUpdate) {
            rig.batchPlates();
            this.batchedPlates.push(rig);
          }
        }
      }
      if (o.visible && o.isInstancedMesh && o.count === 0) {
        o.visible = false;
        this.idle.push(o);
      }
    }
    const follow = pc.userData.followPitch && Math.abs(pc.rotation.x + pc.userData.followPitch) < .001;
    this.keyLight.apply(follow ? pc.userData.fogOffset : 0);
    try {
      this.gl.render(scene, camera);
    } finally {
      this.keyLight.restore();
      for (const rig of this.batchedPlates) rig.restorePlates();
      this.batchedPlates.length = 0;
      for (const rig of this.batchedShadows) rig.restoreShadow();
      this.batchedShadows.length = 0;
      for (const o of this.idle) o.visible = true;
      this.idle.length = 0;
    }
    if (glowMode === 2 || u.uAO.value > 0) {
      this.brightMat.uniforms.uRadius.value = 0.116 * this.height.value * camera.projectionMatrix.elements[5];
      this.brightMat.uniforms.uThreshold.value = postfxTuning.bloomThreshold;
      this.brightMat.uniforms.uKnee.value = postfxTuning.bloomKnee;
      if (!('renderSun' in this.gl)) this.blurLight();
    }
    this.pass(this.postMat, null);
  }

  private blurLight(): void {
    this.pass(this.brightMat, this.bloomA);
    const b = this.blurMat.uniforms;
    const bw = this.bloomA.width;
    const bh = this.bloomA.height;
    const spread = Math.max(1, this.height.value / 620);
    b.tSrc.value = this.bloomA.texture;
    b.uDir.value.set(spread / bw, 0);
    this.pass(this.blurMat, this.bloomB);
    b.tSrc.value = this.bloomB.texture;
    b.uDir.value.set(0, spread / bh);
    this.pass(this.blurMat, this.bloomA);
  }
}
