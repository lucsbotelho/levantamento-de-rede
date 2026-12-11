import {test, expect, area, acaoProjeto, escolherAmbiente} from './helpers.js';
import fs from 'node:fs';
import path from 'node:path';

// AP no Wi-Fi: salvar habilita "Remover AP" na hora; campos decimais (vírgula/ponto, dBm negativo) e Capacidade.
const HOSPITAL = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'docs', 'demos', 'Rede-Demo-Hospital-Completo.json'), 'utf8'));

async function abrir(page) {
  const chooser = page.waitForEvent('filechooser');
  await (await acaoProjeto(page, 'Importar projeto')).click();
  await (await chooser).setFiles({name: 'h.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(HOSPITAL))});
  await expect(page.getByRole('status').filter({hasText: /importado|Nada novo/}).first()).toBeVisible();
}

async function exportado(page) {
  const download = page.waitForEvent('download');
  await (await acaoProjeto(page, 'Exportar JSON')).click();
  const projeto = JSON.parse(fs.readFileSync(await (await download).path(), 'utf8'));
  expect(projeto.version).toBe(1);
  return projeto;
}

async function digitar(page, id, texto) {
  const campo = page.locator('#' + id);
  await campo.click();
  await campo.press('Control+A');
  await campo.press('Delete');
  await page.keyboard.type(texto);
}

const quarto = projeto => projeto.rooms.find(r => r.name === 'Quarto 101');

test.describe('AP no Wi-Fi', () => {
  test.beforeEach(async ({page}) => {
    await abrir(page);
    await area(page, 'Wi-Fi').click();
    await escolherAmbiente(page, 'Quarto 101');
  });

  test('salvar habilita Remover AP imediatamente; remover atualiza a planta e persiste', async ({page}) => {
    const remover = page.locator('#ap-remove');
    await expect(remover).toBeDisabled();
    // posiciona, preenche, salva
    await page.locator('#ap-map svg polygon:visible').first().click();
    await digitar(page, 'ap-name', 'AP-TESTE');
    await digitar(page, 'ap-frequency', '5,18');
    await digitar(page, 'ap-eirp', '17,5');
    await digitar(page, 'ap-target', '-67,5');
    await digitar(page, 'ap-loss', '12,5');
    await page.locator('#ap-save').click();
    await expect(page.getByRole('status').filter({hasText: 'AP salvo'})).toBeVisible();
    await expect(remover).toBeEnabled(); // defeito: ficava desabilitado até reselecionar o ambiente
    expect(quarto(await exportado(page)).ap).toMatchObject({name: 'AP-TESTE', frequency: 5.18, eirp: 17.5, target: -67.5, loss: 12.5});
    // persistência
    await page.reload();
    await area(page, 'Wi-Fi').click();
    await escolherAmbiente(page, 'Quarto 101');
    await expect(remover).toBeEnabled();
    await expect(page.locator('#ap-name')).toHaveValue('AP-TESTE');
    // remoção, com a confirmação que já existe
    page.once('dialog', d => d.accept());
    await remover.click();
    await expect(remover).toBeDisabled();
    await expect(page.locator('#ap-summary')).toContainText('Marque a posição');
    expect(quarto(await exportado(page)).ap).toBeUndefined();
    await page.reload();
    await area(page, 'Wi-Fi').click();
    await escolherAmbiente(page, 'Quarto 101');
    await expect(remover).toBeDisabled();
  });

  test('a confirmação cancelada preserva o AP', async ({page}) => {
    await page.locator('#ap-map svg polygon:visible').first().click();
    await digitar(page, 'ap-name', 'AP-X');
    await digitar(page, 'ap-eirp', '15');
    await page.locator('#ap-save').click();
    await expect(page.locator('#ap-remove')).toBeEnabled();
    page.once('dialog', d => d.dismiss());
    await page.locator('#ap-remove').click();
    await expect(page.locator('#ap-remove')).toBeEnabled();
    expect(quarto(await exportado(page)).ap?.name).toBe('AP-X');
  });

  test('o nome do AP é preservado exatamente, inclusive com ponto, ao recarregar e reexportar', async ({page}) => {
    const nome = 'AP-U6.Pro · modelo 5.0 (Ala 2.1)';
    await page.locator('#ap-map svg polygon:visible').first().click();
    await digitar(page, 'ap-name', nome);
    await digitar(page, 'ap-frequency', '5.18');
    await digitar(page, 'ap-eirp', '17,5');
    await digitar(page, 'ap-target', '-67');
    await digitar(page, 'ap-loss', '0');
    await page.locator('#ap-save').click();
    await expect(page.getByRole('status').filter({hasText: 'AP salvo'})).toBeVisible();
    expect(quarto(await exportado(page)).ap.name).toBe(nome);
    await page.reload();
    await area(page, 'Wi-Fi').click();
    await escolherAmbiente(page, 'Quarto 101');
    await expect(page.locator('#ap-name')).toHaveValue(nome); // defeito: virava 'AP-U6,Pro · modelo 5.0 (Ala 2.1)'
    await expect(page.locator('#ap-frequency')).toHaveValue('5,18'); // numéricos seguem em vírgula
    expect(quarto(await exportado(page)).ap.name).toBe(nome);
  });
  test('campos do AP aceitam vírgula e ponto; dBm negativo; inválidos não salvam', async ({page}) => {
    const campos = {frequency: page.locator('#ap-frequency'), eirp: page.locator('#ap-eirp'), target: page.locator('#ap-target'), loss: page.locator('#ap-loss')};
    for (const c of Object.values(campos)) await expect(c).toHaveAttribute('type', 'text');
    await page.locator('#ap-map svg polygon:visible').first().click();
    await digitar(page, 'ap-name', 'AP-DEC');
    await digitar(page, 'ap-frequency', '2.437');
    await digitar(page, 'ap-eirp', '−3,5'); // sinal de menos tipográfico
    await digitar(page, 'ap-target', '-70.25');
    await digitar(page, 'ap-loss', '0');
    await page.locator('#ap-save').click();
    expect(quarto(await exportado(page)).ap).toMatchObject({frequency: 2.437, eirp: -3.5, target: -70.25, loss: 0});
    // inválido: não altera o que estava salvo
    await digitar(page, 'ap-target', '-');
    await page.locator('#ap-save').click();
    await expect(page.getByRole('status').filter({hasText: /confira os dados informados/})).toBeVisible();
    expect(quarto(await exportado(page)).ap.target).toBe(-70.25);
    // fora dos limites (-110 a -20)
    await digitar(page, 'ap-target', '-10');
    await page.locator('#ap-save').click();
    expect(quarto(await exportado(page)).ap.target).toBe(-70.25);
  });
});

test.describe('Modelos de AP (RF-14)', () => {
  test.beforeEach(async ({page}) => {
    await abrir(page);
    await area(page, 'Wi-Fi').click();
    await escolherAmbiente(page, 'Quarto 101');
  });

  test('escolher uma referência preenche EIRP e frequência e o AP salvo leva esses valores', async ({page}) => {
    await page.locator('#ap-map svg polygon:visible').first().click();
    await page.locator('#ap-model').selectOption({label: 'Referência genérica · 2,4 GHz · EIRP 20 dBm'});
    await expect(page.locator('#ap-tech')).not.toHaveJSProperty('open', true);
    await digitar(page, 'ap-name', 'AP-MOD');
    await page.locator('#ap-save').click();
    expect(quarto(await exportado(page)).ap).toMatchObject({name: 'AP-MOD', eirp: 20, frequency: 2.437});
  });

  test('guardar como modelo persiste no aparelho e dá para excluir', async ({page}) => {
    await page.locator('#ap-tech').evaluate(d => {d.open = true;});
    await digitar(page, 'ap-name', 'AP meu modelo');
    await digitar(page, 'ap-frequency', '5,2');
    await digitar(page, 'ap-eirp', '24,5');
    await page.locator('#ap-model-save').click();
    await expect(page.locator('#ap-model option', {hasText: 'AP meu modelo · EIRP 24,5 dBm'})).toHaveCount(1);
    await page.reload();
    await abrir(page);
    await area(page, 'Wi-Fi').click();
    await expect(page.locator('#ap-model option', {hasText: 'AP meu modelo'})).toHaveCount(1);
    await page.locator('#ap-model').selectOption({label: 'AP meu modelo · EIRP 24,5 dBm'});
    await page.locator('#ap-tech').evaluate(d => {d.open = true;});
    page.once('dialog', d => d.accept());
    await page.locator('#ap-model-remove').click();
    await expect(page.locator('#ap-model option', {hasText: 'AP meu modelo'})).toHaveCount(0);
  });

  test('modelo inválido não é guardado', async ({page}) => {
    await page.locator('#ap-tech').evaluate(d => {d.open = true;});
    await digitar(page, 'ap-name', 'AP ruim');
    await digitar(page, 'ap-eirp', '99');
    await page.locator('#ap-model-save').click();
    await expect(page.getByRole('status').filter({hasText: /Confira o nome, a EIRP/})).toBeVisible();
    await expect(page.locator('#ap-model option', {hasText: 'AP ruim'})).toHaveCount(0);
  });
});

test.describe('Sugerir posição do AP (RF-15)', () => {
  test.beforeEach(async ({page}) => {
    await abrir(page);
    await area(page, 'Wi-Fi').click();
    await escolherAmbiente(page, 'Quarto 101');
  });

  test('um toque coloca o AP no centro, dá para salvar e ajustar depois', async ({page}) => {
    await expect(page.locator('#ap-pos')).toContainText('Não marcada');
    await page.locator('#ap-suggest').click();
    await expect(page.locator('#ap-pos')).toHaveText('Marcada na planta');
    await expect(page.getByRole('status').filter({hasText: 'AP no centro do ambiente'})).toBeVisible();
    await digitar(page, 'ap-name', 'AP-CENTRO');
    await page.locator('#ap-model').selectOption({label: 'Referência genérica · 5 GHz · EIRP 23 dBm'});
    await page.locator('#ap-save').click();
    const ap = quarto(await exportado(page)).ap;
    expect(ap.x).toBeGreaterThan(0.1); expect(ap.x).toBeLessThan(0.9);
    expect(ap.y).toBeGreaterThan(0.1); expect(ap.y).toBeLessThan(0.9);
    // ajuste manual continua valendo: uma seta move o AP a partir do centro sugerido
    await page.locator('#ap-map svg').focus();
    await page.keyboard.press('ArrowRight');
    await page.locator('#ap-save').click();
    expect(quarto(await exportado(page)).ap.x).toBeGreaterThan(ap.x);
  });
});

test.describe('Perfis de capacidade (RF-16)', () => {
  test.beforeEach(async ({page}) => { await abrir(page); await area(page, 'Capacidade').click(); });

  test('o perfil preenche pico e demandas, foca a quantidade, e o grupo salvo leva os valores editados', async ({page}) => {
    await page.locator('#capacity-profile').selectOption({label: 'Enfermagem'});
    await expect(page.locator('#capacity-name')).toHaveValue('Enfermagem');
    await expect(page.locator('#capacity-peak')).toHaveValue('60');
    await expect(page.locator('#capacity-intranet')).toHaveValue('2');
    await expect(page.locator('#capacity-profile-note')).toContainText('prontuário');
    await expect(page.locator('#capacity-count')).toBeFocused();
    await page.locator('#capacity-count').fill('8');
    await digitar(page, 'capacity-peak', '45,5');
    await page.getByRole('button', {name: 'Adicionar grupo'}).click();
    const grupo = (await exportado(page)).capacity.find(g => g.name === 'Enfermagem');
    expect(grupo).toMatchObject({count: 8, peak: 45.5, internet: 1, intranet: 2});
    await expect(page.locator('#capacity-profile')).toHaveValue('');
    await expect(page.locator('#capacity-profile-note')).toHaveText('');
  });

  test('cada campo tem uma frase de ajuda ligada a ele', async ({page}) => {
    for (const campo of ['count', 'peak', 'internet', 'intranet']) {
      const ajuda = page.locator('#capacity-' + campo + '-help');
      await expect(ajuda).not.toBeEmpty();
      await expect(page.locator('#capacity-' + campo)).toHaveAttribute('aria-describedby', 'capacity-' + campo + '-help');
    }
  });
});

test.describe('Capacidade: campos decimais', () => {
  test.beforeEach(async ({page}) => { await abrir(page); await area(page, 'Capacidade').click(); });

  test('percentual, Mb/s e margem aceitam vírgula; quantidade segue inteira', async ({page}) => {
    await page.locator('#capacity-name').fill('Grupo de teste');
    await page.locator('#capacity-count').fill('10');
    await digitar(page, 'capacity-peak', '55,5');
    await digitar(page, 'capacity-internet', '1,25');
    await digitar(page, 'capacity-intranet', '0.5');
    await page.getByRole('button', {name: 'Adicionar grupo'}).click();
    const item = (await exportado(page)).capacity.find(g => g.name === 'Grupo de teste');
    expect(item).toMatchObject({count: 10, peak: 55.5, internet: 1.25, intranet: 0.5});
    await digitar(page, 'capacity-margin', '30,5');
    await expect(page.getByText('Margem de 30,5%')).toBeVisible();
    await digitar(page, 'capacity-margin', '301');
    await expect(page.getByText('Informe de 0 a 300%')).toBeVisible();
  });

  test('remover grupo pede confirmação: cancelar preserva, confirmar remove', async ({page}) => {
    const antes = (await exportado(page)).capacity.length;
    page.once('dialog', d => d.dismiss());
    await page.getByRole('button', {name: /^Remover Celulares/}).click();
    expect((await exportado(page)).capacity.length).toBe(antes);
    page.once('dialog', d => { expect(d.message()).toContain('Celulares de colaboradores'); d.accept(); });
    await page.getByRole('button', {name: /^Remover Celulares/}).click();
    expect((await exportado(page)).capacity.length).toBe(antes - 1);
  });

  test('valores negativos ou fora da faixa não criam grupo', async ({page}) => {
    const antes = (await exportado(page)).capacity.length;
    await page.locator('#capacity-name').fill('Inválido');
    await page.locator('#capacity-count').fill('5');
    await digitar(page, 'capacity-peak', '101');
    await digitar(page, 'capacity-internet', '1');
    await digitar(page, 'capacity-intranet', '1');
    await page.getByRole('button', {name: 'Adicionar grupo'}).click();
    expect((await exportado(page)).capacity.length).toBe(antes);
    await digitar(page, 'capacity-peak', '50');
    await digitar(page, 'capacity-internet', '-1');
    await page.getByRole('button', {name: 'Adicionar grupo'}).click();
    expect((await exportado(page)).capacity.length).toBe(antes);
  });
});

test.describe('AP pelo teclado', () => {
  test('setas posicionam o AP, Shift anda mais, e o limite do ambiente é respeitado', async ({page}) => {
    await abrir(page);
    await area(page, 'Wi-Fi').click();
    await escolherAmbiente(page, 'Quarto 101');
    const svg = page.locator('#ap-map svg');
    await svg.focus();
    await expect(svg).toBeFocused();
    await expect(page.locator('#ap-pos')).toContainText('Não marcada');
    await page.keyboard.press('ArrowRight'); // primeira seta coloca o AP no centro
    await expect(page.locator('#ap-pos')).toContainText('Marcada');
    await expect(svg).toBeFocused(); // a planta é refeita; o foco volta
    const antes = await page.locator('#ap-map svg circle').last().getAttribute('cx');
    await page.keyboard.press('ArrowRight');
    const depois = await page.locator('#ap-map svg circle').last().getAttribute('cx');
    expect(Number(depois)).toBeGreaterThan(Number(antes));
    await page.keyboard.press('Shift+ArrowRight');
    const maior = await page.locator('#ap-map svg circle').last().getAttribute('cx');
    expect(Number(maior) - Number(depois)).toBeGreaterThan(Number(depois) - Number(antes));
    for (let i = 0; i < 60; i++) await page.keyboard.press('Shift+ArrowRight');
    await expect(page.getByRole('status').filter({hasText: 'Limite do ambiente'})).toBeVisible();
    await digitar(page, 'ap-name', 'AP-TECLADO');
    await digitar(page, 'ap-eirp', '15');
    await page.locator('#ap-save').click();
    expect(quarto(await exportado(page)).ap?.name).toBe('AP-TECLADO');
  });
});
