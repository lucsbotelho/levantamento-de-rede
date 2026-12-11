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

// Identificação da versão: vem de package.json e vai para o rodapé (%APP_VERSION%) e para <meta name="application-version">.
const {version} = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
const identificarVersao = () => ({
  name: 'identificar-versao',
  transformIndexHtml: {order: 'pre', handler: html => html.replaceAll('%APP_VERSION%', version).replace('<title>', `<meta name="application-version" content="${version}">\n<title>`)},
});

// Gera dist/index.html autônomo, que abre direto no navegador (file://).
export default defineConfig({ base: './', plugins: [identificarVersao(), licencaThree(), viteSingleFile()] });
