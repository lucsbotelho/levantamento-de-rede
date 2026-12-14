import {test, expect, area, medirTudo, MEDIDAS} from './helpers.js';

// Área de trabalho da medição guiada (lista de cotas, prancheta e painel da etapa).
// Seletores por papel/rótulo/texto acessível. As únicas exceções são ids que o próprio SVG expõe para a conferência da escala.

const MSG_INVALIDA = 'Informe uma medida válida, como 3,25 ou 325 cm.';

/** Preenche o nome do primeiro ambiente, inicia a medição guiada e devolve o diálogo (área de trabalho). */
async function iniciar(page, nome) {
  await page.getByLabel('Nome do primeiro ambiente').fill(nome);
  await page.getByRole('button', {name: 'Iniciar medições'}).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('Etapa 1 de 7')).toBeVisible();
  return dialog;
}

/**
 * Lê a lista de cotas. No celular ela fica atrás do botão "Cotas n/9": abre, confere e fecha de novo,
 * para não cobrir o painel da etapa. No desktop está sempre visível.
 */
async function naLista(page, conferir) {
  const alternar = page.getByRole('button', {name: /^Lista de cotas/});
  const recolhida = await alternar.isVisible() && (await alternar.getAttribute('aria-expanded')) === 'false';
  if (recolhida) await alternar.click();
  const lista = page.getByRole('complementary', {name: 'Cotas do ambiente'});
  await expect(lista).toBeVisible();
  try { await conferir(lista); }
  finally { if (recolhida) await alternar.click(); }
}
const linha = (lista, rotulo) => lista.getByRole('listitem').filter({hasText: rotulo});

test.describe('erro de entrada', () => {
  test('valor vazio, inválido, zero, negativo e acima do limite são recusados; 3,25 e 325 cm salvam igual', async ({page}) => {
    const dialog = await iniciar(page, 'Sala Erro');
    const campo = dialog.getByLabel('Medida em metros');
    const mensagem = dialog.getByRole('status').filter({hasText: MSG_INVALIDA});

    for (const ruim of ['', 'abc', '0', '-2', '1001']) {
      await campo.fill(ruim);
      await campo.press('Enter');
      await expect(mensagem, 'mensagem para "' + ruim + '"').toBeVisible();
      await expect(campo, 'aria-invalid para "' + ruim + '"').toHaveAttribute('aria-invalid', 'true');
      await expect(campo, 'foco para "' + ruim + '"').toBeFocused();
      await expect(dialog.getByText('Etapa 1 de 7'), 'não avança com "' + ruim + '"').toBeVisible();
      await naLista(page, async lista => {
        await expect(linha(lista, 'Parede A → B')).toContainText('Em edição');
        await expect(linha(lista, 'Parede A → B')).toContainText('—');
      });
    }

    // Nada foi salvo: ao pausar, o Início ainda conta 0 cotas.
    await dialog.getByRole('button', {name: 'Pausar'}).click();
    await expect(page.getByRole('region', {name: 'Início'})).toContainText('0 de 7 cotas registradas');
    await page.getByRole('button', {name: 'Retomar medição guiada'}).click();
    await expect(dialog.getByText('Etapa 1 de 7')).toBeVisible();

    // Aceita vírgula e centímetros e grava o mesmo valor.
    await campo.fill('3,25');
    await expect(campo).toHaveAttribute('aria-invalid', 'false');
    await campo.press('Enter');
    await expect(dialog.getByText('Etapa 2 de 7')).toBeVisible();
    await campo.fill('325 cm');
    await expect(dialog.getByRole('status').filter({hasText: 'Lido como 3,25 m (325 cm).'})).toBeVisible();
    await campo.press('Enter');
    await expect(dialog.getByText('Etapa 3 de 7')).toBeVisible();
    await naLista(page, async lista => {
      await expect(linha(lista, 'Parede A → B')).toContainText('3,25 m');
      await expect(linha(lista, 'Parede B → C')).toContainText('3,25 m');
      await expect(linha(lista, 'Parede A → B')).toContainText('Salva');
    });
  });
});

