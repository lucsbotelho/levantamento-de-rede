import {test, expect, area, importDemo} from './helpers.js';
import fs from 'node:fs';

test('Exportar vista 3D: baixa um HTML autônomo que abre, gira e mostra a cobertura', async ({page}, info) => {
  await importDemo(page, 'Rede-Demo-Corredor.json');
  await area(page, 'Pavimento').click();
  const download = page.waitForEvent('download');
  await page.locator('#scene3d-export').click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^Rede-3d-\d{4}-\d{2}-\d{2}\.html$/);
  const caminho = info.outputPath('vista3d.html');
  await file.saveAs(caminho);
  expect(fs.readFileSync(caminho, 'utf8')).not.toMatch(/https?:\/\/(?!www\.w3\.org)/);

  const aberta = await page.context().newPage();
  const erros = [];
  aberta.on('pageerror', e => erros.push(String(e)));
  aberta.on('console', m => m.type() === 'error' && erros.push(m.text()));
  await aberta.goto('file://' + caminho);
  const antes = await aberta.locator('#stage').innerHTML();
  expect(antes).toContain('<polygon');
  await aberta.locator('#stage').focus();
  await aberta.keyboard.press('ArrowRight');
  expect(await aberta.locator('#stage').innerHTML()).not.toBe(antes);
  await aberta.locator('[data-layer=heat]').uncheck();
  expect(await aberta.locator('#stage').innerHTML()).not.toContain('clip-path');
  await expect(aberta.getByRole('table')).toBeVisible();
  expect(erros).toEqual([]);
});
