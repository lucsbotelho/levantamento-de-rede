// Cotas derivadas da geometria do corredor, só leitura: nada aqui altera posição, encaixe, arraste ou o JSON.
// Quatro grandezas diferentes, que não se misturam:
//  - acumulada: posição da porta desde a origem do corredor (`at`, já salva);
//  - encadeada: distância LONGITUDINAL entre centros de portas consecutivas (na ordem das portas) do mesmo lado (não é percurso);
//  - intervalo: espaço do corredor, do mesmo lado, não coberto por nenhum ambiente (entre a cobertura acumulada e o próximo), não caracterizado
//    (pode ser parede, pilar, outro ambiente: o app não sabe e não presume espessura nem conteúdo);
//  - ligação medida: valor registrado à mão em "Ligações"; fica em outro módulo e nunca é calculado aqui.
import {roomXRange} from "./floor.js";

/** Folga abaixo da qual dois limites contam como encostados (5 mm: arredondamento de posição e trena). */
export const ADJACENT_EPS = 0.005;

const round = n => Math.round(n * 1000) / 1000;

/**
 * @param entries   `corridor.rooms`: `{room, side, at}`
 * @param rooms     `project.rooms`
 * @returns `{sides: {[-1|1]: {items, chain, gaps, overlaps}}, skipped}`; `skipped` lista ambientes sem posição ou sem contorno calculável.
 *   - items: `{room, at, x0, x1}` ordenados pelo início do ambiente
 *   - chain: `{from, to, metres}` entre portas consecutivas **na ordem das portas** (`at`), não na dos limites; metres ≥ 0
 *   - gaps: espaço NÃO coberto por nenhum ambiente anterior do mesmo lado: `{from, to, metres, kind, xa, xb}`.
 *     `from` é o ambiente que chega mais longe (maior `x1`) entre os anteriores, `to` o próximo a começar; kind = 'interval'
 *     (metres > folga) ou 'adjacent' (|metres| ≤ folga). Um ambiente contido em outro nunca cria intervalo.
 *   - overlaps: toda sobreposição entre PARES de ambientes do mesmo lado: `{from, to, metres, xa, xb}` (metres = largura da faixa comum;
 *     um ambiente contido em outro sobrepõe com a própria largura). Vários pares podem envolver o mesmo ambiente.
 */
export function corridorDimensions(entries, rooms) {
 const sides = {'-1': {items: [], chain: [], gaps: [], overlaps: []}, '1': {items: [], chain: [], gaps: [], overlaps: []}};
 const skipped = [];
 for (const e of entries) {
  const range = e.at === null || e.at === undefined ? null : roomXRange(rooms[e.room], e.side, e.at, 0);
  if (!range) { skipped.push(e.room); continue; }
  sides[e.side].items.push({room: e.room, at: e.at, x0: round(range[0]), x1: round(range[1])});
 }
 for (const side of Object.values(sides)) {
  side.items.sort((a, b) => a.x0 - b.x0 || a.x1 - b.x1 || a.at - b.at);
  // Cota encadeada: ordem das portas.
  const byDoor = [...side.items].sort((a, b) => a.at - b.at || a.x0 - b.x0);
  for (let i = 1; i < byDoor.length; i++) side.chain.push({from: byDoor[i - 1].room, to: byDoor[i].room, metres: round(byDoor[i].at - byDoor[i - 1].at)});
  // Intervalos: cobertura acumulada dos ambientes anteriores (um contido em outro não conta como fim do anterior).
  let reach = null;
  for (const item of side.items) {
   if (reach) {
    const gap = round(item.x0 - reach.x1);
    if (gap > -ADJACENT_EPS) {
     const adjacent = gap <= ADJACENT_EPS;
     side.gaps.push({from: reach.room, to: item.room, metres: adjacent ? 0 : gap, kind: adjacent ? 'adjacent' : 'interval', xa: reach.x1, xb: item.x0});
    }
   }
   if (!reach || item.x1 > reach.x1) reach = item;
  }
  // Sobreposições: todos os pares.
  for (let i = 0; i < side.items.length; i++) for (let j = i + 1; j < side.items.length; j++) {
   const a = side.items[i], b = side.items[j];
   const xa = Math.max(a.x0, b.x0), xb = Math.min(a.x1, b.x1), width = round(xb - xa);
   if (width > ADJACENT_EPS) side.overlaps.push({from: a.room, to: b.room, metres: width, xa, xb});
  }
 }
 return {sides, skipped};
}
