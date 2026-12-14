// Etapas do trabalho (RF-02): estado de cada área da navegação. Sem DOM.
import {toleranceOf} from "./project.ts";
import {fieldRows} from "./field.js";

/**
 * Estado das etapas, na ordem do trabalho: Medir, Pavimento, Wi-Fi, Capacidade.
 * `ignoreRoomIndex` é o ambiente de exemplo, que não conta. Nenhuma etapa bloqueia as outras.
 * Devolve [{area, label, state: 'done'|'pending'|'review', detail}].
 */
export function stepStatus(project, ignoreRoomIndex = -1) {
 const tolerance = toleranceOf(project);
 const rooms = project.rooms.map((room, index) => ({room, index})).filter(r => r.index !== ignoreRoomIndex);
 const rows = rooms.map(r => fieldRows(r.room, tolerance));
 const complete = rows.filter(r => r.every(row => row.status !== 'Pendente' && row.status !== 'Revisar')).length;
 const review = rows.reduce((sum, r) => sum + r.filter(row => row.status === 'Revisar').length, 0);
 const placed = rooms.filter(({index}) =>
  (project.corridors ?? []).some(c => c.rooms.some(cr => cr.room === index && cr.at !== null))).length;
 const aps = rooms.filter(r => r.room.ap).length;
 const groups = project.capacity?.length ?? 0;
 const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);

 const measure = review ? {state: 'review', detail: plural(review, 'cota', 'cotas') + ' a revisar'}
  : {state: rooms.length && complete === rooms.length ? 'done' : 'pending', detail: complete + ' de ' + rooms.length + ' ambientes'};
 return [
  {area: 'rooms', label: 'Medir', ...measure},
  {area: 'floor', label: 'Pavimento', state: rooms.length && placed === rooms.length ? 'done' : 'pending',
   detail: placed + ' de ' + rooms.length + ' no corredor'},
  {area: 'wifi', label: 'Wi-Fi', state: aps ? 'done' : 'pending', detail: aps ? plural(aps, 'ponto de acesso', 'pontos de acesso') : 'sem ponto de acesso'},
  {area: 'capacity', label: 'Capacidade', state: groups ? 'done' : 'pending', detail: groups ? plural(groups, 'grupo', 'grupos') : 'sem grupos'},
 ];
}
