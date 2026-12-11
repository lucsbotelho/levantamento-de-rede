// Camada 2D sobre o desenho 3D: rótulos, pontos de AP, linhas de chamada, cotas e traço do teste de sinal.
// Pura: recebe modelo, câmera e janela, devolve primitivas em pixels. Serve os dois renderizadores.
import {project, occluded} from "./camera.js";

export const DEFAULT_LAYERS = {rooms: true, hall: true, walls: true, doors: true, aps: true, coverage: true, names: true, dims: false, ceiling: false, waves: true};

const fmt = metres => metres.toLocaleString('pt-BR', {maximumFractionDigits: 3}) + ' m';

/** Posiciona rótulos sem sobreposição: selecionado, ambientes, APs e por fim o corredor. Oculta o que estiver atrás de parede. */
export function placeLabels({model, camera, viewport, selected, layers = DEFAULT_LAYERS, fontSize = 13}) {
 const charW = fontSize * .6, lineH = fontSize + 4;
 const to2 = p => project(camera, p, viewport);
 const items = [];
 if (layers.names) {
  for (const room of model.rooms) items.push({id: 'room-' + room.index, kind: 'room', room: room.index, text: room.name, anchor: [...room.centre, room.height], rank: room.index === selected ? -1 : 0, selected: room.index === selected});
  if (model.hall) items.push({id: 'hall', kind: 'hall', room: null, text: 'Corredor · ' + model.hall.depth.toLocaleString('pt-BR') + ' m', anchor: [(model.hall.left + model.hall.right) / 2, model.hall.depth / 2, model.hall.height], rank: 2});
 }
 if (layers.aps) for (const room of model.rooms) if (room.ap) items.push({id: 'ap-' + room.index, kind: 'ap', room: room.index, text: room.ap.name ?? 'AP', anchor: [...room.ap.point, room.height], rank: 1, ap: true});
 const placed = [], out = [];
 const hit = box => placed.some(o => box[0] < o[2] && box[2] > o[0] && box[1] < o[3] && box[3] > o[1]);
 const inside = box => box[0] >= 0 && box[2] <= viewport.w && box[1] >= 0 && box[3] <= viewport.h;
 const located = items.map(item => {
  const [u, v] = to2(item.anchor);
  return {...item, u, v, label: item.text.length > 38 ? item.text.slice(0, 37) + '…' : item.text, hidden: occluded(camera, item.anchor, model.walls)};
 });
 for (const item of located.filter(i => i.ap && !i.hidden)) placed.push([item.u - 6, item.v - 6, item.u + 6, item.v + 6]);
 for (const item of located.sort((a, b) => a.rank - b.rank || a.id.localeCompare(b.id, 'en', {numeric: true}))) {
  const base = item.v + (item.ap ? -9 : 0), offsets = item.ap ? [0, -lineH, lineH + 4, -2 * lineH] : [0, lineH, -lineH, 2 * lineH, -2 * lineH];
  let chosen = null;
  if (!item.hidden) for (const label of [item.label, ...(item.kind === 'room' && item.label.length > 12 ? [item.label.split(' · ')[0], item.label.slice(0, 10) + '…'] : [])]) {
   const half = label.length * charW / 2 + 3, x = Math.max(half, Math.min(viewport.w - half, item.u));
   for (const dy of offsets) {
    const y = base + dy, box = [x - half, y - fontSize, x + half, y + 4];
    if (inside(box) && !hit(box)) { chosen = {x, y, label, box}; break; }
   }
   if (chosen) break;
  }
  if (chosen) placed.push(chosen.box);
  out.push({...item, chosen});
 }
 return out;
}

/** Cotas medidas (não calculadas): paredes do ambiente selecionado, altura do forro, porta e corredor. Linhas de cota em pixels. */
export function dimensionLines({model, camera, viewport, selected}) {
 const to2 = p => project(camera, p, viewport);
 const lines = [];
 const dimension = (p, q, text, offset, tone = 'dim') => {
  const [ax, ay] = p, [bx, by] = q, length = Math.hypot(bx - ax, by - ay);
  if (length < 24) return;
  const nx = -(by - ay) / length * offset, ny = (bx - ax) / length * offset;
  lines.push({a: [ax, ay], b: [bx, by], offset: [nx, ny], text, tone, mid: [(ax + bx) / 2 + nx, (ay + by) / 2 + ny]});
 };
 const room = model.rooms[selected];
 if (room?.measurements) {
  const keys = ['ab', 'bc', 'cd', 'da'], m = room.measurements;
  const pts = room.floor.map(p => to2([...p, 0])), mid = pts.reduce(([x, y], [u, v]) => [x + u / 4, y + v / 4], [0, 0]);
  pts.forEach((p, i) => {
   const q = pts[(i + 1) % 4], metres = m[keys[i]]?.metres;
   if (metres === undefined) return;
   const cross = (q[0] - p[0]) * (mid[1] - p[1]) - (q[1] - p[1]) * (mid[0] - p[0]);
   dimension(p, q, fmt(metres), cross > 0 ? -16 : 16);
  });
  const rightmost = pts.reduce((best, p, i) => p[0] > pts[best][0] ? i : best, 0);
  dimension(to2([...room.floor[rightmost], room.height]), pts[rightmost], fmt(room.height), -22);
  if (room.door && m.door) {
   const {start, end, top} = room.door;
   dimension(to2([...start, top]), to2([...end, top]), fmt(m.door.metres), -12, 'door');
   dimension(to2([...end, top]), to2([...end, 0]), fmt(top), 12, 'door');
  }
 }
 if (model.hall) {
  const {right, depth, height} = model.hall;
  dimension(to2([right, 0, 0]), to2([right, depth, 0]), 'largura ' + fmt(depth), 18);
  dimension(to2([right, depth, height]), to2([right, depth, 0]), 'altura ' + fmt(height), -18);
 }
 return lines;
}

/** Pontos e linhas de chamada dos APs e traço do teste de sinal. */
export function apMarkers({model, camera, viewport, labels, link, layers = DEFAULT_LAYERS}) {
 const to2 = p => project(camera, p, viewport);
 const aps = layers.aps ? model.rooms.filter(r => r.ap).map(room => {
  const [x, y] = to2([...room.ap.point, room.height]);
  const label = labels.find(l => l.id === 'ap-' + room.index)?.chosen;
  const leader = label && Math.abs(label.y - (y - 9)) > 1 ? {x1: x, y1: y, x2: label.x, y2: label.y + (label.y < y ? 4 : -9)} : null;
  return {room: room.index, name: room.ap.name, x, y, leader};
 }) : [];
 const trace = link ? link.map(to2) : null;
 return {aps, trace};
}
