// Relatório final (RF-22): HTML autônomo e imprimível a partir do projeto. Puro: recebe dados, devolve texto; não lê a tela.
// Só afirma o que está no projeto. Cota "registrada" não é "validada", e alcance de Wi-Fi é estimativa teórica.
import {toleranceOf, validAP} from "./project.ts";
import {fieldRows} from "./field.js";
import {openingRows} from "./openings.js";
import {croqui} from "./room-drawings.js";
import {radiusFor} from "./wifi.js";
import {stepStatus} from "./steps.js";
import {capacityReport} from "./capacity-plan.js";
import {floorScenes, planSvg, isoSvg, coverageRows} from "./floor-export.js";

const ESCAPES = {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'};
export const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ESCAPES[c]);

const num = (n, digits = 2) => Number(n).toLocaleString('pt-BR', {maximumFractionDigits: digits});
const metres = n => num(n, 4) + ' m';
const STATE = {done: 'Concluída', pending: 'Pendente', review: 'A revisar'};

const pad = n => String(n).padStart(2, '0');
/** Rede-relatorio-2026-12-12.html (data local). */
export function reportName(date = new Date()) {
 return 'Rede-relatorio-' + date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate()) + '.html';
}

/** Nome único para o relatório: repete o critério de `roomLabel` do app (duplicados ganham "(1)", "(2)"). */
export function roomLabels(rooms) {
 return rooms.map((room, index) => {
  const same = rooms.flatMap((r, i) => r.name === room.name ? [i] : []);
  return same.length === 1 ? room.name : room.name + ' (' + (same.indexOf(index) + 1) + ')';
 });
}

function table(headers, rows, caption) {
 const head = '<tr>' + headers.map(h => '<th scope="col">' + esc(h) + '</th>').join('') + '</tr>';
 const body = rows.map(row => '<tr>' + row.map(cell => '<td>' + esc(cell) + '</td>').join('') + '</tr>').join('');
 return '<table><caption>' + esc(caption) + '</caption><thead>' + head + '</thead><tbody>' + body + '</tbody></table>';
}

function roomSection(room, label, tolerance) {
 const rows = fieldRows(room, tolerance);
 const open = openingRows(room, tolerance);
 const counted = rows.filter(r => r.counted);
 const done = counted.filter(r => r.value).length;
 const pending = rows.filter(r => r.status === 'Pendente').length;
 const review = rows.filter(r => r.status === 'Revisar').length;
 const summary = done + ' de ' + counted.length + ' cotas registradas' +
  (review ? ', ' + review + ' a revisar' : '') + (pending ? ', ' + pending + ' pendentes' : '') + '.';
 let html = '<section class="room"><h3>' + esc(label) + '</h3><p>' + esc(summary) + '</p>';
 html += '<div class="sketch">' + croqui(room.measurements, null, null, true, room.openings ?? []) + '</div>';
 html += table(['Cota', 'Medida', 'Estado', 'Observação'],
  rows.map(r => [r.label, r.value ? metres(r.value.metres) : '—', r.status === 'Opcional' ? 'Opcional (porta no meio da parede)' : r.status === 'Calculada' ? 'Calculada pelas paredes' : r.status, r.issue || '']), 'Cotas de ' + label);
 if (open.length) {
  html += table(['Abertura', 'Posição', 'Largura', 'Altura', 'Estado', 'Observação'],
   open.map(o => [o.label, metres(o.opening.offset.metres), metres(o.opening.width.metres), metres(o.opening.height.metres), o.status, o.issue || '']),
   'Aberturas extras de ' + label);
 }
 if (room.notes?.trim()) html += '<p class="notes"><strong>Observações:</strong> ' + esc(room.notes.trim()) + '</p>';
 return html + '</section>';
}

function corridorSection(project, labels) {
 const corridors = project.corridors ?? [];
 let html = '<section><h2>Pavimento</h2>';
 if (!corridors.length) html += '<p>Nenhum corredor montado.</p>';
 corridors.forEach((corridor, i) => {
  const name = corridor.name?.trim() || 'Corredor ' + (i + 1);
  const dims = 'Largura ' + (corridor.width === null ? 'não informada' : metres(corridor.width)) +
   ' · pé-direito ' + (corridor.height === null ? 'não informado' : metres(corridor.height));
  html += '<h3>' + esc(name) + '</h3><p>' + esc(dims) + '</p>';
  html += table(['Ambiente', 'Lado', 'Posição da porta'],
   corridor.rooms.filter(cr => labels[cr.room]).map(cr =>
    [labels[cr.room], cr.side === -1 ? 'Cima' : 'Baixo', cr.at === null ? 'Não informada' : metres(cr.at) + ' desde o início']),
   'Ambientes de ' + name);
 });
 const distances = (project.distances ?? []).filter(d => labels[d.from] && labels[d.to]);
 if (distances.length) {
  html += table(['De', 'Ponto', 'Para', 'Ponto', 'Medida', 'Tipo'],
   distances.map(d => [labels[d.from], d.start, labels[d.to], d.end, metres(d.metres), d.kind === 'reta' ? 'Reta' : 'Percurso']),
   'Distâncias medidas entre ambientes');
 }
 return html + '</section>';
}

