import {test, expect, area, escolherAmbiente} from './helpers.js';
import fs from 'node:fs';
import path from 'node:path';

// Vista 3D do Pavimento (Etapa 06): WebGL 2, câmera, seleção sincronizada, camadas, ondas, contingência SVG e descarte de recursos.
// Projeto fictício: docs/demos/Rede-Demo-Hospital-Completo.json (Corredor A: Quartos 101 a 106, três APs configurados por lado).
const HOSPITAL = fs.readFileSync(path.join(process.cwd(), 'docs', 'demos', 'Rede-Demo-Hospital-Completo.json'));

async function abrir(page) {
  const importar = page.getByRole('button', {name: 'Importar projeto'});
  if (!(await importar.first().isVisible().catch(() => false))) { await page.getByRole('button', {name: /^Projeto/}).first().click(); }
  const [escolha] = await Promise.all([page.waitForEvent('filechooser'), importar.first().click()]);
  await escolha.setFiles({name: 'hospital.json', mimeType: 'application/json', buffer: HOSPITAL});
  await expect(page.getByRole('status').filter({hasText: /importado|Nada novo/}).first()).toBeVisible();
  await area(page, 'Pavimento').click();
  await expect(page.locator('#floor-model .v3-stage')).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.querySelector('#floor-model').view3d?.inspect().viewport.w ?? 0)).toBeGreaterThan(100);
}
const host = page => page.locator('#floor-model');
const cam = page => page.evaluate(() => { const {azimuth, elevation, scale, fitScale, target, auto, preset} = document.querySelector('#floor-model').view3d.camera; return {azimuth, elevation, zoom: scale / fitScale, target, auto, preset}; });
// Ponto vazio da vista (canto superior esquerdo): longe dos rótulos, para os arrastes não começarem sobre um botão.
const centro = async page => { await host(page).scrollIntoViewIfNeeded(); const b = await host(page).boundingBox(); return [b.x + 24, b.y + 24]; };

