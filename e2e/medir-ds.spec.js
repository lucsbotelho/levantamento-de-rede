import {test, expect, demo, medirTudo} from './helpers.js';

// Etapa 03, bloco 2: o Medir (fora e dentro da janela de medição) usa só o Design System v2.
// Checagens objetivas sobre o estilo calculado, não só a existência dos elementos. Cada teste percorre os 5 viewports
// pedidos; como definem o tamanho sozinhos, rodam em um único projeto do Playwright.
const VIEWPORTS = [[1440, 900], [1280, 720], [768, 1024], [375, 812], [375, 480]];
const DEMO = 'Rede-Demo-Corredor.json';

// Paleta do sistema anterior (verde-azulada) e cores próprias da janela antiga que não existem nos tokens do DS.
const LEGADO_HEX = ['#173145', '#476274', '#00665b', '#cad9dc', '#8199a4', '#edf3f4', '#9a360c', '#883a12', '#fff8f1', '#f2f7f8', '#f4f7fa',
  '#edf6f5', '#f6e5c9', '#713a15', '#183347', '#245369', '#00786a', '#006759', '#a54500', '#315568', '#607d8a', '#8198a5', '#9cabb3', '#dcece9', '#e1f1ed'];
const rgb = hex => 'rgb(' + [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(', ') + ')';

test.beforeEach(({}, testInfo) => test.skip(testInfo.project.name !== 'desktop-1440', 'define o próprio viewport; roda uma vez'));

async function carregarDemo(page) {
  await page.locator('#file').setInputFiles(demo(DEMO));
  await expect(page.locator('#status')).toContainText('importado');
}

/** Elementos visíveis dentro de `escopos` que fogem do DS: raio > 8 px, fonte fora de --ui/--mono, cor do sistema anterior. */
function auditar(page, escopos) {
  return page.evaluate(({escopos, legado}) => {
    const probe = family => { const el = document.createElement('span'); el.style.fontFamily = family; document.body.append(el); const v = getComputedStyle(el).fontFamily; el.remove(); return v; };
    const fontes = [probe('var(--ui)'), probe('var(--mono)')];
    const visivel = el => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
    const nome = el => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/).join('.') : '');
    const achados = [];
    for (const raiz of document.querySelectorAll(escopos)) {
      for (const el of [raiz, ...raiz.querySelectorAll('*')]) {
        if (!visivel(el) || el.closest('svg') && el.tagName !== 'svg') continue;
        const cs = getComputedStyle(el), r = el.getBoundingClientRect();
        for (const canto of ['TopLeft', 'TopRight', 'BottomLeft', 'BottomRight']) {
          const v = cs['border' + canto + 'Radius'];
          const px = v.endsWith('%') ? (r.width <= 32 && r.height <= 32 ? 0 : 999) : parseFloat(v);
          if (px > 8) achados.push('raio ' + v + ' em ' + nome(el));
        }
        const temTexto = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
        if (temTexto && el.tagName !== 'svg' && !fontes.includes(cs.fontFamily)) achados.push('fonte "' + cs.fontFamily + '" em ' + nome(el));
        const cores = {color: cs.color, fundo: cs.backgroundColor};
        if (parseFloat(cs.borderTopWidth) > 0) cores.borda = cs.borderTopColor;
        if (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) cores.contorno = cs.outlineColor;
        for (const [k, v] of Object.entries(cores)) if (legado.includes(v)) achados.push('cor legada (' + k + ' ' + v + ') em ' + nome(el));
      }
    }
    return achados;
  }, {escopos, legado: LEGADO_HEX.map(rgb)});
}

const semRolagemHorizontal = page => page.evaluate(() => ({
  pagina: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  dialogo: (d => d.open ? d.scrollWidth - d.clientWidth : 0)(document.getElementById('measurement-dialog')),
}));