/** Planta de cima com APs e cobertura, e vista 3D isométrica, por corredor. Só o que tem posição e medidas completas. */
function planSection(project, labels, ignoreRoomIndex) {
 const scenes = floorScenes(project, {labels, ignoreRoomIndex});
 if (!scenes.length) return '';
 let html = '<section><h2>Planta com os pontos Wi-Fi</h2>';
 scenes.forEach((scene, i) => {
  const rows = coverageRows(scene);
  html += '<div class="room"><h3>' + esc(scene.name) + '</h3><div class="sketch">' + planSvg(scene, {idPrefix: 'plan' + i}) + '</div>';
  if (rows.length) html += table(['Ambiente', 'AP', 'Distância ao canto mais distante', 'Sinal nesse ponto'], rows, 'Cobertura de ' + scene.name);
  html += '<h3>Vista 3D</h3><div class="sketch">' + isoSvg(scene, {idPrefix: 'iso' + i}) + '</div>';
  if (scene.skipped.length) html += '<p class="note">Fora da planta por falta de posição ou medidas: ' + esc(scene.skipped.join(', ')) + '.</p>';
  html += '</div>';
 });
 return html + '<p class="note">A cobertura é teórica, em espaço livre, sem paredes nem móveis. As cores são relativas ao limiar de cada AP. O arquivo "Exportar vista 3D" traz esta vista interativa.</p></section>';
}

function wifiSection(project, labels) {
 const aps = project.rooms.flatMap((room, i) => room.ap && validAP(room.ap) ? [{room: labels[i], ap: room.ap}] : []);
 let html = '<section><h2>Wi-Fi</h2>';
 if (!aps.length) return html + '<p>Nenhum ponto de acesso (AP) cadastrado.</p></section>';
 html += table(['Ambiente', 'AP', 'Frequência', 'EIRP', 'Perda', 'Limiar', 'Alcance, sinal Fraco ou melhor', 'Alcance, sinal Bom ou melhor', 'Alcance, sinal Muito bom'],
  aps.map(({room, ap}) => [room, ap.name, num(ap.frequency, 3) + ' GHz', num(ap.eirp) + ' dBm', num(ap.loss) + ' dB', num(ap.target) + ' dBm',
   num(radiusFor(ap, 0), 1) + ' m', num(radiusFor(ap, 6), 1) + ' m', num(radiusFor(ap, 12), 1) + ' m']),
  'Inventário de APs');
 return html + '<p class="note">Alcance teórico em espaço livre, sem paredes nem móveis. As faixas Fraco, Bom e Muito bom são relativas ao limiar de cada AP (limiar, +6 e +12 dB). É uma estimativa, não uma medição de sinal; confira em campo.</p></section>';
}

function capacitySection(project, margin, labels, ignoreRoomIndex) {
 const groups = project.capacity ?? [];
 let html = '<section><h2>Capacidade</h2>';
 if (!groups.length) return html + '<p>Nenhum grupo de uso cadastrado.</p></section>';
 const calc = groups.map(g => {
  const active = Math.ceil(g.count * g.peak / 100);
  return {g, active, wan: active * g.internet, lan: active * g.intranet};
 });
 const sum = key => calc.reduce((total, row) => total + row[key], 0);
 html += table(['Grupo', 'Dispositivos', 'Pico', 'Ativos no pico', 'Internet por dispositivo', 'Intranet por dispositivo', 'Internet no pico', 'Intranet no pico'],
  calc.map(({g, active, wan, lan}) => [g.name, num(g.count), num(g.peak) + '%', num(active), num(g.internet) + ' Mb/s', num(g.intranet) + ' Mb/s', num(wan) + ' Mb/s', num(lan) + ' Mb/s']),
  'Grupos de uso');
 const lines = [['Dispositivos no pico', num(sum('active'))], ['Internet no pico', num(sum('wan')) + ' Mb/s'], ['Intranet no pico', num(sum('lan')) + ' Mb/s']];
 if (Number.isFinite(margin) && margin >= 0 && margin <= 300) {
  lines.splice(1, 0, ['Internet com margem de ' + num(margin) + '%', num(sum('wan') * (1 + margin / 100)) + ' Mb/s']);
 }
 html += '<dl class="totals">' + lines.map(([k, v]) => '<div><dt>' + esc(k) + '</dt><dd>' + esc(v) + '</dd></div>').join('') + '</dl>';
 const plan = capacityReport(project, {labels, ignoreRoomIndex, margin});
 const sentences = [...plan.rooms.map(r => r.text), ...(plan.unlinked ? [plan.unlinked.text] : []), plan.link.text];
 html += '<h3>Em palavras</h3><ul>' + sentences.map(t => '<li>' + esc(t) + '</li>').join('') + '</ul>' +
  '<p class="note">Estimativa com ' + esc(num(plan.plan.clientsPerAp)) + ' dispositivos e ' + esc(num(plan.plan.apMbps)) +
  ' Mb/s por AP (premissas do projeto, editáveis). "Pelo menos" é um piso, não um projeto de rede.</p>';
 return html + '<p class="note">Cenário com picos simultâneos entre todos os grupos. Os valores por perfil são estimativas iniciais, editáveis; confirme com a operação do local.</p></section>';
}

