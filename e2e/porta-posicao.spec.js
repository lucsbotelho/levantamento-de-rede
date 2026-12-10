import {test, expect, area, readDemo, acaoProjeto} from './helpers.js';
import fs from 'node:fs';

// Posição da porta no corredor: entrada decimal (vírgula, ponto, cm) e valores negativos.
// Defeito de origem: o campo era <input type="number">; o navegador descartava a vírgula e a posição virava outro valor.

function cenario() {
  const d = readDemo('Rede-Demo-Corredor.json');
  d.rooms = [d.rooms[2]];
  d.distances = [];
  delete d.capacity;
  d.corridor = {width: 2.4, height: 2.8, rooms: [{room: 0, side: 1, at: 3}]};
  return d;
}

async function abrir(page) {
  const chooser = page.waitForEvent('filechooser');
  await (await acaoProjeto(page, 'Importar projeto')).click();
  await (await chooser).setFiles({name: 'cenario.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(cenario()))});
  await expect(page.getByRole('status').filter({hasText: /importado|Nada novo/}).first()).toBeVisible();
  await area(page, 'Pavimento').click();
  await expect(page.locator('#floor-model .v3-stage')).toBeVisible();
}

const campo = page => page.getByLabel(/Posição da porta/);

async function digitar(page, texto) {
  const c = campo(page);
  await c.click();
  await c.press('Control+A');
  await c.press('Delete');
  await page.keyboard.type(texto);
}

async function salvo(page) {
  const download = page.waitForEvent('download');
  await (await acaoProjeto(page, 'Exportar JSON')).click();
  const projeto = JSON.parse(fs.readFileSync(await (await download).path(), 'utf8'));
  expect(projeto.version).toBe(1);
  return (projeto.corridors?.[0] ?? projeto.corridor).rooms[0].at;
}

test.describe('posição da porta', () => {
  test.beforeEach(async ({page}) => { await abrir(page); });

  test('campo de texto decimal com valor inicial em vírgula', async ({page}) => {
    const c = campo(page);
    await expect(c).toHaveAttribute('type', 'text');
    await expect(c).toHaveAttribute('inputmode', 'decimal');
    await expect(c).toHaveValue('3');
  });

  test('vírgula, ponto e centímetros viram metros', async ({page}) => {
    for (const [texto, esperado] of [['3,5', 3.5], ['4.25', 4.25], ['120 cm', 1.2], ['0', 0]]) {
      await digitar(page, texto);
      expect(await salvo(page), texto).toBe(esperado);
    }
  });

  test('valores negativos são preservados, com hífen e com sinal de menos', async ({page}) => {
    await digitar(page, '-1,5');
    expect(await salvo(page)).toBe(-1.5);
    await digitar(page, '−2');
    expect(await salvo(page)).toBe(-2);
  });

  test('digitação progressiva, apagar e substituir', async ({page}) => {
    await digitar(page, '-');
    expect(await salvo(page)).toBeNull();
    await campo(page).click();
    await campo(page).press('End');
    await page.keyboard.type('1,5');
    expect(await salvo(page)).toBe(-1.5);
    await campo(page).click();
    await campo(page).press('End');
    await page.keyboard.press('Backspace');
    await page.keyboard.press('Backspace');
    expect(await salvo(page)).toBe(-1);
    await digitar(page, '7');
    expect(await salvo(page)).toBe(7);
  });

  test('inválido e fora dos limites ficam pendentes; limites são inclusivos', async ({page}) => {
    for (const texto of ['abc', '200,5', '-200,5', '']) {
      await digitar(page, texto);
      expect(await salvo(page), texto).toBeNull();
    }
    await digitar(page, '200');
    expect(await salvo(page)).toBe(200);
    await digitar(page, '-200');
    expect(await salvo(page)).toBe(-200);
  });

  test('botão ± inverte o sinal e é alvo de toque adequado', async ({page}) => {
    await digitar(page, '2,5');
    const sinal = page.getByRole('button', {name: /Inverter o sinal/});
    await sinal.click();
    await expect(campo(page)).toHaveValue('-2,5');
    expect(await salvo(page)).toBe(-2.5);
    await sinal.click();
    await expect(campo(page)).toHaveValue('2,5');
    expect(await salvo(page)).toBe(2.5);
    const caixa = await sinal.boundingBox();
    expect(caixa.width).toBeGreaterThanOrEqual(page.viewportSize().width < 900 ? 44 : 36);
    expect(caixa.height).toBeGreaterThanOrEqual(page.viewportSize().width < 900 ? 44 : 36);
  });

  test('a posição negativa persiste ao recarregar e move o ambiente na planta', async ({page}) => {
    const antes = await page.locator('#floor-plan-2d svg').innerHTML();
    await digitar(page, '-1,5');
    await expect.poll(() => page.locator('#floor-plan-2d svg').innerHTML()).not.toBe(antes);
    await page.reload();
    await area(page, 'Pavimento').click();
    await expect(campo(page)).toHaveValue('-1,5');
  });
});
