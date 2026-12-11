import {test, expect, area, acaoProjeto} from './helpers.js';
import fs from 'node:fs';
import path from 'node:path';

// Homologação, bloco D.1: matriz versionada de 3 estados de projeto × 5 viewports × 4 ferramentas = 60 combinações.
// Cada combinação confere: sem erro de console nem requisição externa (as guardas do helper), sem rolagem horizontal da página
// e, em celular e tablet, sem controle visível com alvo de toque abaixo de 44 px.
const VIEWPORTS = [[1440, 900], [1280, 720], [768, 1024], [375, 812], [375, 480]];
const FERRAMENTAS = ['Medir', 'Pavimento', 'Wi-Fi', 'Capacidade'];
const PROJETOS = [
  ['vazio', null],
  ['completo', path.join('docs', 'demos', 'Rede-Demo-Hospital-Completo.json')],
  ['com pendências', path.join('demos', 'Rede-Demo-Corredor.json')],
];

test.beforeEach(({}, testInfo) => test.skip(testInfo.project.name !== 'desktop-1440', 'a matriz define os próprios viewports; roda uma vez'));

for (const [projeto, arquivo] of PROJETOS) {
  for (const [w, h] of VIEWPORTS) {
    for (const ferramenta of FERRAMENTAS) {
      test(`${projeto} · ${w}×${h} · ${ferramenta}`, async ({page}) => {
        await page.setViewportSize({width: w, height: h});
        if (arquivo) {
          const escolha = page.waitForEvent('filechooser');
          await (await acaoProjeto(page, 'Importar projeto')).click();
          (await escolha).setFiles({name: 'p.json', mimeType: 'application/json', buffer: fs.readFileSync(arquivo)});
          await expect(page.locator('#status')).toContainText('importado');
        }
        await area(page, ferramenta).click();
        await page.waitForTimeout(450); // assenta layout e vista 3D
        const medida = await page.evaluate(() => {
          const de = document.documentElement;
          const pequenos = [...document.querySelectorAll('button, a[href], input:not([type=hidden]), select, textarea, summary, [role=tab]')].filter(e => {
            const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
            return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && r.bottom > 0 && r.top < innerHeight &&
              (r.height < 43.5 || r.width < 43.5) && !['checkbox', 'radio', 'range'].includes(e.type) && !e.closest('.v3-label') && !e.closest('.ds-sr-only');
          }).map(e => (e.id || e.textContent.trim().slice(0, 18) || e.tagName) + ' ' + Math.round(e.getBoundingClientRect().width) + '×' + Math.round(e.getBoundingClientRect().height));
          return {rolagemHorizontal: de.scrollWidth - de.clientWidth, pequenos};
        });
        expect(medida.rolagemHorizontal, 'rolagem horizontal da página').toBeLessThanOrEqual(0);
        if (w <= 768) expect(medida.pequenos, 'alvos de toque < 44 px').toEqual([]);
      });
    }
  }
}
