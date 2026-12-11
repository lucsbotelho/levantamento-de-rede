import {test, expect, area, acaoProjeto, medirTudo, escolherAmbiente} from './helpers.js';
import fs from 'node:fs';

// Homologação, bloco B: um levantamento fictício do zero, na ordem em que um técnico trabalha:
// medir ambientes (formatos de entrada variados), montar o corredor, cadastrar um AP, testar o sinal no corredor e
// dimensionar a capacidade conferindo um cálculo à mão. Termina exportando e reabrindo o projeto.
test.beforeEach(({}, testInfo) => test.skip(testInfo.project.name !== 'desktop-1440', 'o fluxo completo roda uma vez; os viewports estão na matriz'));

const exportar = async page => {
  const [download] = await Promise.all([page.waitForEvent('download'), (await acaoProjeto(page, 'Exportar JSON')).click()]);
  return JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
};
const digitar = async (page, id, texto) => { const campo = page.locator('#' + id); await campo.click(); await campo.press('Control+A'); await campo.press('Delete'); await page.keyboard.type(texto); };
const metros = (sala, chave) => sala.measurements[chave].metres;

async function novoAmbiente(page, nome) {
  await page.locator('#add').click();
  await page.locator('#room-name').fill(nome);
  await page.getByRole('button', {name: 'Criar ambiente'}).click();
}

