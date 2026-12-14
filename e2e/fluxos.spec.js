import {test, expect, area, importDemo, readDemo, medirTudo, escolherAmbiente, acaoProjeto} from './helpers.js';
import fs from 'node:fs';

const AREAS = [
  ['Medir', 'Croqui do ambiente'],
  ['Pavimento', 'Pavimento 3D'],
  ['Wi-Fi', 'Planejamento Wi-Fi'],
  ['Capacidade', 'Capacidade e internet'],
];
const num = v => Number(String(v).replace(',', '.'));

async function exportar(page) {
  const download = page.waitForEvent('download');
  await (await acaoProjeto(page, 'Exportar JSON')).click();
  return JSON.parse(fs.readFileSync(await (await download).path(), 'utf8'));
}

test.describe('importação e checklist', () => {
  test('importa um demo e confere checklist e cotas de um ambiente', async ({page}) => {
    const demo = readDemo('Rede-Demo-Corredor.json');
    await importDemo(page, 'Rede-Demo-Corredor.json');
    await expect(page.locator('#status')).toContainText('3 ambiente(s) acrescentado(s), 1 corredor(es) importado(s).');

    // O projeto novo já traz um "Ambiente 1" vazio; os 3 do demo estão completos.
    await expect(page.getByRole('region', {name: 'Início'})).toContainText('27 de 34 cotas registradas · 3 de 4 ambientes completos');
    await page.getByText('Checklist de campo', {exact: false}).first().click();
    await expect(page.getByText('7 cotas pendentes · 0 para revisar.')).toBeVisible();
    await page.getByText('Ambientes completos (3)').click();
    for (const room of demo.rooms) await expect(page.getByText(room.name).first()).toBeAttached();

    // Cotas do ambiente escolhido na revisão: valores iguais aos do arquivo.
    await escolherAmbiente(page, demo.rooms[0].name);
    await expect(page.getByRole('heading', {name: 'Revisão'})).toBeVisible();
    const m = demo.rooms[0].measurements;
    await expect(page.getByRole('button', {name: 'Parede A → B — ' + m.ab.metres.toLocaleString('pt-BR') + ' m'})).toBeVisible();
    await expect(page.getByRole('button', {name: 'Diagonal A → C — ' + m.ac.metres.toLocaleString('pt-BR') + ' m'})).toBeVisible();
    await expect(page.getByRole('button', {name: 'Altura da porta — ' + m.doorHeight.metres.toLocaleString('pt-BR') + ' m'})).toBeVisible();

    // Reimportar o mesmo arquivo não duplica nada.
    await importDemo(page, 'Rede-Demo-Corredor.json');
    await expect(page.locator('#status')).toContainText('Nada novo');
  });

  test('uma cota inconsistente aparece como "para revisar" no checklist', async ({page}) => {
    const demo = readDemo('Rede-Demo-Corredor.json');
    demo.rooms[0].measurements.door.metres = demo.rooms[0].measurements.ab.metres + 1; // porta maior que a parede
    const chooser = page.waitForEvent('filechooser');
    await (await acaoProjeto(page, 'Importar projeto')).click();
    (await chooser).setFiles({name: 'inconsistente.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(demo))});
    await expect(page.locator('#status')).toContainText('importado');
    await expect(page.getByRole('region', {name: 'Início'})).toContainText('2 de 4 ambientes completos');
    await expect(page.getByText(/Checklist de campo · [1-9]\d* para revisar/)).toBeVisible();
  });
});

test.describe('importação com conflito (RF-19)', () => {
  async function importarComNomeIgual(page, escolha) {
    const demo = readDemo('Rede-Demo-Corredor.json');
    await importDemo(page, 'Rede-Demo-Corredor.json');
    const alterado = structuredClone(demo);
    alterado.rooms[0].measurements.ab.metres += 1;
    const chooser = page.waitForEvent('filechooser');
    await (await acaoProjeto(page, 'Importar projeto')).click();
    (await chooser).setFiles({name: 'conflito.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(alterado))});
    const dialogo = page.getByRole('dialog', {name: 'Esses ambientes já existem'});
    await expect(dialogo).toBeVisible();
    await dialogo.getByRole('button', {name: escolha}).click();
    await expect(dialogo).toBeHidden();
    return {demo, alterado};
  }
  const cotasAB = page => page.evaluate(() => JSON.parse(localStorage.getItem('rede-levantamento-v1')).rooms.map(r => r.name + ':' + r.measurements.ab?.metres));

  test('manter os que estão aqui não altera as medidas', async ({page}) => {
    const {demo} = await importarComNomeIgual(page, /Manter os que estão aqui/);
    const salvo = await cotasAB(page);
    expect(salvo).toContain(demo.rooms[0].name + ':' + demo.rooms[0].measurements.ab.metres);
  });

  test('substituir troca as medidas e dá para desfazer', async ({page}) => {
    const {demo, alterado} = await importarComNomeIgual(page, /Substituir pelos do arquivo/);
    expect(await cotasAB(page)).toContain(alterado.rooms[0].name + ':' + alterado.rooms[0].measurements.ab.metres);
    await page.getByRole('button', {name: 'Desfazer'}).click();
    expect(await cotasAB(page)).toContain(demo.rooms[0].name + ':' + demo.rooms[0].measurements.ab.metres);
  });

  test('cancelar não muda nada', async ({page}) => {
    const {demo} = await importarComNomeIgual(page, 'Cancelar Nada é alterado.');
    expect(await cotasAB(page)).toContain(demo.rooms[0].name + ':' + demo.rooms[0].measurements.ab.metres);
  });
});

test.describe('navegação', () => {
  test('alterna as 4 áreas de trabalho', async ({page}) => {
    for (const [nome, titulo] of AREAS) {
      await area(page, nome).click();
      await expect(area(page, nome)).toHaveAttribute('aria-pressed', 'true');
      await expect(page.getByRole('heading', {name: titulo, level: 2})).toBeVisible();
      for (const [outro, tituloOutro] of AREAS) {
        if (outro === nome) continue;
        await expect(area(page, outro)).toHaveAttribute('aria-pressed', 'false');
        await expect(page.getByRole('heading', {name: tituloOutro, level: 2})).toBeHidden();
      }
    }
  });

  test('etapas da medição: avançar, Voltar, Revisar e editar uma cota', async ({page}) => {
    await page.getByLabel('Nome do primeiro ambiente').fill('Sala Etapas');
    await page.getByRole('button', {name: 'Iniciar medições'}).click();
    const dialog = page.getByRole('dialog');
    const medida = dialog.getByLabel('Medida em metros');
    await medida.fill('4');
    await dialog.getByRole('button', {name: 'Salvar e avançar'}).click();
    await medida.fill('3');
    await dialog.getByRole('button', {name: 'Salvar e avançar'}).click();
    await expect(dialog.getByText('Etapa 3 de 7')).toBeVisible();
    await expect(dialog.getByRole('heading', {name: 'Parede C → D'})).toBeVisible();

    await dialog.getByRole('button', {name: 'Voltar'}).click();
    await expect(dialog.getByText('Etapa 2 de 7')).toBeVisible();
    await expect(dialog.getByRole('heading', {name: 'Parede B → C'})).toBeVisible();

    await dialog.getByRole('button', {name: 'Revisar'}).click();
    await expect(dialog.getByRole('heading', {name: 'Revisão'})).toBeVisible();
    await expect(dialog.getByRole('button', {name: 'Parede B → C — 3 m'})).toBeVisible();
    await expect(dialog.getByRole('button', {name: 'Parede C → D — Pendente'})).toBeVisible();

    await dialog.getByRole('button', {name: 'Parede B → C — 3 m'}).click();
    await expect(dialog.getByRole('heading', {name: 'Parede B → C'})).toBeVisible();
    await medida.fill('3,5');
    await dialog.getByRole('button', {name: 'Salvar cota'}).click();
    await expect(dialog.getByRole('button', {name: 'Parede B → C — 3,5 m'})).toBeVisible();
  });
});

test.describe('backup automático (RF-21)', () => {
  async function medirPosto(page) {
    await page.getByLabel('Nome do primeiro ambiente').fill('Posto');
    await page.getByRole('button', {name: 'Iniciar medições'}).click();
    await medirTudo(page, ['4', '3', '4', '3', '5', '0,5', '0,9', '2,7']);
  }

  test('ligado, baixa um JSON datado ao concluir o ambiente, uma única vez', async ({page}) => {
    await page.locator('#home-checklist').evaluate(d => {d.open = true;});
    await page.getByText('Baixar um backup ao concluir cada ambiente').click();
    await expect(page.getByLabel('Baixar um backup ao concluir cada ambiente')).toBeChecked();
    await medirPosto(page);
    const download = page.waitForEvent('download');
    await medirTudo(page, ['2,1']);
    const arquivo = await download;
    expect(arquivo.suggestedFilename()).toMatch(/^Rede-projeto-\d{4}-\d{2}-\d{2}-\d{4}\.json$/);
    const projeto = JSON.parse(fs.readFileSync(await arquivo.path(), 'utf8'));
    expect(projeto.rooms[0].name).toBe('Posto');
  });

  test('desligado (padrão), concluir o ambiente não baixa nada', async ({page}) => {
    let baixou = false;
    page.on('download', () => {baixou = true;});
    await medirPosto(page);
    await medirTudo(page, ['2,1']);
    await expect(page.getByRole('button', {name: 'Medir o próximo ambiente'})).toBeVisible();
    expect(baixou).toBe(false);
  });
});

test('continuidade entre ambientes na medição guiada', async ({page}) => {
  await page.getByLabel('Nome do primeiro ambiente').fill('Posto');
  await page.getByRole('button', {name: 'Iniciar medições'}).click();
  const dialog = page.getByRole('dialog');
  await medirTudo(page);
  await dialog.getByRole('button', {name: 'Medir o próximo ambiente'}).click();

  await expect(dialog.getByRole('heading', {name: 'Medir a passagem'})).toBeVisible();
  await expect(dialog.getByLabel('Nome do próximo ambiente')).toBeFocused();
  await dialog.getByLabel('Nome do próximo ambiente').fill('Quarto 02');
  await dialog.getByLabel('Ponto de partida').fill('Centro da porta do posto');
  await dialog.getByLabel('Ponto de chegada').fill('Centro da porta do quarto');
  await dialog.getByLabel('Distância em metros').fill('2,4');
  await dialog.getByRole('button', {name: 'Salvar passagem e medir ambiente'}).click();

  await expect(dialog.getByText('Quarto 02').first()).toBeVisible();
  await expect(dialog.getByText('Etapa 1 de 7')).toBeVisible();
  await dialog.getByLabel('Medida em metros').fill('6');
  await dialog.getByRole('button', {name: 'Salvar e avançar'}).click();
  await expect(dialog.getByText('Etapa 2 de 7')).toBeVisible();

  // A medição em andamento sobrevive a recarregar a página.
  await page.reload();
  await expect(page.getByRole('button', {name: 'Retomar medição guiada'})).toBeVisible();
  await page.getByRole('button', {name: 'Retomar medição guiada'}).click();
  await expect(dialog.getByText('Etapa 2 de 7')).toBeVisible();
  await dialog.getByRole('button', {name: 'Pausar'}).click();

  const project = await exportar(page);
  expect(project.rooms.map(r => r.name)).toEqual(['Posto', 'Quarto 02']);
  expect(project.rooms[1].measurements.ab.metres).toBe(6);
  expect(project.distances).toHaveLength(1);
  expect(project.distances[0]).toMatchObject({from: 0, to: 1, metres: 2.4, start: 'Centro da porta do posto'});
});

test('arrastar um ambiente na vista de cima atualiza a posição', async ({page}) => {
  await importDemo(page, 'Rede-Demo-Corredor.json');
  await area(page, 'Pavimento').click();
  const planta = page.getByRole('img', {name: /Vista de cima do corredor/});
  const posicoes = page.getByLabel('Posição da porta (m desde o início do corredor)');
  await expect(posicoes).toHaveCount(3);
  const antes = num(await posicoes.nth(1).inputValue()); // Quarto 02, lado de cima
  expect(antes).toBeCloseTo(5.4, 5);

  const alvo = planta.locator('[data-n="1"]');
  await alvo.scrollIntoViewIfNeeded();
  const box = await alvo.boundingBox();
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 25, y, {steps: 5});
  await page.mouse.move(x + 60, y, {steps: 5});
  await page.mouse.up();

  await expect(page.locator('#status')).toContainText('Posição:');
  const depois = num(await posicoes.nth(1).inputValue());
  expect(depois).not.toBeCloseTo(antes, 2);
  expect(depois).toBeGreaterThan(antes);
  // Persistido no projeto exportado.
  const project = await exportar(page);
  const corredor = project.corridors[0].rooms.find(e => e.room === 2);
  expect(corredor.at).toBeCloseTo(depois, 2);
});

test('avisos de pendência levam ao campo faltante e se atualizam ao corrigir (RF-13)', async ({page}) => {
  await area(page, 'Pavimento').click();
  const aviso = page.locator('#floor-note');
  await expect(aviso).toContainText('Adicione os ambientes ao corredor.');

  // Pelo teclado: Tab até a ação do aviso, Enter leva ao botão que resolve a pendência.
  const acao = aviso.getByRole('button', {name: 'Adicionar ambiente ao corredor'});
  await acao.focus();
  await page.keyboard.press('Enter');
  const adicionar = page.getByRole('group', {name: '2. Ambientes no corredor'}).getByRole('button', {name: 'Adicionar ambiente ao corredor'});
  await expect(adicionar).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(aviso).not.toContainText('Adicione os ambientes ao corredor.');
  await expect(aviso).toContainText('Ambiente 1: Falta medir: Parede A → B.');
  await expect(aviso).toContainText('Falta a largura do corredor.');
  await expect(aviso).toContainText('Falta a altura do corredor.');

  // Largura: o foco vai ao campo e o aviso some ao digitar o valor (com o teclado).
  await aviso.getByRole('button', {name: 'Informar a largura do corredor'}).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('Largura entre as paredes (m)')).toBeFocused();
  await page.keyboard.type('2,4');
  await expect(aviso).not.toContainText('Falta a largura do corredor.');
  await expect(aviso).toContainText('Falta a altura do corredor.');

  await aviso.getByRole('button', {name: 'Informar a altura do corredor'}).click();
  await expect(page.getByLabel('Altura do piso ao teto (m)')).toBeFocused();
  await page.keyboard.type('2,7');
  await expect(aviso).not.toContainText('Falta a altura do corredor.');

  // Cotas: cada ação abre a cota exata, e o aviso passa para a próxima ao salvar.
  const dialog = page.getByRole('dialog');
  // A diagonal é calculada (paredes opostas iguais) e a distância até a porta é opcional: nenhuma das duas é "falta medir".
  const nomes = ['Parede A → B', 'Parede B → C', 'Parede C → D', 'Parede D → A', 'Largura da porta', 'Altura do forro', 'Altura da porta'];
  const valores = ['4', '3', '4', '3', '0,9', '2,7', '2,1'];
  for (const [i, nome] of nomes.entries()) {
    await expect(aviso).toContainText('Falta medir: ' + nome + '.');
    await aviso.getByRole('button', {name: 'Medir: ' + nome}).click();
    await expect(dialog.getByRole('heading', {name: nome})).toBeVisible();
    await expect(dialog.getByLabel('Medida em metros')).toBeFocused();
    await page.keyboard.type(valores[i]);
    await page.keyboard.press('Enter');
    await expect(dialog).toBeHidden();
  }
  await expect(aviso).toHaveText('Portas em verde e APs em azul.');
  await expect(aviso.getByRole('button')).toHaveCount(0);
});

test('vistas 2D e 3D do pavimento e do ambiente renderizam', async ({page}) => {
  await importDemo(page, 'Rede-Demo-Corredor.json');
  await area(page, 'Pavimento').click();
  const planta = page.getByRole('img', {name: /Vista de cima do corredor/});
  await expect(planta).toBeVisible();
  await expect(planta.locator('[data-n]')).toHaveCount(3);
  const maquete = page.getByRole('group', {name: 'Vista 3D do pavimento'});
  await expect(maquete).toBeVisible();
  expect((await maquete.boundingBox()).height).toBeGreaterThan(100);
  await expect(maquete.locator('canvas.v3-canvas')).toBeVisible();
  expect(await page.evaluate(() => document.querySelector('#floor-model').view3d.kind), 'WebGL 2 ativo').toBe('three');

  await area(page, 'Medir').click();
  await escolherAmbiente(page, 'Quarto 01 · demo');
  await expect(page.getByRole('img', {name: /Planta|Croqui|Ambiente/}).first()).toBeAttached();
  await page.getByText('Vista 3D do ambiente').click();
  const modelo = page.locator('#model-3d');
  await expect(modelo.locator('canvas.v3-canvas')).toBeVisible();
  expect((await modelo.boundingBox()).height).toBeGreaterThan(100);
});

test('sem rolagem horizontal nas 4 áreas', async ({page}) => {
  await importDemo(page, 'Rede-Demo-Corredor.json');
  for (const [nome] of AREAS) {
    await area(page, nome).click();
    const {scroll, client} = await page.evaluate(() => ({scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth}));
    expect(scroll, 'área ' + nome + ' transborda na horizontal').toBeLessThanOrEqual(client);
  }
});