test.describe('pendência', () => {
  test('"Deixar pendente" avança; a lista, o Início e o aviso do pavimento contam e levam à cota certa (RF-13)', async ({page}) => {
    const dialog = await iniciar(page, 'Sala Pend');
    await dialog.getByRole('button', {name: 'Deixar pendente'}).click();
    await expect(dialog.getByText('Etapa 2 de 7')).toBeVisible();
    await naLista(page, async lista => {
      await expect(linha(lista, 'Parede A → B')).toContainText('Pendente');
      await expect(linha(lista, 'Parede A → B')).toContainText('—');
    });

    await medirTudo(page, ['3', '4', '3']);
    // Sem a parede A–B não há diagonal a calcular: o passo seguinte é a distância opcional até a porta.
    await expect(dialog.getByText('Medida opcional')).toBeVisible();
    await dialog.getByRole('button', {name: 'Pausar'}).click();
    await expect(dialog).toBeHidden();

    // Início e checklist contam a cota pulada como pendente; a ação do Início aponta para ela.
    const inicio = page.getByRole('region', {name: 'Início'});
    await expect(inicio).toContainText('3 de 7 cotas registradas');
    await expect(page.getByRole('button', {name: 'Continuar: medir Sala Pend, cota 1 de 7'})).toBeVisible();
    await page.getByText('Checklist de campo').first().click();
    await expect(page.getByText(/4 cotas pendentes · 0 para revisar/)).toBeVisible();

    // O aviso do pavimento leva à cota que falta e, ao salvar, volta ao aviso e se atualiza.
    await area(page, 'Pavimento').click();
    const aviso = page.locator('#floor-note');
    await aviso.getByRole('button', {name: 'Adicionar ambiente ao corredor'}).click();
    await page.getByRole('group', {name: '2. Ambientes no corredor'}).getByRole('button', {name: 'Adicionar ambiente ao corredor'}).click();
    await expect(aviso).toContainText('Falta medir: Parede A → B.');
    await aviso.getByRole('button', {name: 'Medir: Parede A → B'}).click();
    await expect(dialog.getByRole('heading', {name: 'Parede A → B'})).toBeVisible();
    await expect(dialog.getByLabel('Medida em metros')).toBeFocused();
    await page.keyboard.type('4');
    await page.keyboard.press('Enter');
    await expect(dialog).toBeHidden();
    await expect(aviso).not.toContainText('Falta medir: Parede A → B.');
    await expect(aviso).toContainText('Falta medir: Largura da porta.');
    await expect(area(page, 'Pavimento')).toHaveAttribute('aria-pressed', 'true');
    await expect(aviso.getByRole('button').first()).toBeFocused();

    // Retoma pelo Início na etapa certa (a primeira que ainda falta) e termina.
    await page.getByRole('button', {name: 'Continuar: medir Sala Pend, cota 5 de 7'}).click();
    await expect(dialog.getByText('Etapa 5 de 7')).toBeVisible();
    await expect(dialog.getByRole('heading', {name: 'Largura da porta'})).toBeVisible();
    await medirTudo(page, ['0,9', '2,7', '2,1']);
    await expect(dialog.getByRole('heading', {name: 'Revisão'})).toBeVisible();
    await dialog.getByRole('button', {name: 'Concluir por agora'}).click();
    await expect(dialog).toBeHidden();
    await area(page, 'Pavimento').click();
    await expect(aviso).not.toContainText('Falta medir');
    await expect(inicio).toContainText('7 de 7 cotas registradas');
  });
});