test('levantamento hospitalar fictício: do projeto vazio ao arquivo exportado', async ({page}) => {
  // ── B.1 Medir: formatos de entrada variados (vírgula, ponto, centímetros, unidade escrita) ─────────────────────
  await page.getByLabel('Nome do primeiro ambiente').fill('Quarto 01');
  await page.getByRole('button', {name: 'Iniciar medições'}).click();
  await medirTudo(page, ['4,2', '480 cm', '4.2', '4,8 m', '6,378', '0,5', '1,1', '2,7', '2,1']);
  await expect(page.getByRole('dialog')).toContainText('9 de 9 salvas');
  await page.getByRole('button', {name: 'Pausar'}).click();

  for (const nome of ['Quarto 02', 'Posto de enfermagem']) {
    await novoAmbiente(page, nome);
    await page.locator('#home-action').click();
    await medirTudo(page, nome === 'Quarto 02' ? ['4,2', '4,8', '4,2', '4,8', '6,378', '0,5', '1,1', '2,7', '2,1'] : ['5,2', '4', '5,2', '4', '6,56', '0,8', '1,4', '3', '2,1']);
    await page.getByRole('button', {name: 'Pausar'}).click();
  }

  const medido = await exportar(page);
  expect(medido.rooms.map(r => r.name)).toEqual(['Quarto 01', 'Quarto 02', 'Posto de enfermagem']);
  expect(metros(medido.rooms[0], 'ab')).toBeCloseTo(4.2, 9);
  expect(metros(medido.rooms[0], 'bc'), '480 cm vira 4,8 m').toBeCloseTo(4.8, 9);
  expect(metros(medido.rooms[0], 'cd'), 'ponto decimal').toBeCloseTo(4.2, 9);
  expect(metros(medido.rooms[0], 'da'), '"4,8 m"').toBeCloseTo(4.8, 9);

  // ── B.2 Pavimento: corredor, encaixe e posição das portas ─────────────────────────────────────────────────────
  await area(page, 'Pavimento').click();
  // a área Pavimento já oferece o primeiro corredor
  await page.locator('#corridor-name').fill('Corredor A'); await page.locator('#corridor-name').blur();
  await digitar(page, 'corridor-width', '2,4');
  await digitar(page, 'corridor-height', '2,8');
  for (let i = 0; i < 3; i++) await page.locator('#corridor-add').click();
  const posicoes = page.getByLabel('Posição da porta (m desde o início do corredor)');
  await expect(posicoes).toHaveCount(3);
  await posicoes.nth(0).fill('1,05'); await posicoes.nth(0).blur();
  await posicoes.nth(1).fill('5,4'); await posicoes.nth(1).blur();
  await posicoes.nth(2).fill('-0,6'); await posicoes.nth(2).blur(); // coordenada negativa
  await expect(page.locator('#floor-model .v3-stage')).toBeVisible();
  await expect(page.locator('#floor-state')).toHaveText(/Completo|A revisar/);

  const todos = (await exportar(page)).corridors;
  expect(todos).toHaveLength(1);
  const corredor = todos[0];
  expect(corredor.name).toBe('Corredor A');
  expect(corredor.width).toBeCloseTo(2.4, 9);
  expect(corredor.height).toBeCloseTo(2.8, 9);
  expect(corredor.rooms.map(r => r.at).sort((a, b) => a - b)).toEqual([-0.6, 1.05, 5.4]);
  expect(new Set(corredor.rooms.map(r => r.room)).size, 'cada ambiente uma só vez').toBe(3);

  // ── B.4 Wi-Fi: cadastrar AP e conferir o que fica salvo ────────────────────────────────────────────────────────
  await area(page, 'Wi-Fi').click();
  await escolherAmbiente(page, 'Quarto 01');
  await page.locator('#ap-map svg polygon:visible').first().click();
  await expect(page.locator('#ap-pos')).not.toHaveText('');
  await page.locator('#ap-name').fill('AP-HOM-01 · Quarto 01');
  await digitar(page, 'ap-target', '-67');
  await digitar(page, 'ap-loss', '22,5');
  await digitar(page, 'ap-frequency', '5,18');
  await digitar(page, 'ap-eirp', '17');
  await page.locator('#ap-save').click();
  await expect(page.locator('#ap-remove')).toBeEnabled();
  const comAp = await exportar(page);
  const ap = comAp.rooms[0].ap;
  expect(ap).toMatchObject({name: 'AP-HOM-01 · Quarto 01', frequency: 5.18, eirp: 17, target: -67, loss: 22.5});
  expect(ap.x).toBeGreaterThanOrEqual(0); expect(ap.x).toBeLessThanOrEqual(1);

  // ── B.5 Capacidade: três grupos e conferência manual do cálculo ───────────────────────────────────────────────
  await area(page, 'Capacidade').click();
  const grupos = [['Computadores administrativos', '18', '60', '1,5', '3'], ['Dispositivos assistenciais', '44', '90', '0', '0,25'], ['Celulares da equipe', '25', '50', '0,8', '0,4']];
  for (const [nome, qtd, pico, net, intra] of grupos) {
    await page.locator('#capacity-name').fill(nome);
    await digitar(page, 'capacity-count', qtd);
    await digitar(page, 'capacity-peak', pico);
    await digitar(page, 'capacity-internet', net);
    await digitar(page, 'capacity-intranet', intra);
    await page.locator('#capacity-form').getByRole('button', {name: /Adicionar|Salvar/}).click();
  }
  await digitar(page, 'capacity-margin', '30');
  // À mão: ativos = ceil(18×0,60)=11, ceil(44×0,90)=40, ceil(25×0,50)=13 → 64 de 87 dispositivos.
  // Internet = 11×1,5 + 40×0 + 13×0,8 = 16,5 + 0 + 10,4 = 26,9 Mb/s; intranet = 11×3 + 40×0,25 + 13×0,4 = 33 + 10 + 5,2 = 48,2 Mb/s.
  // Reserva de 30 % sobre a internet: 26,9 × 0,30 = 8,07; total = 34,97 Mb/s.
  const resultados = page.locator('#capacity-results');
  await expect(resultados).toContainText('34,97 Mb/s');
  await expect(resultados).toContainText('26,9 Mb/s');
  await expect(resultados).toContainText('48,2 Mb/s');
  await expect(resultados).toContainText('64');
  await expect(resultados).toContainText('87 cadastrados');
  // ordem visual: maior demanda de internet primeiro (computadores 16,5; celulares 10,4; assistenciais 0)
  const ordem = await resultados.locator('.cp-group:not(.cp-group--head)').allInnerTexts();
  expect(ordem.map(t => t.split('\n')[0])).toEqual(['Computadores administrativos', 'Celulares da equipe', 'Dispositivos assistenciais']);

  // ── persistência e portabilidade ──────────────────────────────────────────────────────────────────────────────
  const final = await exportar(page);
  expect(final.capacity.map(g => g.name)).toEqual(grupos.map(g => g[0]));
  await page.reload();
  const reaberto = await exportar(page);
  expect(reaberto.rooms.map(r => r.name)).toEqual(final.rooms.map(r => r.name));
  expect(reaberto.rooms[0].ap).toEqual(final.rooms[0].ap);
  expect(reaberto.corridors).toEqual(final.corridors);
  expect(reaberto.capacity).toEqual(final.capacity);
});

test('estimativas Wi-Fi aparecem identificadas como estimativas, nunca como medição', async ({page}) => {
  const HOSPITAL = fs.readFileSync('docs/demos/Rede-Demo-Hospital-Completo.json');
  const escolha = page.waitForEvent('filechooser');
  await (await acaoProjeto(page, 'Importar projeto')).click();
  (await escolha).setFiles({name: 'h.json', mimeType: 'application/json', buffer: HOSPITAL});
  await expect(page.locator('#status')).toContainText('importado');
  await area(page, 'Wi-Fi').click();
  await expect(page.locator('.wf-sheet-f')).toContainText('Sinal estimado');
  await expect(page.locator('#wf-waves-note')).toContainText('não simulam a propagação');
  await area(page, 'Pavimento').click();
  await expect(page.locator('[data-v3-layer="coverage"]').locator('xpath=..')).toContainText('Cobertura Wi-Fi (estimativa)');
  await page.locator('summary', {hasText: 'Teste de sinal Wi-Fi'}).click();
  await expect(page.locator('#link-result')).toContainText(/Marque um ponto|Salve um AP/);
});
