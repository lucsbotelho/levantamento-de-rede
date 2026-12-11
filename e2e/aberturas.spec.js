import {test, expect, medirTudo} from './helpers.js';
import fs from 'node:fs';

// RF-08, etapa C2: outras portas e aberturas, no fim da medição de um ambiente (painel de Revisão).

async function naRevisao(page) {
  await page.getByLabel('Nome do primeiro ambiente').fill('Sala');
  await page.getByRole('button', {name: 'Iniciar medições'}).click();
  await medirTudo(page);
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', {name: 'Revisão'})).toBeVisible();
  return dialog;
}
const salvo = page => page.evaluate(() => JSON.parse(localStorage.getItem('rede-levantamento-v1')).rooms[0].openings);

async function adicionar(dialog, parede, posicao, largura, altura) {
  await dialog.getByRole('button', {name: 'Adicionar outra porta ou abertura'}).click();
  await dialog.getByRole('combobox', {name: 'Parede'}).selectOption(parede);
  await dialog.getByLabel('Posição (m)').fill(posicao);
  await dialog.getByLabel('Largura (m)').fill(largura);
  await dialog.getByLabel('Altura (m)').fill(altura);
}

test.describe('Outras portas e aberturas (RF-08)', () => {
  test('adiciona, salva em metros, edita e a lista mostra os valores', async ({page}) => {
    const dialog = await naRevisao(page);
    await expect(dialog.getByRole('heading', {name: 'Outras portas e aberturas'})).toBeVisible();
    await adicionar(dialog, 'bc', '0,5', '1', '2,1');
    await expect(dialog.getByText('Posição: do canto B até a primeira borda.')).toBeVisible();
    await dialog.getByRole('button', {name: 'Salvar abertura'}).click();
    expect(await salvo(page)).toEqual([{wall: 'bc', offset: {metres: 0.5, method: 'trena'}, width: {metres: 1, method: 'trena'}, height: {metres: 2.1, method: 'trena'}}]);
    const item = dialog.getByRole('button', {name: /Abertura 1 · Parede B → C/});
    await expect(item).toContainText('largura 1 m');
    await item.click();
    await dialog.getByLabel('Largura (m)').fill('0,9');
    await dialog.getByRole('button', {name: 'Salvar abertura'}).click();
    expect((await salvo(page))[0].width.metres).toBe(0.9);
  });

  test('valor não entendido não salva; sobreposição avisa mas deixa salvar e marca para revisar', async ({page}) => {
    const dialog = await naRevisao(page);
    await adicionar(dialog, 'ab', '0,5', 'x', '2');
    await dialog.getByRole('button', {name: 'Salvar abertura'}).click();
    await expect(dialog.getByText('Informe a posição, a largura e a altura em metros.')).toBeVisible();
    expect(await salvo(page)).toBeUndefined();
    // A porta do corredor ocupa de 0,5 a 1,4 m da parede A → B.
    await dialog.getByLabel('Largura (m)').fill('1');
    await expect(dialog.getByRole('status').filter({hasText: 'se sobrepõe a a porta do corredor'})).toBeVisible();
    await dialog.getByRole('button', {name: 'Salvar abertura'}).click();
    await expect(dialog.getByRole('button', {name: /Abertura 1 · Parede A → B/})).toContainText('revisar');
    expect(await salvo(page)).toHaveLength(1);
  });

  test('excluir oferece Desfazer na própria seção; a abertura volta', async ({page}) => {
    const dialog = await naRevisao(page);
    await adicionar(dialog, 'cd', '0,2', '0,8', '2');
    await dialog.getByRole('button', {name: 'Salvar abertura'}).click();
    await dialog.getByRole('button', {name: /Abertura 1/}).click();
    await dialog.getByRole('button', {name: 'Excluir abertura'}).click();
    expect(await salvo(page)).toBeUndefined();
    await dialog.getByRole('button', {name: 'Desfazer'}).click();
    expect(await salvo(page)).toHaveLength(1);
  });

  test('o CSV do checklist traz as três cotas de cada abertura', async ({page}) => {
    const dialog = await naRevisao(page);
    await adicionar(dialog, 'da', '0,3', '0,7', '2');
    await dialog.getByRole('button', {name: 'Salvar abertura'}).click();
    await dialog.getByRole('button', {name: 'Concluir por agora'}).click();
    await page.getByText('Checklist de campo').first().click();
    const download = page.waitForEvent('download');
    await page.getByRole('button', {name: 'Exportar checklist em CSV'}).click();
    const csv = fs.readFileSync(await (await download).path(), 'utf8');
    for (const parte of ['posição', 'largura', 'altura']) expect(csv).toContain('Abertura 1 · Parede D → A · ' + parte);
  });
});
