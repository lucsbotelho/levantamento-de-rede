// Capacidade: identidade de um grupo de uso (para evitar duplicatas).

export function capacityKey(item){
 return JSON.stringify([item.name.trim(),item.count,item.peak,item.internet,item.intranet]);
}
