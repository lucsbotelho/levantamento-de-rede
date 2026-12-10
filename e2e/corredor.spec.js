import {test, expect, area, readDemo, acaoProjeto} from './helpers.js';
import fs from 'node:fs';

// Medidas do corredor (altura e largura) e geometria vertical do 3D, com digitação real de teclado.
// Defeito de origem: os campos eram <input type="number">; o navegador descartava a vírgula ("2,8" virava 28 m) e o 3D
// desenhava paredes de 28 m (ou nenhum corredor, com "2,80"). Aqui o 3D é medido pelos polígonos desenhados, não pela existência do SVG.

const AMBIENTE = 2.7, PORTA = 2.1, CORREDOR = 2.8;

/** Projeto do cenário realista: um ambiente de 4 × 3 m (diagonal 5), pé-direito 2,70, porta 0,90 × 2,10; corredor de 2,40 × 2,80 m. */
function cenario({ambiente = AMBIENTE, porta = PORTA, corredor = CORREDOR} = {}) {
  const d = readDemo('Rede-Demo-Corredor.json');
  const sala = d.rooms[2];
  sala.measurements.height.metres = ambiente;
  sala.measurements.doorHeight.metres = porta;
  d.rooms = [sala];
  d.distances = [];
  delete d.capacity;
  d.corridor = {width: 2.4, height: corredor, rooms: [{room: 0, side: 1, at: 3}]};
  return d;
}