test.describe('WebGL 2 (padrão)', () => {
  test.beforeEach(async ({page}) => { await abrir(page); });

  test('usa Three.js, desenha o quadro e a projeção do WebGL coincide com a câmera pura em todas as vistas', async ({page}) => {
    await expect(host(page)).toHaveAttribute('data-renderer', 'three');
    const quadro = await host(page).locator('.v3-canvas').screenshot();
    expect(quadro.length, 'o canvas não está vazio').toBeGreaterThan(4000);
    for (const vista of ['iso', 'top', 'front', 'side']) {
      await page.evaluate(v => document.querySelector('#floor-model').view3d.preset(v), vista);
      const erro = await page.evaluate(() => {
        const v = document.querySelector('#floor-model').view3d, r = v.renderer(), m = v.model();
        v.redraw();
        const pontos = [[0, 0, 0], [m.bounds.max[0], m.bounds.max[1], 0], [m.bounds.max[0] / 2, 1, m.bounds.max[2]], [3, -2, 1.5]];
        const view = v.inspect().viewport;
        return Math.max(...pontos.map(p => { const a = v.project(p), b = r.projectPoint(p, view); return Math.hypot(a[0] - b[0], a[1] - b[1]); }));
      });
      expect(erro, 'diferença em px entre a câmera pura e o Three na vista ' + vista).toBeLessThan(1);
    }
    expect((await page.evaluate(() => document.querySelector('#floor-model').view3d.inspect().stats.calls))).toBeGreaterThan(3);
  });

  test('geometria medida: alturas do corredor e dos ambientes saem proporcionais na vista frontal', async ({page}) => {
    const r = await page.evaluate(() => {
      const v = document.querySelector('#floor-model').view3d, m = v.model(), renderer = v.renderer(), view = v.inspect().viewport;
      v.preset('front'); v.redraw();
      const extensao = (x, y, h) => Math.abs(renderer.projectPoint([x, y, h], view)[1] - renderer.projectPoint([x, y, 0], view)[1]);
      const sala = m.rooms[0], p = sala.floor[0];
      return {sala: extensao(p[0], p[1], sala.height), hall: extensao(m.hall.left, 0, m.hall.height), alturaSala: sala.height, alturaHall: m.hall.height, porta: extensao(sala.door.start[0], sala.door.start[1], sala.door.top), portaH: sala.door.top};
    });
    expect(r.hall / r.sala).toBeCloseTo(r.alturaHall / r.alturaSala, 2);
    expect(r.porta / r.sala).toBeCloseTo(r.portaH / r.alturaSala, 2);
  });

  test('órbita por arraste, deslocamento com Shift, zoom pela roda e restauração', async ({page}) => {
    const [cx, cy] = await centro(page);
    const antes = await cam(page);
    await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx + 80, cy - 50, {steps: 6}); await page.mouse.up();
    const girou = await cam(page);
    expect(girou.azimuth).not.toBeCloseTo(antes.azimuth, 0);
    expect(girou.elevation).not.toBeCloseTo(antes.elevation, 0);
    expect(girou.preset).toBeNull();
    await page.keyboard.down('Shift'); await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx + 60, cy + 30, {steps: 4}); await page.mouse.up(); await page.keyboard.up('Shift');
    const moveu = await cam(page);
    expect(moveu.target).not.toEqual(girou.target); expect(moveu.auto).toBe(false);
    await page.mouse.move(cx, cy); await page.mouse.wheel(0, -400);
    expect((await cam(page)).zoom).toBeGreaterThan(1.2);
    await page.locator('#v3-fit').click();
    const reenquadrou = await cam(page);
    expect(reenquadrou.zoom).toBeCloseTo(1, 5); expect(reenquadrou.auto).toBe(true);
  });

  test('vistas predefinidas, teclado e controles deslizantes dão os mesmos resultados', async ({page}) => {
    for (const [nome, azimuth, elevacao] of [['top', 0, 90], ['front', 0, 0], ['side', 90, 0]]) {
      await page.locator(`[data-v3-preset="${nome}"]`).click();
      const c = await cam(page);
      expect([c.azimuth, c.elevation, c.preset]).toEqual([azimuth, elevacao, nome]);
      await expect(page.locator(`[data-v3-preset="${nome}"]`)).toHaveAttribute('aria-pressed', 'true');
    }
    await host(page).focus();
    await page.keyboard.press('1');
    expect((await cam(page)).preset).toBe('iso');
    const a0 = (await cam(page)).azimuth;
    await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight');
    expect((await cam(page)).azimuth).toBeCloseTo(a0 + 10, 5);
    const z0 = (await cam(page)).zoom;
    await page.keyboard.press('+'); expect((await cam(page)).zoom).toBeGreaterThan(z0);
    await page.keyboard.press('0'); expect((await cam(page)).zoom).toBeCloseTo(1, 5);
    // controles deslizantes (alternativa sem gestos): inclinação 0 = de cima, 90 = de lado
    await page.locator('summary', {hasText: 'Camadas e ajustes'}).click();
    await page.locator('#floor-x').fill('90'); await page.locator('#floor-z').fill('90');
    const s = await cam(page);
    expect([s.elevation, s.azimuth]).toEqual([0, 90]);
  });

  test('pinça e dois dedos: aproximar e deslocar (eventos de ponteiro de toque)', async ({page}) => {
    const r = await page.evaluate(async () => {
      const el = document.querySelector('#floor-model'), v = el.view3d, b = el.getBoundingClientRect();
      const fire = (type, id, x, y) => el.dispatchEvent(new PointerEvent(type, {pointerId: id, pointerType: 'touch', clientX: b.left + x, clientY: b.top + y, button: 0, bubbles: true, cancelable: true, isPrimary: id === 1}));
      const cx = b.width / 2, cy = b.height / 2, antes = v.zoomLevel();
      fire('pointerdown', 1, cx - 30, cy); fire('pointerdown', 2, cx + 30, cy);
      for (let i = 1; i <= 6; i++) { fire('pointermove', 1, cx - 30 - i * 8, cy); fire('pointermove', 2, cx + 30 + i * 8, cy); }
      fire('pointerup', 1, cx - 78, cy); fire('pointerup', 2, cx + 78, cy);
      return {antes, depois: v.zoomLevel()};
    });
    expect(r.depois).toBeGreaterThan(r.antes * 1.5);
  });

  test('seleção sincronizada: rótulo 3D, planta 2D e painel; Esc limpa', async ({page}) => {
    await host(page).locator('.v3-label--room', {hasText: 'Quarto 102'}).click();
    await expect(page.locator('#floor-props')).toContainText('Quarto 102');
    await expect(page.locator('#floor-plan-2d [data-sel]')).toContainText('Quarto 102');
    await expect(host(page).locator('.v3-label.is-selected')).toHaveText('Quarto 102');
    // pela planta
    await page.locator('#floor-plan-2d [data-n]').filter({hasText: 'Quarto 105'}).first().dispatchEvent('pointerdown', {button: 0});
    await expect(host(page).locator('.v3-label.is-selected')).toHaveText('Quarto 105');
    // clicando no desenho 3D, sobre o piso de um ambiente (vista de cima)
    await page.locator('[data-v3-preset="top"]').click();
    await host(page).evaluate(el => el.scrollIntoView({block: 'center'})); // no celular a barra de áreas cobre a borda inferior
    const alvo = await page.evaluate(() => { const v = document.querySelector('#floor-model').view3d, m = v.model(), r = m.rooms[3], [x, y] = v.project([...r.centre, 0]); const b = document.querySelector('#floor-model').getBoundingClientRect(); return {x: b.left + x, y: b.top + y + 22, nome: r.name}; });
    await page.mouse.click(alvo.x, alvo.y);
    await expect(page.locator('#floor-props')).toContainText(alvo.nome);
    await host(page).focus(); await page.keyboard.press('Escape');
    await expect(host(page).locator('.v3-label.is-selected')).toHaveCount(0);
  });

  test('camadas e modos mudam só a apresentação; cotas vêm das medidas', async ({page}) => {
    await page.locator('summary', {hasText: 'Camadas e ajustes'}).click();
    const nomes = () => host(page).locator('.v3-label--room').count();
    expect(await nomes()).toBeGreaterThanOrEqual(1);
    await page.locator('[data-v3-layer="names"]').uncheck();
    await expect.poll(nomes).toBe(0);
    await page.locator('[data-v3-layer="names"]').check();
    await expect.poll(nomes).toBeGreaterThanOrEqual(1);
    await host(page).locator('.v3-label--room', {hasText: 'Quarto 101'}).click();
    await page.locator('input[name="v3-mode"][value="tech"]').check();
    await expect(page.locator('[data-v3-layer="dims"]')).toBeChecked();
    await expect(page.locator('[data-v3-layer="coverage"]')).not.toBeChecked();
    await expect.poll(() => host(page).locator('.v3-dim').count()).toBeGreaterThan(4);
    const cotas = await host(page).locator('.v3-dim').allTextContents();
    for (const texto of ['4,2 m', '4,8 m', '2,7 m', '2,1 m']) expect(cotas.join('|'), 'cota medida ' + texto).toContain(texto);
    expect(cotas.some(t => /largura 2,4 m/.test(t)) && cotas.some(t => /altura 2,8 m/.test(t)), 'corredor').toBe(true);
    await page.locator('input[name="v3-mode"][value="infra"]').check();
    await expect(host(page).locator('.v3-dim')).toHaveCount(0);
    await expect(page.locator('[data-v3-layer="coverage"]')).toBeChecked();
  });

  test('ondas: ligam e desligam, param fora de vista e com movimento reduzido', async ({page}) => {
    await page.locator('summary', {hasText: 'Camadas e ajustes'}).click();
    const estado = () => page.evaluate(() => { const i = document.querySelector('#floor-model').view3d.inspect(); return {waves: i.waves, loop: i.loop}; });
    await expect.poll(estado).toEqual({waves: true, loop: true});
    await page.locator('#v3-waves').uncheck();
    await expect.poll(estado).toEqual({waves: false, loop: false});
    await page.locator('#v3-waves').check();
    await host(page).scrollIntoViewIfNeeded(); // a animação só roda com a vista visível
    await expect.poll(estado).toEqual({waves: true, loop: true});
    await area(page, 'Wi-Fi').click();
    await expect.poll(async () => (await estado()).loop, {message: 'suspensa com a vista oculta'}).toBe(false);
    await area(page, 'Pavimento').click();
    await host(page).scrollIntoViewIfNeeded();
    await expect.poll(async () => (await estado()).loop).toBe(true);
    await page.emulateMedia({reducedMotion: 'reduce'});
    await expect.poll(estado).toEqual({waves: false, loop: false});
    await expect(page.locator('#v3-waves')).toBeDisabled();
  });

  test('ondas no mapa 2D do Wi-Fi: três anéis por AP, controle e movimento reduzido', async ({page}) => {
    await area(page, 'Wi-Fi').click();
    await escolherAmbiente(page, 'Quarto 102');
    const ondas = () => page.locator('#ap-map [data-wave]').count();
    await expect.poll(ondas).toBe(3);
    await page.locator('#wf-waves').uncheck();
    await expect.poll(ondas).toBe(0);
    await page.locator('#wf-waves').check();
    await expect.poll(ondas).toBe(3);
    // raios e valores em dBm preservados: as ondas não substituem os anéis estáticos
    expect(await page.locator('#ap-map circle:not([data-wave])').count()).toBeGreaterThanOrEqual(3);
    expect(await page.locator('#ap-map .wf-lab--num').count()).toBeGreaterThanOrEqual(1);
    await page.emulateMedia({reducedMotion: 'reduce'});
    await expect.poll(ondas).toBe(0);
    await expect(page.locator('#wf-waves')).toBeDisabled();
  });

  test('perda de contexto WebGL: cai para a vista SVG com aviso, sem perder dados', async ({page}) => {
    const antes = await page.locator('#floor-props').innerText();
    await page.evaluate(() => document.querySelector('#floor-model .v3-canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
    await expect(host(page)).toHaveAttribute('data-renderer', 'svg');
    await expect(page.locator('#v3-renderer')).toContainText('interrompida');
    await expect(host(page).locator('.v3-svg polygon[data-face]').first()).toBeVisible();
    await expect(host(page).locator('.v3-label--room').first()).toBeVisible();
    expect(await page.locator('#floor-props').innerText()).toBe(antes);
  });

  test('recursos WebGL são descartados quando o modelo muda e quando a vista é destruída', async ({page}) => {
    const r = await page.evaluate(() => {
      const v = document.querySelector('#floor-model').view3d, renderer = v.renderer();
      v.redraw();
      const cheio = renderer.stats().geometries;
      v.update({model: {rooms: [], floors: [], walls: [], barriers: [], marks: [], hall: null, bounds: null}});
      v.redraw();
      const vazio = renderer.stats().geometries;
      return {cheio, vazio};
    });
    expect(r.cheio).toBeGreaterThan(5);
    expect(r.vazio).toBe(0);
  });
});

