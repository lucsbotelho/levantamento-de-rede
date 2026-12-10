# Roadmap

Sete etapas. Cada uma termina com PR e aprovação do usuário antes de mesclar.

| Etapa | Escopo | Estado |
|---|---|---|
| 01 | Estabilização funcional do Pavimento | Concluída (PR #20) |
| 02 | Fundação do Design System v2 | Concluída (PR #21) |
| 03 | App Shell e unificação visual global | Concluída (PR #21) |
| 04 | A definir (refinamentos específicos por área, após aprovação da identidade global) | Não iniciada |
| 05 | A definir | Não iniciada |
| 06 | Evolução do 3D | Não iniciada |
| 07 | Homologação | Não iniciada |

## Pendências registradas

1. **Posição da porta (Pavimento):** campo ainda `type=number`; migrar para entrada decimal (`type=text inputmode=decimal`, vírgula aceita) **preservando valores negativos**, reaproveitando `parseMeasure`; com teste.
2. **Contraste dos anéis de cobertura Wi-Fi:** vizinhos com 1,40:1 e 2,37:1 (< 3:1). Revisar a paleta de `--heat-*`/`draw-colors.js` e simular daltonismo.
3. **Revalidação da matriz de viewports:** 3 projetos × 5 viewports (1440×900, 1280×720, 768×1024, 375×812, 375×480) × 4 áreas, após o merge na `main`.
4. Menores: cabeçalho truncado em 375 px na medição guiada; "Remover grupo" sem confirmação; sem teclado na planta Wi-Fi; Safari/Firefox, leitor de tela, toque real e Chrome pt-BR não verificados.