/** Alvos de toque: todo controle visível do escopo tem pelo menos 44 × 44 px (caixa de seleção: o rótulo inteiro). */
function alvosPequenos(page, escopos) {
  return page.evaluate(escopos => {
    const achados = [];
    for (const raiz of document.querySelectorAll(escopos)) {
      for (const el of raiz.querySelectorAll('button, a[href], input:not([type="hidden"]):not([type="file"]), select, textarea, summary')) {
        if (!el.getClientRects().length || getComputedStyle(el).visibility === 'hidden') continue;
        const alvo = el.type === 'checkbox' ? el.closest('label') : el;
        const b = alvo.getBoundingClientRect();
        if (b.height < 43.5 || b.width < 43.5) achados.push((el.id || el.textContent.trim().slice(0, 24) || el.tagName) + ': ' + Math.round(b.width) + '×' + Math.round(b.height));
      }
    }
    return achados;
  }, escopos);
}

const primarios = (page, escopo) => page.locator(escopo + ' .ds-btn--primary:visible, ' + escopo + ' button.primary:visible').count();

async function iniciar(page, nome = 'Sala DS') {
  await page.getByLabel('Nome do primeiro ambiente').fill(nome);
  await page.getByRole('button', {name: 'Iniciar medições'}).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('Etapa 1 de 9')).toBeVisible();
  return dialog;
}

