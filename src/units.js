// Unidade das medidas digitadas (metros ou centímetros). Preferência da pessoa, guardada neste aparelho:
// não entra no arquivo do projeto, que segue sempre em metros. Sem DOM.

export const UNITS = [['m', 'Metros'], ['cm', 'Centímetros']];
export const UNIT_KEY = 'rede-levantamento-v1-unit';

export const validUnit = value => value === 'm' || value === 'cm';

/** Unidade salva, ou metros se não houver (ou o armazenamento falhar). */
export function loadUnit(storage) {
 try {
  const value = storage?.getItem(UNIT_KEY);
  return validUnit(value) ? value : 'm';
 } catch { return 'm'; }
}

/** Guarda a escolha; devolve `false` se o navegador não deixar (a escolha vale só nesta sessão). */
export function saveUnit(storage, unit) {
 if (!validUnit(unit)) return false;
 try { storage.setItem(UNIT_KEY, unit); return true; } catch { return false; }
}

/** Exemplo de preenchimento para o campo, na unidade escolhida. */
export const unitExample = unit => unit === 'cm' ? 'Ex. 325 ou 3,25 m' : 'Ex. 3,25 ou 325 cm';

/** Frase de ajuda abaixo do campo. */
export const unitHelp = unit => unit === 'cm'
 ? 'Número sem unidade vale centímetros. Você também pode escrever 3,25 m.'
 : 'Número sem unidade vale metros. Você também pode escrever 325 cm.';

/** "Medida em metros" / "Medida em centímetros", para o rótulo do campo. */
export const unitLabel = unit => 'Medida em ' + (unit === 'cm' ? 'centímetros' : 'metros');

/** Eco do que foi entendido, sempre em metros e centímetros: "4,14 m (414 cm)". */
export function readAs(metres) {
 const m = metres.toLocaleString('pt-BR', {maximumFractionDigits: 4});
 const cm = (Math.round(metres * 10000) / 100).toLocaleString('pt-BR', {maximumFractionDigits: 2});
 return m + ' m (' + cm + ' cm)';
}
