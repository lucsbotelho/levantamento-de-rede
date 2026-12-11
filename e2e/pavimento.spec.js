import {test, expect, area, importDemo, readDemo} from './helpers.js';

// Pavimento (Technical Workspace): integridade de layout, escala real, arrasto, aviso e rótulos do 3D.
// O "desenho vazio" foi um defeito real do Medir (um CSS esvaziou a prancheta sem os testes detectarem): aqui o teste
// confere tamanho, conteúdo desenhado e proporção 1:1 do SVG, não só a existência dele.
const DEMO = 'Rede-Demo-Corredor.json';
const num = v => Number(String(v).replace(',', '.'));

async function abrir(page) {
  await importDemo(page, DEMO);
  await area(page, 'Pavimento').click();
  const planta = page.getByRole('img', {name: /Vista de cima do corredor/});
  await expect(planta).toBeVisible();
  await expect(planta.locator('[data-n]')).toHaveCount(3);
  return planta;
}

/** Medidas do SVG da vista de cima: viewBox x tamanho renderizado, escala (px/m), barra e cotas. */
const medirPlanta = page => page.evaluate(() => {
  const svg = document.querySelector('#floor-plan-2d svg');
  const caixa = svg.getBoundingClientRect(), [, , vw, vh] = svg.getAttribute('viewBox').split(' ').map(Number);
  const k = Number(svg.dataset.scale), bar = Number(svg.dataset.bar);
  const largura = el => el.getBoundingClientRect().width;
  const portas = [...svg.querySelectorAll('polyline[stroke="#17703a"]')].map(p => {
    const b = p.getBoundingClientRect();
    return {x: b.x + b.width / 2, n: Number(p.closest('[data-n]').dataset.n)};
  });
  const corredor = svg.querySelector('rect[fill-opacity]').getBoundingClientRect();
  return {
    w: caixa.width, h: caixa.height, vw, vh, k, bar,
    barPx: largura(svg.querySelector('#fl-bar')), barTexto: svg.querySelector('#fl-bar-label')?.textContent,
    corredorAltura: corredor.height, portas,
    quadros: [...svg.querySelectorAll('[data-n] polygon')].map(p => { const b = p.getBoundingClientRect(); return {w: b.width, h: b.height}; }),
    textos: svg.querySelectorAll('text').length,
    rolagem: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  };
});