test.describe('contingência SVG forçada (?renderer=svg)', () => {
  test.use({renderer: 'svg'});
  test('mesma câmera, mesmos rótulos, seleção e camadas', async ({page}) => {
    await abrir(page);
    await expect(host(page)).toHaveAttribute('data-renderer', 'svg');
    await expect(host(page).locator('.v3-svg polygon[data-face="wall"]').first()).toBeAttached();
    await page.locator('[data-v3-preset="top"]').click();
    expect((await cam(page)).elevation).toBe(90);
    await host(page).locator('.v3-label--room', {hasText: 'Quarto 103'}).click();
    await expect(page.locator('#floor-props')).toContainText('Quarto 103');
    await expect(host(page).locator('.v3-svg polygon[data-room]').first()).toBeAttached();
    await page.locator('summary', {hasText: 'Camadas e ajustes'}).click();
    await page.locator('[data-v3-layer="walls"]').uncheck();
    await expect.poll(() => host(page).locator('.v3-svg polygon[data-face="wall"]').count()).toBe(0);
    await page.locator('[data-v3-layer="walls"]').check();
    await expect.poll(() => host(page).locator('.v3-svg polygon[data-face="wall"]').count()).toBeGreaterThan(0);
    // ondas por SMIL dentro do recorte de cada piso
    await expect.poll(() => host(page).locator('.v3-svg [data-wave]').count()).toBeGreaterThanOrEqual(3);
  });
});