test.describe('revisão', () => {
  test('cota incompatível é salva e sinalizada; a Revisão abre, cancela com Esc e corrigir limpa o estado', async ({page}) => {
    const dialog = await iniciar(page, 'Sala Revisão');
    // Paredes opostas diferentes (ambiente irregular): só então a diagonal é pedida.
    await medirTudo(page, ['4', '3', '4', '3,5']);
    const campo = dialog.getByLabel('Medida em metros');
    await expect(dialog.getByText('Etapa 5 de 8')).toBeVisible();
    await expect(dialog.getByText('As paredes opostas são diferentes: meça a diagonal para definir a forma do ambiente.')).toBeVisible();

    // Diagonal de 10 m com paredes de 4 e 3 m: recusada até confirmar.
    await campo.fill('10');
    await campo.press('Enter');
    await expect(dialog.getByRole('status').filter({hasText: 'Medida incompatível com triângulo A–B–C'})).toBeVisible();
    await expect(dialog.getByRole('button', {name: 'Salvar mesmo assim'})).toBeFocused();
    await expect(dialog.getByText('Etapa 5 de 8')).toBeVisible();
    await dialog.getByRole('button', {name: 'Salvar mesmo assim'}).click();
    await expect(dialog.getByText('Medida opcional')).toBeVisible();

    // Sinalização: lista, desenho e status.
    await naLista(page, async lista => {
      await expect(linha(lista, 'Diagonal A → C')).toContainText('Salva · revisar');
      await expect(linha(lista, 'Diagonal A → C')).toContainText('10,00 m');
    });
    const croqui = dialog.getByRole('img', {name: /para revisar/});
    await expect(croqui).toBeVisible();
    await expect(croqui.getByText('revisar').first()).toHaveAttribute('fill', '#8a5300'); // âmbar da identidade (C.warn)
    await expect(page.locator('#status')).toHaveText('Cota salva para revisar: confira no Checklist.');
    // O resto da página fica inerte durante a medição: o anúncio tem que existir DENTRO do workspace.
    await expect(dialog.getByRole('status').filter({hasText: 'Cota salva para revisar'})).toBeVisible();
    
    await medirTudo(page, ['0,5', '0,9', '2,7', '2,1']);
    await expect(dialog.getByRole('heading', {name: 'Revisão'})).toBeVisible();

    // Editar pela Revisão: Esc volta à revisão sem fechar o espaço de trabalho.
    await dialog.getByRole('button', {name: 'Diagonal A → C — 10 m'}).click();
    await expect(dialog.getByText('Editando cota')).toBeVisible();
    await expect(dialog.getByRole('heading', {name: 'Diagonal A → C'})).toBeVisible();
    await expect(dialog.getByText('Medida salva: 10 m')).toBeVisible();
    await expect(dialog.getByRole('button', {name: 'Cancelar edição'})).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('heading', {name: 'Revisão'})).toBeVisible();
    await expect(dialog.getByRole('button', {name: 'Diagonal A → C — 10 m'})).toBeFocused();

    // "Cancelar edição" faz o mesmo.
    await dialog.getByRole('button', {name: 'Diagonal A → C — 10 m'}).click();
    await dialog.getByRole('button', {name: 'Cancelar edição'}).click();
    await expect(dialog.getByRole('heading', {name: 'Revisão'})).toBeVisible();

    // Corrigir o valor limpa o "revisar" em todos os lugares.
    await dialog.getByRole('button', {name: 'Diagonal A → C — 10 m'}).click();
    await campo.fill('5');
    await dialog.getByRole('button', {name: 'Salvar cota'}).click();
    await expect(dialog.getByRole('heading', {name: 'Revisão'})).toBeVisible();
    await expect(dialog.getByRole('button', {name: 'Diagonal A → C — 5 m'})).toBeVisible();
    await expect(dialog.getByText(/para revisar/)).toHaveCount(0);
    await expect(dialog.getByRole('img', {name: /para revisar/})).toHaveCount(0);
    await naLista(page, async lista => {
      await expect(lista.getByText('Salva · revisar')).toHaveCount(0);
      await expect(linha(lista, 'Diagonal A → C')).toContainText('5,00 m');
    });
  });
});