test.describe('integridade do layout', () => {
  test('a vista de cima tem tamanho útil, conteúdo desenhado em escala 1:1 e é a maior zona; sem rolagem horizontal', async ({page}, testInfo) => {
    const desktop = testInfo.project.name === 'desktop-1440';
    await abrir(page);
    const tamanhos = desktop ? [[1440, 900], [1100, 800]] : [[375, 812], [375, 480]];
    for (const [largura, altura] of tamanhos) {
      await page.setViewportSize({width: largura, height: altura});
      const rotulo = largura + '×' + altura;
      await expect.poll(async () => { const m = await medirPlanta(page); return Math.abs(m.vw - m.w) < 1.5 && Math.abs(m.vh - m.h) < 1.5; }, {message: 'viewBox igual ao tamanho renderizado em ' + rotulo}).toBe(true);
      const m = await medirPlanta(page);
      expect(m.w, rotulo + ': largura da vista de cima').toBeGreaterThanOrEqual(desktop ? 500 : 300);
      expect(m.h, rotulo + ': altura da vista de cima').toBeGreaterThanOrEqual(desktop ? 400 : 150);
      expect(m.k, rotulo + ': escala em px/m').toBeGreaterThan(5);
      expect(m.quadros, rotulo + ': três ambientes desenhados').toHaveLength(3);
      for (const q of m.quadros) { expect(q.w).toBeGreaterThan(20); expect(q.h).toBeGreaterThan(20); }
      expect(m.textos, rotulo + ': nomes e cotas desenhados').toBeGreaterThanOrEqual(6);
      expect(m.rolagem, rotulo + ': rolagem horizontal').toBeLessThanOrEqual(0);

      const folha = await page.getByRole('group', {name: 'Prancheta do pavimento'}).boundingBox();
      if (desktop && largura >= 1200) {
        const esquerda = await page.locator('#corridor-form').boundingBox();
        const direita = await page.getByRole('complementary', {name: /Avisos, propriedades/}).boundingBox();
        expect(esquerda.x + esquerda.width, 'esquerda antes do centro').toBeLessThanOrEqual(folha.x + 1);
        expect(folha.x + folha.width, 'centro antes da direita').toBeLessThanOrEqual(direita.x + 1);
        const area2 = b => b.width * b.height;
        expect(area2(folha), 'a vista de cima é a maior zona').toBeGreaterThan(area2(esquerda));
        expect(area2(folha)).toBeGreaterThan(area2(direita));
        expect(Math.abs(esquerda.y - direita.y), 'zonas alinhadas no topo').toBeLessThan(2);
      }
      if (!desktop) {
        await page.evaluate(() => window.scrollTo(0, document.querySelector('#floor-plan').getBoundingClientRect().top + window.scrollY));
        const topo = await page.getByRole('group', {name: 'Prancheta do pavimento'}).boundingBox();
        expect(topo.y, rotulo + ': desenho no topo').toBeLessThan(60);
        const proporcao = topo.height / altura;
        expect(proporcao, rotulo + ': altura do desenho / altura útil').toBeGreaterThanOrEqual(0.38);
        expect(proporcao).toBeLessThanOrEqual(0.52);
      }
    }
  });

  test('alvos de toque de 44 px no celular e foco visível por teclado', async ({page}, testInfo) => {
    await abrir(page);
    if (testInfo.project.name === 'mobile-375') {
      for (const alvo of ['#corridor-pick', '#corridor-new', '#corridor-delete', '#corridor-name', '#corridor-width', '#corridor-height', '#corridor-add', '#floor-reset']) {
        await page.locator(alvo).scrollIntoViewIfNeeded(); // o Firefox só informa a caixa de elementos na janela
        const caixa = await page.locator(alvo).boundingBox();
        expect(caixa.height, alvo + ': altura do alvo').toBeGreaterThanOrEqual(43.5);
      }
    }
    await page.locator('#corridor-pick').focus();
    await page.keyboard.press('Tab');
    await expect(page.locator('#corridor-new')).toBeFocused();
    const contorno = await page.locator('#corridor-new').evaluate(el => { const s = getComputedStyle(el); return {w: s.outlineWidth, style: s.outlineStyle, cor: s.outlineColor}; });
    expect(contorno).toEqual({w: '2px', style: 'solid', cor: 'rgb(31, 95, 191)'});
  });
});

test.describe('escala real', () => {
  test('barra, cotas e ambientes saem do mesmo px/m e acompanham o redimensionamento', async ({page}, testInfo) => {
    const demo = readDemo(DEMO);
    await abrir(page);
    const desktop = testInfo.project.name === 'desktop-1440';
    const tamanhos = desktop ? [[1440, 900], [1100, 700], [1440, 900]] : [[375, 812], [375, 560], [375, 812]];
    let anterior = null;
    for (const [largura, altura] of tamanhos) {
      await page.setViewportSize({width: largura, height: altura});
      await expect.poll(async () => {
        const m = await medirPlanta(page);
        return Math.abs(m.vw - m.w) < 1.5 && Math.abs(m.vh - m.h) < 1.5 && m.k > 0 && Math.abs(m.barPx - m.bar * m.k) < 1.5; // Firefox inclui o traço de 1 px na caixa do retângulo
      }, {message: 'escala consistente em ' + largura + '×' + altura}).toBe(true);
      const m = await medirPlanta(page);
      expect(m.barTexto, 'a barra é rotulada em metros').toMatch(/\d.* m$/);
      expect(num(m.barTexto.replace(/ m$/, ''))).toBe(m.bar);
      // Largura do corredor: 2,40 m no demo.
      expect(Math.abs(m.corredorAltura - demo.corridor.width * m.k), 'corredor px = metros × k').toBeLessThan(1);
      // Distância entre as portas dos dois ambientes do lado de cima (0 m e 5,40 m).
      const [a, b] = [0, 1].map(n => m.portas.find(p => p.n === n));
      const esperado = (demo.corridor.rooms[1].at - demo.corridor.rooms[0].at) * m.k;
      expect(Math.abs((b.x - a.x) - esperado), 'distância entre portas px = metros × k').toBeLessThan(1.5);
      if (anterior && anterior.w !== m.w) expect(m.k, 'a escala muda com o tamanho do espaço').not.toBeCloseTo(anterior.k, 2);
      anterior = m;
    }
  });
});

