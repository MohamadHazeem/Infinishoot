import * as THREE from 'three';
import { createRetroMaterial } from './retroMaterial';
import { commit, instanceMatrix } from './instancing';

// One core and six satellites. The core collapses first, opening the
// centre of the footprint while the jets rise and cool around it.
const CAP = 14 * 7;
export class BlastVolume {
  private phase = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 3), 3).setUsage(THREE.DynamicDrawUsage);
  private matrix = new THREE.Matrix4();
  readonly mesh: THREE.InstancedMesh<THREE.IcosahedronGeometry, THREE.ShaderMaterial>;

  constructor(scene: THREE.Scene) {
    const geometry = new THREE.IcosahedronGeometry(1, 2);
    geometry.setAttribute('heat', this.phase);
    const mat = createRetroMaterial({ unlit: 1 });
    mat.vertexShader = /* glsl */ `
      in vec3 heat;
      out vec3 vP;
      out vec3 vN;
      flat out vec3 vHeat;
      void main() {
        vHeat = heat;
        vP = position;
        float boil = dot(sin(position.yzx*5.0+heat.y+heat.x*7.0),position);
        vec4 mv = modelViewMatrix * instanceMatrix * vec4(position*(1.0+0.085*boil),1.0);
        vN = normalMatrix * position;
        gl_Position = projectionMatrix * mv;
      }`;
    mat.fragmentShader = /* glsl */ `
      in vec3 vP;
      in vec3 vN;
      flat in vec3 vHeat;
      layout(location=0) out vec4 outColor;
      void main() {
        float age=vHeat.x;
        vec3 n=normalize(vN);
        vec3 p=vP*4.0+vec3(vHeat.y, -age*4.0, age);
        float noise=dot(sin(p+cos(p.zxy*1.61)), vec3(.24,.18,.13)) + .5;
        float edge=noise+1.0-age*1.96;
        if(edge<0.0) discard;
        float light=dot(n,vec3(-.46,.66,.56));
        float fuel=noise*.38+light*.23+n.z*.35+vHeat.z-age*1.23;
        vec3 c=mix(vec3(.15,.08,.18),vec3(.36,.26,.36),step(.18,light));
        c=mix(c,vec3(.66,.12,.08),step(-.10,fuel));
        c=mix(c,vec3(1.14,.25,.025),step(.13,fuel));
        c=mix(c,vec3(1.36,.66,.055),step(.32,fuel));
        c=mix(c,vec3(1.65,1.35,.70),step(.51,fuel));
        if(edge<.065 && age<.8) c=vec3(1.15,.45,.09);
        if(n.z<.26) c=mix(vec3(.21,.045,.10),vec3(.98,.43,.14),step(.38,light));
        outColor=vec4(c,step(.18,fuel)*.65);
      }`;
    const mesh = this.mesh = new THREE.InstancedMesh(geometry, mat, CAP);
    mesh.name = 'blast-volume';
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.renderOrder = 46; // before the occluded hero, friendly glints and danger
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(mesh);
  }

  add(x: number, y: number, z: number, radius: number, age: number, angle: number): boolean {
    if (this.mesh.count + 7 > CAP) return false;
    for (let i = 0; i < 7; i++) {
      const t = i ? age : age * 3.25;
      if (t >= 1) continue;
      const a = angle + i * 1.0472;
      const d = i ? radius * (.45 + .39 * age) : 0;
      const r = radius * (i ? .34 + .075 * (i % 3) : .75) * Math.min(1, (1 - t) * 1.65);
      const j = this.mesh.count++;
      this.matrix.makeScale(r, r * (i ? 1 + t * .32 : 1.1), r)
        .setPosition(x + d * Math.cos(a), y + radius * (.14 + (i % 3) * .11 + age * .58), z + d * Math.sin(a));
      instanceMatrix(this.mesh, j, this.matrix);
      this.phase.setXYZ(j, t, a, i ? .19 : .65);
    }
    return true;
  }

  end() {
    commit(this.phase, this.mesh.count);
    commit(this.mesh.instanceMatrix, this.mesh.count);
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.dispose();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
