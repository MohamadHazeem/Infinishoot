import * as THREE from 'three';
import { createRetroMaterial } from './retroMaterial';
import type { NoiseGovernor } from './noiseGovernor';
import { renderQuality } from './quality';
import { postfx } from './postfx';

export const punchTuning = {
  seconds: 0.19,
  gap: 0.72,
  stretch: 0.031,
  flash: 0.075,
  maxPressure: 0.72,
};

/** Copy the scene only during a big beat. Render ahead of telegraphs and
 * hostile glyphs, so their positions, saturation and outlines never smear. */
export class ImpactPulse {
  private mesh?: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private center = new THREE.Vector3();
  private origin = new THREE.Vector3();
  private age = Infinity;
  private strength = 0;
  private flash = -1;
  private history = new THREE.FramebufferTexture(1, 1);

  constructor(
    private scene: THREE.Scene,
    private noise: NoiseGovernor,
  ) {}

  trigger(x: number, z: number, strength: number): void {
    if (this.age < punchTuning.gap || this.noise.calm || !Number.isFinite(x + z)) return;
    this.origin.set(x, 1, z);
    this.flash = -1;
    this.strength = Math.min(1, strength);
    this.age = 0;
  }

  clear(): void {
    this.age = Infinity;
    if (this.mesh) this.mesh.visible = false;
  }

  update(dt: number): void {
    this.age += dt;
  }

  render(camera: THREE.Camera): void {
    if (this.mesh) this.mesh.visible = false;
    // Dimming a framebuffer copy still pays for every pixel. During a shot
    // storm keep the local explosion and the existing projected ring instead.
    if (
      this.noise.calm ||
      this.noise.pressure >= punchTuning.maxPressure ||
      !renderQuality.distortion ||
      !postfx.distortion
    ) {
      this.clear();
      return;
    }
    if (this.age >= punchTuning.seconds) return;
    this.center.copy(this.origin).project(camera);
    if (this.center.z > 1 || Math.abs(this.center.x) > 1.1 || Math.abs(this.center.y) > 1.1) return;
    // The bus may already have flashed the HUD this frame. Share its gate.
    if (this.flash < 0) this.flash = this.noise.flash(punchTuning.flash);
    const t = this.age / punchTuning.seconds;
    const amount = this.strength * (1 - t) ** 2 * (1 - this.noise.pressure * 0.72);
    const mesh = (this.mesh ??= this.create());
    mesh.visible = true;
    mesh.material.uniforms.uPulse.value.set(
      this.center.x * 0.5 + 0.5,
      this.center.y * 0.5 + 0.5,
      amount * punchTuning.stretch,
      amount * Math.min(this.flash, this.noise.flashCap),
    );
  }

  private create() {
    const mat = createRetroMaterial({ unlit: 1, transparent: true });
    mat.depthTest = mat.depthWrite = false;
    mat.blending = THREE.NoBlending;
    mat.uniforms.uHistory = { value: this.history };
    mat.uniforms.uPulse = { value: new THREE.Vector4() };
    mat.uniforms.uFlip = { value: 0 };
    mat.vertexShader = `
      out vec2 vScreen;
      void main() {
        vScreen = uv;
        gl_Position = vec4(position.xy,0.0,1.0);
      }`;
    mat.fragmentShader = `
      uniform sampler2D uHistory;
      uniform vec4 uPulse;
      uniform float uFlip;
      in vec2 vScreen;
      layout(location=0) out vec4 outColor;
      vec4 tap(vec2 p) {
        return texture(uHistory,vec2(p.x,mix(p.y,1.0-p.y,uFlip)));
      }
      void main() {
        vec2 delta = vScreen-uPulse.xy;
        vec2 stepUV = delta*uPulse.z;
        vec4 original = tap(vScreen);
        vec3 inner = tap(vScreen-stepUV).rgb;
        vec3 middle = tap(vScreen-stepUV*0.5).rgb;
        vec3 outer = tap(vScreen+stepUV*0.42).rgb;
        vec3 fringe = vec3(inner.r,middle.g,outer.b);
        vec3 result = original.rgb*0.61 + fringe*0.23 + (middle+inner)*0.08;
        outColor = vec4(result+vec3(1.0,0.84,0.6)*uPulse.w,original.a);
      }`;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    mesh.name = 'impact-pulse';
    mesh.renderOrder = 94;
    mesh.frustumCulled = false;
    mesh.onBeforeRender = (renderer) => {
      const target = renderer.getRenderTarget();
      if (!target) return;
      const texture = this.history;
      if (
        texture.image.width !== target.width ||
        texture.image.height !== target.height ||
        texture.type !== target.texture.type
      ) {
        texture.dispose();
        texture.image.width = target.width;
        texture.image.height = target.height;
        texture.type = target.texture.type;
        texture.needsUpdate = true;
      }
      mat.uniforms.uFlip.value = 'isWebGPURenderer' in renderer ? 1 : 0;
      renderer.copyFramebufferToTexture(texture);
    };
    this.scene.add(mesh);
    return mesh;
  }
}
