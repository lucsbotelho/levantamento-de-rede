/** RF-04: guarda uma única cópia do projeto, anterior à última exclusão, por alguns segundos. */
export const UNDO_MS = 10000;

export function createUndo({ttl = UNDO_MS, setTimer = setTimeout, clearTimer = clearTimeout} = {}) {
 let point = null, timer = null;
 const clear = () => {clearTimer(timer); timer = null; point = null;};
 return {
  /** Substitui qualquer ponto anterior. `onExpire` roda se o prazo acabar sem desfazer. */
  offer(snapshot, onExpire) {
   clear();
   point = snapshot;
   timer = setTimer(() => {clear(); onExpire?.();}, ttl);
  },
  /** Devolve a cópia guardada (uma só vez) e encerra o prazo. */
  take() {const taken = point; clear(); return taken;},
  clear,
  get pending() {return point !== null;},
 };
}