test.describe('área ampliada', () => {
  test('expandir ocupa a janela, mostra propriedades, prende o foco e fecha com Esc', async ({page}) => {
    await abrir(page);
    await host(page).locator('.v3-label--room', {hasText: 'Quarto 101'}).click();
    const antes = await host(page).boundingBox();
    await page.locator('#v3-expand').click();
    await expect(page.locator('#fl-3d')).toHaveClass(/is-expanded/);
    await expect(page.locator('#v3-expand')).toHaveAttribute('aria-expanded', 'true');
    await expect.poll(async () => (await host(page).boundingBox()).width).toBeGreaterThan(antes.width * 1.1);
    await expect.poll(async () => (await host(page).boundingBox()).height).toBeGreaterThan(antes.height);
    const depois = await host(page).boundingBox();
    const janela = page.viewportSize();
    expect(depois.width).toBeLessThanOrEqual(janela.width);
    await expect(page.locator('#v3-props')).toContainText('Quarto 101');
    await expect(page.locator('#v3-props')).toContainText('Altura do forro');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)).toBe(true);
    await host(page).focus();
    await expect(host(page).locator('.v3-label.is-selected'), 'há ambiente selecionado').toHaveCount(1);
    await page.keyboard.press('Escape'); // uma única pressão fecha, mesmo com ambiente selecionado
    await expect(page.locator('#fl-3d')).not.toHaveClass(/is-expanded/);
    await expect(page.locator('#v3-expand')).toBeFocused();
  });

  test('Esc fecha a vista ampliada com uma pressão também com o foco em um rótulo selecionado', async ({page}) => {
    await abrir(page);
    await page.locator('#v3-expand').click();
    const rotulo = host(page).locator('.v3-label--room', {hasText: 'Quarto 101'});
    await rotulo.click();
    await rotulo.focus();
    await page.keyboard.press('Escape');
    await expect(page.locator('#fl-3d')).not.toHaveClass(/is-expanded/);
  });
});

