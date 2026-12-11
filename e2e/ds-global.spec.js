import {test, expect} from './helpers.js';
import {pathToFileURL} from 'node:url';
import fs from 'node:fs';
import {demo} from './helpers.js';

// Etapa 03, bloco 4: auditoria global de consistência do Design System em TODAS as áreas, por estilo calculado.
// Áreas: Início (checklist aberto), Medir, diálogo de medição guiada, Pavimento, Wi-Fi, Capacidade.
// Viewports: 1440×900, 1280×720, 768×1024, 375×812, 375×480. Projetos: vazio, completo (Enlace) e com pendências (Corredor).
// DS_DIST=<caminho do index.html> audita outra build (prova de que a auditoria não é vazia); com DS_RELATORIO=<arquivo.json> grava
// as contagens por tipo de achado em vez de reprovar.
const VIEWPORTS = [[1440, 900], [1280, 720], [768, 1024], [375, 812], [375, 480]];
const PROJETOS = [['vazio', null], ['completo (enlace)', 'Rede-Demo-Enlace.json'], ['com pendências (corredor)', 'Rede-Demo-Corredor.json']];
const AREAS = ['inicio', 'medir', 'pavimento', 'wifi', 'capacidade', 'dialogo'];

// Cores e variáveis do sistema anterior (verde-azulado e derivados) e do CSS antigo do Pavimento/Medir.
const LEGADO_HEX = ['#00786a', '#183347', '#00665b', '#006759', '#173145', '#476274', '#cad9dc', '#8199a4', '#edf3f4', '#9a360c', '#f4f7fa', '#315568',
  '#133344', '#2469c9', '#365ea3', '#cbd9e0', '#dfe8ed', '#e2edf0', '#123748', '#454d5a', '#d5d9df', '#aeb5bf', '#486575',
  '#f4cc5e', '#f49b56', '#dc6555'];