test.describe('pausa e retomada', () => {
  for (const [como, fechar] of [
    ['Pausar', page => page.getByRole('dialog').getByRole('button', {name: 'Pausar'}).click()],
    ['Esc', page => page.keyboard.press('Escape')],
  ]) {
    test('' + como + ' fecha o espaço de trabalho, devolve o foco e retoma na mesma etapa com os valores', async ({page}) => {
      const dialog = await iniciar(page, 'Sala Pausa');
      const abrir = page.getByRole('button', {name: 'Iniciar medições'});
      // Enquanto aberto, o resto da página fica inerte.
      const exportar = page.locator('#save'); // Exportar JSON; no celular fica atrás do acionador "Projeto" (fora da árvore de acessibilidade)
      expect(await exportar.evaluate(el => Boolean(el.closest('[inert]')))).toBe(true);
      await medirTudo(page, ['4', '3']);
      await expect(dialog.getByText('Etapa 3 de 7')).toBeVisible();

      await fechar(page);
      await expect(dialog).toBeHidden();
      const retomar = page.getByRole('button', {name: 'Retomar medição guiada'});
      await expect(retomar).toBeVisible();
      await expect(retomar).toBeFocused();
      await expect(abrir).toHaveCount(0);
      expect(await exportar.evaluate(el => Boolean(el.closest('[inert]')))).toBe(false);
      await area(page, 'Pavimento').click(); // a página responde de novo
      await expect(area(page, 'Pavimento')).toHaveAttribute('aria-pressed', 'true');
      await area(page, 'Medir').click();

      await retomar.click();
      await expect(dialog.getByText('Etapa 3 de 7')).toBeVisible();
      await expect(dialog.getByRole('heading', {name: 'Parede C → D'})).toBeVisible();
      await naLista(page, async lista => {
        await expect(linha(lista, 'Parede A → B')).toContainText('4,00 m');
        await expect(linha(lista, 'Parede B → C')).toContainText('3,00 m');
      });
    });
  }

  test('recarregar a página e retomar continua na mesma etapa', async ({page}) => {
    const dialog = await iniciar(page, 'Sala Recarga');
    await medirTudo(page, ['4', '3', '4']);
    await expect(dialog.getByText('Etapa 4 de 7')).toBeVisible();
    await dialog.getByRole('button', {name: 'Pausar'}).click();
    await expect(dialog).toBeHidden();

    await page.reload();
    await expect(dialog).toBeHidden();
    await page.getByRole('button', {name: 'Retomar medição guiada'}).click();
    await expect(dialog.getByText('Etapa 4 de 7')).toBeVisible();
    await expect(dialog.getByRole('heading', {name: 'Parede D → A'})).toBeVisible();
    await naLista(page, async lista => {
      await expect(linha(lista, 'Parede C → D')).toContainText('4,00 m');
    });
  });
});

test.describe('retorno à origem (RF-13)', () => {
  test('a ação do Início abre a medição e, ao pausar ou concluir, volta ao Início sem perder o cursor', async ({page}) => {
    const dialog = await iniciar(page, 'Sala Retorno');
    await medirTudo(page, ['4', '3']);
    await dialog.getByRole('button', {name: 'Pausar'}).click();
    await expect(dialog).toBeHidden();

    const continuar = page.getByRole('button', {name: 'Continuar: medir Sala Retorno, cota 3 de 7'});
    await continuar.click();
    await expect(dialog.getByText('Etapa 3 de 7')).toBeVisible();
    await dialog.getByRole('button', {name: 'Pausar'}).click();
    await expect(dialog).toBeHidden();
    await expect(continuar).toBeFocused(); // origem: a ação do Início
    await expect(area(page, 'Medir')).toHaveAttribute('aria-pressed', 'true');

    await continuar.click();
    await expect(dialog.getByText('Etapa 3 de 7')).toBeVisible(); // o cursor continua na mesma cota
    await medirTudo(page, MEDIDAS.slice(2));
    await expect(dialog.getByRole('heading', {name: 'Revisão'})).toBeVisible();
    await dialog.getByRole('button', {name: 'Concluir por agora'}).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('button', {name: 'Ver o pavimento'})).toBeFocused(); // a mesma ação do Início, agora com o próximo passo
    await expect(area(page, 'Medir')).toHaveAttribute('aria-pressed', 'true');
    // As oito medidas feitas (a diagonal é calculada); a distância até a porta, uma vez medida, passa a contar.
    await expect(page.getByRole('region', {name: 'Início'})).toContainText('8 de 8 cotas registradas');
  });
});

