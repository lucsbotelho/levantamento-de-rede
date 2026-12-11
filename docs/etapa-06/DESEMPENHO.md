# Etapa 06: desempenho do 3D (Three.js × SVG antigo × SVG de contingência)

Dados brutos: [`bench-svg-baseline.json`](bench-svg-baseline.json) (renderizador antigo, antes da etapa), [`bench-three.json`](bench-three.json) e [`bench-svg-contingencia.json`](bench-svg-contingencia.json) (renderizadores novos).

## Metodologia

- Aplicativo completo (build isolado), projetos sintéticos de **3, 10, 30 e 100 ambientes**, área Pavimento aberta, janela 1440×900.
- "Abrir": do clique em Pavimento até o primeiro quadro desenhado. "Redesenho": render + camada de rótulos/cotas, mediana de repetições com a câmera girando. "rAF": intervalo entre quadros.
- **Hardware/navegador**: Chrome for Testing 158 headless, Xeon 2,3 GHz, 4 vCPU, 16 GB, Linux. **Sem GPU física**: o WebGL 2 usou SwiftShader (software).

## Resultados (ms, mediana, salvo indicação)

| Ambientes | 3 | 10 | 30 | 100 |
|---|---|---|---|---|
| SVG antigo: render por quadro | 3,3 | 5,2 | 14,5 | 25,9 |
| SVG antigo: abrir Pavimento | 78 | 77 | 109 | 546 |
| **Three**: redesenho completo | 1,0 | 1,2 | 3,5 | 8,5 |
| Three: só `renderer.draw` | 0,2 | 0,1 | 0,5 | 1,6 |
| Three: abrir Pavimento | 277 | 253 | 413 | 622 |
| Three: rAF mediana (p95) | 16,7 (≤19) | 16,7 | 16,7 | 16,7 |
| Three: draw calls | 17 | 31 | 71 | 211 |
| SVG de contingência: redesenho | 1,4 | 2,9 | 6,5 | 19,6 |
| SVG de contingência: rAF mediana (p95) | | | | 32,9 (83,6) |

Tamanho do HTML autônomo: 195 kB → ~753 kB (gzip 57 → 200 kB), por embutir o Three.js.

## Leitura e limites

- O redesenho por quadro ficou 3 vezes menor com 100 ambientes (25,9 → 8,5 ms). O custo de abrir subiu (compilação de shaders, ≈ +200 ms), sem passar de 0,7 s com 100 ambientes.
- **Estes números são de CPU e de renderização por software.** Não provam desempenho em GPU física nem em celular; não foram extrapolados para dispositivos móveis. Medição em aparelhos reais fica para a homologação (Etapa 07).
- A fluidez observada (16,7 ms) é o vsync do headless; só indica que o quadro coube no intervalo neste ambiente.
- A contingência SVG com 100 ambientes mostrou quedas de fluidez (p95 83,6 ms) quando rodando em software, coerente com o motivo de ela ser apenas contingência.