for (const [w, h] of VIEWPORTS) {
  test.describe(`${w}×${h}`, () => {
    test.beforeEach(async ({page}) => { await page.setViewportSize({width: w, height: h}); });

    test('Medir fora da janela: só fontes, raios e cores do DS; um primário (Início); sem rolagem horizontal', async ({page}) => {
      for (const dados of ['vazio', 'demo']) {
        if (dados === 'demo') await carregarDemo(page);
        const escopos = '.app-context, .app-status, main';
        expect(await auditar(page, escopos), dados).toEqual([]);
        expect(await primarios(page, '#home'), dados + ': primário do Início').toBe(1);
        expect(await primarios(page, 'main'), dados + ': nenhum primário na área Medir (o do Início é o único)').toBe(0);
        expect(await semRolagemHorizontal(page), dados).toEqual({pagina: 0, dialogo: 0});
        if (w < 900) expect(await alvosPequenos(page, escopos), dados + ': alvos < 44 px').toEqual([]);
      }
      // Formulários do ambiente: um primário por formulário, com os campos do DS.
      await page.getByRole('button', {name: 'Novo ambiente'}).click();
      expect(await primarios(page, '#add-room')).toBe(1);
      expect(await auditar(page, '#add-room')).toEqual([]);
      await page.getByRole('button', {name: 'Cancelar'}).click();
      await page.getByRole('button', {name: 'Editar', exact: true}).click();
      expect(await primarios(page, '#room-details')).toBe(1);
      expect(await auditar(page, '#room-details')).toEqual([]);
      if (w < 900) expect(await alvosPequenos(page, '#room-details, #add-room')).toEqual([]);
    });

    test('vistas do ambiente abertas (frontal e 3D com controles): DS, alvos e sem rolagem horizontal', async ({page}) => {
      await carregarDemo(page);
      for (const nome of ['Vista frontal', 'Vista 3D do ambiente']) await page.getByText(nome, {exact: true}).click();
      await expect(page.locator('#model-3d .v3-canvas')).toBeVisible();
      expect(await auditar(page, '#room-views')).toEqual([]);
      expect(await semRolagemHorizontal(page)).toEqual({pagina: 0, dialogo: 0});
      if (w < 900) expect(await alvosPequenos(page, '#room-views')).toEqual([]);
    });

    test('janela de medição: DS, um primário por etapa, alvos, Esc, foco de retorno, pausa e retomada', async ({page}) => {
      const dialog = await iniciar(page);
      const escopo = '#measurement-dialog';
      // Etapa de entrada
      expect(await auditar(page, escopo), 'etapa').toEqual([]);
      expect(await primarios(page, escopo), 'primário da etapa').toBe(1);
      expect(await semRolagemHorizontal(page)).toEqual({pagina: 0, dialogo: 0});
      if (w < 900) expect(await alvosPequenos(page, escopo), 'alvos da etapa').toEqual([]);
      // Esc fecha (pausa) e o foco volta ao acionador
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
      await expect(page.getByRole('button', {name: 'Retomar medição guiada'})).toBeFocused();
      // Pausa e retomada: a etapa continua onde estava
      await page.getByRole('button', {name: 'Retomar medição guiada'}).click();
      await dialog.getByLabel('Medida em metros').fill('4');
      await dialog.getByRole('button', {name: 'Salvar e avançar'}).click();
      await expect(dialog.getByText('Etapa 2 de 9')).toBeVisible();
      await dialog.getByRole('button', {name: 'Pausar'}).click();
      await expect(dialog).toBeHidden();
      // Pausado: o formulário do ambiente na página é secundário (o primário da página é o do Início)
      expect(await primarios(page, 'main')).toBe(0);
      expect(await primarios(page, '#home')).toBe(1);
      expect(await auditar(page, '.app-context, main')).toEqual([]);
      await page.getByRole('button', {name: 'Retomar medição guiada'}).click();
      await expect(dialog.getByText('Etapa 2 de 9')).toBeVisible();
      // Revisão
      await medirTudo(page, ['3', '4', '3', '5', '0,5', '0,9', '2,7', '2,1']);
      await expect(dialog.getByRole('heading', {name: 'Revisão'})).toBeVisible();
      expect(await auditar(page, escopo), 'revisão').toEqual([]);
      expect(await primarios(page, escopo), 'primário da revisão').toBe(1);
      if (w < 900) expect(await alvosPequenos(page, escopo), 'alvos da revisão').toEqual([]);
      // Passagem para o próximo ambiente
      await dialog.getByRole('button', {name: 'Medir o próximo ambiente'}).click();
      await expect(dialog.getByRole('heading', {name: 'Medir a passagem'})).toBeVisible();
      expect(await auditar(page, escopo), 'passagem').toEqual([]);
      expect(await primarios(page, escopo), 'primário da passagem').toBe(1);
      if (w < 900) expect(await alvosPequenos(page, escopo), 'alvos da passagem').toEqual([]);
      await dialog.getByLabel('Nome do próximo ambiente').fill('   ');
      await dialog.getByLabel('Ponto de partida').fill('Porta A');
      await dialog.getByLabel('Ponto de chegada').fill('Porta B');
      await dialog.getByLabel('Distância em metros').fill('2,4');
      await dialog.getByRole('button', {name: 'Salvar passagem e medir ambiente'}).click();
      const erro = dialog.getByText('Informe o nome do próximo ambiente.');
      await expect(erro).toBeVisible();
      expect(await auditar(page, escopo), 'passagem com erro').toEqual([]);
      expect(await semRolagemHorizontal(page)).toEqual({pagina: 0, dialogo: 0});
      // Esc na passagem também pausa e devolve o foco
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
      await expect(page.getByRole('button', {name: 'Retomar medição guiada'})).toBeFocused();
    });

    test('a barra da janela é a mesma barra do app (altura, tipografia das abas e da marca, ações discretas)', async ({page}) => {
      const medida = (seletor, extra = '') => page.evaluate(({seletor, extra}) => {
        const el = document.querySelector(seletor);
        if (!el) return null;
        const cs = getComputedStyle(el), b = el.getBoundingClientRect();
        return {altura: Math.round(b.height), fonte: cs.fontFamily, tamanho: cs.fontSize, peso: cs.fontWeight, fundo: cs.backgroundColor, borda: cs.borderBottomColor + cs.borderBottomWidth, extra: extra ? getComputedStyle(el, extra).content : ''};
      }, {seletor, extra});
      const barraApp = await medida('header.app-top');
      const marcaApp = await medida('header.app-top .app-brand');
      const abaApp = await medida('header.app-top .app-nav .ds-tab');
      const acaoApp = await medida('header.app-top .app-project__menu .ds-btn, header.app-top .app-project__toggle');
      await iniciar(page);
      const barra = await medida('.wk-top');
      expect(barra.altura, 'altura da barra').toBe(barraApp.altura);
      expect(barra.fundo).toBe(barraApp.fundo);
      expect(barra.borda).toBe(barraApp.borda);
      if (w >= 900) {
        expect(await medida('.wk-top .app-brand')).toEqual({...marcaApp, altura: expect.any(Number)});
        const aba = await medida('.wk-top .wk-areas-top .ds-tab[aria-current]');
        expect({...aba, altura: 0}).toEqual({...abaApp, altura: 0});
        expect(aba.altura, 'altura da aba').toBe(barra.altura - 1); // a aba preenche a barra (menos o filete inferior)
      } else {
        // Celular: a barra mostra o ambiente e as ações; a navegação das áreas é a inferior, com as mesmas abas do app.
        // (Com pouca altura, 375×480, a navegação inferior some de propósito: é o teclado virtual aberto.)
        if (h > 560) {
          const inferior = await medida('.wk-areas-bottom .ds-tab[aria-current]');
          expect(inferior.altura, 'aba inferior').toBe(56);
          expect(inferior.tamanho).toBe((await medida('.app-nav .ds-tab[aria-current]')).tamanho);
        }
      }
      const botao = await medida('.wk-top .wk-actions .ds-btn--quiet:not(.wk-cotas-toggle)');
      if (botao) expect(botao.fonte).toBe(acaoApp.fonte);
    });

    // Os desenhos SVG (planta, vista frontal e a contingência do 3D) são auditados com o renderizador SVG forçado.
    test.describe('contingência SVG', () => {
      test.use({renderer: 'svg'});

      test('desenhos do ambiente usam só as cores de desenho do DS (sem verde-azulado antigo)', async ({page}) => {
        await carregarDemo(page);
        await page.getByText('Vista frontal', {exact: true}).click();
        await page.getByText('Vista 3D do ambiente', {exact: true}).click();
        await expect(page.locator('#model svg')).toBeVisible();
        await page.getByRole('button', {name: 'Iniciar medições'}).click();
        await expect(page.locator('#wk-plan svg')).toBeVisible();
        const usadas = await page.evaluate(() => {
          const lerToken = n => { const el = document.createElement('i'); el.style.color = 'var(' + n + ')'; document.body.append(el); const v = getComputedStyle(el).color; el.remove(); return v; };
          const perm = ['--draw-wall', '--draw-dim', '--draw-guide', '--draw-grid', '--draw-door', '--ok-tint', '--draw-ap', '--accent-band', '--warn', '--warn-mark', '--ink-3', '--bg-canvas', '--bg-panel', '--ink', '--ink-2', '--heat-0', '--heat-6', '--heat-12'].map(lerToken); // inclui a camada de cobertura Wi-Fi (wifi.js)
          const fora = [];
          for (const svg of document.querySelectorAll('#drawing svg, #elevation svg, #model svg, #wk-plan svg')) {
            for (const el of svg.querySelectorAll('[stroke], [fill]')) {
              for (const attr of ['stroke', 'fill']) {
                const v = el.getAttribute(attr);
                if (!v || v === 'none' || v.startsWith('url(')) continue;
                const probe = document.createElement('i'); probe.style.color = v; document.body.append(probe);
                const cor = getComputedStyle(probe).color; probe.remove();
                if (!perm.includes(cor)) fora.push(attr + '=' + v + ' em ' + svg.parentElement.id + ' <' + el.tagName + '>');
              }
            }
          }
          return fora;
        });
        expect([...new Set(usadas)]).toEqual([]);
      });
    });
  });
}
