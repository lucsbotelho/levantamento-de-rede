// Cores dos desenhos SVG gerados por texto (croqui, vista frontal, prancheta, modelo 3D do ambiente).
// Espelham os tokens de desenho de src/styles/tokens.css (--draw-*, --ok, --accent...): o SVG exportado
// precisa de valores literais, porque fora do app não existe var(--token). tests/draw-colors.test.js confere
// que cada valor aqui é igual ao token do Design System; para mudar uma cor, mude o token e depois este espelho.
export const DRAW = {
 wall: '#14181f',      // --draw-wall: parede e contorno medido
 dim: '#3f4753',       // --draw-dim: cota (traço e texto)
 guide: '#6b7480',     // --draw-guide: guia tracejada, pendente
 grid: '#e3e6ea',      // --draw-grid
 door: '#17703a',      // --draw-door (= --ok)
 doorTint: '#e6f4ea',  // --ok-tint: abertura da porta
 ap: '#1f5fbf',        // --draw-ap (= --accent): item atual e destaque
 select: '#eaf1fb',    // --draw-select (= --accent-tint): ambiente selecionado, miniatura da ligação
 band: '#dce8f8',      // --accent-band: faixa da parede em edição
 warn: '#8a5300',      // --warn: texto a revisar
 warnMark: '#b86e00',  // --warn-mark: traço a revisar
 ink3: '#5a6472',      // --ink-3: texto auxiliar
 canvas: '#ffffff',    // --bg-canvas: fundo e halo do texto
 floor: '#f6f7f9',     // --bg-panel: piso no modelo 3D
 heat0: '#e9bd5b',    // --heat-0: cobertura Wi-Fi, limiar
 heat6: '#7ea7e0',    // --heat-6: +6 dB
 heat12: '#2a62bd',   // --heat-12: +12 dB
 heatEdge: '#14181f', // --heat-edge: contorno dos anéis (=ink); é ele que separa anéis vizinhos
};
