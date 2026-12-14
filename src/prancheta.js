// Prancheta da medição guiada: lista de cotas e croqui em escala. Só lê os dados; não mexe em geometria nem em cálculo.
// O SVG usa um viewBox em pixels do tamanho real do espaço (escala explícita): a grade, a barra de escala e o desenho
// saem do mesmo `k` (px por metro) e são refeitos quando o espaço muda, então nunca divergem.
import {steps, geometry, diagonalOf, doorOffset} from "./project.ts";
import {fieldRows} from "./field.js";
import {DRAW} from "./draw-colors.js";

export const WALL_KEYS = ['ab', 'bc', 'cd', 'da'];
export const WALL_NAMES = ['A–B', 'B–C', 'C–D', 'D–A'];
const CORNERS = 'ABCD';
const GROUPS = [['Paredes', 0, 4], ['Conferência', 4, 5], ['Porta e forro', 5, 9]];
const STATE_TEXT = {ok: 'Salva', rev: 'Salva · revisar', cur: 'Em edição', pen: 'Pendente', opt: 'Opcional', calc: 'Calculada'};
const C = {ink: DRAW.wall, ink2: DRAW.dim, ink3: DRAW.ink3, guide: DRAW.guide, accent: DRAW.ap, band: DRAW.band,
 ok: DRAW.door, warn: DRAW.warn, warnInk: DRAW.warnMark, grid: DRAW.grid, canvas: DRAW.canvas};