test.describe('arrastar ambiente', () => {
  test('mover ao longo do corredor segue a escala; soltar do outro lado muda o lado', async ({page}) => {
    const planta = await abrir(page);
    const posicoes = page.getByLabel('Posição da porta (m desde o início do corredor)');
    const lados = page.getByLabel('Em que lado do corredor?');
    const antes = num(await posicoes.nth(1).inputValue());
    expect(antes).toBeCloseTo(5.4, 5);
    const {k} = await medirPlanta(page);

    const alvo = planta.locator('[data-n="1"]');
    let caixa = await alvo.boundingBox();
    let x = caixa.x + caixa.width / 2, y = caixa.y + caixa.height / 2;
    const deslocamento = 1.5 * k; // 1,5 m em px
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + deslocamento / 2, y, {steps: 4});
    await page.mouse.move(x + deslocamento, y, {steps: 4});
    await page.mouse.up();
    await expect(page.locator('#status')).toContainText('Posição:');
    const depois = num(await posicoes.nth(1).inputValue());
    // Com o encaixe (até 0,15 m) e o passo de 0,05 m, o deslocamento fica a menos de 0,2 m do esperado.
    expect(Math.abs((depois - antes) - 1.5), 'deslocamento em metros = pixels / k').toBeLessThan(0.2);
    // A seleção acompanha o arrasto: o ambiente movido aparece nas propriedades.
    await expect(page.locator('#floor-props')).toContainText('Quarto 02 · demo');

    // Do lado de cima para o de baixo: soltar abaixo da linha do meio do corredor.
    await expect(lados.nth(0)).toHaveValue('-1');
    const novaPlanta = page.getByRole('img', {name: /Vista de cima do corredor/});
    caixa = await novaPlanta.locator('[data-n="0"]').boundingBox();
    x = caixa.x + caixa.width / 2; y = caixa.y + caixa.height / 2;
    const corredor = await page.evaluate(() => { const r = document.querySelector('#floor-plan-2d svg rect[fill-opacity]').getBoundingClientRect(); return {top: r.top, bottom: r.bottom}; });
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y + 40, {steps: 4});
    await page.mouse.move(x, corredor.bottom + 30, {steps: 6});
    await page.mouse.up();
    await expect(lados.nth(0)).toHaveValue('1');
  });
});

test.describe('avisos', () => {
  test('#floor-note é uma região de status e anuncia a medida que falta', async ({page}) => {
    await area(page, 'Pavimento').click();
    const aviso = page.locator('#floor-note');
    await expect(aviso).toHaveAttribute('role', 'status');
    await expect(aviso).toHaveAttribute('data-pending', 'true');
    await expect(aviso).toContainText('Adicione os ambientes ao corredor.');
    await expect(page.locator('#floor-plan-2d .fl-empty')).toBeVisible();

    await page.getByRole('group', {name: '2. Ambientes no corredor'}).getByRole('button', {name: 'Adicionar ambiente ao corredor'}).click();
    await expect(aviso).toContainText('Ambiente 1: Falta medir: Parede A → B.');
    await expect(aviso).toHaveAttribute('data-pending', 'true');
    await expect(aviso.getByRole('button', {name: 'Medir: Parede A → B'})).toBeVisible();
    await expect(page.locator('#fl-sheet-sub')).toContainText('pendência');
    // O desenho não finge estar pronto: continua o estado vazio, com a explicação.
    await expect(page.locator('#floor-plan-2d .fl-empty')).toContainText('o que falta');
  });
});

