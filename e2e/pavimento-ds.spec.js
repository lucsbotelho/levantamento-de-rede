import {test, expect, area, importDemo} from './helpers.js';

// Etapa 03, bloco 3: o Pavimento e as Ligações entre ambientes usam só o Design System v2.
// Checagens objetivas sobre o estilo calculado e sobre o desenho, nos 5 viewports e nos 3 projetos pedidos.
// Cada teste define o próprio viewport; roda em um único projeto do Playwright.
const VIEWPORTS = [[1440, 900], [1280, 720], [768, 1024], [375, 812], [375, 480]];
const PROJETOS = [['vazio', null], ['corredor (com pendências de medida)', 'Rede-Demo-Corredor.json'], ['enlace (completo)', 'Rede-Demo-Enlace.json']];

// Paleta do sistema anterior (verde-azulada) e a do CSS antigo do Pavimento (tokens --paper, --btn-line etc.), que não existem no DS.
const LEGADO_HEX = ['#173145', '#476274', '#00665b', '#cad9dc', '#8199a4', '#edf3f4', '#9a360c', '#f4f7fa', '#315568', '#183347', '#006759',
  '#454d5a', '#d5d9df', '#aeb5bf', '#eef0f3', '#e3e6eb', '#f4f5f7', '#486575'];
const rgb = hex => 'rgb(' + [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(', ') + ')';
const ESCOPO = '#floor-plan, #distances';

test.beforeEach(({}, testInfo) => test.skip(testInfo.project.name !== 'desktop-1440', 'define o próprio viewport; roda uma vez'));

/** Elementos visíveis do escopo que fogem do DS: raio > 8 px, fonte fora de --ui/--mono, cor legada, variável legada do Pavimento. */
function auditar(page, escopos) {
  return page.evaluate(({escopos, legado}) => {
    const probe = family => { const el = document.createElement('span'); el.style.fontFamily = family; document.body.append(el); const v = getComputedStyle(el).fontFamily; el.remove(); return v; };
    const fontes = [probe('var(--ui)'), probe('var(--mono)')];
    const nome = el => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/).join('.') : '');
    const achados = [];
    for (const raiz of document.querySelectorAll(escopos)) {
      for (const el of [raiz, ...raiz.querySelectorAll('*')]) {
        if (el.getClientRects().length === 0 || getComputedStyle(el).visibility === 'hidden') continue;
        const cs = getComputedStyle(el), r = el.getBoundingClientRect();
        if (el.closest('svg') && el.tagName !== 'svg' && el.tagName !== 'text') continue;
        for (const canto of ['TopLeft', 'TopRight', 'BottomLeft', 'BottomRight']) {
          const v = cs['border' + canto + 'Radius'];
          const px = v.endsWith('%') ? (r.width <= 32 && r.height <= 32 ? 0 : 999) : parseFloat(v);
          if (px > 8) achados.push('raio ' + v + ' em ' + nome(el));
        }
        const temTexto = el.tagName === 'text' || [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
        if (temTexto && el.tagName !== 'svg' && !fontes.includes(cs.fontFamily)) achados.push('fonte "' + cs.fontFamily + '" em ' + nome(el));
        if (el.tagName !== 'text' && !el.closest('svg')) {
          const cores = {color: cs.color, fundo: cs.backgroundColor};
          if (parseFloat(cs.borderTopWidth) > 0) cores.borda = cs.borderTopColor;
          if (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) cores.contorno = cs.outlineColor;
          for (const [k, v] of Object.entries(cores)) if (legado.includes(v)) achados.push('cor legada (' + k + ' ' + v + ') em ' + nome(el));
        }
        for (const variavel of ['--tap', '--field', '--btn-line', '--btn-hover', '--warn-ink', '--guide']) if (cs.getPropertyValue(variavel).trim()) achados.push('variável legada ' + variavel + ' em ' + nome(el));
      }
    }
    return achados;
  }, {escopos, legado: LEGADO_HEX.map(rgb)});
}

/** Controles visíveis menores que 44 px (caixa de seleção: o rótulo inteiro). */
const alvosPequenos = page => page.evaluate(escopos => {
  const achados = [];
  for (const raiz of document.querySelectorAll(escopos)) {
    for (const el of raiz.querySelectorAll('button, input:not([type="hidden"]), select, textarea, summary')) {
      if (!el.getClientRects().length) continue;
      if (el.closest('.v3-label')) continue; // rótulo sobre o desenho: área de toque estendida por ::after (pointer: coarse)
      const alvo = el.type === 'checkbox' || el.type === 'radio' ? el.closest('label') : el;
      const b = alvo.getBoundingClientRect();
      if (b.height < 43.5) achados.push((el.id || el.textContent.trim().slice(0, 24) || el.tagName) + ': ' + Math.round(b.width) + '×' + Math.round(b.height));
    }
  }
  return achados;
}, ESCOPO);

