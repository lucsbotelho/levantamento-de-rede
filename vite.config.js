import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Aviso de licença MIT do Three.js, embutido no HTML autônomo (a licença exige que acompanhe o código distribuído).
const licencaThree = () => ({
  name: 'licencas-terceiros',
  transformIndexHtml: () => [{
    tag: 'script',
    attrs: {type: 'text/plain', id: 'licencas-terceiros'},
    children: '\nthree (Three.js) 0.187.0 — https://github.com/mrdoob/three.js\n\n' + readFileSync(new URL('./node_modules/three/LICENSE', import.meta.url), 'utf8').replace(/<\/script/gi, '<\\/script'),
    injectTo: 'body',
  }],
});

// Gera dist/index.html autônomo, que abre direto no navegador (file://).
export default defineConfig({ base: './', plugins: [licencaThree(), viteSingleFile()] });
