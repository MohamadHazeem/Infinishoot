// Three r186 hard-codes four Math.random draws in every object, geometry, material
// and texture constructor. These UUIDs must stay unique without advancing the
// game's RNG. WebGL, WebGPU and the Node test bundler all import this core build.
import { readFileSync, writeFileSync } from 'node:fs';

const core = new URL('../node_modules/three/build/three.core.js', import.meta.url);
const source = readFileSync(core, 'utf8');
const original = [0, 1, 2, 3].map(i => `const d${i} = Math.random() * 0xffffffff | 0;`).join('\n\t');
const replacement = [
  'if (globalThis.crypto.randomUUID) return globalThis.crypto.randomUUID();',
  // LAN play over HTTP can use getRandomValues even without randomUUID.
  'const [d0, d1, d2, d3] = globalThis.crypto.getRandomValues(new Uint32Array(4));',
].join('\n\t');

if (!source.includes(replacement)) {
  if (!source.includes(original)) throw new Error('Review the Three.js UUID allocator after the dependency update.');
  writeFileSync(core, source.replace(original, replacement));
}
