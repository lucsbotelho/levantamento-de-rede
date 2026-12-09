import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Gera dist/index.html autônomo, que abre direto no navegador (file://).
export default defineConfig({ base: './', plugins: [viteSingleFile()] });
