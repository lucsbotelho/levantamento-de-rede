// Fim de um ambiente (RF-03): resumo honesto das cotas e qual ambiente medir a seguir. Sem DOM.
import {steps, toleranceOf, nextMeasurementStep} from "./project.ts";
import {fieldRows} from "./field.js";

/** Contagem das cotas do ambiente. Registrada não é conferida: `review` conta à parte. */
export function roomSummary(room, tolerance) {
 const rows = fieldRows(room, tolerance).filter(row => row.counted);
 const registered = rows.filter(row => row.value).length;
 return {registered, total: rows.length, pending: rows.length - registered,
  review: rows.filter(row => row.status === 'Revisar').length};
}

/** Texto do resumo; só fala em pendência e revisão quando existem. */
export function summaryText({registered, total, pending, review}) {
 const text = [registered + ' de ' + total + ' cotas registradas.'];
 if (review) text.push(review + (review === 1 ? ' cota a revisar.' : ' cotas a revisar.'));
 if (pending) text.push(pending + (pending === 1 ? ' cota pendente.' : ' cotas pendentes.'));
 if (review || pending) text.push('Elas continuam no Checklist do Início.');
 return text.join(' ');
}

/**
 * Próximo ambiente a medir sem passar pela seleção.
 * Outro ambiente com cota pendente (depois do atual; senão o primeiro de antes), na primeira cota
 * pendente: {kind:'existing', room, step}. Sem nenhum: {kind:'new'}.
 * `ignoreIndex` é o ambiente de exemplo, que não conta.
 */
export function nextRoomToMeasure(project, currentIndex, ignoreIndex = -1) {
 const tolerance = toleranceOf(project);
 const open = project.rooms.map((room, index) => ({room, index}))
  .filter(({room, index}) => index !== currentIndex && index !== ignoreIndex && roomSummary(room, tolerance).pending);
 const found = open.find(({index}) => index > currentIndex) ?? open[0];
 return found ? {kind: 'existing', room: found.index, step: nextMeasurementStep(found.room.measurements)} : {kind: 'new'};
}