const esc = text => String(text).replace(/[&<>"]/g, ch => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[ch]));
const num = value => Math.round(value * 100) / 100;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export const formatMetres = value => value.toLocaleString('pt-BR', {minimumFractionDigits: 2, maximumFractionDigits: 4}) + ' m';

/** Cotas salvas com o rascunho da cota ativa por cima (como o croqui antigo fazia). */
export function applyDraft(measurements, active, draft) {
 return draft === null || draft === undefined || !active ? measurements : {...measurements, [active]: {metres: draft}};
}

/** Gira e espelha [A,B,C,D] para A na origem, B sobre +x e C/D abaixo: o ambiente sempre lido como no mockup. */
export function orient(points) {
 const [a, b] = points;
 const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
 const cos = Math.cos(-angle), sin = Math.sin(-angle);
 const turned = points.map(([x, y]) => [(x - a[0]) * cos - (y - a[1]) * sin, (x - a[0]) * sin + (y - a[1]) * cos]);
 return turned[2][1] + turned[3][1] < 0 ? turned.map(([x, y]) => [x, -y]) : turned;
}

/**
 * Contorno em metros. Com a diagonal e cotas compatíveis, o contorno calculado do app (girado);
 * sem ela, um retângulo presumido ('provisional'); com cotas que não fecham, 'incompatible'.
 */
export function planShape(measurements) {
 const points = geometry(measurements);
 if (points) return {points: orient(points), kind: 'calculated'};
 const width = measurements.ab?.metres ?? measurements.cd?.metres ?? 4;
 const depth = measurements.bc?.metres ?? measurements.da?.metres ?? 3;
 return {points: [[0, 0], [width, 0], [width, depth], [0, depth]], kind: points === false ? 'incompatible' : 'provisional'};
}

/** Grade e barra de escala (metros) conforme o maior lado do ambiente. */
export function scalePlan(extent) {
 const grid = extent <= 12 ? 1 : extent <= 30 ? 2 : 5;
 return {grid, bar: extent <= 3 ? 1 : grid === 1 ? 2 : grid};
}

/** Escala (px por metro) e conversão metros → pixels que cabem o contorno na área, dentro das margens. */
export function fitPlan(points, width, height, margin, maxScale = 140) {
 const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
 const [minX, minY] = [Math.min(...xs), Math.min(...ys)];
 const spanX = Math.max(...xs) - minX || 1, spanY = Math.max(...ys) - minY || 1;
 const availW = Math.max(40, width - margin.l - margin.r), availH = Math.max(40, height - margin.t - margin.b);
 const k = Math.min(availW / spanX, availH / spanY, maxScale);
 const ox = margin.l + (availW - spanX * k) / 2 - minX * k;
 const oy = margin.t + (availH - spanY * k) / 2 - minY * k;
 return {k, spanX, spanY, extent: Math.max(spanX, spanY), toPx: ([x, y]) => [ox + x * k, oy + y * k]};
}

/** As nove cotas como camadas: estado (cur > rev > ok > pen), texto de estado e valor. */
export function cotaRows(room, tolerance, current) {
 return fieldRows(room, tolerance).map(row => {
  const state = row.index === current ? 'cur' : row.status === 'Calculada' ? 'calc' : row.status === 'Opcional' ? 'opt' : row.value ? (row.issue ? 'rev' : 'ok') : 'pen';
  const key = steps[row.index][0];
  // A diagonal só deixa de ser opcional quando precisa ser medida (paredes opostas diferentes).
  const label = key === 'ac' && row.counted ? row.label.replace(' (opcional)', '') : row.label;
  return {index: row.index, key, label, state, text: STATE_TEXT[state], counted: row.counted,
   value: row.value ? formatMetres(row.value.metres) : '—'};
 });
}

export function cotaSummary(rows) {
 const counted = rows.filter(r => r.counted !== false);
 return {saved: counted.filter(r => r.value !== '—').length, review: rows.filter(r => r.state === 'rev').length, total: counted.length};
}

/** Estado de cada parede no desenho. `value` só existe onde há medida (salva ou rascunho da ativa). */
export function wallInfos(measurements, active, tolerance) {
 const rows = fieldRows({measurements}, tolerance);
 return WALL_KEYS.map((key, i) => {
  const value = measurements[key]?.metres;
  const state = active === key ? 'cur' : !value ? 'pen' : rows[i].issue ? 'rev' : 'ok';
  return {key, name: WALL_NAMES[i], from: i, to: (i + 1) % 4, value, state,
   valueText: value ? formatMetres(value) : '— m', sub: state === 'cur' ? 'em edição' : state === 'rev' ? 'revisar' : ''};
 });
}

export function describePlan(name, walls, kind) {
 const parts = walls.map(w => 'parede ' + w.name + (w.value ? ' ' + formatMetres(w.value) : ' sem medida') +
  (w.state === 'rev' ? ' (para revisar)' : w.state === 'cur' ? ' (em edição)' : ''));
 const note = {provisional: 'Contorno provisório, esquadro presumido.', incompatible: 'Cotas incompatíveis: confira paredes e diagonal.', calculated: 'Contorno calculado pelas cotas.'}[kind];
 return 'Croqui de ' + name + ': ' + parts.join('; ') + '. ' + note;
}

/** Legenda só com o que existe no desenho. */
export function legendItems(walls, {diagonal, door}) {
 const has = state => walls.some(w => w.state === state);
 return [
  has('ok') && {id: 'ok', label: 'Parede medida'},
  has('cur') && {id: 'cur', label: 'Parede em edição'},
  has('rev') && {id: 'rev', label: 'Cota para revisar'},
  has('pen') && {id: 'pen', label: 'Parede sem medida'},
  diagonal && {id: 'diag', label: 'Diagonal'},
  door && {id: 'door', label: 'Porta'}
 ].filter(Boolean);
}

const SWATCH = {
 ok: ['M0 5H28', C.ink, 3, ''], cur: ['M0 5H28', C.accent, 3, '7 4'], rev: ['M0 5H28', C.warnInk, 3, ''],
 pen: ['M0 5H28', C.guide, 2, '6 5'], diag: ['M0 5H28', C.guide, 1.5, '5 5'], door: ['M0 5H28', C.ok, 6, '']
};
export function legendHtml(items) {
 return items.map(({id, label}) => {
  const [d, stroke, width, dash] = SWATCH[id];
  return '<span class="wk-key"><svg viewBox="0 0 28 10" width="28" height="10" aria-hidden="true"><path d="' + d + '" stroke="' + stroke +
   '" stroke-width="' + width + '"' + (dash ? ' stroke-dasharray="' + dash + '"' : '') + ' fill="none"/></svg>' + esc(label) + '</span>';
 }).join('');
}

/** Lista de cotas agrupada (esquerda no desktop; painel "Cotas" no celular). */
export function cotasHtml(rows) {
 return GROUPS.map(([title, from, to]) => '<div class="wk-grp">' + title + '</div><ol class="wk-steps" start="' + (from + 1) + '">' +
  rows.slice(from, to).map(r => '<li class="' + r.state + '"' + (r.state === 'cur' ? ' aria-current="step"' : '') + '><span class="wk-n wk-num">' + (r.index + 1) +
   '</span><svg class="wk-i" aria-hidden="true"><use href="#wk-i-' + r.state + '"/></svg><span class="wk-t">' + esc(r.label) +
   '<span class="wk-s">' + r.text + (r.state === 'opt' && r.key === 'offset' ? ' · porta no meio da parede' : '') + '</span></span><span class="wk-v wk-num">' + r.value + '</span></li>').join('') + '</ol>').join('');
}

/** Faixa de progresso: texto e nove segmentos (os segmentos só aparecem no celular). */
export function progressHtml(rows, step) {
 const {saved, review, total} = cotaSummary(rows);
 // N conta só as cotas que entram na contagem; a etapa opcional (ou calculada) não ganha número.
 const n = rows.slice(0, step + 1).filter(r => r.counted !== false).length || 1;
 const label = step >= rows.length ? 'Revisão' : rows[step].counted === false ? 'Medida opcional' :
  'Etapa <span class="wk-num">' + n + '</span> de <span class="wk-num">' + total + '</span>';
 return '<span class="wk-lab">' + label + '</span>' + '<span class="wk-sum"><span class="wk-num">' + saved + '</span> salvas' +
  (review ? ' · <span class="wk-num">' + review + '</span> para revisar' : '') + '</span>' +
  '<span class="wk-seg" aria-hidden="true">' + rows.map(r => '<i class="' + r.state + '"></i>').join('') + '</span>';
}

/** Monta o SVG da prancheta para uma área de `width` × `height` px. */
export function planSvg({measurements, tolerance, active, draft = null, width, height, name = 'Ambiente', animate = false}) {
 const m = applyDraft(measurements, active, draft);
 const shape = planShape(m);
 const walls = wallInfos(m, active, tolerance);
 const compact = width < 520, tiny = height < 200;
 const margin = {l: compact ? 66 : 150, r: compact ? 66 : 140, t: tiny ? 34 : clamp(height * .14, 56, compact ? 64 : 78), b: tiny ? 46 : clamp(height * .22, compact ? 100 : 112, compact ? 108 : 120)};
 const fit = fitPlan(shape.points, width, height, margin);
 const {k} = fit;
 const {grid, bar} = scalePlan(fit.extent);
 const P = shape.points.map(fit.toPx);
 const centre = [P.reduce((s, p) => s + p[0], 0) / 4, P.reduce((s, p) => s + p[1], 0) / 4];
 const f = v => num(v);
 const pt = p => f(p[0]) + ' ' + f(p[1]);
 const off = compact ? 28 : 36;
 const stroke = {ok: C.ink, rev: C.warnInk, cur: C.accent, pen: C.guide};
 const cotaColor = {ok: C.ink2, rev: C.warnInk, cur: C.accent};
 const textColor = {ok: C.ink, rev: C.warn, cur: C.accent, pen: C.ink3};
 const marker = {ok: 'ink', rev: 'warn', cur: 'acc'};
 const halo = 'stroke="' + C.canvas + '" stroke-width="5" stroke-linejoin="round" paint-order="stroke"';
 // Texto sempre dentro do SVG: escolhe a variante mais curta que cabe (nunca abaixo de 12 px) e desloca o que sobrar.
 const text = (x, y, content, {fill = C.ink, size = 14, anchor = 'middle', ui = false, rotate = false, alts = []} = {}) => {
  const room = rotate ? height - 12 : width - 12, est = (t, z) => t.length * z * .62;
  let chosen = content;
  for (const candidate of [content, ...alts]) { chosen = candidate; if (est(candidate, size) <= room) break; }
  if (est(chosen, size) > room) size = 12;
  const w = est(chosen, size), half = size / 2 + 3;
  if (rotate) { x = clamp(x, half, width - half); y = clamp(y, w / 2 + 4, height - w / 2 - 4); }
  else {
   y = clamp(y, half, height - half);
   x = anchor === 'middle' ? clamp(x, w / 2 + 4, width - w / 2 - 4) : anchor === 'start' ? Math.min(x, width - w - 4) : Math.max(x, w + 4);
  }
  return '<text x="' + f(x) + '" y="' + f(y) + '" font-size="' + size + '" text-anchor="' + anchor + '" dominant-baseline="central" fill="' + fill + '" ' + halo +
   (ui ? ' style="font-family:system-ui,sans-serif"' : '') + (rotate ? ' transform="rotate(-90 ' + f(x) + ' ' + f(y) + ')"' : '') + '>' + esc(chosen) + '</text>';
 };

 let band = '', body = '', dims = '', labels = '';
 const order = [...walls].sort((a, b) => (a.state === 'cur') - (b.state === 'cur'));
 for (const w of order) {
  const p = P[w.from], q = P[w.to];
  const dash = w.state === 'pen' ? ' stroke-dasharray="6 5"' : '';
  if (w.state === 'cur') {
   band += '<line x1="' + f(p[0]) + '" y1="' + f(p[1]) + '" x2="' + f(q[0]) + '" y2="' + f(q[1]) + '" stroke="' + C.band + '" stroke-width="18"' +
    (animate ? ' class="tape-stroke" pathLength="1"' : '') + '/>';
   body += '<line x1="' + f(p[0]) + '" y1="' + f(p[1]) + '" x2="' + f(q[0]) + '" y2="' + f(q[1]) + '" stroke="' + C.canvas + '" stroke-width="5"/>' +
    '<line x1="' + f(p[0]) + '" y1="' + f(p[1]) + '" x2="' + f(q[0]) + '" y2="' + f(q[1]) + '" stroke="' + C.accent + '" stroke-width="3" stroke-dasharray="10 6"/>';
  } else {
   body += '<line x1="' + f(p[0]) + '" y1="' + f(p[1]) + '" x2="' + f(q[0]) + '" y2="' + f(q[1]) + '" stroke="' + stroke[w.state] + '" stroke-width="' + (w.state === 'pen' ? 2 : 3) + '"' + dash + '/>';
  }
  const len = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
  const mid = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  let n = [(q[1] - p[1]) / len, -(q[0] - p[0]) / len];
  if ((mid[0] - centre[0]) * n[0] + (mid[1] - centre[1]) * n[1] < 0) n = [-n[0], -n[1]];
  if (w.state === 'pen') {
   if (!tiny) labels += text(mid[0] + n[0] * 16, mid[1] + n[1] * 16, '—', {fill: C.ink3});
   continue;
  }
  if (tiny && w.state !== 'cur') continue;
  const col = cotaColor[w.state], mk = 'url(#wk-m-' + marker[w.state] + ')';
  const a = [p[0] + n[0] * off, p[1] + n[1] * off], b = [q[0] + n[0] * off, q[1] + n[1] * off];
  const ext = (s, e) => 'M' + pt([s[0] + n[0] * 8, s[1] + n[1] * 8]) + 'L' + pt([e[0] + n[0] * 6, e[1] + n[1] * 6]);
  dims += '<g stroke="' + col + '" stroke-width="1" fill="none"><path d="' + ext(p, a) + ext(q, b) + '"/>' +
   '<path d="M' + pt(a) + 'L' + pt(b) + '" marker-start="' + mk + '" marker-end="' + mk + '"/></g>';
  const value = w.valueText, line = value + (w.sub ? ' · ' + w.sub : '');
  if (Math.abs(n[1]) >= Math.abs(n[0])) {
   labels += text(mid[0] + n[0] * (off + 4), mid[1] + n[1] * (off + (n[1] < 0 ? 12 : 16)), line, {fill: textColor[w.state], alts: [value]});
  } else if (compact) {
   labels += text(mid[0] + n[0] * (off + 14), mid[1] + n[1] * (off + 14), line, {fill: textColor[w.state], rotate: true, alts: [w.sub ? value + ' · ' + w.sub.replace('em edição', 'edição') : value, value]});
  } else {
   const anchor = n[0] > 0 ? 'start' : 'end', x = mid[0] + n[0] * (off + 8), y = mid[1] + n[1] * (off + 8);
   labels += text(x, y - (w.sub ? 9 : 0), value, {fill: textColor[w.state], anchor});
   if (w.sub) labels += text(x, y + 9, w.sub, {fill: textColor[w.state], size: 13, anchor, ui: true});
  }
 }

 // Diagonal (só se medida ou em edição), porta (cota de posição e largura) e cantos.
 const diagonal = diagonalOf(m);
 const diagonalOn = Boolean(diagonal) || active === 'ac';
 if (diagonalOn) {
  const hot = active === 'ac';
  body += '<line x1="' + f(P[0][0]) + '" y1="' + f(P[0][1]) + '" x2="' + f(P[2][0]) + '" y2="' + f(P[2][1]) + '" stroke="' + (hot ? C.accent : C.guide) +
   '" stroke-width="' + (hot ? 2 : 1.5) + '" stroke-dasharray="5 5"/>';
  if (!tiny) labels += text(P[0][0] + (P[2][0] - P[0][0]) * .8, P[0][1] + (P[2][1] - P[0][1]) * .8 - 11,
   diagonal ? formatMetres(diagonal.metres) + (diagonal.derived ? ' (calc.)' : '') : '— m', {fill: hot ? C.accent : C.ink2, size: 14});
 }
 const wall = m.ab?.metres, offset = doorOffset(m)?.metres, doorW = m.door?.metres;
 let doorOn = false;
 if (wall && offset !== undefined && !(doorW !== undefined && offset + doorW > wall + 1e-9) && offset <= wall) {
  const dx = (P[1][0] - P[0][0]) / wall, dy = (P[1][1] - P[0][1]) / wall;
  const along = v => [P[0][0] + dx * v, P[0][1] + dy * v];
  const s = along(offset), hot = active === 'offset' || active === 'door';
  body += '<circle cx="' + f(s[0]) + '" cy="' + f(s[1]) + '" r="4" fill="' + (hot ? C.accent : C.ok) + '"/>';
  if (doorW !== undefined) {
   const e = along(offset + doorW);
   body += '<line x1="' + f(s[0]) + '" y1="' + f(s[1]) + '" x2="' + f(e[0]) + '" y2="' + f(e[1]) + '" stroke="' + (hot ? C.accent : C.ok) + '" stroke-width="6"/>';
   doorOn = true;
  }
 }
 const hotCorner = i => walls.some(w => w.state === 'cur' && (w.from === i || w.to === i));
 let corners = '';
 P.forEach((p, i) => {
  const hot = hotCorner(i);
  corners += '<rect x="' + f(p[0] - 4) + '" y="' + f(p[1] - 4) + '" width="8" height="8" fill="' + (hot ? C.accent : C.ink) + '"/>';
  if (tiny) return;
  const d = Math.hypot(centre[0] - p[0], centre[1] - p[1]) || 1, r = compact ? 10 : 11;
  const cx = p[0] + (centre[0] - p[0]) / d * 26, cy = p[1] + (centre[1] - p[1]) / d * 26;
  corners += '<circle cx="' + f(cx) + '" cy="' + f(cy) + '" r="' + r + '" fill="' + C.canvas + '" stroke="' + (hot ? C.accent : C.ink) + '" stroke-width="1.5"/>' +
   '<text x="' + f(cx) + '" y="' + f(cy) + '" font-size="14" font-weight="600" text-anchor="middle" dominant-baseline="central" fill="' + (hot ? C.accent : C.ink) + '">' + CORNERS[i] + '</text>';
 });

 // Legenda do contorno dentro do croqui quando cabe; senão vai para o rodapé da prancheta.
 const note = {provisional: 'Contorno provisório (esquadro presumido)', incompatible: 'Cotas incompatíveis: confira paredes e diagonal', calculated: 'Contorno calculado pelas cotas'}[shape.kind];
 const xs = P.map(p => p[0]), ys = P.map(p => p[1]);
 const noteInside = !tiny && Math.max(...xs) - Math.min(...xs) >= (compact ? 150 : 230) && Math.max(...ys) - Math.min(...ys) >= 90;
 let caption = '';
 if (noteInside) {
  const warn = shape.kind === 'incompatible', fill = warn ? C.warn : C.ink3;
  caption = text(centre[0], centre[1] - 8, name, {size: 14, ui: true});
  if (compact && shape.kind === 'provisional') {
   caption += text(centre[0], centre[1] + 10, 'Contorno provisório', {fill, size: 12, ui: true}) + text(centre[0], centre[1] + 25, '(esquadro presumido)', {fill, size: 12, ui: true});
  } else caption += text(centre[0], centre[1] + 12, note, {fill, size: 12, ui: true});
 }

 // Barra de escala: mesmo `k` da grade; rótulos só onde há espaço.
 const barPx = bar * k, bx = Math.max(16, Math.min(...xs)), by = height - (compact ? 34 : 40);
 const half = barPx / 2;
 let scale = '<rect x="' + f(bx) + '" y="' + by + '" width="' + f(half) + '" height="6" fill="' + C.ink + '"/>' +
  '<rect x="' + f(bx + half) + '" y="' + by + '" width="' + f(half) + '" height="6" fill="' + C.canvas + '"/>' +
  '<rect id="wk-bar" x="' + f(bx) + '" y="' + by + '" width="' + f(barPx) + '" height="6" fill="none" stroke="' + C.ink + '" stroke-width="1"/>';
 const mark = (x, label, anchor = 'middle') => '<text x="' + f(x) + '" y="' + (by + 20) + '" font-size="12" text-anchor="' + anchor + '" fill="' + C.ink + '">' + label + '</text>';
 scale += mark(bx, '0') + mark(bx + barPx, formatBar(bar));
 if (half >= 36) scale += mark(bx + half, formatBar(bar / 2));

 const markerDef = (id, color) => '<marker id="wk-m-' + id + '" markerWidth="9" markerHeight="8" refX="9" refY="4" orient="auto-start-reverse" markerUnits="userSpaceOnUse"><path d="M0 0L9 4L0 8z" fill="' + color + '"/></marker>';
 const cell = grid * k, [ax, ay] = P[0];
 const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + width + ' ' + height + '" width="' + width + '" height="' + height + '" role="img" aria-label="' + esc(describePlan(name, walls, shape.kind)) + '">' +
  '<defs><pattern id="wk-grid" x="' + f(ax) + '" y="' + f(ay) + '" width="' + f(cell) + '" height="' + f(cell) + '" patternUnits="userSpaceOnUse"><path d="M' + f(cell) + ' 0H0V' + f(cell) + '" fill="none" stroke="' + C.grid + '" stroke-width="1"/></pattern>' +
  markerDef('ink', C.ink2) + markerDef('warn', C.warnInk) + markerDef('acc', C.accent) + '</defs>' +
  '<rect width="' + width + '" height="' + height + '" fill="' + C.canvas + '"/><rect id="wk-grid-fill" width="' + width + '" height="' + height + '" fill="url(#wk-grid)"/>' +
  band + body + corners + caption + dims + labels + scale + '</svg>';
 return {svg, note, noteInside, kind: shape.kind, k, grid, bar,
  legend: legendItems(walls, {diagonal: diagonalOn, door: doorOn})};
}

function formatBar(value) {
 return value.toLocaleString('pt-BR') + ' m';
}

/**
 * Liga a prancheta a um elemento: refaz o SVG quando o espaço muda (a escala acompanha) e anima a fita só quando a etapa muda
 * ou quando se pede para repetir. `onPaint` recebe o resultado (rodapé, legenda).
 */
export function createPrancheta(host, onPaint = () => {}) {
 let args = null, lastActive, pending = false;
 function paint() {
  if (!args) return;
  const width = host.clientWidth, height = host.clientHeight;
  if (width < 40 || height < 40) return;
  const result = planSvg({...args, width, height, animate: pending});
  pending = false;
  host.innerHTML = result.svg;
  onPaint(result);
 }
 const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(paint) : null;
 observer?.observe(host);
 return {
  update(next) {
   if (next.active !== lastActive) pending = true;
   lastActive = next.active;
   args = next;
   paint();
  },
  replay() { pending = true; paint(); },
  reset() { args = null; lastActive = undefined; pending = false; host.innerHTML = ''; }
 };
}