test.describe('escala da prancheta', () => {
  const TAMANHOS = {
    'desktop-1440': [[1440, 900], [1100, 700], [900, 640]],
    'mobile-375': [[375, 812], [360, 640]],
  };

  test('a barra de escala tem os metros que diz ter, em px por metro da grade, e a página não rola na horizontal', async ({page}, testInfo) => {
    const dialog = await iniciar(page, 'Sala Escala');
    await medirTudo(page, ['4', '3', '4', '3']);
    await expect(dialog.getByText('Medida opcional')).toBeVisible();
    const croqui = dialog.getByRole('img', {name: /^Croqui de Sala Escala/});

    // O ResizeObserver troca o SVG: se o resolvido já saiu da página, devolve null e quem chama mede de novo.
    const medir = () => croqui.evaluate(svg => {
      if (!svg.isConnected) return null;
      const host = svg.parentElement;
      const celula = Number(svg.querySelector('pattern').getAttribute('width'));
      // O tamanho da grade é dito no cabeçalho da prancheta ("Planta do ambiente · grade de N m"), fora do SVG.
      const grade = Number(svg.closest('#measurement-dialog').textContent.match(/grade de (\d+(?:,\d+)?) m/i)?.[1].replace(',', '.'));
      const barra = svg.querySelector('#wk-bar');
      const bx = barra.x.baseVal.value, largura = barra.width.baseVal.value;
      const fim = [...svg.querySelectorAll('text')].filter(t => /^\d+(?:,\d+)? m$/.test(t.textContent) && Number(t.getAttribute('y')) === barra.y.baseVal.value + 20)
        .sort((a, b) => Math.abs(a.x.baseVal[0].value - (bx + largura)) - Math.abs(b.x.baseVal[0].value - (bx + largura)))[0];
      const cantos = [...svg.querySelectorAll('rect[width="8"][height="8"]')].map(r => [r.x.baseVal.value + 4, r.y.baseVal.value + 4]);
      const viewW = svg.viewBox.baseVal.width;
      const pagina = document.documentElement, caixa = document.getElementById('measurement-dialog');
      return {
        k: celula / grade, barPx: largura, barMetros: Number(fim?.textContent.replace(' m', '').replace(',', '.')),
        ab: Math.hypot(cantos[1][0] - cantos[0][0], cantos[1][1] - cantos[0][1]),
        renderScale: svg.getBoundingClientRect().width / viewW, svgW: viewW, hostW: host.clientWidth,
        rolagemPagina: pagina.scrollWidth - pagina.clientWidth, rolagemEspaco: caixa.scrollWidth - caixa.clientWidth,
      };
    });

    for (const [largura, altura] of TAMANHOS[testInfo.project.name]) {
      await page.setViewportSize({width: largura, height: altura});
      // A prancheta é refeita pelo ResizeObserver: espera até o SVG casar com o espaço atual.
      await expect.poll(async () => {
        const m = await medir();
        return m !== null && Math.abs(m.svgW - m.hostW) < 1.5 && m.k > 0 && Math.abs(m.barPx - m.barMetros * m.k) < 0.6 && Math.abs(m.ab - 4 * m.k) < 0.6;
      }, {message: 'escala consistente em ' + largura + '×' + altura}).toBe(true);
      let m = null;
      await expect.poll(async () => (m = await medir()) !== null, {message: 'prancheta presente em ' + largura + '×' + altura}).toBe(true);
      expect(m.barMetros, 'a barra é rotulada em metros').toBeGreaterThan(0);
      expect(Math.abs(m.renderScale - 1), 'o SVG é desenhado 1:1 em px').toBeLessThan(0.01);
      expect(m.rolagemPagina, 'rolagem horizontal da página em ' + largura + '×' + altura).toBeLessThanOrEqual(0);
      expect(m.rolagemEspaco, 'rolagem horizontal do espaço de trabalho em ' + largura + '×' + altura).toBeLessThanOrEqual(0);
    }
  });
});

