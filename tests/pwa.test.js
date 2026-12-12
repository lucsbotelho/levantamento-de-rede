import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import {canUseServiceWorker, setupPwa} from '../src/pwa.js';

const root = new URL('../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const sw = {serviceWorker: {}};
const at = (protocol, hostname = 'exemplo.org') => ({protocol, hostname});

test('service worker só em https ou localhost; nunca em file://', () => {
 assert.equal(canUseServiceWorker(at('https:'), sw), true);
 assert.equal(canUseServiceWorker(at('http:', 'localhost'), sw), true);
 assert.equal(canUseServiceWorker(at('http:', '127.0.0.1'), sw), true);
 assert.equal(canUseServiceWorker(at('http:'), sw), false);
 assert.equal(canUseServiceWorker(at('file:', ''), sw), false);
 assert.equal(canUseServiceWorker(at('https:'), {}), false);
 assert.equal(canUseServiceWorker(at('https:'), undefined), false);
});

test('setupPwa em file:// não toca no documento nem registra nada', () => {
 let touched = false;
 const win = {location: at('file:', ''), navigator: sw, document: {querySelector() { touched = true; }}};
 assert.equal(setupPwa(win), null);
 assert.equal(touched, false);
});

test('setupPwa em https liga manifest e ícone uma vez e registra sw.js; falha de registro não derruba o app', async () => {
 const links = [];
 const registered = [];
 const document = {
  head: {append: link => links.push(link)},
  querySelector: sel => links.find(l => sel.includes('"' + l.rel + '"')) ?? null,
  createElement: () => ({}),
 };
 const navigator = {serviceWorker: {register: file => { registered.push(file); return Promise.reject(new Error('x')); }}};
 const win = {location: {protocol: 'https:', hostname: 'a.org', href: 'https://a.org/app/'}, navigator, document};
 assert.equal(await setupPwa(win), null);
 await setupPwa(win);
 assert.deepEqual(registered, ['sw.js', 'sw.js']);
 assert.deepEqual(links.map(l => l.rel), ['manifest', 'icon']);
 assert.equal(links[0].href, 'https://a.org/app/manifest.webmanifest');
 assert.equal(links[1].href, 'https://a.org/app/icons/icon.svg');
});

test('manifest: instalável e com ícones que existem no tamanho declarado', () => {
 const manifest = JSON.parse(read('public/manifest.webmanifest'));
 assert.equal(manifest.display, 'standalone');
 assert.ok(manifest.name && manifest.short_name && manifest.start_url && manifest.theme_color);
 const sizes = manifest.icons.map(i => i.sizes);
 assert.ok(sizes.includes('192x192') && sizes.includes('512x512'));
 assert.ok(manifest.icons.some(i => i.purpose === 'maskable'));
 for (const icon of manifest.icons) {
  const url = new URL('public/' + icon.src, root);
  assert.ok(existsSync(url), icon.src + ' existe');
  const png = readFileSync(url);
  assert.equal(png.readUInt32BE(16), Number(icon.sizes.split('x')[0]), icon.src + ' largura');
  assert.equal(png.readUInt32BE(20), Number(icon.sizes.split('x')[1]), icon.src + ' altura');
 }
});

test('o service worker guarda o que o manifest e a abertura offline precisam', () => {
 const script = read('public/sw.js');
 const manifest = JSON.parse(read('public/manifest.webmanifest'));
 for (const icon of manifest.icons) assert.ok(script.includes("'./" + icon.src + "'"), icon.src + ' no pré-cache');
 assert.ok(script.includes("'./index.html'") && script.includes("'./manifest.webmanifest'"));
 assert.ok(!/localStorage|indexedDB/.test(script.replace(/\/\/.*$/gm, '')), 'o SW não lê dados do projeto');
});

test('index.html não liga o manifest de forma fixa (file:// continua sem requisição nem erro)', () => {
 assert.ok(!/rel=["']manifest/.test(read('index.html')));
});
