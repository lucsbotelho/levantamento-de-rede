// Faixas de sinal (RF-18): traduz a margem em dB acima do limiar do AP em palavras. Sem DOM.
// As faixas são RELATIVAS ao limiar que o técnico configurou no AP (os anéis da cobertura: limiar, +6, +12 dB),
// não uma classificação absoluta em dBm. O valor em dBm continua sendo mostrado junto.

export const SIGNAL_BANDS = [
 {min: 12, label: 'Muito bom'},
 {min: 6, label: 'Bom'},
 {min: 0, label: 'Fraco'},
 {min: -Infinity, label: 'Sem sinal'},
];

/** Rótulo para uma margem (dB acima do limiar). Margem inválida devolve null, nunca um rótulo inventado. */
export function signalLabel(margin) {
 if (!Number.isFinite(margin)) return null;
 return SIGNAL_BANDS.find(band => margin >= band.min).label;
}

/** Rótulo dos três anéis da cobertura: o anel de +0 dB é "Fraco", o de +6 "Bom", o de +12 "Muito bom". */
export const ringLabel = extraDb => signalLabel(extraDb);
