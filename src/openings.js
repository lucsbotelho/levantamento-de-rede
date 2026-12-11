// RF-08: outras portas e aberturas de um ambiente. Lógica pura (sem DOM); regras em project.ts.
import {openingWalls, openingError, validOpening, MAX_OPENINGS, DEFAULT_TOLERANCE} from "./project.ts";

export const wallLabel = wall => openingWalls.find(([key]) => key === wall)?.[1] ?? wall;

/** Uma linha por abertura: nome, estado e o que está errado. Revisar = não cabe ou se sobrepõe. */
export function openingRows(room, tolerance = DEFAULT_TOLERANCE) {
 const list = room.openings ?? [];
 return list.map((opening, index) => {
  const issue = openingError(room.measurements, list, index, tolerance);
  return {index, opening, label: 'Abertura ' + (index + 1) + ' · ' + wallLabel(opening.wall), issue, status: issue ? 'Revisar' : 'Registrada'};
 });
}

/**
 * Lê o formulário: texto das três cotas já convertido em metros (ou null) e a parede.
 * Devolve {opening} pronta ou {problem} em linguagem simples.
 */
export function buildOpening({wall, offset, width, height}) {
 const opening = {wall, offset: {metres: offset, method: 'trena'}, width: {metres: width, method: 'trena'}, height: {metres: height, method: 'trena'}};
 if (offset === null || width === null || height === null) return {problem: 'Informe a posição, a largura e a altura em metros.'};
 return validOpening(opening) ? {opening} : {problem: 'Posição de 0 em diante; largura e altura maiores que zero.'};
}

/** Cópia do ambiente com a lista de aberturas trocada (null apaga o campo). Não altera o original. */
export function withOpenings(room, list) {
 const copy = {...room};
 if (list.length) copy.openings = list; else delete copy.openings;
 return copy;
}

export const canAddOpening = room => (room.openings?.length ?? 0) < MAX_OPENINGS;
