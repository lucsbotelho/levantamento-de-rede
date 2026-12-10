import {test, expect, area, acaoProjeto} from './helpers.js';
import fs from 'node:fs';
import path from 'node:path';

// Cotas derivadas da geometria do corredor: encadeada (entre portas, longitudinal) e intervalos entre ambientes.
const HOSPITAL = fs.readFileSync(path.join(process.cwd(), 'docs', 'demos', 'Rede-Demo-Hospital-Completo.json'));

test.beforeEach(async ({page}) => {
  const chooser = page.waitForEvent('filechooser');
  await (await acaoProjeto(page, 'Importar projeto')).click();
  await (await chooser).setFiles({name: 'h.json', mimeType: 'application/json', buffer: HOSPITAL});
  await expect(page.getByRole('status').filter({hasText: /importado|Nada novo/}).first()).toBeVisible();
  await area(page, 'Pavimento').click();
  await expect(page.locator('#floor-plan-2d svg')).toBeVisible();
});

test('opcional: ligada, mostra a distância longitudinal entre portas; desligada, não polui a planta', async ({page}) => {
  const rotulos = page.locator('#floor-plan-2d svg text[data-label="entre-portas"]');
  await expect(rotulos).toHaveCount(0);
  expect(await page.locator('#fl-between-note').evaluate(e => e.hidden)).toBe(true);
  await page.getByLabel('Cotas entre ambientes').check();
  expect(await page.locator('#fl-between-note').evaluate(e => e.hidden)).toBe(false); // no celular o rodapé fica recolhido; o texto segue ligado ao campo por aria-describedby
  await expect(page.locator('#fl-between-note')).toContainText('não é o percurso');
  const textos = await rotulos.allTextContents();
  expect(textos.map(t => t.replace(/\s/g, ' '))).toContain('4,35 m'); // 7,50 − 3,15, lado de baixo
  await page.getByLabel('Cotas entre ambientes').uncheck();
  await expect(rotulos).toHaveCount(0);
});

test('propriedades do ambiente: entre portas e intervalo não caracterizado, sem confundir com ligação medida', async ({page}) => {
  await page.locator('#floor-plan-2d svg [data-n]').filter({hasText: 'Quarto 105'}).first().click();
  const props = page.locator('#floor-selected, #fl-props, .fl-props').first();
  const texto = await page.locator('body').innerText();
  expect(texto).toMatch(/Entre portas \(longitudinal\)\s*4,35 m desde a porta de Quarto 104/);
  expect(texto).toMatch(/Intervalo até o anterior\s*0,\d\d m \(espaço não caracterizado\)/);
  expect(texto).not.toMatch(/percurso de 4,35/);
  void props;
});

test('ligar as cotas não altera as posições das portas', async ({page}) => {
  await page.getByLabel('Cotas entre ambientes').check();
  const campo = page.getByLabel(/Posição da porta/).first();
  const valor = await campo.inputValue();
  await page.getByLabel('Cotas entre ambientes').uncheck();
  expect(await campo.inputValue()).toBe(valor);
});
