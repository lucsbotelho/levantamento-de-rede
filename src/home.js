// Início (RF-01): progresso do projeto e a única próxima ação. Sem DOM.
import {steps, toleranceOf, nextMeasurementStep} from "./project.ts";
import {fieldRows} from "./field.js";

/**
 * Próxima ação do técnico.
 * `cursor` é a medição guiada pausada ({room, step}), se houver; `ignore` é o índice de um ambiente
 * que não conta (o exemplo, que só existe na tela).
 * Devolve {kind, label, description, room, step, area, progress}.
 * kind: 'start' | 'measure' | 'review' | 'floor'. `area` só vem em 'floor' (nome da área a abrir).
 */
export function nextAction(project, cursor = null, ignore = -1) {
 const tolerance = toleranceOf(project);
 const rooms = project.rooms.map((room, index) => {
  const rows = fieldRows(room, tolerance);
  const counted = rows.filter(row => row.counted);
  const registered = counted.filter(row => row.value).length;
  return {index, name: room.name, rows, counted: counted.length, registered, pending: counted.length - registered,
   review: rows.filter(row => row.status === 'Revisar').length, measurements: room.measurements};
 }).filter(room => room.index !== ignore);
 const total = rooms.reduce((sum, room) => sum + room.counted, 0);
 const registered = rooms.reduce((sum, room) => sum + room.registered, 0);
 const progress = {registered, total, roomsDone: rooms.filter(r => !r.pending && !r.review).length, roomsTotal: rooms.length};
 const base = {progress, room: null, step: 0, area: null};

 if (!registered) {
  const room = rooms.find(r => r.index === cursor?.room) ?? rooms[0];
  return {...base, kind: 'start', room: room.index, label: 'Começar: medir ' + room.name,
   description: 'Nenhuma cota registrada ainda. Vamos medir uma de cada vez, com a trena.'};
 }
 // Com cota pendente: o ambiente da pausa, senão o mais adiantado (empate: o primeiro).
 const open = rooms.filter(r => r.pending);
 const room = open.find(r => r.index === cursor?.room) ??
  open.reduce((best, r) => !best || r.registered > best.registered ? r : best, null);
 if (room) {
  const step = nextMeasurementStep(room.measurements);
  return {...base, kind: 'measure', room: room.index, step,
   label: 'Continuar: medir ' + room.name + ', cota ' + (room.rows.slice(0, step + 1).filter(row => row.counted).length || 1) + ' de ' + room.counted,
   description: room.rows[step].label + '. ' + steps[step][2]};
 }
 const check = rooms.find(r => r.index === cursor?.room && r.review) ?? rooms.find(r => r.review);
 if (check) {
  const step = check.rows.findIndex(row => row.status === 'Revisar'); // usa a tolerância do projeto
  return {...base, kind: 'review', room: check.index, step,
   label: 'Revisar: ' + check.name + ', ' + check.rows[step].label,
   description: check.rows[step].issue};
 }
 return {...base, kind: 'floor', area: 'floor', label: 'Ver o pavimento',
  description: 'Todas as cotas estão registradas. Encaixe os ambientes no corredor.'};
}
