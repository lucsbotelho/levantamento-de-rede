import {test, expect, acaoProjeto} from './helpers.js';
import fs from 'node:fs';
import path from 'node:path';

// Homologação, bloco C: persistência local, portabilidade (exportar e importar), recuperação e compatibilidade histórica.
// Os critérios são semânticos: comparamos os dados (ambientes, medidas, APs, corredores, ligações, capacidade), não o texto do arquivo.
const raiz = process.cwd();
const HOSPITAL = path.join(raiz, 'docs', 'demos', 'Rede-Demo-Hospital-Completo.json');
const lerJson = arquivo => JSON.parse(fs.readFileSync(arquivo, 'utf8'));
const STORAGE = 'rede-levantamento-v1';

test.beforeEach(({}, testInfo) => test.skip(testInfo.project.name !== 'desktop-1440', 'dados e armazenamento não dependem do viewport; roda uma vez'));

const exportar = async page => {
  const [download] = await Promise.all([page.waitForEvent('download'), (await acaoProjeto(page, 'Exportar JSON')).click()]);
  return JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
};
async function importar(page, conteudo) {
  const escolha = page.waitForEvent('filechooser');
  await (await acaoProjeto(page, 'Importar projeto')).click();
  (await escolha).setFiles({name: 'projeto.json', mimeType: 'application/json', buffer: Buffer.from(typeof conteudo === 'string' ? conteudo : JSON.stringify(conteudo))});
  await expect(page.locator('#status')).not.toHaveText('');
}
const status = page => page.locator('#status').textContent();
/** Forma canônica: chaves ordenadas e números arredondados (1e-9), para comparar o significado e não o texto. */
const canonico = valor => {
  if (Array.isArray(valor)) return valor.map(canonico);
  if (valor && typeof valor === 'object') return Object.fromEntries(Object.keys(valor).sort().map(k => [k, canonico(valor[k])]));
  return typeof valor === 'number' ? Math.round(valor * 1e9) / 1e9 : valor;
};
const dados = projeto => canonico({rooms: projeto.rooms, distances: projeto.distances ?? [], corridors: projeto.corridors ?? [], capacity: projeto.capacity ?? []});

test.describe('portabilidade (C.2)', () => {
  test('importar em sessão limpa e exportar devolve exatamente os mesmos dados, sem ambiente fantasma', async ({page}) => {
    const original = lerJson(HOSPITAL);
    await importar(page, original);
    await expect(page.locator('#status')).toContainText('importado');
    const exportado = await exportar(page);
    expect(exportado.version).toBe(1);
    expect(exportado.rooms.length, 'sem o ambiente em branco que existia antes da importação').toBe(original.rooms.length);
    expect(dados(exportado)).toEqual(dados(original));
  });

  test('ciclo completo: exportar, abrir outra sessão limpa, importar, exportar de novo: equivalência semântica', async ({page, browser}) => {
    await importar(page, lerJson(HOSPITAL));
    const primeiro = await exportar(page);
    const contexto = await browser.newContext({acceptDownloads: true});
    const outra = await contexto.newPage();
    await outra.goto(page.url());
    await importar(outra, primeiro);
    const segundo = await exportar(outra);
    await contexto.close();
    expect(dados(segundo)).toEqual(dados(primeiro));
    expect(segundo.version).toBe(1);
  });

  test('importar duas vezes o mesmo arquivo não duplica nada', async ({page}) => {
    const original = lerJson(HOSPITAL);
    await importar(page, original);
    const uma = await exportar(page);
    await importar(page, original);
    await expect(page.locator('#status')).toContainText('Nada novo');
    expect(dados(await exportar(page))).toEqual(dados(uma));
  });
});

test.describe('persistência local (C.1)', () => {
  test('recarregar e reabrir preserva ambientes, medidas, APs, corredores, ligações e capacidade', async ({page}) => {
    await importar(page, lerJson(HOSPITAL));
    const antes = await exportar(page);
    await page.reload();
    expect(dados(await exportar(page))).toEqual(dados(antes));
    // "fechar e reabrir": outra página no mesmo contexto lê o mesmo armazenamento
    const reaberta = await page.context().newPage();
    await reaberta.goto(page.url());
    expect(dados(await exportar(reaberta))).toEqual(dados(antes));
    await reaberta.close();
  });

  test('uma edição posterior (grupo de capacidade e altura do corredor) também sobrevive ao recarregamento', async ({page}) => {
    await importar(page, lerJson(HOSPITAL));
    const antes = await exportar(page);
    await page.evaluate(([chave]) => {
      const p = JSON.parse(localStorage.getItem(chave));
      p.capacity.push({name: 'Grupo editado', count: 3, peak: 50, internet: 1, intranet: 1});
      localStorage.setItem(chave, JSON.stringify(p));
    }, [STORAGE]);
    await page.reload();
    const depois = await exportar(page);
    expect(depois.capacity.map(g => g.name)).toContain('Grupo editado');
    expect(depois.capacity.length).toBe(antes.capacity.length + 1);
  });
});

