import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// One self-contained file, ../ai-disruption-infographics.html, with code, ledger, drawings and fonts inlined
// (spec.md, "Delivery"; ADR 0003). It opens by double-click with no network. The obelisk prototype's build
// is the model.
export default defineConfig({
  root: import.meta.dirname,
  plugins: [viteSingleFile({ removeViteModuleLoader: true })],
  build: {
    outDir: '..',
    // The output folder is the feature's folder, which holds the sources: never empty it.
    emptyOutDir: false,
    rolldownOptions: { input: 'ai-disruption-infographics.html' },
  },
  server: { fs: { allow: ['..'] } },
});