const rolagemHorizontal = page => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const primarios = (page, escopo) => page.locator(escopo + ' .ds-btn--primary:visible, ' + escopo + ' button.primary:visible').count();

async function abrirPavimento(page, arquivo) {
  if (arquivo) await importDemo(page, arquivo);
  await area(page, 'Pavimento').click();
  await expect(page.locator('#floor-plan')).toBeVisible();
  await expect(page.locator('#distances')).toBeVisible();
}

const medirPlanta = page => page.evaluate(() => {
  const svg = document.querySelector('#floor-plan-2d svg');
  if (!svg) return null;
  const caixa = svg.getBoundingClientRect(), [, , vw, vh] = svg.getAttribute('viewBox').split(' ').map(Number);
  return {w: caixa.width, h: caixa.height, vw, vh, k: Number(svg.dataset.scale), ambientes: svg.querySelectorAll('[data-n]').length, textos: svg.querySelectorAll('text').length};
});

for (const [w, h] of VIEWPORTS) {
  test.describe(`${w}×${h}`, () => {
    test.beforeEach(async ({page}) => { await page.setViewportSize({width: w, height: h}); });

    for (const [rotulo, arquivo] of PROJETOS) {
      test(`Pavimento e Ligações com projeto ${rotulo}: DS, um primário, alvos, sem rolagem horizontal, vista de cima 1:1`, async ({page}) => {
        await abrirPavimento(page, arquivo);
        expect(await auditar(page, ESCOPO), 'fora do DS').toEqual([]);
        expect(await primarios(page, '#floor-plan'), 'primário do Pavimento (Adicionar ambiente ao corredor)').toBe(1);
        expect(await primarios(page, '#distances'), 'nenhum primário nas Ligações com o formulário fechado').toBe(0);
        expect(await rolagemHorizontal(page), 'rolagem horizontal').toBe(0);
        if (w < 900) expect(await alvosPequenos(page), 'alvos < 44 px').toEqual([]);

        // Abre as divulgações da coluna direita e confere de novo (ajustes da vista e teste de sinal).
        for (const nome of ['Ajustes da vista', 'Teste de sinal Wi-Fi']) await page.locator('#floor-plan summary', {hasText: nome}).click();
        expect(await auditar(page, ESCOPO), 'divulgações abertas').toEqual([]);
        expect(await rolagemHorizontal(page), 'rolagem horizontal com divulgações').toBe(0);
        if (w < 900) expect(await alvosPequenos(page), 'alvos < 44 px com divulgações').toEqual([]);

        // Formulário de ligação: um primário, campos do DS.
        const nova = page.getByRole('button', {name: 'Nova ligação'});
        if (await nova.isEnabled()) {
          await nova.click();
          expect(await primarios(page, '#distance-form'), 'primário do formulário de ligação').toBe(1);
          expect(await auditar(page, '#distances')).toEqual([]);
          expect(await rolagemHorizontal(page)).toBe(0);
          if (w < 900) expect(await alvosPequenos(page)).toEqual([]);
        }

        const planta = await medirPlanta(page);
        if (!arquivo) {
          expect(planta, 'sem ambientes não há vista de cima').toBeNull();
          await expect(page.locator('#floor-plan-2d .fl-empty')).toBeVisible();
        } else {
          await expect.poll(async () => { const m = await medirPlanta(page); return Math.abs(m.vw - m.w) < 1.5 && Math.abs(m.vh - m.h) < 1.5; }, {message: 'viewBox igual ao tamanho renderizado (1 unidade = 1 px)'}).toBe(true);
          const m = await medirPlanta(page);
          expect(m.k, 'escala px/m').toBeGreaterThan(5);
          expect(m.ambientes, 'ambientes desenhados').toBeGreaterThanOrEqual(2);
          expect(m.textos, 'nomes e cotas').toBeGreaterThanOrEqual(4);
          expect(m.w).toBeGreaterThan(w >= 1000 ? 500 : 300);
          expect(m.h).toBeGreaterThan(w >= 1000 ? 380 : 140);
        }
      });
    }

    test('#floor-note anuncia o que falta ou que está completo, com a palavra de estado ao lado do título', async ({page}) => {
      await abrirPavimento(page, null);
      const aviso = page.locator('#floor-note'), estado = page.locator('#floor-state');
      await expect(aviso).toHaveAttribute('role', 'status');
      await expect(aviso).toHaveAttribute('data-pending', 'true');
      await expect(aviso).toContainText('Adicione os ambientes ao corredor.');
      await expect(estado).toHaveText('A revisar');
      await expect(aviso).toHaveClass(/ds-alert--warn/);
      await expect(aviso.getByRole('button', {name: 'Adicionar ambiente ao corredor'})).toBeVisible();
      await page.getByRole('group', {name: '2. Ambientes no corredor'}).getByRole('button', {name: 'Adicionar ambiente ao corredor'}).click();
      await expect(aviso).toContainText('Falta medir');
      await expect(aviso.locator('.pending-list button').first()).toHaveClass(/ds-btn/);
    });

    test('#floor-note de um corredor completo diz "Completo" (variante ok do aviso)', async ({page}) => {
      await abrirPavimento(page, 'Rede-Demo-Enlace.json');
      const aviso = page.locator('#floor-note'), estado = page.locator('#floor-state');
      await expect(aviso).toHaveAttribute('data-pending', 'false');
      await expect(aviso).toHaveText('Portas em verde e APs em azul.');
      await expect(estado).toHaveText('Completo');
      await expect(aviso).toHaveClass(/ds-alert--ok/);
    });

    test('arrastar um ambiente na vista de cima muda a posição; a seleção aparece nas propriedades', async ({page}) => {
      await abrirPavimento(page, 'Rede-Demo-Corredor.json');
      const posicoes = page.getByLabel('Posição da porta (m desde o início do corredor)');
      const antes = Number((await posicoes.nth(1).inputValue()).replace(',', '.'));
      await expect.poll(async () => (await medirPlanta(page))?.k ?? 0).toBeGreaterThan(5);
      const {k} = await medirPlanta(page);
      const caixa = await page.locator('#floor-plan-2d [data-n="1"]').boundingBox();
      const x = caixa.x + caixa.width / 2, y = caixa.y + caixa.height / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + k * 0.75, y, {steps: 4});
      await page.mouse.move(x + k * 1.5, y, {steps: 4});
      await page.mouse.up();
      await expect(page.locator('#status')).toContainText('Posição:');
      expect(Number((await posicoes.nth(1).inputValue()).replace(',', '.')), 'posição da porta mudou').not.toBe(antes);
      await expect(page.locator('#floor-props')).toContainText('Quarto 02 · demo');
      expect(await rolagemHorizontal(page), 'rolagem horizontal depois de selecionar').toBe(0);
    });

    if (w < 1000) {
      test('celular e tablet: a prancheta fica fixa no topo e ocupa 45% (50% em tela baixa) da altura útil', async ({page}) => {
        await abrirPavimento(page, 'Rede-Demo-Corredor.json');
        await page.evaluate(() => window.scrollTo(0, document.querySelector('#floor-plan').getBoundingClientRect().top + window.scrollY + 600));
        const folha = await page.getByRole('group', {name: 'Prancheta do pavimento'}).boundingBox();
        expect(folha.y, 'sticky no topo').toBeLessThan(2);
        const proporcao = folha.height / h;
        expect(proporcao).toBeGreaterThan(h <= 560 ? 0.47 : 0.42);
        expect(proporcao).toBeLessThan(h <= 560 ? 0.53 : 0.48);
      });
    } else {
      test('desktop: três zonas lado a lado, prancheta no meio e maior; avisos no topo da coluna direita', async ({page}) => {
        await abrirPavimento(page, 'Rede-Demo-Corredor.json');
        const [esq, mid, dir] = await Promise.all(['#corridor-form', '[aria-label="Prancheta do pavimento"]', '.fl-right'].map(s => page.locator(s).boundingBox()));
        expect(esq.x + esq.width).toBeLessThanOrEqual(mid.x + 1);
        expect(mid.x + mid.width).toBeLessThanOrEqual(dir.x + 1);
        expect(mid.width * mid.height).toBeGreaterThan(esq.width * esq.height);
        const aviso = await page.locator('#floor-note').boundingBox();
        expect(aviso.y - dir.y, 'o aviso é o primeiro bloco da coluna direita').toBeLessThan(80);
      });
    }
  });
}
