/**
 * RF-14: modelos de AP para preencher EIRP e frequência de uma vez.
 * As referências genéricas NÃO são de fabricante: são pontos de partida por banda e devem ser
 * conferidos na ficha técnica. Os modelos próprios ficam neste aparelho (compartilhados entre projetos).
 */
export const MODELS_KEY = 'rede-levantamento-v1-ap-models';

export const GENERIC_MODELS = [
 {name: 'Referência genérica · 2,4 GHz', eirp: 20, frequency: 2.437},
 {name: 'Referência genérica · 5 GHz', eirp: 23, frequency: 5.18},
];

/**
 * Catálogo de fabricante: cada valor vem da ficha técnica citada em `source`.
 * EIRP = potência máxima de transmissão em EIRP (região CE, a única que a ficha rotula como EIRP);
 * frequência = canal de referência da banda. Ajuste a EIRP no AP conforme a região e o Transmit Power Control.
 */
export const CATALOG_MODELS = [
 {name: 'TP-Link EAP615-Wall · 2,4 GHz', eirp: 24, frequency: 2.437, source: 'Ficha técnica EAP615-Wall: CE 7–24 dBm EIRP (2,4 GHz); antenas 2× 3 dBi; até 574 Mbps'},
 {name: 'TP-Link EAP615-Wall · 5 GHz', eirp: 24, frequency: 5.18, source: 'Ficha técnica EAP615-Wall: CE 7–24 dBm EIRP (5 GHz, U-NII-1); antenas 2× 4 dBi; até 1201 Mbps'},
];

/** Equipamento em uso: vem pré-selecionado em todo AP novo (5 GHz). */
export const DEFAULT_MODEL = CATALOG_MODELS[1];

/** Tudo o que vem embutido (não editável nem removível pelo usuário). */
export const BUILTIN_MODELS = [...GENERIC_MODELS, ...CATALOG_MODELS];

/** Mesmos limites de validAP (project.ts) para EIRP e frequência. */
export function validModel(model) {
 const between = (v, min, max) => Number.isFinite(v) && v >= min && v <= max;
 return Boolean(model && typeof model.name === 'string' && model.name.trim() && model.name.length <= 120 &&
  between(model.eirp, -30, 60) && between(model.frequency, 2.4, 7.125));
}

const same = (a, b) => a.name.trim().toLowerCase() === b.name.trim().toLowerCase();

/** Lê a lista salva; ignora o que for inválido e nomes repetidos (vale o primeiro). */
export function parseModels(raw) {
 let list;
 try {list = JSON.parse(raw);} catch {return [];}
 if (!Array.isArray(list)) return [];
 const out = [];
 for (const item of list) {
  if (!validModel(item) || out.some(m => same(m, item))) continue;
  out.push({name: item.name.trim(), eirp: item.eirp, frequency: item.frequency});
 }
 return out;
}

/** Acrescenta ou atualiza (mesmo nome) sem alterar a lista recebida. Nome embutido (genérico ou de catálogo) é recusado. */
export function upsertModel(list, model) {
 if (!validModel(model)) return list;
 if (BUILTIN_MODELS.some(g => same(g, model))) return list;
 const clean = {name: model.name.trim(), eirp: model.eirp, frequency: model.frequency};
 return list.some(m => same(m, clean)) ? list.map(m => same(m, clean) ? clean : m) : [...list, clean];
}

export const removeModel = (list, name) => list.filter(m => !same(m, {name}));

/** Modelo (genérico ou próprio) com a mesma EIRP e frequência do AP, para pré-selecionar; havendo mais de um, o de mesmo nome. */
export function modelOf(list, ap) {
 if (!ap) return null;
 const equal = [...BUILTIN_MODELS, ...list].filter(m => m.eirp === ap.eirp && m.frequency === ap.frequency);
 return equal.find(m => same(m, {name: String(ap.name ?? '')})) ?? equal[0] ?? null;
}
