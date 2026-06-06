import { defineConfig } from 'vite';

export default defineConfig({
  // Relative base so the build works from any subpath (e.g. GitHub Pages /<repo>/).
  base: './',
  // NOTE: do NOT set publicDir to '.' — it shadows /src and makes Vite serve raw,
  // untransformed source (bare `import 'phaser'` then crashes in the browser).
  // Vite's dev server already serves files under the project root, so /assets/* resolves.
  // The game's runtime art in /assets is copied into dist by the build script.
  publicDir: false,
  server: {
    port: 3000,
  },
  build: {
    outDir: 'dist',
    // Bundle JS/CSS into _app so it doesn't collide with the copied /assets art folder.
    assetsDir: '_app',
  },
});
