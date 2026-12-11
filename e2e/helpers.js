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
// WebKit (motor do Safari) registra como erro a chave `interactive-widget` do meta viewport, que ele ignora. É um aviso do motor, não um defeito do aplicativo.
const AVISO_WEBKIT_VIEWPORT = /^Viewport argument key "interactive-widget" not recognized and ignored\.$/;
export const test = base.extend({
  // 'svg' força a contingência SVG da vista 3D (`?renderer=svg`); sem valor, vale o WebGL 2 com contingência automática.
  renderer: [undefined, {option: true}],
  page: async ({page, renderer}, use) => {
    const problems = [];
    page.on('pageerror', error => problems.push('pageerror: ' + error.message));
    page.on('console', message => { if (message.type() === 'error' && !AVISO_WEBKIT_VIEWPORT.test(message.text())) problems.push('console.error: ' + message.text()); });
    page.on('request', request => { if (!request.url().startsWith('file:') && !request.url().startsWith('data:') && !request.url().startsWith('blob:')) problems.push('requisição externa: ' + request.url()); });
    await page.goto(pathToFileURL(DIST).href + (renderer ? '?renderer=' + renderer : ''));
    await use(page);
    expect(problems, 'erros do navegador durante o teste').toEqual([]);
  },
});
export {expect};

export const area = (page, name) => page.getByRole('navigation', {name: 'Área de trabalho'}).getByRole('button', {name: new RegExp('^' + name)});

/** Botão das ações do projeto (Importar projeto, Exportar JSON, Novo projeto). Abaixo de 1280 px ficam atrás do acionador "Projeto": abre-o se for preciso. */
export async function acaoProjeto(page, nome) {
  const botao = page.getByRole('button', {name: nome});
  if (!(await botao.isVisible())) await page.getByRole('button', {name: 'Projeto', exact: true}).click();
  return botao;
}

/** Importa um demos/*.json pelo botão "Importar projeto". */
export async function importDemo(page, name) {
  const chooser = page.waitForEvent('filechooser');
  await (await acaoProjeto(page, 'Importar projeto')).click();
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
