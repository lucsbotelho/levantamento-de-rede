// Capacidade: identidade de um grupo de uso (para evitar duplicatas).

export function capacityKey(item){
 return JSON.stringify([item.name.trim(),item.count,item.peak,item.internet,item.intranet,item.room??null]);
}

/**
 * Importação: acrescenta os grupos do arquivo que ainda não existem. `map` leva o índice de ambiente do arquivo
 * ao do projeto (resultado de `mergeRooms`); grupo cujo ambiente não tem correspondência fica sem vínculo.
 * Não muta `existing`.
 */
export function mergeCapacity(existing, incoming, map){
 const next=[...existing],seen=new Set(existing.map(capacityKey));
 for(const raw of incoming){
  const {room,...rest}=raw;
  const item=room===undefined?raw:Number.isInteger(map[room])?{...rest,room:map[room]}:rest;
  const key=capacityKey(item);
  if(!seen.has(key)){seen.add(key);next.push(item);}
 }
 return next;
}