const STYLE = `
@page{size:A4;margin:16mm 14mm}
*{box-sizing:border-box}
body{font:14px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#1b1f24;background:#fff;margin:0 auto;max-width:190mm;padding:16px}
h1{font-size:24px;margin:0 0 4px}h2{font-size:19px;margin:28px 0 8px;border-bottom:2px solid #1b1f24;padding-bottom:4px}h3{font-size:16px;margin:18px 0 6px}
table{border-collapse:collapse;width:100%;margin:8px 0 12px;font-size:13px}
caption{text-align:left;font-weight:600;padding:4px 0}
th,td{border:1px solid #5b6570;padding:4px 6px;text-align:left;vertical-align:top}th{background:#e8ebef}
.meta,.note{color:#3d4650;font-size:13px}.sketch svg{max-width:100%;height:auto;border:1px solid #c5cbd2}
.room{break-inside:avoid-page;margin-bottom:20px}.totals{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:8px;margin:8px 0}
.totals div{border:1px solid #5b6570;padding:6px 8px}.totals dt{font-size:12px}.totals dd{margin:0;font-size:17px;font-weight:600}
.print{margin:12px 0}.print button{font:inherit;padding:8px 14px;cursor:pointer}
@media print{.print{display:none}body{padding:0;max-width:none}tr,.sketch{break-inside:avoid}h2,h3,caption{break-after:avoid}}
`;

/**
 * Monta o documento HTML completo.
 * `ignoreRoomIndex`: ambiente de exemplo (não entra). `date`: texto da data de geração. `margin`: margem de internet (%), opcional.
 */
export function buildReport(project, {date = '', ignoreRoomIndex = -1, margin = NaN} = {}) {
 const kept = project.rooms.map((room, index) => index).filter(i => i !== ignoreRoomIndex);
 const all = roomLabels(project.rooms);
 const labels = all.map((label, i) => i === ignoreRoomIndex ? '' : label);
 const tolerance = toleranceOf(project);
 const status = stepStatus(project, ignoreRoomIndex);
 const title = 'Relatório do levantamento de rede';

 let body = '<h1>' + esc(title) + '</h1>';
 body += '<p class="meta">' + (date ? 'Gerado em ' + esc(date) + '. ' : '') + kept.length + (kept.length === 1 ? ' ambiente' : ' ambientes') +
  ' · tolerância das cotas de encaixe: ' + esc(num(tolerance * 100, 1)) + ' cm.</p>';
 body += '<p class="print"><button type="button" onclick="window.print()">Imprimir ou salvar em PDF</button></p>';
 body += '<section><h2>Estado do levantamento</h2>' +
  table(['Etapa', 'Estado', 'Detalhe'], status.map(s => [s.label, STATE[s.state] ?? s.state, s.detail ?? '']), 'Etapas do trabalho') +
  '<p class="note">"Registrada" significa que a cota foi anotada, não que foi conferida em campo.</p></section>';
 body += '<section><h2>Ambientes</h2>' + (kept.length ? kept.map(i => roomSection(project.rooms[i], labels[i], tolerance)).join('') : '<p>Nenhum ambiente medido.</p>') + '</section>';
 body += corridorSection(project, labels) + planSection(project, all, ignoreRoomIndex) + wifiSection(project, labels) + capacitySection(project, margin, labels, ignoreRoomIndex);

 return '<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
  '<title>' + esc(title) + '</title><style>' + STYLE + '</style></head><body>' + body + '</body></html>';
}
