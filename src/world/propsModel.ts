import * as THREE from 'three';
import { bevelBox } from '../render/geometry';
import { createRetroMaterial } from '../render/retroMaterial';

// Immutable CPU templates. Copy triangles straight into a model's material streams,
// so a bed of flowers doesn't create a Three mesh or material per petal.
function facets(g: THREE.BufferGeometry) {
  const out = g.index ? g.toNonIndexed() : g;
  out.computeVertexNormals();
  return out;
}
const templates = {
  box: bevelBox(),
  bar: facets(new THREE.BoxGeometry()),
  leaf: facets(new THREE.IcosahedronGeometry(1)),
  stone: facets(new THREE.DodecahedronGeometry(1)),
  puff: facets(new THREE.IcosahedronGeometry(1, 1)),
  gem: facets(new THREE.OctahedronGeometry()),
  drum: facets(new THREE.CylinderGeometry(1, 1, 1, 10)),
  taper: facets(new THREE.CylinderGeometry(0.72, 1, 1, 8)),
  peak: facets(new THREE.ConeGeometry(1, 1, 7)),
  hoop: facets(new THREE.TorusGeometry(1, 0.115, 4, 16)),
  arc: facets(new THREE.TorusGeometry(1, 0.165, 5, 12, Math.PI)),
};
type Shape = keyof typeof templates;
type Finish = 'body' | 'light' | 'foliage';
const pos = new THREE.Vector3(),
  normal = new THREE.Vector3(),
  rgb = new THREE.Color();
const rotation = new THREE.Euler(),
  transform = new THREE.Matrix4(),
  nm = new THREE.Matrix3();
export const PI = Math.PI;

export class Palette {
  body: THREE.ShaderMaterial;
  foliage: THREE.ShaderMaterial;
  light = createRetroMaterial({ vertexColors: true, unlit: 0.96 });
  contact: THREE.ShaderMaterial;
  constructor(glow = '#ffb94a') {
    const ice = glow === '#79eaff';
    this.body = createRetroMaterial({ vertexColors: true, unlit: ice ? 0.24 : 0.14 });
    this.foliage = createRetroMaterial({ vertexColors: true, unlit: ice ? 0.28 : 0.12 });
    this.body.userData.v3 = { ao: true, roughness: 0.73, toon: 5 };
    this.foliage.userData.v3 = { ao: true, wind: 0.11, roughness: 0.9 };
    this.light.userData.v3 = { emissive: glow, emissiveIntensity: 0.85, ao: true };
    // Soft painted footing even on LOW, where the shadow map is disabled.
    const pixels = new Uint8Array(32 * 32 * 4);
    // Paint a pool of reflected colour around the foot of luminous props.
    const spill = ['#56faff', '#ff5025', '#79eaff'].includes(glow);
    const tint = new THREE.Color(glow);
    for (let i = 0; i < 1024; i++) {
      const d = Math.hypot((i % 32) - 15.5, (i >> 5) - 15.5) / 15;
      const halo = spill ? Math.min(1, d * 1.61) : 0;
      pixels[i * 4] = tint.r * halo * 255;
      pixels[i * 4 + 1] = tint.g * halo * 255;
      pixels[i * 4 + 2] = tint.b * halo * 255;
      pixels[i * 4 + 3] = Math.round((spill ? 95 : 120) * Math.max(0, 1 - d * d) ** 2);
    }
    const map = new THREE.DataTexture(pixels, 32, 32);
    map.magFilter = map.minFilter = THREE.LinearFilter;
    map.needsUpdate = true;
    this.contact = createRetroMaterial({ map, transparent: true, unlit: 1 });
    this.contact.depthWrite = false;
    for (const mat of [this.body, this.light, this.foliage, this.contact])
      mat.userData.propKit = true;
  }
}

class Surface {
  xyz: number[] = [];
  rgb: number[] = [];
  normal: number[] = [];
  ao: number[] = [];
  wind: number[] = [];
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.xyz, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.rgb, 3));
    g.setAttribute('ao', new THREE.Float32BufferAttribute(this.ao, 1));
    g.setAttribute('wind', new THREE.Float32BufferAttribute(this.wind, 1));
    return g;
  }
}

/** All measurements in metres. Round parts take radii in X/Z, boxes take full lengths. */
export class Model {
  private body = new Surface();
  private light = new Surface();
  private foliage = new Surface();
  private contact?: THREE.PlaneGeometry;
  shade(w: number, d: number, x = 0, z = 0) {
    this.contact = new THREE.PlaneGeometry(w, d).rotateX(-PI / 2).translate(x, 0.019, z);
  }
  part(
    shape: Shape,
    c: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rz = 0,
    rx = 0,
    ry = 0,
    finish: Finish = 'body',
  ) {
    const src = templates[shape],
      dst = this[finish];
    transform
      .makeRotationFromEuler(rotation.set(rx, ry, rz, 'YXZ'))
      .scale(pos.set(w, h, d))
      .setPosition(x, y, z);
    nm.getNormalMatrix(transform);
    const vertices = src.getAttribute('position'),
      normals = src.getAttribute('normal');
    rgb.set(c);
    for (let i = 0; i < vertices.count; i++) {
      pos.fromBufferAttribute(vertices, i).applyMatrix4(transform);
      normal.fromBufferAttribute(normals, i).applyNormalMatrix(nm);
      const rise = Math.min(1, Math.max(0, 0.5 + (pos.y - y) / h));
      const contact = Math.min(1, Math.max(0, pos.y * 1.65));
      // Bake cavity shade into underside vertices and short-range occlusion at the foot.
      const ao = 0.66 + 0.17 * rise + 0.17 * contact + 0.14 * Math.min(0, normal.y);
      const k = finish === 'light' ? 1 : 0.72 + 0.23 * rise + 0.09 * normal.y + 0.05 * normal.x;
      dst.xyz.push(pos.x, pos.y, pos.z);
      dst.normal.push(normal.x, normal.y, normal.z);
      dst.rgb.push(rgb.r * k, rgb.g * (k + 0.015), rgb.b * (0.095 + 0.91 * k));
      dst.ao.push(ao);
      dst.wind.push(finish === 'foliage' ? Math.min(1, Math.max(0, pos.y * 0.19 + 0.3 * rise)) : 0);
    }
  }
  geometry() {
    return this.body.geometry();
  }
  group(mats: Palette, x = 0, z = 0, scale = 1, yaw = 0) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.scale.setScalar(scale);
    g.rotation.y = yaw;
    for (const finish of ['body', 'foliage', 'light'] as const) {
      if (!this[finish].xyz.length) continue;
      const m = new THREE.Mesh(this[finish].geometry(), mats[finish]);
      m.castShadow = m.receiveShadow = true;
      g.add(m);
    }
    if (this.contact) {
      const m = new THREE.Mesh(this.contact, mats.contact);
      m.receiveShadow = true;
      g.add(m);
    }
    return g;
  }
}
