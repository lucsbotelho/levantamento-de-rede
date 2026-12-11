/** RF-21: quando baixar um backup. Sem DOM. */
import {toleranceOf} from "./project.ts";
import {roomSummary} from "./room-done.js";

/** Nomes dos ambientes com todas as cotas registradas (pendentes zero). */
export function completedNames(project) {
 const tolerance = toleranceOf(project);
 return project.rooms.filter(room => roomSummary(room, tolerance).pending === 0).map(room => room.name);
}

/** Ambientes que ficaram completos desde `before` (um Set de nomes). */
export const newlyCompleted = (before, project) => completedNames(project).filter(name => !before.has(name));

const pad = n => String(n).padStart(2, '0');
/** Rede-projeto-2026-12-10-1430.json (hora local). */
export function backupName(date = new Date()) {
 return 'Rede-projeto-' + date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate())
  + '-' + pad(date.getHours()) + pad(date.getMinutes()) + '.json';
}
