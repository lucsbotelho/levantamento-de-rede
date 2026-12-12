// Exportações do RF-23: inventário de APs (CSV) e planta do pavimento (SVG autônomo). Sem DOM: recebem texto/dados.
import {validAP} from "./project.ts";
import {radiusFor} from "./wifi.js";
import {csvCell} from "./field.js";
import {capacityReport} from "./capacity-plan.js";
import {roomLabels} from "./report.js";

const round1 = n => Math.round(n * 10) / 10;

/** Uma linha por AP, com o que ele alcança (estimativa teórica) e quantos APs a capacidade pede para o ambiente. */
export function apInventoryCSV(project, {ignoreRoomIndex = -1, margin = NaN} = {}) {
 const labels = roomLabels(project.rooms);
 const needs = new Map(capacityReport(project, {labels, ignoreRoomIndex, margin}).rooms.map(r => [r.room, r.needed]));
 const rows = [['Ambiente', 'AP', 'Frequência (GHz)', 'EIRP (dBm)', 'Perda (dB)', 'Limiar (dBm)',
  'Alcance sinal Fraco ou melhor (m)', 'Alcance sinal Bom ou melhor (m)', 'Alcance sinal Muito bom (m)',
  'Posição no ambiente, largura (%)', 'Posição no ambiente, profundidade (%)', 'APs pedidos pela capacidade']];
 project.rooms.forEach((room, index) => {
  const ap = room.ap;
  if (index === ignoreRoomIndex || !ap || !validAP(ap)) return;
  rows.push([labels[index], ap.name, ap.frequency, ap.eirp, ap.loss, ap.target,
   round1(radiusFor(ap, 0)), round1(radiusFor(ap, 6)), round1(radiusFor(ap, 12)),
   Math.round(ap.x * 100), Math.round(ap.y * 100), needs.get(index) ?? '']);
 });
 return '﻿' + rows.map(row => row.map(csvCell).join(';')).join('\r\n') + '\r\n';
}

/**
 * Planta do pavimento como arquivo SVG avulso, a partir do SVG desenhado na tela (texto de `outerHTML`):
 * tira os atributos de interação (arrastar, seleção), declara o namespace e dá fonte própria, porque fora do app
 * não existem as regras de CSS que a tela usa.
 */
export function standalonePlanSvg(markup) {
 let svg = String(markup).trim();
 if (!/^<svg[\s>]/i.test(svg)) throw new Error('Não é um SVG.');
 svg = svg.replace(/\sdata-[a-z0-9-]+(="[^"]*")?/gi, '')
  .replace(/\sstyle="cursor:grab"/g, '')
  .replace(/\spointer-events="none"/g, '');
 const open = svg.match(/^<svg[^>]*>/i)[0];
 const view = open.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/);
 let head = open;
 if (!/xmlns=/.test(head)) head = head.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
 if (view && !/\swidth=/.test(head)) head = head.replace('<svg', '<svg width="' + view[1] + '" height="' + view[2] + '"');
 head = head.replace('<svg', '<svg font-family="system-ui,-apple-system,Segoe UI,Roboto,sans-serif"');
 const style = '<style>.fl-mono{font-family:ui-monospace,Menlo,Consolas,monospace;font-variant-numeric:tabular-nums}</style>';
 return '<?xml version="1.0" encoding="UTF-8"?>\n' + head + style + svg.slice(open.length);
}

export const planName = (date = new Date()) => {
 const pad = n => String(n).padStart(2, '0');
 return 'Rede-pavimento-' + date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate()) + '.svg';
};
export const inventoryName = (date = new Date()) => planName(date).replace('pavimento', 'aps').replace('.svg', '.csv');
