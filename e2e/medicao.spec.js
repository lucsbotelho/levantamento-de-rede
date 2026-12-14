import {test, expect, medirTudo, acaoProjeto} from './helpers.js';
import fs from 'node:fs';

test('medição guiada de um ambiente novo e exportação do JSON (RNF-04)', async ({page}) => {
  await page.getByLabel('Nome do primeiro ambiente').fill('Sala E2E');
  await page.getByRole('button', {name: 'Iniciar medições'}).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText('Etapa 1 de 7')).toBeVisible();

  await medirTudo(page);
  await expect(dialog.getByRole('heading', {name: 'Revisão'})).toBeVisible();
  await expect(dialog.getByRole('button', {name: 'Parede A → B — 4 m'})).toBeVisible();
  await dialog.getByRole('button', {name: 'Concluir por agora'}).click();
  await expect(dialog).toBeHidden();

  const download = page.waitForEvent('download');
  await (await acaoProjeto(page, 'Exportar JSON')).click();
  const file = await (await download).path();
  const project = JSON.parse(fs.readFileSync(file, 'utf8'));
  expect(project.version).toBe(1);
  expect(project.rooms).toHaveLength(1);
  const room = project.rooms[0];
  expect(room.name).toBe('Sala E2E');
  const m = room.measurements;
  expect(Object.keys(m).sort()).toEqual(['ab', 'bc', 'cd', 'da', 'door', 'doorHeight', 'height', 'offset']);
  const esperado = {ab: 4, bc: 3, cd: 4, da: 3, offset: 0.5, door: 0.9, height: 2.7, doorHeight: 2.1};
  // A diagonal (5 m) é calculada pelas paredes opostas iguais: não é medida nem entra no arquivo.
  expect(m.ac).toBeUndefined();
  for (const [chave, metros] of Object.entries(esperado)) expect(m[chave].metres, chave).toBeCloseTo(metros, 5);
});
