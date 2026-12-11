// Gera projetos sintéticos (fictícios) de 10, 30 e 100 ambientes para medir o desempenho do 3D em aparelhos reais.
// Os ambientes de 3,6 m a cada 3,8 m cabem os 100 em um só corredor (a posição da porta vai até 200 m).
// Uso: node docs/etapa-07/medicao/gerar-projetos.mjs   (escreve Rede-Teste-10.json, -30 e -100 ao lado deste arquivo)
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const aqui = path.dirname(fileURLToPath(import.meta.url));
const medida = metres => ({metres, method: 'trena'});

function projeto(n) {
  const salas = [...Array(n)].map((_, i) => ({
    name: 'Sala ' + (i + 1),
    measurements: {ab: medida(3.6), bc: medida(3.6), cd: medida(3.6), da: medida(3.6), ac: medida(5.091), offset: medida(1.3), door: medida(1), height: medida(2.7), doorHeight: medida(2.1)},
    ap: {name: 'AP-' + (i + 1), frequency: 5.18, eirp: 17, target: -67, loss: 12, x: 0.5, y: 0.5},
  }));
  const porLado = Math.ceil(n / 2);
  return {
    version: 1,
    rooms: salas,
    corridors: [{name: 'Corredor de teste', width: 2.4, height: 2.8, rooms: salas.map((_, i) => ({room: i, side: i < porLado ? -1 : 1, at: (i % porLado) * 3.8 + 2}))}],
    capacity: [{name: 'Grupo de teste', count: 20, peak: 50, internet: 1, intranet: 1}],
  };
}

for (const n of [10, 30, 100]) fs.writeFileSync(path.join(aqui, `Rede-Teste-${n}.json`), JSON.stringify(projeto(n), null, 1));