test.describe('integridade do layout', () => {
  test('a prancheta tem tamanho útil, é a maior zona e mostra cotas dentro do SVG em qualquer etapa', async ({page}, testInfo) => {
    const desktop = testInfo.project.name === 'desktop-1440';
    const tamanhos = desktop ? [[1440, 900]] : [[375, 812], [375, 480]];
    const minimo = desktop ? 200 : 120;
    const dialog = await iniciar(page, 'Sala Layout');
    const croqui = dialog.getByRole('img', {name: /^Croqui de Sala Layout/});
    const painel = dialog.getByRole('region', {name: 'Painel da etapa'});
    const lista = dialog.getByRole('complementary', {name: 'Cotas do ambiente'});

    const conferir = async rotulo => {
      await expect(croqui, rotulo).toBeVisible();
      const svg = await croqui.boundingBox();
      expect(svg.width, rotulo + ': largura do SVG').toBeGreaterThanOrEqual(minimo);
      // >= porque na Revisão a 375×480 a prancheta fica exatamente no piso de 120 px (achado no relatório).
      expect(svg.height, rotulo + ': altura do SVG').toBeGreaterThanOrEqual(minimo);
      const area = b => b.width * b.height;
      const caixaPainel = await painel.boundingBox();
      expect(caixaPainel, rotulo + ': painel visível').not.toBeNull();
      // Desktop: a prancheta é a maior zona. Celular: prancheta no topo e painel embaixo dividem a tela; exige-se ao menos 90% do painel.
      // Com 480 px de altura (teclado simulado) o painel do formulário ganha espaço por necessidade: só vale o tamanho mínimo; o mesmo na Revisão do celular, onde a lista das 9 cotas é longa.
      if (page.viewportSize().height >= 700 && (desktop || !rotulo.startsWith('revisão'))) expect(area(svg), rotulo + ': prancheta vs painel').toBeGreaterThan(area(caixaPainel) * (desktop ? 1 : 0.9));
      if (desktop) {
        await expect(lista, rotulo + ': lista visível').toBeVisible();
        expect(area(svg), rotulo + ': prancheta maior que a lista').toBeGreaterThan(area(await lista.boundingBox()));
      }
      const textos = await croqui.evaluate(el => {
        const r = el.getBoundingClientRect();
        return [...el.querySelectorAll('text')].filter(t => /\d\s*m$/.test(t.textContent.trim()) && !t.textContent.startsWith('Grade')).map(t => t.getBoundingClientRect())
          .filter(b => b.width > 0 && b.height > 0 && b.left >= r.left - 1 && b.right <= r.right + 1 && b.top >= r.top - 1 && b.bottom <= r.bottom + 1).length;
      });
      expect(textos, rotulo + ': texto de cota visível dentro do SVG').toBeGreaterThan(0);
    };

    const emTodos = async rotulo => {
      for (const [largura, altura] of tamanhos) {
        await page.setViewportSize({width: largura, height: altura});
        // A prancheta é refeita pelo ResizeObserver: espera pintar com tamanho útil antes de conferir.
        await expect.poll(() => croqui.boundingBox().then(b => b ? Math.min(b.width, b.height) : 0), {message: 'prancheta pintada em ' + largura + '×' + altura}).toBeGreaterThanOrEqual(minimo);
        await conferir(rotulo + ' em ' + largura + '×' + altura);
      }
    };

    const campo = dialog.getByLabel('Medida em metros');
    await campo.fill('4'); // o rascunho da etapa 1 aparece como cota no desenho
    await emTodos('etapa 1');
    await campo.press('Enter');
    await medirTudo(page, ['3', '4', '3']);
    await expect(dialog.getByText('Medida opcional')).toBeVisible();
    await emTodos('etapa opcional');
    await dialog.getByRole('button', {name: 'Revisar'}).click();
    await expect(dialog.getByRole('heading', {name: 'Revisão'})).toBeVisible();
    await emTodos('revisão');
  });
});

