# Etapa 06, Marco 0: validação do Three.js antes da migração

Spike descartável (arquivos em [`marco-0/`](marco-0/), extensão `.txt` para não entrar no build) que empacotou `three@0.187.0` no HTML único e exercitou o essencial. Resultado: **sem impedimento arquitetural**; a implementação seguiu.

## Ambiente de medição

Chrome for Testing 158 headless, Linux, Xeon 2,3 GHz, 4 vCPU, 16 GB, 1440×900, **sem GPU física**: o WebGL 2 rodou em **renderização por software (SwiftShader)**.

## O que foi verificado

| Item | Resultado |
|---|---|
| Build com Three | `vite build` + `vite-plugin-singlefile` geram um único HTML; o spike ficou com 543 kB (gzip 137 kB) |
| Abre em `file://` | sim |
| Offline | sem erros com `context.offline`; as únicas URLs no pacote são strings de namespace (XML/XHTML), sem requisição externa |
| WebGL 2 | contexto 2.0 criado (SwiftShader) |
| Contingência SVG | o app cai para SVG se o WebGL 2 falhar (testado depois no app: `?renderer=svg`, falha de contexto) |
| Perda de contexto | `WEBGL_lose_context` detectada e tratada; `dispose` + `forceContextLoss` funcionam |
| 100 ambientes | custo de submissão em JS ≈ 0,6 ms por quadro; picos de 25–49 ms só nos primeiros quadros (compilação de shader) |

## O que **não** se pode concluir

Há três grandezas diferentes e elas não se misturam:

1. **CPU**: tempo de JavaScript para montar e submeter o quadro (medido: baixo).
2. **GPU**: o tempo real de rasterização em placa física **não foi medido**; com SwiftShader a rasterização acontece na CPU, e `gl.finish()` não é barreira confiável entre os processos do Chrome.
3. **Fluidez observada**: intervalo entre quadros do `requestAnimationFrame` (mediana 16,7 ms, que é o vsync do headless). Mostra que o quadro coube no intervalo neste ambiente, não que o desempenho em GPU física ou em celular seja o mesmo.

Portanto o Marco 0 prova viabilidade técnica (empacotamento, offline, contexto, descarte), não desempenho em hardware de campo.