const VARS_LEGADAS = ['--accent-soft', '--primary', '--muted', '--paper', '--canvas', '--radius', '--tap', '--field', '--btn-line', '--btn-hover', '--warn-ink', '--guide'];
// Elementos de valor técnico (cota, medida, coordenada, número digitado): os únicos que podem usar a fonte mono.
const MONO_OK = '.ds-num, .ds-input--num, .ds-list__val, .ds-unit, .ds-step__n, .ds-table .is-num, .wk-num, .fl-mono, code, kbd, samp, .plan-details strong, .wk-plan text'; // .wk-plan text: cotas, vértices e escala da prancheta;  .plan-details: totais do croqui (área, pé-direito), valores com unidade
const rgb = hex => 'rgb(' + [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(', ') + ')';

test.beforeEach(({}, testInfo) => test.skip(testInfo.project.name !== 'desktop-1440', 'define o próprio viewport; roda uma vez'));

async function abrir(page, arquivo) {
  if (process.env.DS_DIST) await page.goto(pathToFileURL(process.env.DS_DIST).href);
  if (arquivo) {
    await page.setInputFiles('#file', demo(arquivo));
    await page.waitForTimeout(500);
  }
}
const aba = (page, id) => page.evaluate(i => document.getElementById(i)?.click(), id);

/** Leva a interface ao estado da área; devolve o seletor da raiz a auditar e os contextos de botão primário. */
async function preparar(page, area) {
  if (area === 'inicio') {
    await aba(page, 'show-rooms');
    await page.evaluate(() => { const d = document.getElementById('home-checklist'); if (d) d.open = true; });
    return {raiz: 'body', contextos: ['#home', 'main']};
  }
  if (area === 'medir') { await aba(page, 'show-rooms'); return {raiz: 'body', contextos: ['#home', '.app-room', 'main']}; }
  if (area === 'pavimento') { await aba(page, 'show-floor'); await page.waitForTimeout(500); return {raiz: 'body', contextos: ['#home', 'main']}; }
  if (area === 'wifi') { await aba(page, 'show-wifi'); return {raiz: 'body', contextos: ['#home', 'main']}; }
  if (area === 'capacidade') { await aba(page, 'show-capacity'); return {raiz: 'body', contextos: ['#home', 'main']}; }
  await aba(page, 'show-rooms');
  const nome = page.locator('#guided-name');
  if (await nome.isVisible()) await nome.fill('Quarto 01'); // sem ambiente medido, a medição guiada pede o nome do primeiro
  await page.evaluate(() => (document.getElementById('home-action') ?? document.getElementById('guided-start'))?.click());
  await page.waitForTimeout(400);
  // Projeto com todos os ambientes medidos: "Continuar" leva ao Pavimento. A janela de medição abre então pela edição de uma cota já registrada.
  if (!(await page.locator('#measurement-dialog').evaluate(d => d.open))) {
    await aba(page, 'show-rooms');
    await page.evaluate(() => document.querySelector('#home-checklist li button')?.click());
    await page.waitForTimeout(400);
  }
  return {raiz: '#measurement-dialog', contextos: ['.wk-right', '.wk-top']};
}

function auditar(page, {raiz, contextos, legado, vars, monoOk, estreito}) {
  return page.evaluate(({raiz, contextos, legado, vars, monoOk, estreito}) => {
    const achados = [];
    const nome = el => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/).slice(0, 3).join('.') : '');
    const alvoRaiz = document.querySelector(raiz);
    if (!alvoRaiz || (raiz !== 'body' && !alvoRaiz.open)) return [['estrutura', 'área não abriu: ' + raiz]];
    const probe = family => { const el = document.createElement('span'); el.style.fontFamily = family; document.body.append(el); const v = getComputedStyle(el).fontFamily; el.remove(); return v; };
    const ui = probe('var(--ui)'), mono = probe('var(--mono)');
    const visivel = el => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
    const dentro = alvoRaiz === document.body ? [...document.querySelectorAll('body *')] : [alvoRaiz, ...alvoRaiz.querySelectorAll('*')];
    for (const el of dentro) {
      if (!visivel(el) || el.closest('[hidden]')) continue;
      if (raiz === 'body' && el.closest('#measurement-dialog:not([open])')) continue;
      const cs = getComputedStyle(el), r = el.getBoundingClientRect();
      const noSvg = el.closest('svg') && el.tagName.toLowerCase() !== 'svg' && el.tagName.toLowerCase() !== 'text';
      if (noSvg) continue;
      for (const canto of ['TopLeft', 'TopRight', 'BottomLeft', 'BottomRight']) {
        const v = cs['border' + canto + 'Radius'];
        const px = v.endsWith('%') ? (r.width <= 32 && r.height <= 32 ? 0 : 999) : parseFloat(v);
        if (px > 8) achados.push(['raio', v + ' em ' + nome(el)]);
      }
      const temTexto = el.tagName.toLowerCase() === 'text' || [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
      const controle = /^(button|input|select|textarea)$/i.test(el.tagName);
      if ((temTexto || controle) && el.tagName.toLowerCase() !== 'svg') {
        const ehMono = cs.fontFamily === mono;
        // Texto de SVG que o app também exporta leva `system-ui,sans-serif` no próprio desenho: é a mesma primeira família de --ui.
        const svgExportavel = el.tagName.toLowerCase() === 'text' && cs.fontFamily === 'system-ui, sans-serif';
        if (cs.fontFamily !== ui && !ehMono && !svgExportavel) achados.push(['fonte', '"' + cs.fontFamily.slice(0, 40) + '" em ' + nome(el)]);
        if (ehMono && !el.closest(monoOk)) achados.push(['mono fora de valor', nome(el) + ': ' + (el.textContent || el.value || '').trim().slice(0, 30)]);
      }
      if (!el.closest('svg')) {
        const cores = {texto: cs.color, fundo: cs.backgroundColor};
        if (parseFloat(cs.borderTopWidth) > 0) cores.borda = cs.borderTopColor;
        if (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) cores.contorno = cs.outlineColor;
        for (const [k, v] of Object.entries(cores)) if (legado.includes(v)) achados.push(['cor legada', k + ' ' + v + ' em ' + nome(el)]);
        for (const variavel of vars) if (cs.getPropertyValue(variavel).trim()) achados.push(['variável legada', variavel + ' em ' + nome(el)]);
      }
      if (estreito && /^(button|input|select|textarea|summary)$/i.test(el.tagName) && el.type !== 'file' && el.type !== 'hidden' && !el.closest('.v3-label')) { // rótulo sobre o desenho: área de toque estendida por ::after (pointer: coarse)
        const alvo = el.type === 'checkbox' || el.type === 'radio' ? el.closest('label') ?? el : el;
        const b = alvo.getBoundingClientRect();
        if (b.height < 43.5 && !el.closest('.ds-sr-only')) achados.push(['alvo < 44 px', (el.id || el.textContent.trim().slice(0, 24) || nome(el)) + ': ' + Math.round(b.width) + '×' + Math.round(b.height)]);
      }
    }
    for (const sel of contextos) {
      for (const ctx of document.querySelectorAll(sel)) {
        if (!visivel(ctx)) continue;
        const n = [...ctx.querySelectorAll('.ds-btn--primary, button.primary')].filter(visivel).length;
        if (n > 1) achados.push(['mais de um primário', n + ' em ' + sel]);
      }
    }
    const el = alvoRaiz === document.body ? document.documentElement : alvoRaiz;
    if (el.scrollWidth - el.clientWidth > 0) achados.push(['rolagem horizontal', (el.scrollWidth - el.clientWidth) + ' px em ' + raiz]);
    return achados;
  }, {raiz, contextos, legado, vars, monoOk, estreito});
}

const relatorio = {};
for (const [w, h] of VIEWPORTS) {
  for (const [nomeProjeto, arquivo] of PROJETOS) {
    test(w + '×' + h + ' · projeto ' + nomeProjeto + ': todas as áreas seguem o Design System', async ({page}) => {
      await page.setViewportSize({width: w, height: h});
      await abrir(page, arquivo);
      const todos = [];
      for (const area of AREAS) {
        const ctx = await preparar(page, area);
        const achados = await auditar(page, {...ctx, legado: LEGADO_HEX.map(rgb), vars: VARS_LEGADAS, monoOk: MONO_OK, estreito: w < 900});
        for (const [tipo, detalhe] of achados) todos.push({area, tipo, detalhe});
      }
      if (process.env.DS_RELATORIO) {
        const arq = process.env.DS_RELATORIO;
        const atual = fs.existsSync(arq) ? JSON.parse(fs.readFileSync(arq, 'utf8')) : [];
        fs.writeFileSync(arq, JSON.stringify([...atual, ...todos.map(a => ({...a, w, h, projeto: nomeProjeto}))], null, 1));
        return;
      }
      expect(todos.map(a => a.area + ' · ' + a.tipo + ': ' + a.detalhe)).toEqual([]);
    });
  }
}