// Rótulos e escala valem nos dois renderizadores: `undefined` é o padrão (WebGL 2); 'svg' é a contingência.
for (const renderer of [undefined, 'svg']) {
  test.describe('vista 3D, ' + (renderer ?? 'WebGL'), () => {
    test.use({renderer});

    test('os rótulos de ambientes, APs e corredor não se sobrepõem em nenhuma vista', async ({page}) => {
      await abrir(page);
      const rotulos = () => page.evaluate(() => {
        const host = document.querySelector('#floor-model'), base = host.getBoundingClientRect();
        const caixas = [...host.querySelectorAll('.v3-label')].map(el => { const b = el.getBoundingClientRect(); return {texto: el.textContent, tipo: el.dataset.mark, x0: b.left - base.left, y0: b.top - base.top, x1: b.right - base.left, y1: b.bottom - base.top}; });
        const pontos = [...host.querySelectorAll('.v3-lines circle[data-ap] > title')].map(t => t.textContent);
        return {caixas, pontos, vw: base.width, vh: base.height};
      });
      const vistas = [{x: 55, z: -25}, {x: 55, z: 0}, {x: 0, z: 0}, {x: 80, z: 90}, {x: 30, z: 180}, {x: 20, z: 45}];
      for (const vista of vistas) {
        await page.evaluate(({x, z}) => {
          for (const [id, valor] of [['floor-x', x], ['floor-z', z]]) { const el = document.getElementById(id); el.value = valor; el.dispatchEvent(new Event('input', {bubbles: true})); }
        }, vista);
        await expect.poll(async () => (await rotulos()).caixas.length, {message: 'rótulos desenhados em ' + JSON.stringify(vista)}).toBeGreaterThan(0);
        const {caixas, pontos, vw, vh} = await rotulos();
        expect(caixas.filter(c => c.tipo === 'ambiente').length, 'ao menos um nome de ambiente visível em ' + JSON.stringify(vista)).toBeGreaterThanOrEqual(1);
        expect(pontos, 'os três APs seguem marcados (nome no title)').toHaveLength(3);
        for (const c of caixas) {
          expect(c.x0, c.texto + ' dentro da vista').toBeGreaterThanOrEqual(-0.5);
          expect(c.x1).toBeLessThanOrEqual(vw + 0.5);
          expect(c.y0).toBeGreaterThanOrEqual(-0.5);
          expect(c.y1).toBeLessThanOrEqual(vh + 0.5);
        }
        for (let i = 0; i < caixas.length; i++) for (let j = i + 1; j < caixas.length; j++) {
          const a = caixas[i], b = caixas[j];
          const cruza = a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
          expect(cruza, '"' + a.texto + '" e "' + b.texto + '" se sobrepõem em ' + JSON.stringify(vista)).toBe(false);
        }
      }
    });

    test('o desenho usa o tamanho real do contêiner, sem cair em tamanho de reserva', async ({page}) => {
      await abrir(page);
      // Defeito real (SVG): renderFloor esvaziava #floor-model (oculto quando vazio, mede 0) e o 3D saía num viewBox de reserva 620×310.
      await expect.poll(() => page.evaluate(() => {
        const caixa = document.querySelector('#floor-model'), superficie = caixa.querySelector('.v3-canvas, .v3-svg');
        if (!superficie) return null;
        const r = superficie.getBoundingClientRect();
        const viewBox = superficie.getAttribute?.('viewBox');
        const dentro = Math.abs(r.width - caixa.clientWidth) < 1.5 && Math.abs(r.height - caixa.clientHeight) < 1.5 && caixa.clientWidth > 150;
        if (!viewBox) return dentro;
        const [, , vw, vh] = viewBox.split(' ').map(Number);
        return dentro && Math.abs(vw - caixa.clientWidth) < 1.5 && Math.abs(vh - caixa.clientHeight) < 1.5;
      })).toBe(true);
    });
  });
}