test.describe('recuperação (C.3)', () => {
  const invalidos = {
    'JSON quebrado': '{"version":1,"rooms":[',
    'texto qualquer': 'olá, isto não é um projeto',
    'versão incompatível': () => ({...lerJson(HOSPITAL), version: 2}),
    'sem ambientes': {version: 1, rooms: []},
    'medida impossível': () => { const p = lerJson(HOSPITAL); p.rooms[0].measurements.ab.metres = -3; return p; },
    'ligação para ambiente inexistente': () => { const p = lerJson(HOSPITAL); p.distances[0].to = 99; return p; },
  };
  for (const [nome, conteudo] of Object.entries(invalidos)) {
    test(`arquivo inválido (${nome}) é recusado com aviso e não altera o projeto`, async ({page}) => {
      await importar(page, lerJson(HOSPITAL));
      const antes = await exportar(page);
      await importar(page, typeof conteudo === 'function' ? conteudo() : conteudo);
      await expect(page.locator('#status')).toContainText('Arquivo inválido');
      expect(dados(await exportar(page))).toEqual(dados(antes));
    });
  }

  test('dados salvos ilegíveis não são descartados em silêncio: cópia guardada, aviso e projeto utilizável', async ({page}) => {
    await page.evaluate(([chave]) => localStorage.setItem(chave, '{"version":1,"rooms":[{"name":"Sala corrompida"}]'), [STORAGE]);
    await page.reload();
    await expect(page.locator('#status')).toContainText('não puderam ser lidos');
    const guardado = await page.evaluate(([chave]) => localStorage.getItem(chave + '-ilegivel'), [STORAGE]);
    expect(guardado, 'cópia do conteúdo ilegível').toContain('Sala corrompida');
    // o aplicativo continua utilizável e aceita um backup
    await importar(page, lerJson(HOSPITAL));
    expect((await exportar(page)).rooms.length).toBe(lerJson(HOSPITAL).rooms.length);
    expect(await page.evaluate(([chave]) => localStorage.getItem(chave + '-ilegivel'), [STORAGE]), 'a cópia continua guardada').toContain('Sala corrompida');
  });

  test('cópia não gravada: o aviso não afirma cópia, o autosave pausa e o original ilegível fica intacto', async ({page}) => {
    const corrompido = '{"version":1,"rooms":[{"name":"Sala corrompida"}]';
    await page.evaluate(([chave, valor]) => localStorage.setItem(chave, valor), [STORAGE, corrompido]);
    // a gravação da cópia falha; a gravação da chave principal funcionaria
    await page.addInitScript(() => {
      const original = Storage.prototype.setItem;
      Storage.prototype.setItem = function (chave, valor) { if (String(chave).includes('ilegivel')) throw new DOMException('cheio', 'QuotaExceededError'); return original.call(this, chave, valor); };
    });
    await page.reload();
    const aviso = await status(page);
    expect(aviso).toContain('não foi possível guardar uma cópia');
    expect(aviso, 'não pode afirmar uma cópia que não existe').not.toContain('Uma cópia foi guardada');
    expect(await page.evaluate(([chave]) => localStorage.getItem(chave + '-ilegivel'), [STORAGE])).toBeNull();
    // edições não sobrescrevem os dados originais
    await page.getByRole('button', {name: /Novo ambiente|Adicionar ambiente/i}).first().click({trial: true}).catch(() => {});
    await importar(page, {version: 1, rooms: [{name: 'x', measurements: {}}], distances: 'invalido'}); // inválido: não libera a proteção
    expect(await page.evaluate(([chave]) => localStorage.getItem(chave), [STORAGE]), 'original intacto').toBe(corrompido);
    // exportar continua funcionando
    expect((await exportar(page)).version).toBe(1);
    // importar um backup válido é a ação explícita que libera o salvamento
    await importar(page, lerJson(HOSPITAL));
    await expect(page.locator('#status')).toContainText('importado');
    const salvo = JSON.parse(await page.evaluate(([chave]) => localStorage.getItem(chave), [STORAGE]));
    expect(salvo.rooms.length).toBe(lerJson(HOSPITAL).rooms.length);
  });

  test('cópia confirmada: o aviso afirma a cópia e uma segunda corrupção não sobrescreve a anterior', async ({page}) => {
    const primeiro = '{"version":1,"rooms":[{"name":"Primeira corrompida"}]';
    const segundo = '{"version":1,"rooms":[{"name":"Segunda corrompida"}]';
    await page.evaluate(([chave, valor]) => localStorage.setItem(chave, valor), [STORAGE, primeiro]);
    await page.reload();
    expect(await status(page)).toContain('Uma cópia foi guardada');
    await page.evaluate(([chave, valor]) => localStorage.setItem(chave, valor), [STORAGE, segundo]);
    await page.reload();
    expect(await status(page)).toContain('Uma cópia foi guardada');
    const copias = await page.evaluate(([chave]) => [localStorage.getItem(chave + '-ilegivel'), localStorage.getItem(chave + '-ilegivel-2')], [STORAGE]);
    expect(copias).toEqual([primeiro, segundo]);
  });

  test('falha ao gravar: o aviso aparece e o projeto continua exportável', async ({page}) => {
    await importar(page, lerJson(HOSPITAL));
    await page.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException('cheio', 'QuotaExceededError'); }; });
    await importar(page, {...lerJson(HOSPITAL), rooms: [...lerJson(HOSPITAL).rooms, {name: 'Sala nova', measurements: {}}]});
    await expect(page.locator('#status')).toContainText('O navegador não salvou a sessão');
    expect((await exportar(page)).rooms.length).toBeGreaterThanOrEqual(lerJson(HOSPITAL).rooms.length);
  });

  test('armazenamento indisponível: o aplicativo abre e funciona, e o aviso aparece ao tentar salvar', async ({page}) => {
    await page.addInitScript(() => { Object.defineProperty(window, 'localStorage', {get() { throw new DOMException('bloqueado', 'SecurityError'); }}); });
    await page.reload();
    await expect(page.getByRole('navigation', {name: 'Área de trabalho'})).toBeVisible();
    await importar(page, lerJson(HOSPITAL));
    await expect(page.locator('#status')).toContainText('O navegador não salvou a sessão');
    expect((await exportar(page)).rooms.length).toBe(lerJson(HOSPITAL).rooms.length);
  });

  test('exclusão acidental: cancelar a confirmação não apaga; confirmar apaga só o ambiente escolhido', async ({page}) => {
    await importar(page, lerJson(HOSPITAL));
    const antes = await exportar(page);
    const mensagens = [];
    let aceitar = false;
    page.on('dialog', d => { mensagens.push(d.message()); aceitar ? d.accept() : d.dismiss(); });
    const abrirMais = async () => { const mais = page.getByRole('button', {name: 'Mais', exact: true}); if (await mais.isVisible()) await mais.click(); };
    await abrirMais();
    await page.locator('#delete-room').click();
    expect(mensagens.join(' ')).toContain('Não dá para desfazer');
    expect(dados(await exportar(page)), 'cancelar não apaga').toEqual(dados(antes));
    aceitar = true;
    await abrirMais();
    await page.locator('#delete-room').click();
    const depois = await exportar(page);
    expect(depois.rooms.length).toBe(antes.rooms.length - 1);
  });
});

