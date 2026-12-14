import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';

// A licença MIT do Three.js precisa viajar dentro do HTML autônomo (dist/index.html), que é o que se distribui.
test('o HTML autônomo carrega o aviso de licença MIT do Three.js', {skip: !existsSync('dist/index.html')}, () => {
  const html = readFileSync('dist/index.html', 'utf8');
  const bloco = html.match(/<script type="text\/plain" id="licencas-terceiros">([\s\S]*?)<\/script>/)?.[1];
  assert.ok(bloco, 'elemento #licencas-terceiros ausente');
  assert.match(bloco, /MIT License/);
  assert.match(bloco, /three\.js authors/);
  assert.match(bloco, /Permission is hereby granted/);
});

test('THIRD-PARTY-NOTICES.md registra a versão fixa do Three.js', () => {
  const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
  assert.match(pkg.devDependencies.three, /^\d+\.\d+\.\d+$/, 'versão exata');
  assert.ok(readFileSync('THIRD-PARTY-NOTICES.md', 'utf8').includes('three (Three.js) ' + pkg.devDependencies.three));
});

test('direitos reservados ao titular; o aviso de terceiros segue separado', () => {
  const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
  assert.equal(pkg.license, 'UNLICENSED');
  const licenca = readFileSync('LICENSE', 'utf8');
  assert.match(licenca, /Todos os direitos reservados/);
  assert.match(licenca, /All rights reserved/);
  assert.ok(!/Permission is hereby granted/.test(licenca), 'o LICENSE não pode conceder nada');
  assert.ok(readFileSync('THIRD-PARTY-NOTICES.md', 'utf8').includes('Licença MIT'));
});
