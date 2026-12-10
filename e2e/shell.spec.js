import {test, expect, area, importDemo} from './helpers.js';

// Casca do app (etapa 03, bloco 1): a barra, a navegação e a faixa de contexto são as mesmas em todas as áreas.
const AREAS = ['Medir', 'Pavimento', 'Wi-Fi', 'Capacidade'];
const celular = () => test.info().project.name === 'mobile-375';

const caixa = async locator => {
  const b = await locator.boundingBox();
  return {x: Math.round(b.x), width: Math.round(b.width), height: Math.round(b.height)};
};
const estilo = (locator, props) => locator.evaluate((el, ps) => Object.fromEntries(ps.map(p => [p, getComputedStyle(el)[p]])), props);

test.describe('casca do app', () => {
  test('marcos, um h1 e nome acessível das áreas, das ações do projeto e do ambiente ativo', async ({page}) => {
    await expect(page.getByRole('banner')).toHaveCount(1);
    await expect(page.getByRole('main')).toHaveCount(1);
    await expect(page.getByRole('navigation', {name: 'Área de trabalho'})).toHaveCount(1);
    await expect(page.getByRole('heading', {level: 1})).toHaveCount(1);
    await expect(page.getByRole('heading', {level: 1})).toHaveText('Levantamento de Rede');
    for (const nome of AREAS) await expect(area(page, nome)).toBeVisible();
    await expect(page.getByRole('region', {name: 'Início'})).toBeVisible();
    await expect(page.getByRole('region', {name: 'Ambiente ativo'})).toBeVisible();
    // Nome da área = nome + estado em texto ("Pendente · 0 de 1 ambientes").
    await expect(area(page, 'Medir')).toHaveAccessibleName(/^Medir\s+Pendente\s*·\s*0 de 1 ambientes/);
  });

  test('aria-pressed e aria-current acompanham a área aberta', async ({page}) => {
    for (const aberta of AREAS) {
      await area(page, aberta).click();
      for (const nome of AREAS) {
        const atual = nome === aberta;
        await expect(area(page, nome)).toHaveAttribute('aria-pressed', String(atual));
        if (atual) await expect(area(page, nome)).toHaveAttribute('aria-current', 'page');
        else await expect(area(page, nome)).not.toHaveAttribute('aria-current', /.*/);
      }
    }
  });

  test('a barra superior e a faixa de contexto não mudam de posição, tamanho nem cor ao trocar de área', async ({page}) => {
    await importDemo(page, 'Rede-Demo-Corredor.json');
    const medidas = [];
    for (const nome of AREAS) {
      await area(page, nome).click();
      await page.evaluate(() => window.scrollTo(0, 0));
      medidas.push({
        nome,
        barra: await caixa(page.getByRole('banner')),
        cor: await estilo(page.getByRole('banner'), ['backgroundColor', 'borderBottomColor', 'position']),
        inicio: await caixa(page.getByRole('region', {name: 'Início'})),
        conteudo: await caixa(page.getByRole('main')),
      });
    }
    for (const m of medidas) {
      expect(m.barra, 'barra em ' + m.nome).toEqual(medidas[0].barra);
      expect(m.cor, 'cor da barra em ' + m.nome).toEqual(medidas[0].cor);
      expect(m.inicio, 'faixa de Início em ' + m.nome).toEqual(medidas[0].inicio);
      expect({x: m.conteudo.x, width: m.conteudo.width}, 'largura do conteúdo em ' + m.nome).toEqual({x: medidas[0].conteudo.x, width: medidas[0].conteudo.width});
    }
    // Barra compacta: ~48 px no desktop, uma linha de até 56 px no celular.
    expect(medidas[0].barra.height).toBeLessThanOrEqual(celular() ? 56 : 48);
    expect(medidas[0].barra.height).toBeGreaterThanOrEqual(44);
  });

  test('o ambiente ativo fica na mesma posição e largura em Medir e em Wi-Fi (as ações de edição só existem em Medir)', async ({page}) => {
    const faixa = page.getByRole('region', {name: 'Ambiente ativo'});
    const posicao = async () => { await page.evaluate(() => window.scrollTo(0, 0)); const b = await faixa.boundingBox(); return {x: b.x, y: b.y, width: b.width}; };
    await area(page, 'Medir').click();
    const medir = await posicao();
    await area(page, 'Wi-Fi').click();
    await expect(faixa).toBeVisible();
    expect(await posicao()).toEqual(medir);
    await area(page, 'Pavimento').click();
    await expect(faixa).toBeHidden();
  });

  test('sem rolagem horizontal em nenhuma área, com e sem projeto', async ({page}) => {
    const rolagem = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    for (const nome of AREAS) { await area(page, nome).click(); expect(await rolagem(), nome + ' (vazio)').toBeLessThanOrEqual(0); }
    await importDemo(page, 'Rede-Demo-Corredor.json');
    for (const nome of AREAS) { await area(page, nome).click(); expect(await rolagem(), nome + ' (demo)').toBeLessThanOrEqual(0); }
  });

  test('ações do projeto acessíveis: em linha no desktop largo, atrás de "Projeto" no celular, com alvos de 44 px', async ({page}) => {
    const acoes = ['Importar projeto', 'Exportar JSON', 'Novo projeto'];
    const acionador = page.getByRole('button', {name: 'Projeto', exact: true});
    if (!celular()) {
      await expect(acionador).toBeHidden();
      for (const nome of acoes) await expect(page.getByRole('button', {name: nome})).toBeVisible();
      return;
    }
    await expect(acionador).toHaveAttribute('aria-expanded', 'false');
    for (const nome of acoes) await expect(page.getByRole('button', {name: nome})).toBeHidden();
    await acionador.click();
    await expect(acionador).toHaveAttribute('aria-expanded', 'true');
    for (const nome of acoes) expect((await page.getByRole('button', {name: nome}).boundingBox()).height, nome).toBeGreaterThanOrEqual(44);
    expect((await acionador.boundingBox()).height).toBeGreaterThanOrEqual(44);
    await page.keyboard.press('Escape'); // fecha e devolve o foco ao acionador
    await expect(acionador).toHaveAttribute('aria-expanded', 'false');
    await expect(acionador).toBeFocused();
    await acionador.click();
    await page.getByRole('button', {name: 'Exportar JSON'}).click(); // qualquer ação fecha o menu
    await expect(acionador).toHaveAttribute('aria-expanded', 'false');
  });

  test('foco por teclado visível nas áreas e na ação do projeto (contorno de 2 px, cor de acento)', async ({page}) => {
    const alvo = celular() ? page.getByRole('button', {name: 'Projeto', exact: true}) : area(page, 'Pavimento');
    for (let i = 0; i < 30 && !(await alvo.evaluate(el => el === document.activeElement)); i++) await page.keyboard.press('Tab');
    await expect(alvo).toBeFocused();
    const contorno = await alvo.evaluate(el => { const c = getComputedStyle(el); return {estilo: c.outlineStyle, largura: c.outlineWidth, cor: c.outlineColor}; });
    expect(contorno.estilo).toBe('solid');
    expect(contorno.largura).toBe('2px');
    expect(contorno.cor).toBe('rgb(31, 95, 191)');
  });

  test('Novo projeto mantém a confirmação', async ({page}) => {
    let mensagem = '';
    page.once('dialog', d => { mensagem = d.message(); d.dismiss(); });
    if (celular()) await page.getByRole('button', {name: 'Projeto', exact: true}).click();
    await page.getByRole('button', {name: 'Novo projeto'}).click();
    expect(mensagem).toContain('Começar um projeto novo?');
  });

  test('celular: navegação inferior fixa de 56 px, alvos de 44 px, sem cobrir o conteúdo; em 375×480 continua visível e só some com campo focado', async ({page}) => {
    test.skip(!celular(), 'cenário de celular');
    const nav = page.getByRole('navigation', {name: 'Área de trabalho'});
    const viewport = page.viewportSize();
    const b = await nav.boundingBox();
    expect(Math.round(b.y + b.height)).toBe(viewport.height);
    expect(Math.round(b.height)).toBe(56);
    for (const nome of AREAS) {
      const t = await area(page, nome).boundingBox();
      expect(t.height, nome).toBeGreaterThanOrEqual(44);
      expect(t.width, nome).toBeGreaterThanOrEqual(44);
    }
    // Ao rolar até o fim, o fim do conteúdo fica acima da barra.
    for (const nome of AREAS) {
      await area(page, nome).click();
      await page.waitForTimeout(150); // o Pavimento rola até a planta no próximo quadro
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      const fim = await page.getByRole('main').evaluate(el => el.getBoundingClientRect().bottom);
      expect(fim, 'fim do conteúdo em ' + nome).toBeLessThanOrEqual(b.y + 1);
    }
    // Tela baixa (375×480): a navegação continua visível e utilizável; só some com um campo focado (teclado aberto).
    await page.setViewportSize({width: 375, height: 480});
    await expect(nav).toBeVisible();
    const baixa = await nav.boundingBox();
    expect(Math.round(baixa.y + baixa.height)).toBe(480);
    for (const nome of AREAS) {
      const t = await area(page, nome).boundingBox();
      expect(t.height, nome + ' em 375×480').toBeGreaterThanOrEqual(44);
      expect(t.width, nome + ' em 375×480').toBeGreaterThanOrEqual(44);
    }
    await area(page, 'Wi-Fi').click();
    await expect(area(page, 'Wi-Fi')).toHaveAttribute('aria-pressed', 'true');
    for (const nome of AREAS) {
      await area(page, nome).click();
      await page.waitForTimeout(150);
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      const fim = await page.getByRole('main').evaluate(el => el.getBoundingClientRect().bottom);
      expect(fim, 'fim do conteúdo em ' + nome + ' (480)').toBeLessThanOrEqual(baixa.y + 1);
    }
    await area(page, 'Medir').click();
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.locator('#guided-name').focus();
    await expect(nav).toBeHidden();
    expect(await page.evaluate(() => parseFloat(getComputedStyle(document.body).paddingBottom))).toBe(0);
    await page.locator('#guided-name').blur();
    await expect(nav).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    await page.setViewportSize({width: 375, height: 812});
    await expect(nav).toBeVisible();
  });

  test('desktop: a navegação fica na barra superior, com o estado de cada área em texto', async ({page}) => {
    test.skip(celular(), 'cenário de desktop');
    const barra = await page.getByRole('banner').boundingBox();
    const nav = await page.getByRole('navigation', {name: 'Área de trabalho'}).boundingBox();
    expect(nav.y).toBeGreaterThanOrEqual(barra.y);
    expect(nav.y + nav.height).toBeLessThanOrEqual(barra.y + barra.height + 1);
    for (const nome of AREAS) await expect(area(page, nome)).toContainText(/Pendente|Concluída|A revisar/);
  });

  test('mensagem de status: região role=status única, com o componente de aviso e fora do fluxo quando vazia', async ({page}) => {
    const status = page.locator('#status');
    await expect(status).toHaveAttribute('role', 'status');
    await expect(status).toHaveClass(/ds-alert/);
    await expect(status).toBeHidden(); // vazio: não ocupa espaço
    await importDemo(page, 'Rede-Demo-Corredor.json');
    await expect(status).toBeVisible();
    // Glifo do aviso (texto além da cor).
    expect(await status.evaluate(el => getComputedStyle(el, '::before').content)).not.toBe('none');
  });

  test('celular: divulgações (summary) com alvo de toque de 44 px', async ({page}) => {
    test.skip(!celular(), 'cenário de celular');
    await importDemo(page, 'Rede-Demo-Corredor.json');
    await page.getByText('Checklist de campo').first().click();
    const alturas = await page.locator('summary:visible').evaluateAll(els => els.map(e => [e.textContent.trim().slice(0, 30), e.getBoundingClientRect().height]));
    expect(alturas.length).toBeGreaterThan(2);
    for (const [nome, h] of alturas) expect(h, nome).toBeGreaterThanOrEqual(44);
  });
});
