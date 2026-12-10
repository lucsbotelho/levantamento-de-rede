// Cotas derivadas da geometria do corredor, só leitura: nada aqui altera posição, encaixe, arraste ou o JSON.
// Quatro grandezas diferentes, que não se misturam:
//  - acumulada: posição da porta desde a origem do corredor (`at`, já salva);
//  - encadeada: distância LONGITUDINAL entre centros de portas de ambientes consecutivos do mesmo lado (não é percurso);
//  - intervalo: espaço geométrico entre os limites de dois ambientes consecutivos do mesmo lado, não caracterizado
//    (pode ser parede, pilar, outro ambiente: o app não sabe e não presume espessura nem conteúdo);
//  - ligação medida: valor registrado à mão em "Ligações"; fica em outro módulo e nunca é calculado aqui.
import {roomXRange} from "./floor.js";

/** Folga abaixo da qual dois limites contam como encostados (5 mm: arredondamento de posição e trena). */
export const ADJACENT_EPS = 0.005;

const round = n => Math.round(n * 1000) / 1000;

/**
 * @param entries   `corridor.rooms`: `{room, side, at}`
 * @param rooms     `project.rooms`
 * @returns `{sides: {[-1|1]: {items, chain, gaps}}, skipped}`; `skipped` lista ambientes sem posição ou sem contorno calculável.
 *   - items: `{room, at, x0, x1}` ordenados pelo início do ambiente
 *   - chain: `{from, to, metres}` entre portas consecutivas (positivo na ordem dos itens)
 *   - gaps: `{from, to, metres, kind}`; kind = 'interval' (> folga), 'adjacent' (|valor| ≤ folga) ou 'overlap' (metres = sobreposição, positiva)
 */
export function corridorDimensions(entries, rooms) {
 const sides = {'-1': {items: [], chain: [], gaps: []}, '1': {items: [], chain: [], gaps: []}};
 const skipped = [];
 for (const e of entries) {
  const range = e.at === null || e.at === undefined ? null : roomXRange(rooms[e.room], e.side, e.at, 0);
  if (!range) { skipped.push(e.room); continue; }
  sides[e.side].items.push({room: e.room, at: e.at, x0: range[0], x1: range[1]});
 }
 for (const side of Object.values(sides)) {
  side.items.sort((a, b) => a.x0 - b.x0 || a.at - b.at);
  for (let i = 1; i < side.items.length; i++) {
   const a = side.items[i - 1], b = side.items[i];
   side.chain.push({from: a.room, to: b.room, metres: round(b.at - a.at)});
   const gap = round(b.x0 - a.x1);
   side.gaps.push({from: a.room, to: b.room,
    metres: Math.abs(gap) <= ADJACENT_EPS ? 0 : Math.abs(gap),
    kind: Math.abs(gap) <= ADJACENT_EPS ? 'adjacent' : gap > 0 ? 'interval' : 'overlap'});
  }
 }
 return {sides, skipped};
}