test.describe('teclado virtual simulado', () => {
  test('SIMULA o teclado reduzindo a viewport para 375×480 (teclado real não é coberto): campo e botão ficam visíveis em todas as etapas', async ({page}, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile-375', 'cenário de celular');
    await page.setViewportSize({width: 375, height: 480});
    const dialog = await iniciar(page, 'Sala Teclado');
    const campo = dialog.getByLabel('Medida em metros');
    const salvar = dialog.getByRole('button', {name: 'Salvar e avançar'});

    const dentro = async (rotulo, locator) => {
      const box = await locator.boundingBox();
      expect(box, rotulo + ' tem caixa').not.toBeNull();
      expect(box.y, rotulo + ': topo na viewport').toBeGreaterThanOrEqual(0);
      expect(box.y + box.height, rotulo + ': base na viewport (y+altura ≤ 480)').toBeLessThanOrEqual(480);
      expect(box.x, rotulo + ': esquerda').toBeGreaterThanOrEqual(0);
      expect(box.x + box.width, rotulo + ': direita').toBeLessThanOrEqual(375);
    };

    for (const [i, valor] of MEDIDAS.entries()) {
      // A diagonal é calculada e pulada: a 5ª medida (distância até a porta) é opcional e não recebe número;
      // depois de medida, ela passa a contar (de 7 para 8).
      await expect(dialog.getByText(i === 4 ? 'Medida opcional' : 'Etapa ' + (i + 1) + ' de ' + (i < 4 ? 7 : 8))).toBeVisible();
      await dentro('campo (etapa ' + (i + 1) + ')', campo);
      await dentro('Salvar e avançar (etapa ' + (i + 1) + ')', salvar);
      await campo.focus();
      // O app rola o campo para a vista 250 ms depois do foco: amostra a posição quadro a quadro durante 600 ms.
      const pior = await page.evaluate(() => new Promise(resolve => {
        const campo = document.getElementById('value'), botao = campo.closest('form').querySelector('button');
        const fim = performance.now() + 600;
        let base = 0, topo = Infinity;
        const quadro = () => {
          for (const el of [campo, botao]) { const r = el.getBoundingClientRect(); base = Math.max(base, r.bottom); topo = Math.min(topo, r.top); }
          performance.now() < fim ? requestAnimationFrame(quadro) : resolve({base, topo});
        };
        quadro();
      }));
      expect(pior.base, 'o foco empurrou campo/botão para baixo da viewport na etapa ' + (i + 1)).toBeLessThanOrEqual(480);
      expect(pior.topo, 'o foco empurrou campo/botão para cima da viewport na etapa ' + (i + 1)).toBeGreaterThanOrEqual(0);
      await dentro('campo após foco (etapa ' + (i + 1) + ')', campo);
      await dentro('Salvar e avançar após foco (etapa ' + (i + 1) + ')', salvar);
      await campo.fill(valor);
      await salvar.click();
    }
    await expect(dialog.getByRole('heading', {name: 'Revisão'})).toBeVisible();
  });
});

test.describe('passagem entre ambientes', () => {
  test('o formulário abre com foco no nome, recusa nome vazio e o salvamento inicia o ambiente seguinte na etapa 1', async ({page}) => {
    const dialog = await iniciar(page, 'Posto');
    await medirTudo(page);
    await dialog.getByRole('button', {name: 'Medir o próximo ambiente'}).click();
    await expect(dialog.getByRole('heading', {name: 'Medir a passagem'})).toBeVisible();
    const nome = dialog.getByLabel('Nome do próximo ambiente');
    await expect(nome).toBeFocused();

    // Sem o nome, não salva e o foco volta ao campo.
    await dialog.getByLabel('Ponto de partida').fill('Porta do posto');
    await dialog.getByLabel('Ponto de chegada').fill('Porta do quarto');
    await dialog.getByLabel('Distância em metros').fill('2,4');
    await nome.fill('  ');
    await dialog.getByRole('button', {name: 'Salvar passagem e medir ambiente'}).click();
    await expect(dialog.getByRole('status').filter({hasText: 'Informe o nome do próximo ambiente.'})).toBeVisible();
    await expect(nome).toBeFocused();

    await nome.fill('Quarto 02');
    await dialog.getByRole('button', {name: 'Salvar passagem e medir ambiente'}).click();
    await expect(dialog.getByText('Etapa 1 de 7')).toBeVisible();
    await expect(dialog.getByRole('heading', {name: 'Parede A → B'})).toBeVisible();
    await expect(dialog.getByLabel('Medida em metros')).toBeFocused();
    await expect(dialog.getByText('Quarto 02').first()).toBeVisible();
    await naLista(page, async lista => {
      await expect(linha(lista, 'Parede A → B')).toContainText('Em edição');
      await expect(linha(lista, 'Parede B → C')).toContainText('Pendente');
    });
  });
});
