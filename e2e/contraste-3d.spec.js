import {test, expect, area} from './helpers.js';
import fs from 'node:fs';
import path from 'node:path';

// Homologação (A.2): contraste (WCAG 2.x) e foco dos controles introduzidos na Etapa 06, medidos no estilo calculado.
// Texto normal: 4,5:1; texto grande (>= 18,66 px em negrito ou 24 px) e componentes de interface/indicador de foco: 3:1.
const HOSPITAL = fs.readFileSync(path.join(process.cwd(), 'docs', 'demos', 'Rede-Demo-Hospital-Completo.json'));

async function abrir(page) {
  const importar = page.getByRole('button', {name: 'Importar projeto'});
  if (!(await importar.first().isVisible().catch(() => false))) await page.getByRole('button', {name: /^Projeto/}).first().click();
  const [escolha] = await Promise.all([page.waitForEvent('filechooser'), importar.first().click()]);
  await escolha.setFiles({name: 'hospital.json', mimeType: 'application/json', buffer: HOSPITAL});
  await expect(page.getByRole('status').filter({hasText: /importado/}).first()).toBeVisible();
}

/** Função de medição injetada na página: composição de cores com alfa e razão de contraste. */
const medidor = () => {
  const parse = c => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const [r, g, b, a = 1] = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return {r, g, b, a}; };
  const over = (top, bottom) => ({r: top.r * top.a + bottom.r * (1 - top.a), g: top.g * top.a + bottom.g * (1 - top.a), b: top.b * top.a + bottom.b * (1 - top.a), a: 1});
  const fundo = el => { const pilha = []; for (let n = el; n; n = n.parentElement) { const c = parse(getComputedStyle(n).backgroundColor); if (c && c.a > 0) { pilha.push(c); if (c.a === 1) break; } } let base = {r: 255, g: 255, b: 255, a: 1}; for (const c of pilha.reverse()) base = over(c, base); return base; };
  const lum = ({r, g, b}) => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
  const razao = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
  return {parse, over, fundo, razao};
};

