import {test as base, expect} from '@playwright/test';
import {pathToFileURL} from 'node:url';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DIST = path.join(root, 'dist', 'index.html');
export const demo = name => path.join(root, 'demos', name);
export const readDemo = name => JSON.parse(fs.readFileSync(demo(name), 'utf8'));

/**
 * `page` com guardas: qualquer erro de script não tratado, `console.error` ou requisição fora de file:// derruba o teste.
 * O defeito do RF-13 era desse tipo (erro de integração que só aparece no navegador).
 */
export const test = base.extend({
  page: async ({page}, use) => {
    const problems = [];
    page.on('pageerror', error => problems.push('pageerror: ' + error.message));
    page.on('console', message => { if (message.type() === 'error') problems.push('console.error: ' + message.text()); });
    page.on('request', request => { if (!request.url().startsWith('file:') && !request.url().startsWith('data:') && !request.url().startsWith('blob:')) problems.push('requisição externa: ' + request.url()); });
    await page.goto(pathToFileURL(DIST).href);
    await use(page);
    expect(problems, 'erros do navegador durante o teste').toEqual([]);
  },
});
export {expect};

export const area = (page, name) => page.getByRole('navigation', {name: 'Área de trabalho'}).getByRole('button', {name: new RegExp('^' + name)});

/** Importa um demos/*.json pelo botão "Importar projeto". */
export async function importDemo(page, name) {
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', {name: 'Importar projeto'}).click();
  (await chooser).setFiles(demo(name));
  await expect(page.getByRole('status').filter({hasText: /importado|Nada novo/}).first()).toBeVisible();
}

/** Mede um ambiente de 4 x 3 m na janela de medição guiada, até a revisão. */
export const MEDIDAS = ['4', '3', '4', '3', '5', '0,5', '0,9', '2,7', '2,1'];
export async function medirTudo(page, valores = MEDIDAS) {
  for (const valor of valores) {
    await page.getByLabel('Medida em metros').fill(valor);
    await page.getByRole('button', {name: 'Salvar e avançar'}).click();
  }
}

/** Escolhe o ambiente ativo na barra "Ambiente ativo". */
export const escolherAmbiente = (page, nome) =>
  page.getByRole('region', {name: 'Ambiente ativo'}).getByRole('combobox').selectOption({label: nome});
