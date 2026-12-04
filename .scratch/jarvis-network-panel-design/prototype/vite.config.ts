/**
 * One offline single-file HTML per asset prototype. The asset is named by the ASSET env var and
 * baked in as __ASSET_ID__; scripts/build.mjs runs this once per asset and moves the page to
 * dist/<asset-id>.html. Without ASSET (the dev server), the page reads `#asset=<id>`.
 */
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

const asset = process.env.ASSET ?? '';

export default defineConfig({
  root: import.meta.dirname,
  define: { __ASSET_ID__: JSON.stringify(asset) },
  plugins: [viteSingleFile({ removeViteModuleLoader: true })],
  resolve: { dedupe: ['three', 'react', 'react-dom'] },
  build: {
    outDir: process.env.OUT_DIR ?? 'dist',
    emptyOutDir: false,
    chunkSizeWarningLimit: 4000,
    rolldownOptions: { input: process.env.ENTRY ?? 'pages/asset.html' },
  },
});
