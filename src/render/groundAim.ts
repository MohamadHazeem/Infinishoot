import * as THREE from 'three';
import { readableMaterial } from './noiseGovernor';
import type { Game } from '../game/game';
import { renderQuality } from './quality';

/** Project the actual cursor ray onto the ground. Keep this ray separate
 * from gameplay aim, which intersects the plane at projectile height. */
export class GroundAim {
  private mesh?: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private point = new THREE.Vector3();
  private state = new THREE.Vector3();

  draw(g: Game, visible: boolean, charge: number) {
    if (this.mesh) this.mesh.visible = false;
    if (!visible || !renderQuality.worldEffects || !g.isCombatMode) return false;
    const camera = g.cam.camera, p = g.hero.player;
    const at = this.point;
    if (g.input.device === 'pad') {
      at.set(g.playerPos.x + p.aim.x * 5, p.floorY + .065, g.playerPos.z + p.aim.z * 5);
    } else {
      const mouse = g.input.mouse;
      at.set(2*mouse.x/innerWidth-1, 1-2*mouse.y/innerHeight, .2).unproject(camera).sub(camera.position);
      if (at.y >= -.001) return false;
      at.multiplyScalar((p.floorY+.065-camera.position.y)/at.y).add(camera.position);
    }
    const mesh = this.mesh ??= this.build(g.scene);
    mesh.position.copy(at);
    mesh.visible = true;
    // Dampen zoom variation without turning it into a fixed screen decal.
    const distance = at.distanceTo(camera.position);
    const calm = g.juice.noise?.calm;
    const kick = calm ? 0 : Math.min(1, p.recoil);
    mesh.scale.setScalar(Math.min(1.28, Math.max(.67, distance*.038)) * (1 + .14*kick));
    this.state.set(Math.min(1, charge), charge >= 2 ? 1 : 0, calm ? 0 : g.dmg.confirm);
    return true;
  }

  private build(scene: THREE.Scene) {
    const mat = readableMaterial(0x73eff7);
    mat.forceSinglePass = true;
    mat.uniforms.uState = { value: this.state };
    mat.vertexShader = `
      out vec2 v;
      void main() {
        v = uv*2.-1.;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`;
    mat.fragmentShader = `
      in vec2 v;
      uniform vec3 uState;
      layout(location=0) out vec4 outColor;
      void main() {
        float r = length(v);
        float axis = min(abs(v.x), abs(v.y));
        float ticks = max(axis-.045,abs(r-.66)-.22);
        float ring = max(abs(r-.55)-.036,.16-axis);
        float d = min(min(ticks,ring),r-.068);
        float angle = (atan(v.x,v.y+.0001)+3.14159)*.159155;
        bool charged = angle<uState.x;
        if(charged) d = min(d, abs(r-.76)-.059);
        float aa = max(.012, fwidth(r)*.72);
        float a = 1.-smoothstep(.052-aa,.052+aa,d);
        vec3 c = charged ? mix(vec3(.23,1.,.95),vec3(1.,.66,.11),uState.y) : vec3(1.);
        if(uState.z>0. && ticks<ring) c = vec3(1.,.66,.11);
        outColor = vec4(mix(c,vec3(.045,.04,.12),smoothstep(-aa,aa,d)),a);
      }`;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(.98,.98).rotateX(-Math.PI/2), mat);
    mesh.name = 'ground-aim';
    mesh.renderOrder = 96;
    scene.add(mesh);
    return mesh;
  }

  clear() {
    if (!this.mesh) return;
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh = undefined;
  }
}