async function abrirCenario(page, opcoes) {
  // Buffer em memória: o seletor de arquivos do Chromium não aceita o caminho de saída do teste quando ele tem acentos.
  const chooser = page.waitForEvent('filechooser');
  await (await acaoProjeto(page, 'Importar projeto')).click();
  await (await chooser).setFiles({name: 'cenario.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(cenario(opcoes)))});
  await expect(page.getByRole('status').filter({hasText: /importado|Nada novo/}).first()).toBeVisible();
  await area(page, 'Pavimento').click();
  await expect(page.locator('#floor-model .v3-stage')).toBeVisible();
}

const altura = page => page.getByLabel('Altura do piso ao teto (m)');
const largura = page => page.getByLabel('Largura entre as paredes (m)');

/** Digita tecla a tecla, como uma pessoa: seleciona o conteúdo, apaga e digita. */
async function digitar(page, campo, texto) {
  await campo.click();
  await campo.press('Control+A');
  await campo.press('Delete');
  await page.keyboard.type(texto);
}

/** Valores salvos do corredor, lidos do JSON exportado (o que o usuário leva embora). */
async function exportado(page) {
  const download = page.waitForEvent('download');
  await (await acaoProjeto(page, 'Exportar JSON')).click();
  const projeto = JSON.parse(fs.readFileSync(await (await download).path(), 'utf8'));
  expect(projeto.version).toBe(1);
  const corredor = projeto.corridors?.[0] ?? projeto.corridor;
  return {largura: corredor.width, altura: corredor.height, projeto};
}

/**
 * Vista lateral (inclinação 90°, sem giro): a coordenada vertical da tela é z, então a extensão vertical de cada polígono
 * é altura real × escala. Devolve extensões em pixels dos elementos desenhados.
 */
async function extensoes(page, inclinacao = 90) {
  await page.evaluate(x => {
    for (const [id, v] of [['floor-x', x], ['floor-z', 0]]) {
      const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('input', {bubbles: true}));
    }
    document.querySelector('#floor-model').view3d.redraw(); // o desenho é refeito por quadro de animação; força agora
  }, inclinacao);
  return page.evaluate(() => {
    const svg = document.querySelector('#floor-model svg');
    const ext = pontos => { const ys = pontos.trim().split(/\s+/).map(p => Number(p.split(',')[1])); return Math.max(...ys) - Math.min(...ys); };
    const por = tipo => [...svg.querySelectorAll('polygon')].filter(g => g.dataset.face === tipo).map(g => ext(g.getAttribute('points')));
    return {
      corredor: por('corridor-wall'), paredes: por('wall'),
      porta: [...svg.querySelectorAll('polyline')].filter(g => g.getAttribute('stroke') === '#17703a').map(g => ext(g.getAttribute('points'))),
    };
  });
}
const maior = lista => Math.max(...lista);
const menorNaoNulo = lista => Math.min(...lista.filter(v => v > 0.5));

test.describe('altura e largura do corredor: digitação real', () => {
  test('vírgula e ponto, estados intermediários, apagar e substituir', async ({page}) => {
    await abrirCenario(page);
    const campo = altura(page);

    // Vírgula: cada tecla fica no campo, nada é descartado.
    await campo.click(); await campo.press('Control+A'); await campo.press('Delete');
    for (const [tecla, esperado] of [['2', '2'], [',', '2,'], ['8', '2,8']]) {
      await page.keyboard.press(tecla);
      await expect(campo).toHaveValue(esperado);
    }
    await expect.poll(async () => (await exportado(page)).altura).toBe(2.8);

    // Ponto.
    await digitar(page, campo, '3.1');
    await expect(campo).toHaveValue('3.1');
    await expect.poll(async () => (await exportado(page)).altura).toBe(3.1);

    // Sem separador é metro: "28" é 28 m (dentro do limite de 30), nunca 2,8.
    await digitar(page, campo, '28');
    expect((await exportado(page)).altura).toBe(28);

    // Estado intermediário não derruba o foco nem a página, e Backspace edita sem apagar tudo.
    await digitar(page, campo, '2,85');
    await page.keyboard.press('Backspace');
    await expect(campo).toHaveValue('2,8');
    await expect(campo).toBeFocused();
    expect((await exportado(page)).altura).toBe(2.8);

    // Substituir o valor existente.
    await digitar(page, campo, '3,2');
    expect((await exportado(page)).altura).toBe(3.2);

    // Limpar: sem altura salva, e o aviso diz o que falta.
    await campo.press('Control+A'); await campo.press('Delete');
    await expect(campo).toHaveValue('');
    expect((await exportado(page)).altura).toBeNull();
    await expect(page.locator('#floor-note')).toContainText('altura do corredor');

    // Unidade explícita é lida e, ao sair do campo, mostrada como foi entendida.
    await digitar(page, campo, '280cm');
    await campo.press('Tab');
    await expect(campo).toHaveValue('2,8');
    expect((await exportado(page)).altura).toBe(2.8);

    // Fora do limite (30 m) e texto inválido: nada é salvo e o campo é marcado ao sair.
    for (const invalido of ['31', '2,7x', 'abc']) {
      await digitar(page, campo, invalido);
      await campo.press('Tab');
      await expect(campo, invalido).toHaveAttribute('aria-invalid', 'true');
      expect((await exportado(page)).altura, invalido).toBeNull();
    }
    await digitar(page, campo, '2,7');
    await expect(campo).not.toHaveAttribute('aria-invalid', 'true');
    expect((await exportado(page)).altura).toBe(2.7);
  });

  test('a largura usa as mesmas regras, com limite próprio, e as duas medidas sobrevivem ao recarregar', async ({page}) => {
    await abrirCenario(page);
    await digitar(page, largura(page), '2,4');
    await digitar(page, altura(page), '2,8');
    await expect(largura(page)).toHaveValue('2,4');
    let salvo = await exportado(page);
    expect([salvo.largura, salvo.altura]).toEqual([2.4, 2.8]);

    await digitar(page, largura(page), '31');       // 31 m cabe na largura (limite 200), não na altura (limite 30)
    expect((await exportado(page)).largura).toBe(31);
    await digitar(page, largura(page), '201');
    await largura(page).press('Tab');
    await expect(largura(page)).toHaveAttribute('aria-invalid', 'true');
    expect((await exportado(page)).largura).toBeNull();
    await digitar(page, largura(page), '2.4');

    await page.reload();
    await area(page, 'Pavimento').click();
    await expect(largura(page)).toHaveValue('2,4');
    await expect(altura(page)).toHaveValue('2,8');
    salvo = await exportado(page);
    expect([salvo.largura, salvo.altura]).toEqual([2.4, 2.8]);
    expect(Object.keys(salvo.projeto).sort()).toEqual(expect.arrayContaining(['version', 'rooms']));
  });
});

test.describe('geometria vertical do 3D', () => {
  // Estes testes leem polígonos SVG: rodam na contingência SVG. A geometria do renderizador WebGL é verificada em vista-3d.spec.js.
  test.use({renderer: 'svg'});
  test('cenário realista: parede 2,70, verga 0,60, porta 2,10 e corredor 2,80 saem nas proporções certas', async ({page}) => {
    await abrirCenario(page);
    const e = await extensoes(page);
    const k = maior(e.corredor) / CORREDOR;           // pixels por metro, tirado do corredor
    expect(k).toBeGreaterThan(5);
    expect(maior(e.paredes) / k, 'parede do ambiente').toBeCloseTo(AMBIENTE, 1);
    expect(menorNaoNulo(e.paredes) / k, 'verga acima da porta').toBeCloseTo(AMBIENTE - PORTA, 1);
    expect(maior(e.porta) / k, 'vão da porta').toBeCloseTo(PORTA, 1);
  });

  test('digitar a altura do corredor muda só as paredes do corredor', async ({page}) => {
    await abrirCenario(page);
    const antes = await extensoes(page);
    const razaoAntes = [maior(antes.paredes), menorNaoNulo(antes.paredes), maior(antes.porta)].map(v => v / maior(antes.paredes));

    await digitar(page, altura(page), '4,05');
    const depois = await extensoes(page);
    // O corredor passa a ter 4,05 m na proporção da parede de 2,70 m...
    expect(maior(depois.corredor) / maior(depois.paredes)).toBeCloseTo(4.05 / AMBIENTE, 1);
    // ...e as proporções internas do ambiente não mudaram.
    const razaoDepois = [maior(depois.paredes), menorNaoNulo(depois.paredes), maior(depois.porta)].map(v => v / maior(depois.paredes));
    razaoDepois.forEach((v, i) => expect(v).toBeCloseTo(razaoAntes[i], 2));

    // Mudar a largura não toca em nenhuma altura.
    const antesLargura = await extensoes(page);
    await digitar(page, largura(page), '3,6');
    const depoisLargura = await extensoes(page);
    expect(maior(depoisLargura.corredor) / maior(depoisLargura.paredes)).toBeCloseTo(maior(antesLargura.corredor) / maior(antesLargura.paredes), 2);
  });

  test('altura do ambiente e altura da porta mudam só a própria geometria', async ({page}) => {
    await abrirCenario(page, {ambiente: 3.2});
    let e = await extensoes(page);
    let k = maior(e.corredor) / CORREDOR;
    expect(maior(e.paredes) / k, 'parede de 3,20').toBeCloseTo(3.2, 1);
    expect(menorNaoNulo(e.paredes) / k, 'verga = 3,20 - 2,10').toBeCloseTo(3.2 - PORTA, 1);
    expect(maior(e.porta) / k, 'a porta não mudou').toBeCloseTo(PORTA, 1);
  });

  test('altura da porta muda o vão e a verga, e não a parede nem o corredor', async ({page}) => {
    await abrirCenario(page, {porta: 2.4});
    const e = await extensoes(page);
    const k = maior(e.corredor) / CORREDOR;
    expect(maior(e.paredes) / k, 'parede').toBeCloseTo(AMBIENTE, 1);
    expect(menorNaoNulo(e.paredes) / k, 'verga = 2,70 - 2,40').toBeCloseTo(AMBIENTE - 2.4, 1);
    expect(maior(e.porta) / k, 'vão').toBeCloseTo(2.4, 1);
  });

  test('girar o modelo (arrastar e controles) muda a projeção; a vista de cima zera as alturas', async ({page}) => {
    await abrirCenario(page);

    // Arrastar com o mouse gira a vista: os controles mudam e o desenho muda.
    await page.evaluate(() => {
      for (const [id, v] of [['floor-x', 55], ['floor-z', -25]]) { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('input', {bubbles: true})); }
    });
    const desenho = () => page.locator('#floor-model svg polygon').evaluateAll(p => p.map(g => g.getAttribute('points')).join('|'));
    const parado = await desenho();
    await page.locator('#floor-model').scrollIntoViewIfNeeded();
    const caixa = await page.locator('#floor-model').boundingBox();
    const alvo = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('#floor-model') !== null, [caixa.x + caixa.width / 2, caixa.y + caixa.height / 2]);
    expect(alvo, 'o centro da prévia 3D está livre (nada por cima, como o desenho fixo do celular)').toBe(true);
    await page.mouse.move(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2);
    await page.mouse.down();
    await page.mouse.move(caixa.x + caixa.width / 2 + 60, caixa.y + caixa.height / 2 - 40, {steps: 6});
    await page.mouse.up();
    expect(Number(await page.locator('#floor-x').inputValue())).not.toBe(55);
    expect(Number(await page.locator('#floor-z').inputValue())).not.toBe(-25);
    await expect.poll(desenho).not.toBe(parado);

    // De lado (90°) a parede do corredor mostra a altura (2,80 m); do alto (0°) mostra a largura (2,40 m), sem depender da altura.
    const lado = await extensoes(page, 90);
    const k = maior(lado.corredor) / CORREDOR;
    const alto = await extensoes(page, 0);
    expect(maior(alto.corredor) / k, 'do alto, a parede do corredor tem a largura').toBeCloseTo(2.4, 1);
    expect(maior(lado.paredes) / k, 'de lado, a parede do ambiente tem o pé-direito').toBeCloseTo(AMBIENTE, 1);
  });
});