test.describe('contraste e foco dos controles do 3D (Etapa 06)', () => {
  test.beforeEach(({}, testInfo) => test.skip(testInfo.project.name !== 'desktop-1440', 'cores não dependem do viewport; roda uma vez'));

  test('texto dos controles, rótulos e rodapé do Wi-Fi tem contraste suficiente', async ({page}) => {
    await abrir(page);
    await area(page, 'Pavimento').click();
    await page.locator('summary', {hasText: 'Camadas e ajustes'}).click();
    await page.locator('#floor-model .v3-label--room').first().click(); // seleção (rótulo selecionado)
    await page.locator('#v3-expand').click(); // a vista ampliada mostra as propriedades do ambiente selecionado
    await expect(page.locator('#v3-props')).toBeVisible();
    const achados = await page.evaluate(src => {
      const {parse, over, fundo, razao} = eval('(' + src + ')')();
      const ruins = [];
      const verificar = (el, nome, minimo = 4.5) => {
        if (!el || !el.getClientRects().length) { ruins.push(nome + ': ausente ou oculto'); return; }
        const cs = getComputedStyle(el), cor = parse(cs.color), bg = fundo(el);
        const r = razao(over(cor, bg), bg);
        const grande = parseFloat(cs.fontSize) >= 24 || (parseFloat(cs.fontSize) >= 18.66 && Number(cs.fontWeight) >= 700);
        if (r < (grande ? 3 : minimo)) ruins.push(nome + ': ' + r.toFixed(2) + ':1 (' + cs.color + ' sobre rgb(' + [bg.r, bg.g, bg.b].map(Math.round) + '))');
      };
      for (const b of document.querySelectorAll('[data-v3-preset]')) verificar(b, 'preset ' + b.textContent.trim());
      for (const id of ['v3-fit', 'v3-expand']) verificar(document.getElementById(id), id);
      for (const l of document.querySelectorAll('#fl-3d .ds-check, #fl-3d .v3-modes label, #fl-3d .v3-layers label')) verificar(l, 'rótulo de controle ' + l.textContent.trim().slice(0, 24));
      verificar(document.getElementById('v3-hint'), 'dica do 3D');
      verificar(document.getElementById('v3-props'), 'propriedades (vista ampliada)');
      for (const l of document.querySelectorAll('#floor-model .v3-label')) { if (l.classList.contains('is-selected')) verificar(l, 'rótulo selecionado'); }
      return ruins;
    }, medidor.toString());
    expect(achados).toEqual([]);
  });

  test('rodapé do Wi-Fi: legenda, controle de ondas e nota', async ({page}) => {
    await abrir(page);
    await area(page, 'Wi-Fi').click();
    const achados = await page.evaluate(src => {
      const {parse, over, fundo, razao} = eval('(' + src + ')')();
      const ruins = [];
      for (const el of document.querySelectorAll('.wf-sheet-f .wf-key, .wf-sheet-f .wf-key-t, .wf-sheet-f .wf-waves, .wf-sheet-f .wf-hint, #wf-waves-note')) {
        if (!el.getClientRects().length) continue;
        const cs = getComputedStyle(el), bg = fundo(el), r = razao(over(parse(cs.color), bg), bg);
        if (r < 4.5) ruins.push(el.className + ' "' + el.textContent.trim().slice(0, 24) + '": ' + r.toFixed(2));
      }
      return ruins;
    }, medidor.toString());
    expect(achados).toEqual([]);
  });

  test('indicador de foco visível (>= 3:1 e >= 2 px) em presets, camadas, modos, vista e rótulos', async ({page}) => {
    await abrir(page);
    await area(page, 'Pavimento').click();
    await page.locator('summary', {hasText: 'Camadas e ajustes'}).click();
    // Os controles deslizantes (#floor-x, #floor-z) usam o contorno do polegar do Design System, que o estilo calculado não expõe: verificados por captura (docs/etapa-07/img/foco-slider.png).
    const alvos = ['[data-v3-preset="top"]', '#v3-fit', '#v3-expand', '[data-v3-layer="names"]', 'input[name="v3-mode"]:checked', '#v3-waves', '#floor-model', '#floor-model .v3-label--room'];
    const falhas = [];
    for (const seletor of alvos) {
      const el = page.locator(seletor).first();
      await el.scrollIntoViewIfNeeded();
      await page.keyboard.press('Shift+Tab'); // garante que o foco virá do teclado (:focus-visible)
      await el.focus();
      await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Tab');
      const info = await page.evaluate(([sel, src]) => {
        const {parse, over, fundo, razao} = eval('(' + src + ')')();
        const el = document.activeElement;
        if (!el || !el.matches(sel)) return {erro: 'foco não chegou em ' + sel + ' (está em ' + (el && el.tagName) + ')'};
        // controles deslizantes do DS: o indicador de foco é o contorno do polegar
        const cs = el.matches('input[type=range]') ? getComputedStyle(el, '::-webkit-slider-thumb') : getComputedStyle(el), largura = parseFloat(cs.outlineWidth), estilo = cs.outlineStyle;
        const cor = parse(cs.outlineColor), bg = fundo(el.parentElement || el);
        return {largura, estilo, razao: estilo === 'none' ? 0 : razao(over(cor, bg), bg), sel};
      }, [seletor, medidor.toString()]);
      if (info.erro) falhas.push(info.erro);
      else if (info.estilo === 'none' || info.largura < 2 || info.razao < 3) falhas.push(seletor + ': contorno ' + info.estilo + ' ' + info.largura + 'px, ' + info.razao.toFixed(2) + ':1');
    }
    expect(falhas).toEqual([]);
  });

  test('rodapé com versão e aviso de backup: contraste e versão do artefato', async ({page}) => {
    const achado = await page.evaluate(src => {
      const {parse, over, fundo, razao} = eval('(' + src + ')')();
      const el = document.querySelector('.app-foot .ds-hint'), cs = getComputedStyle(el), bg = fundo(el);
      return {razao: razao(over(parse(cs.color), bg), bg), texto: el.textContent, versao: document.getElementById('app-version').textContent, meta: document.querySelector('meta[name="application-version"]')?.content};
    }, medidor.toString());
    expect(achado.razao).toBeGreaterThanOrEqual(4.5);
    expect(achado.versao).toMatch(/^\d+\.\d+\.\d+(-rc\.\d+)?$/);
    expect(achado.meta).toBe(achado.versao);
    expect(achado.texto).toContain('Exporte o JSON');
    expect(achado.texto).not.toContain('%APP_VERSION%');
  });
});