// Regressões da revisão do PR #24: teste de sinal no corredor, preservação do enlace e laço de animação.
test.describe('teste de sinal e animação (regressões)', () => {
  test.beforeEach(async ({page}) => { await abrir(page); await page.locator('summary', {hasText: 'Teste de sinal Wi-Fi'}).click(); });
  // Procura, no piso pedido, um ponto da grade que não esteja sob um rótulo (no toque a área dos rótulos é ampliada).
  const piso = (page, tipo) => page.evaluate(tipo => {
    const el = document.querySelector('#floor-model'), v = el.view3d, r = el.getBoundingClientRect();
    const f = v.model().floors.find(x => tipo === 'corredor' ? x.room === null : x.room === 0);
    const xs = f.points.map(p => p[0]), ys = f.points.map(p => p[1]);
    for (let i = 1; i < 20; i++) for (let j = 1; j < 6; j++) {
      const p = [Math.min(...xs) + (Math.max(...xs) - Math.min(...xs)) * i / 20, Math.min(...ys) + (Math.max(...ys) - Math.min(...ys)) * j / 6];
      const [x, y] = v.project([p[0], p[1], 0]);
      const alvo = document.elementFromPoint(r.left + x, r.top + y);
      if (x > 8 && y > 8 && x < r.width - 8 && y < r.height - 8 && alvo && !alvo.closest('button') && el.contains(alvo)) return [x, y];
    }
    return null;
  }, tipo);
  async function marcar(page, tipo) {
    await page.locator('#link-pick').click();
    await host(page).evaluate(el => el.scrollIntoView({block: 'center'})); // no celular a barra de áreas cobre a borda inferior
    const ponto = await piso(page, tipo), b = await host(page).boundingBox();
    expect(ponto, 'ponto livre de rótulos no piso ' + tipo).not.toBeNull();
    await page.mouse.click(b.x + ponto[0], b.y + ponto[1]);
  }

  test('o receptor do teste de sinal também pode ficar no piso do corredor', async ({page}) => {
    await marcar(page, 'corredor');
    await expect(page.locator('#link-result')).toContainText('dBm estimados');
    await expect(host(page).locator('.v3-trace')).toHaveCount(1);
  });

  test('selecionar outro ambiente preserva o traço do enlace', async ({page}) => {
    await marcar(page, 'ambiente');
    await expect(page.locator('#link-result')).toContainText('dBm estimados');
    await expect(host(page).locator('.v3-trace')).toHaveCount(1);
    await host(page).locator('.v3-label--room', {hasText: 'Quarto 105'}).click();
    await expect(host(page).locator('.v3-label.is-selected')).toHaveCount(1);
    await expect(host(page).locator('.v3-trace'), 'traço mantido ao selecionar').toHaveCount(1);
    await host(page).focus(); await page.keyboard.press('Escape');
    await expect(host(page).locator('.v3-label.is-selected')).toHaveCount(0);
    await expect(host(page).locator('.v3-trace'), 'traço mantido ao limpar a seleção').toHaveCount(1);
  });

  test('o laço de animação só roda com superfície de cobertura visível e é retomado ao restabelecer as condições', async ({page}) => {
    await page.locator('summary', {hasText: 'Camadas e ajustes'}).click();
    await host(page).evaluate(el => el.scrollIntoView({block: 'center'}));
    const laco = () => page.evaluate(() => document.querySelector('#floor-model').view3d.inspect().loop);
    await expect.poll(laco, {message: 'condição inicial'}).toBe(true);
    // camada de pisos desligada: a cobertura é pintada nos pisos, então não há o que animar
    await page.locator('[data-v3-layer="rooms"]').uncheck();
    await expect.poll(laco, {message: 'pisos desligados'}).toBe(false);
    await page.locator('[data-v3-layer="rooms"]').check();
    await expect.poll(laco, {message: 'pisos religados'}).toBe(true);
    // cobertura desligada
    await page.locator('[data-v3-layer="coverage"]').uncheck();
    await expect.poll(laco, {message: 'cobertura desligada'}).toBe(false);
    await page.locator('[data-v3-layer="coverage"]').check();
    await expect.poll(laco, {message: 'cobertura religada'}).toBe(true);
    // aba do navegador oculta
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', {configurable: true, get: () => true}); document.dispatchEvent(new Event('visibilitychange')); });
    await expect.poll(laco, {message: 'aba oculta'}).toBe(false);
    await page.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); });
    await expect.poll(laco, {message: 'aba visível de novo'}).toBe(true);
    // vista fora da janela (rolada para longe)
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.locator('#floor-model').evaluate(el => el.scrollIntoView({block: 'center'}));
    await expect.poll(laco).toBe(true);
  });

  test('sem APs não há laço de animação contínuo; com APs ele volta', async ({page}) => {
    await host(page).scrollIntoViewIfNeeded();
    const laco = () => page.evaluate(() => document.querySelector('#floor-model').view3d.inspect().loop);
    await expect.poll(laco).toBe(true);
    await page.evaluate(() => { const v = document.querySelector('#floor-model').view3d, m = v.model(); window.__m = m; v.update({model: {...m, rooms: m.rooms.map(r => ({...r, ap: null})), marks: m.marks.filter(k => !k.ap)}, selected: null}); });
    await expect.poll(laco, {message: 'cena sem APs'}).toBe(false);
    await page.evaluate(() => document.querySelector('#floor-model').view3d.update({model: window.__m, selected: null}));
    await expect.poll(laco, {message: 'APs de volta'}).toBe(true);
  });
});
