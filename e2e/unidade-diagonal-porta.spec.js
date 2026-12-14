import {test, expect, area, medirTudo} from './helpers.js';
import fs from 'node:fs';

// Unidade das medidas (Metros/Centímetros), diagonal calculada e distância até a porta opcional.

async function iniciar(page, nome) {
  await page.getByLabel('Nome do primeiro ambiente').fill(nome);
  await page.getByRole('button', {name: 'Iniciar medições'}).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('Etapa 1 de 7')).toBeVisible();
  return dialog;
}

async function exportar(page) {
  const botao = page.getByRole('button', {name: 'Exportar JSON'});
  if (!(await botao.isVisible())) await page.getByRole('button', {name: 'Projeto', exact: true}).click();
  const download = page.waitForEvent('download');
  await botao.click();
  return JSON.parse(fs.readFileSync(await (await download).path(), 'utf8'));
}

test('em Centímetros, 414 salva 4,14 m; a escolha fica salva e os dois seletores concordam', async ({page}) => {
  const dialog = await iniciar(page, 'Sala Cm');
  const seletor = dialog.locator('#wizard').getByLabel('Unidade das medidas');
  await expect(seletor).toHaveValue('m');
  await seletor.selectOption('cm');
  const campo = dialog.getByLabel('Medida em centímetros');
  await expect(campo).toBeVisible();
  await campo.fill('414');
  await expect(dialog.getByRole('status').filter({hasText: 'Lido como 4,14 m (414 cm).'})).toBeVisible();
  // Quem escreve a unidade vale o que escreveu.
  await campo.fill('3,25 m');
  await expect(dialog.getByRole('status').filter({hasText: 'Lido como 3,25 m (325 cm).'})).toBeVisible();
  await campo.fill('414');

  // Trocar de unidade com o rascunho aberto não apaga o que foi digitado.
  await seletor.selectOption('m');
  await expect(dialog.getByLabel('Medida em metros')).toHaveValue('414');
  await expect(dialog.locator('#wizard').getByLabel('Unidade das medidas')).toBeFocused();
  await dialog.locator('#wizard').getByLabel('Unidade das medidas').selectOption('cm');
  await expect(dialog.getByLabel('Medida em centímetros')).toHaveValue('414');
  await dialog.getByLabel('Medida em centímetros').press('Enter');
  await expect(dialog.getByText('Etapa 2 de 7')).toBeVisible();

  await dialog.getByRole('button', {name: 'Pausar'}).click();
  const projeto = await exportar(page);
  expect(projeto.rooms[0].measurements.ab.metres).toBe(4.14);

  await page.reload();
  await page.getByRole('button', {name: 'Retomar medição guiada'}).click();
  await expect(page.locator('#wizard').getByLabel('Unidade das medidas')).toHaveValue('cm');
  await page.getByRole('dialog').getByRole('button', {name: 'Pausar'}).click();
  const global = page.locator('#project-actions').getByLabel('Unidade das medidas');
  if (!(await global.isVisible())) await page.getByRole('button', {name: 'Projeto', exact: true}).click();
  await expect(global).toHaveValue('cm');
});

test('paredes opostas iguais: a diagonal é calculada e o passo é pulado', async ({page}) => {
  const dialog = await iniciar(page, 'Sala Retângulo');
  await medirTudo(page, ['4', '3', '4', '3']);
  await expect(dialog.getByRole('heading', {name: /Distância do canto A até a porta/})).toBeVisible();
  await expect(dialog.getByText('Medida opcional')).toBeVisible();
  // Voltar não para na diagonal: vai à parede D → A.
  await dialog.getByRole('button', {name: 'Voltar'}).click();
  await expect(dialog.getByRole('heading', {name: 'Parede D → A'})).toBeVisible();
  await dialog.getByRole('button', {name: 'Revisar'}).click();
  await expect(dialog.getByRole('button', {name: /^Diagonal A → C \(opcional\) — Calculada: 5,00 m$/})).toBeVisible();
});

test('pular a distância até a porta deixa a porta no meio e o ambiente completo', async ({page}) => {
  const dialog = await iniciar(page, 'Sala Porta Meio');
  await medirTudo(page, ['4', '3', '4', '3']);
  // Sob o campo no desktop; no celular a mesma ideia já está no enunciado da etapa (a tela é curta).
  await expect(dialog.getByText(/o app desenha a porta no meio da parede/).locator('visible=true').first()).toBeVisible();
  await expect(dialog.getByRole('button', {name: 'Deixar pendente'})).toHaveCount(0);
  await dialog.getByRole('button', {name: 'Pular (opcional)'}).click();
  await medirTudo(page, ['1', '2,7', '2,1']);
  await expect(dialog.getByRole('heading', {name: 'Revisão'})).toBeVisible();
  await expect(dialog.getByRole('button', {name: /Distância do canto A até a porta \(opcional\) — Opcional · porta no meio da parede/})).toBeVisible();
  await expect(dialog.getByText('7 salvas', {exact: true})).toBeVisible();
  await dialog.getByRole('button', {name: 'Concluir por agora'}).click();

  await expect(page.getByRole('region', {name: 'Início'})).toContainText('7 de 7 cotas registradas · 1 de 1 ambientes completos');
  await expect(page.locator('#drawing')).toContainText('(no meio, presumida)');
  const projeto = await exportar(page);
  expect(projeto.rooms[0].measurements.offset).toBeUndefined();
});

test('paredes opostas diferentes (ambiente irregular): a diagonal é pedida', async ({page}) => {
  const dialog = await iniciar(page, 'Sala Irregular');
  await medirTudo(page, ['4', '3', '4', '3,5']);
  await expect(dialog.getByRole('heading', {name: 'Diagonal A → C'})).toBeVisible();
  await expect(dialog.getByText('Etapa 5 de 8')).toBeVisible();
  await expect(dialog.getByText('As paredes opostas são diferentes: meça a diagonal para definir a forma do ambiente.')).toBeVisible();
  await expect(dialog.getByRole('button', {name: 'Deixar pendente'})).toBeVisible();
});
