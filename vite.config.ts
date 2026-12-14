import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
// Existing worktrees may predate the UUID postinstall hook.
import './scripts/three-uuid.mjs';
import { mobilePwa } from './scripts/mobilePwa';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };

export default defineConfig({
  // Relative asset paths so the build runs from any folder (the desktop app loads dist/index.html from disk).
  base: './',
  plugins: [mobilePwa()],
  // Vite keys prebundles by the lockfile, which doesn't change when postinstall
  // patches Three. Read the same crypto-UUID core in dev, build and Node tests.
  optimizeDeps: { exclude: ['three'] },
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  server: { port: 5173, open: false },
  build: { target: 'es2022', sourcemap: false, manifest: true, chunkSizeWarningLimit: 1000 }, // three.js ~550 kB + peerjs
});
