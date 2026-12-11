# Medição de desempenho do 3D em aparelhos reais

Objetivo: saber se o 3D (Pavimento) é fluido em GPU física, em um Windows e em um Android real, com **10, 30 e 100 ambientes**. As medições da Etapa 06 foram feitas **sem GPU física** (renderização por software) e não valem para celular.

**Arquivos** (nesta pasta): `Rede-Teste-10.json`, `Rede-Teste-30.json`, `Rede-Teste-100.json` (projetos fictícios: 1 corredor, cada ambiente com um AP). Para regenerar: `node docs/etapa-07/medicao/gerar-projetos.mjs`.

## Passos (iguais em qualquer aparelho)

1. Feche outros aplicativos e abas. No celular, ative o modo normal de energia e deixe a bateria acima de 30 %.
2. Abra o HTML. **Novo projeto** (confirme) e **Importar projeto** com `Rede-Teste-10.json`.
3. Vá a **Pavimento**. Se aparecer o aviso amarelo "vista simplificada", **anote**: o WebGL 2 não está ativo e o resultado é da contingência SVG.
4. Cronometre (ou leia no relógio) o tempo entre tocar em **Pavimento** e o desenho 3D aparecer inteiro: **tempo de abrir**.
5. Gire o modelo continuamente por 10 segundos (arrastando em círculos). Classifique a fluidez: **fluido** (acompanha o dedo sem engasgos), **aceitável** (pequenos engasgos), **ruim** (arrasta, atrasa mais de meio segundo).
6. Ligue **Ondas ilustrativas** (em Camadas e ajustes) e repita o passo 5 por 10 segundos. Anote a diferença.
7. Repita 2 a 6 com 30 e com 100 ambientes (**Novo projeto** entre cada um).

## Números mais precisos (Windows, ou Android com o computador ligado por cabo)

- **Windows (Chrome ou Edge):** F12 > menu ⋮ > Mais ferramentas > **Renderização** > marque **Frame Rendering Stats** (aparece FPS no canto). Anote FPS durante a rotação, com e sem ondas. Em `chrome://gpu` copie a linha "WebGL2" (deve ser "Hardware accelerated") e o nome da GPU.
- **Android:** conecte por USB com depuração ativada, abra `chrome://inspect` no Chrome do computador e use as mesmas ferramentas. Sem computador, use só a escala fluido/aceitável/ruim.
- Se quiser um número do próprio aplicativo, no console da página (F12 > Console): `document.querySelector('#floor-model').view3d.inspect()` mostra `kind` (`three` = WebGL), `stats.calls` (chamadas de desenho) e `loop` (animação ativa).

## O que registrar (um bloco por aparelho)

```
Aparelho / SO / navegador (versão):
GPU (chrome://gpu): hardware ou software?
Renderizador ativo (kind): three | svg
| Ambientes | Abrir (s) | Fluidez girando | Fluidez com ondas | FPS (se medido) | Observações |
| 10  |  |  |  |  |  |
| 30  |  |  |  |  |  |
| 100 |  |  |  |  |  |
```

Interpretação: o número só vale para **aquele aparelho**. Não extrapole de um Android para outro nem de um desktop para um celular.