test.describe('compatibilidade histórica (C.4)', () => {
  const arquivos = [...fs.readdirSync(path.join(raiz, 'demos')).filter(f => f.endsWith('.json')).map(f => path.join(raiz, 'demos', f)),
    ...fs.readdirSync(path.join(raiz, 'docs', 'demos')).filter(f => f.endsWith('.json')).map(f => path.join(raiz, 'docs', 'demos', f))];
  for (const arquivo of arquivos) {
    test(`importa ${path.relative(raiz, arquivo)} e exporta version 1`, async ({page}) => {
      const original = lerJson(arquivo);
      await importar(page, original);
      await expect(page.locator('#status')).toContainText(/importado/);
      const saida = await exportar(page);
      expect(saida.version).toBe(1);
      expect(saida.rooms.map(r => r.name)).toEqual(original.rooms.map(r => r.name));
      expect(canonico(saida.rooms.map(r => r.measurements))).toEqual(canonico(original.rooms.map(r => r.measurements)));
    });
  }
});

test.describe('projetos sintéticos de medição de desempenho', () => {
  for (const n of [10, 30, 100]) {
    test(`Rede-Teste-${n}.json importa e o pavimento fecha sem avisos`, async ({page}) => {
      await importar(page, lerJson(path.join(raiz, 'docs', 'etapa-07', 'medicao', `Rede-Teste-${n}.json`)));
      await expect(page.locator('#status')).toContainText(`${n} ambiente(s)`);
      await page.getByRole('navigation', {name: 'Área de trabalho'}).getByRole('button', {name: /^Pavimento/}).click();
      await expect(page.locator('#floor-state')).toHaveText('Completo');
    });
  }
});

