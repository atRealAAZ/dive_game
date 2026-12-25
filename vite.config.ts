import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Alles in één HTML-bestand, zodat dist/index.html met een dubbelklik opent.
export default defineConfig({
  base: './',
  assetsInclude: ['**/*.bin'],
  plugins: [viteSingleFile()],
  build: { target: 'es2022', chunkSizeWarningLimit: 4000 },
});
