/** RF-19: junta os ambientes de um arquivo importado ao projeto, sem mutar nada. */

const roomKey = r => JSON.stringify([r.name, r.measurements, r.openings?.length ? r.openings : null, r.notes, r.ap]);
const nameKey = r => String(r.name).trim().toLowerCase();

/** Ambientes do arquivo: iguais (já no projeto), conflitantes (mesmo nome, dados diferentes) ou novos. */
export function classifyIncoming(rooms, incoming) {
 const same = new Map(rooms.map((r, i) => [roomKey(r), i]));
 const named = new Map();
 rooms.forEach((r, i) => {if (!named.has(nameKey(r))) named.set(nameKey(r), i);});
 return incoming.map((r, index) => {
  if (same.has(roomKey(r))) return {index, kind: 'same', existing: same.get(roomKey(r))};
  if (named.has(nameKey(r))) return {index, kind: 'conflict', existing: named.get(nameKey(r))};
  return {index, kind: 'new'};
 });
}

function freeName(name, taken) {
 const base = String(name).slice(0, 100);
 let candidate = base + ' (importado)', n = 2;
 while (taken.has(candidate.trim().toLowerCase())) candidate = base + ' (importado ' + n++ + ')';
 return candidate;
}

/**
 * Como tratar os conflitos de nome:
 *  - 'merge': mantém os dois; o do arquivo entra com o nome "… (importado)";
 *  - 'replace': o do arquivo substitui o existente, na mesma posição (ligações e corredores seguem valendo);
 *  - 'ignore': mantém só o existente.
 * Retorna os novos ambientes e `map`: posição no arquivo -> posição no projeto.
 */
export function mergeRooms(rooms, incoming, mode = 'ignore') {
 const next = rooms.slice(), map = [];
 const taken = new Set(rooms.map(nameKey));
 const stats = {added: 0, replaced: 0, kept: 0, renamed: 0};
 for (const item of classifyIncoming(rooms, incoming)) {
  const room = incoming[item.index];
  if (item.kind === 'same') {map.push(item.existing);}
  else if (item.kind === 'conflict' && mode === 'ignore') {map.push(item.existing); stats.kept++;}
  else if (item.kind === 'conflict' && mode === 'replace') {next[item.existing] = room; map.push(item.existing); stats.replaced++;}
  else {
   const renamed = item.kind === 'conflict';
   const copy = renamed ? {...room, name: freeName(room.name, taken)} : room;
   taken.add(nameKey(copy));
   next.push(copy); map.push(next.length - 1);
   stats.added++; if (renamed) stats.renamed++;
  }
 }
 return {rooms: next, map, ...stats};
}

export const conflictCount = (rooms, incoming) => classifyIncoming(rooms, incoming).filter(i => i.kind === 'conflict').length;