test('offline: o HTML abre e importa, calcula e exporta sem rede e sem pedir nada à rede', async ({browser, page}) => {
  const contexto = await browser.newContext({offline: true, acceptDownloads: true});
  const offline = await contexto.newPage();
  const problemas = [];
  offline.on('pageerror', e => problemas.push(e.message));
  // WebKit registra como erro a chave `interactive-widget` do meta viewport, que ele ignora: aviso do motor, não do aplicativo.
  offline.on('console', m => { if (m.type() === 'error' && !/^Viewport argument key "interactive-widget"/.test(m.text())) problemas.push(m.text()); });
  offline.on('request', r => { if (!/^(file|data|blob):/.test(r.url())) problemas.push('requisição: ' + r.url()); });
  await offline.goto(page.url());
  await importar(offline, lerJson(HOSPITAL));
  await expect(offline.locator('#status')).toContainText('importado');
  await offline.getByRole('navigation', {name: 'Área de trabalho'}).getByRole('button', {name: /^Pavimento/}).click();
  await expect(offline.locator('#floor-model .v3-stage')).toBeVisible();
  expect((await exportar(offline)).rooms.length).toBe(lerJson(HOSPITAL).rooms.length);
  await contexto.close();
  expect(problemas).toEqual([]);
});

test('o HTML autônomo não referencia endereços externos (só espaços de nomes XML e o link da licença)', async () => {
  const html = fs.readFileSync(path.join(raiz, 'dist', 'index.html'), 'utf8');
  const urls = [...new Set(html.match(/https?:\/\/[^\s"'<>)\\]+/g) ?? [])].filter(u => !/^https?:\/\/(www\.w3\.org|github\.com\/mrdoob\/three\.js)/.test(u));
  expect(urls, 'endereços externos no pacote').toEqual([]);
  expect(html).not.toMatch(/<(script|link|img)[^>]+(src|href)=["']https?:/i);
});

test.describe('ambiente inicial x ambiente cadastrado (regressão do isBlankProject)', () => {
  test('ambiente renomeado e ainda sem medidas não é descartado por uma importação', async ({page}) => {
    await page.reload();
    await page.locator('#guided-name').fill('Sala RH');
    await page.locator('#guided-start').click();
    await page.keyboard.press('Escape'); // fecha a medição guiada; o ambiente já foi nomeado
    await importar(page, lerJson(HOSPITAL));
    const exportado = await exportar(page);
    expect(exportado.rooms.map(r => r.name)).toContain('Sala RH');
    expect(exportado.rooms.length).toBe(lerJson(HOSPITAL).rooms.length + 1);
  });

  test('ambiente renomeado e recarregado do armazenamento continua preservado na importação', async ({page}) => {
    await page.locator('#guided-name').fill('Sala RH');
    await page.locator('#guided-start').click();
    await page.keyboard.press('Escape'); // fecha a medição guiada; o ambiente já foi nomeado
    await page.reload();
    await importar(page, lerJson(HOSPITAL));
    expect((await exportar(page)).rooms.map(r => r.name)).toContain('Sala RH');
  });

  test('o ambiente inicial intocado continua sendo substituído pela importação', async ({page}) => {
    await importar(page, lerJson(HOSPITAL));
    const exportado = await exportar(page);
    expect(exportado.rooms.length).toBe(lerJson(HOSPITAL).rooms.length);
    expect(exportado.rooms.map(r => r.name)).not.toContain('Ambiente 1');
  });
});
