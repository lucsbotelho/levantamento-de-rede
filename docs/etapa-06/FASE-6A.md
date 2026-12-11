# Etapa 06, Fase 6A: diagnóstico e decisão arquitetural do 3D

Estado: **proposta aguardando aprovação**. Nada foi implementado nem instalado. Capturas "antes" em [`img/`](img/); medições em [`bench-svg-baseline.json`](bench-svg-baseline.json).

## 1. Diagnóstico do renderizador atual

Há **duas implementações separadas**, ambas SVG gerado por string e ambas dentro de `src/app.js`, que só compartilham `cameraProjector` (`src/geometry.js`):

| | 3D do Medir (`roomModel`, app.js:139) | 3D do Pavimento (`drawFloor`, app.js:1284, cena em `floor.js`) |
|---|---|---|
| Geometria | 1 ambiente, 4 paredes, porta, forro só como contorno tracejado | N ambientes + corredor, paredes translúcidas (opacidade .3), sem forro |
| Ordem das faces | paredes por profundidade dos 2 vértices do piso | todas as faces por **profundidade média** (algoritmo do pintor) |
| Cotas | sim (arestas, altura, porta) | não |
| Cobertura Wi-Fi | `heatLayer` (anéis num grupo com matriz, recortado por `clipPath`) | idem, um `clipPath` por ambiente |
| Rótulos | só cotas | `placeMarks`: tenta posição natural e deslocamentos verticais; sem teste de oclusão por parede |
| Seleção | nenhuma | nenhuma no 3D (o clique só serve para marcar ponto do teste de sinal); seleção existe só na planta 2D |
| Câmera | 3 sliders de Euler (X, Y, Z) + arraste (gira X e Z), Shift/botão do meio desloca, roda aproxima | idem |
| Contêiner | `<details>` **fechado** por padrão, 984×449 (desktop) / 311×250 (celular) | `<details>` aberto na coluna direita, **407×360** (desktop) / 309×293 (celular) |

### O que pertence ao renderizador

1. **Oclusão incorreta por construção.** Ordenar faces pela profundidade média não resolve faces grandes que se interpenetram ou se cruzam em profundidade; hoje fica mascarado porque as paredes são translúcidas. Paredes opacas, forro, ambiente selecionado destacado e, no futuro, vários pavimentos e pilares tornam o erro visível.
2. **Enquadramento ruim.** A escala usa o raio da esfera envolvente (`.39·min(W,H)/raio`), não a caixa projetada. Em um pavimento largo e raso, o modelo ocupa cerca de 280×110 px dos 407×360 px (≈ 27 % da área), e o Medir não reenquadra ao girar.
3. **Rótulos sem oclusão.** São desenhados por cima de tudo, no piso (z = .02), e atravessam paredes. Na vista lateral o rótulo de um ambiente cai sobre o vizinho; "Quarto 103 · isolamento" e "Quarto 106 · semi-intensivo" são truncados com "…" (ver `antes-pavimento-3d-lateral-desktop.png`).
4. **Sem seleção nem inspeção no 3D.** Não há teste de acerto por objeto.
5. **Câmera por ângulos de Euler.** "Inclinação lateral" (eixo Y) é pouco natural; não há presets (superior, frontal, lateral, isométrica) nem enquadramento automático; o zoom é só pela roda.
6. **Sem pinça no celular.** `.ds-viewport` usa `touch-action: none` e `setupViewport` só trata `wheel` para zoom: no toque, zoom e deslocamento com dois dedos **não existem** (conclusão por leitura de código; não testado em aparelho).
7. **Reconstrução total a cada interação.** `renderFloor` esvazia o contêiner e remonta o SVG por `innerHTML` a cada movimento do ponteiro.
8. **Mistura de preocupações em `floorScene`.** As faces carregam cores hexadecimais pastel como chave de tipo (`'#d4ede9'` = piso do lado −1), remapeadas depois por `FLOOR_PAINT`. A cena deveria carregar um tipo semântico, não cor.
9. **Posição do AP presa a uma tela.** O JSON guarda `ap.x/ap.y` como fração de um quadro de 420×260 px com margens (`apInRoom`, `wifi.js`). Isso é dado existente e **não muda** (JSON fica como está); o novo 3D deve reutilizar `apInRoom`.

### O que pertence à organização da interface

- Prévia fixa de 407×360 px dentro de uma coluna com avisos e propriedades; no Medir, o 3D fica num bloco recolhido.
- Controles de câmera num `<details>` fechado ("Ajustes da vista"); camadas só têm a caixa "cobertura Wi-Fi".
- Sem modo expandido nem alternância planta/3D; sem painel de propriedades ligado ao 3D.
- Texto de ajuda e rótulos dos sliders ("Eixo X · inclinação") expõem o modelo matemático, não a tarefa.

### Desempenho medido (linha de base do SVG atual)

Metodologia: Chrome for Testing 158 (headless, `file://`), viewport 1440×900, Intel Xeon 2,3 GHz, 4 vCPU, 16 GB, **sem GPU** (renderização por software). Projetos sintéticos válidos: N ambientes 4×4 m, porta 1 m, forro 2,7 m, um AP em cada, divididos nos dois lados de um corredor de 2,4 m. "Render" é a média de 20 chamadas síncronas de `renderFloor` disparadas por `input` no slider (inclui montar a cena, o SVG e o `innerHTML`). Um arraste de 60 movimentos no Playwright fica preso ao ritmo do quadro (16,7 ms, 60 Hz) e **não** mede a folga; por isso a coluna útil é "render".

| Ambientes | Abrir o Pavimento | Nós SVG | Render por quadro | Heap JS |
|---:|---:|---:|---:|---:|
| 3 | 78 ms | 67 | 3,3 ms | 9,5 MB |
| 10 | 77 ms | 206 | 5,2 ms | 9,5 MB |
| 30 | 109 ms | 565 | 14,5 ms | 12,8 MB |
| 100 | 546 ms | 1 830 | **25,9 ms** | 31,6 MB |

Leitura: com 100 ambientes o SVG excede o orçamento de 16,7 ms por quadro (≈ 38 quadros/s no máximo, sem contar pintura); com 30 já está perto do limite. Heap via `performance.memory` é aproximado. **Não se extrapola para celular**: nenhum aparelho físico foi medido. HTML final atual: **195,3 kB** (gzip 57,2 kB).

## 2. Alternativas

Critérios ponderados pelo que o produto precisa: inspeção correta (oclusão), seleção, câmera em toque, 100 ambientes, futuro (vários pavimentos, corredores em L/T/U, pilares), offline e HTML autônomo.

| Critério | A. Evoluir o SVG | B. Canvas 2D + projeção própria | C. WebGL com Three.js |
|---|---|---|---|
| Precisão geométrica | Vetorial, nítida em qualquer zoom | Raster (ajustar a `devicePixelRatio`) | Raster com profundidade por pixel |
| Oclusão correta | **Não** (pintor); remendável por ordenação por objeto e descarte de faces traseiras, com limites | **Não** (pintor), mesmo problema | **Sim** (buffer de profundidade) |
| Desempenho com 100 ambientes | 25,9 ms/quadro medido; reconstrução do DOM a cada quadro | Melhor que SVG (sem DOM); redesenho integral por quadro | Geometria fica na GPU; girar só muda a matriz da câmera |
| Seleção | **Mais simples** (eventos DOM por polígono) | Teste de acerto manual ou buffer de identificação | Raio (`Raycaster`) ou buffer de identificação |
| Texto e rótulos | Nítidos, acessíveis | Desenhados à mão, sem semântica | Sobreposição em HTML posicionada por projeção (nítida, acessível) |
| Acessibilidade | Árvore DOM possível, hoje `role="img"` único | Precisa de árvore paralela | Precisa de árvore paralela (lista de ambientes já existe na planta) |
| Animação das ondas | CSS/SMIL nos anéis (já estão num grupo com matriz) | Laço por quadro | Uniforme de tempo no material do piso, sem reconstruir geometria |
| Toque (rotação, pinça) | Implementável (eventos de ponteiro) | idem | idem |
| Futuro (pavimentos, L/T/U, pilares) | Pintor agrava com mais sólidos | Pintor agrava | Natural: cada elemento é um sólido na cena |
| Custo no build | 0 kB | ≈ 0 kB (+ código próprio) | **+≈ 606 kB minificado (151 kB gzip)** medido, ver abaixo |
| Dependência nova | não | não | `three` (MIT), sem dependências próprias |
| Offline / `file://` / HTML autônomo | sim | sim | sim: o `viteSingleFile` embute o módulo; nada de rede, `fetch` ou worker |
| Risco principal | teto de desempenho e de correção visual | herda os limites do A e perde seleção/texto fáceis | WebGL indisponível ou perdido; build maior; capturas de tela por software |
| Manutenção | código atual de projeção duplicado | cresce código próprio de projeção e acerto | geometria e câmera delegadas a biblioteca madura; código nosso fica na cena |

**Medição do custo do Three.js.** Empacotei `three@0.187.0` (MIT) em uma pasta temporária **fora do repositório** e compilei com esbuild um conjunto realista (renderizador WebGL, cena, câmera, malhas, materiais básico/Lambert/shader, `ShapeGeometry`, `ExtrudeGeometry`, `EdgesGeometry`, `Raycaster`, sem os controles de órbita): **606 322 bytes minificados, 151 230 gzip**. Nada foi instalado no projeto. O Rollup do Vite pode diferir poucos por cento.

Uma quarta via (WebGL puro, sem biblioteca) foi descartada: reimplementaria matrizes, picking, geometria de polígonos e materiais para economizar ≈ 500 kB, trocando custo de build por custo permanente de manutenção.

### Recomendação

**Alternativa C (Three.js) como renderizador principal, com o SVG atual mantido como contingência, e câmera/cena/seleção escritas por nós e testáveis sem WebGL.**

Justificativa, sem apelo à popularidade:

1. O defeito que o SVG não resolve de forma durável é a **oclusão**. Os pedidos da etapa (paredes legíveis, ambiente selecionado destacado, forro, rótulos que não atravessam paredes, e depois pavimentos e pilares) todos dependem de profundidade correta.
2. **Escala**: o SVG já estoura o quadro com 100 ambientes (25,9 ms) e reconstrói o DOM a cada interação; WebGL gira sem reconstruir nada.
3. **Seleção e toque** passam a ser comportamentos nossos (câmera e eventos de ponteiro com pinça), independentes da biblioteca.
4. O custo é real: o HTML vai de 195 kB para cerca de **0,8 MB** (gzip ≈ 0,22 MB). Continua um arquivo único, offline, e o custo de execução só ocorre ao abrir o 3D.

O que o SVG faria melhor (nitidez vetorial, seleção trivial, exportar croqui) **não se perde**: a exportação do croqui SVG do Medir não usa o renderizador 3D, e o SVG 3D permanece como contingência.

Se a prioridade for apenas a lista visual da 6B para até ~30 ambientes e a extensão da vista, a alternativa A resolveria boa parte (maior área, câmera, camadas, ondas por CSS) com risco menor. Ela não resolve oclusão nem escala. Registro como caminho alternativo se o custo do C for rejeitado.

## 3. Arquitetura proposta

Separação em módulos pequenos (sem camadas especulativas). Só um arquivo importa `three`.

| Camada | Módulo | Responsabilidade | Depende de |
|---|---|---|---|
| Dados do projeto | `project.ts`, `floor.js` (`roomFrame`, `apInRoom`), `wifi.js` | já existem; **inalterados** | |
| Geometria e cena | `src/scene/model.js` (novo) | função pura `buildSceneModel(project, corridor)` que devolve sólidos semânticos: `rooms[{id,name,polygon,height,door}]`, `corridor`, `walls`, `aps[{room,position,radii}]`, `dimensions`, `anchors` de rótulos, cada item com `kind` (não cor) e `origin` de ambiente | só dados; testável em Node |
| Câmera | `src/scene/camera.js` (novo) | estado `{alvo, azimute, elevação, distância}`; `fit(caixa, viewport)`, presets (superior, frontal, lateral, isométrica), órbita, deslocamento, zoom; conversão dos sliders (alternativa acessível) para azimute/elevação | puro, testável |
| Rótulos | `src/scene/labels.js` (novo) | posicionamento por prioridade com teste de oclusão e linha de chamada (evolução de `placeMarks`) | projetor de tela abstrato |
| Renderização | `src/scene/render-three.js` (novo), `src/scene/render-svg.js` (extraído de `app.js`) | duas implementações da mesma interface `{update(model), setCamera, pick(x,y), dispose}` | `model`, `camera` |
| Interações | `src/scene/controls.js` (novo) | ponteiro (arrastar, Shift, botão do meio), roda, **pinça e dois dedos**, teclado (setas, `+`/`-`, `0`), emite comandos de câmera e eventos de seleção | `camera` |
| Interface | trecho do `index.html`/CSS e fiação mínima em `app.js` | área de trabalho 3D ampla, barra de vistas e camadas, painel contextual; **frontend-specialist** | |

Decisões de desenho:

- **Fidelidade ao dado**: paredes sem espessura (planos de dupla face), sem materiais. Forro como plano translúcido **marcado como convenção gráfica** na legenda. Alturas por ambiente vêm de `height`/`doorHeight` já medidos.
- **Cobertura Wi-Fi**: no piso de cada ambiente, o material calcula a distância ao AP e desenha as faixas com os **mesmos raios de `radiusFor`**; o recorte pelo contorno do ambiente vem da própria malha. Rótulo permanente "estimativa teórica". Nenhuma fórmula muda.
- **Ondas (14.1)**: no 3D, um uniforme de tempo anima anéis concêntricos limitados ao raio do limiar, sem reconstruir geometria; no 2D, anéis animados por CSS no grupo já existente do mapa. Controle liga/desliga; `prefers-reduced-motion` desliga por padrão; sem laço quando a vista está oculta (`IntersectionObserver` + `visibilitychange`); **sem laço contínuo quando nada anima** (renderiza sob demanda).
- **Rótulos** em HTML sobre a tela (nítidos, selecionáveis por leitor de tela), com o mesmo algoritmo de posicionamento, agora com teste de oclusão.
- **Seleção** por raio nas malhas dos ambientes; o estado de seleção é **o mesmo** de `flSelected` (planta, 3D e painel sincronizados). O 3D não edita geometria.
- **Camadas** (ambientes, corredor, paredes, portas, APs, cobertura, nomes, cotas) como conjunto de visibilidades. Modos Arquitetônico/Infraestrutura/Técnico são só combinações predefinidas delas; entram na 6B apenas se mostrarem utilidade nas capturas.
- **Câmera própria** (não `OrbitControls`): menos superfície de dependência, comportamento testável em Node, pinça implementada sobre eventos de ponteiro.

### Preparação para o futuro (sem implementar)

| Evolução | Onde encaixa |
|---|---|
| Planta Geral, vários corredores, rotação de ambientes | `buildSceneModel` ganha uma transformação por ambiente/corredor (`origin`); a cena já é lista de sólidos |
| Corredores em L/T/U | corredor como polígono no modelo (hoje é retângulo derivado de `item.width`) |
| Vários pavimentos | campo `level` com deslocamento em z e visibilidade por nível |
| Pilares e obstáculos | sólidos prismáticos no modelo, mesma rota de renderização e seleção |
| Cabeamento | segmentos/tubos na cena, camada própria |
| Biblioteca de equipamentos | marcadores instanciados por tipo |

## 4. Dependências e impacto no build

- Nova dependência de build: `three` (MIT, sem dependências próprias), versão **fixada** (proposta: `0.187.0`, a medida). Entra como `devDependency` e é **embutida** no `dist/index.html`; o artefato não referencia nada externo.
- HTML final estimado: **≈ 0,8 MB** (hoje 195 kB), gzip ≈ 0,22 MB. Medir de novo no primeiro marco da 6B.
- Pontos a confirmar no primeiro marco: `file://` com módulo embutido (já é o caso hoje), tempo de análise do script em máquinas modestas (não medido em celular), memória do contexto WebGL.

## 5. Riscos e recuperação

| Risco | Mitigação |
|---|---|
| WebGL indisponível, bloqueado ou contexto perdido (áreas remotas, aparelhos antigos) | Detecção na abertura e em `webglcontextlost`: cai para `render-svg.js` com aviso discreto; `?renderer=svg` força a contingência |
| Build 4× maior | Aceito apenas se o marco 1 confirmar o valor; instanciar o renderizador só ao abrir o 3D |
| Testes visuais por software (SwiftShader, já presente aqui) diferem de GPU | Testar comportamento (câmera, seleção, rótulos, contagem de objetos) e não pixels exatos; capturas só como evidência |
| Regressão geométrica | Teste que compara o novo `buildSceneModel` com a saída atual de `floorScene` (vértices, alturas, portas) antes de trocar o renderizador |
| `app.js` crescer | Todo código novo em `src/scene/`; a 6B remove de `app.js` `roomModel`, `drawFloor` e `placeMarks` (para `render-svg.js`/`labels.js`) |
| Acessibilidade do canvas | Lista de ambientes da planta continua sendo a via equivalente; o canvas recebe `role="img"` com descrição e controles por teclado e botões |
| Pinça e gestos só verificados por emulação | Declarar como não testado em aparelho físico |

**Recuperação**: o SVG atual fica preservado durante toda a etapa (remoção só após a homologação, Etapa 07); cada marco é um commit reversível; o formato JSON não muda.

## 6. Estratégia de migração (marcos da 6B, cada um com testes verdes)

0. **Porta de decisão (curta)**: Three embutido no HTML, uma cena mínima com 100 ambientes sintéticos, medir tamanho, quadros em software e funcionamento offline. Se falhar, voltamos à alternativa A.
1. Extrair `buildSceneModel` (puro) e `render-svg.js`; resultado visual idêntico; testes de regressão geométrica.
2. `camera.js` + `controls.js` (órbita, deslocamento, zoom, pinça, presets, enquadramento) com testes; sliders passam a ser alternativa acessível.
3. `render-three.js` do Pavimento; seleção sincronizada.
4. Área de trabalho 3D ampla e controles (frontend-specialist), camadas.
5. Rótulos com oclusão e linhas de chamada; cotas em 3D; identificação dos APs.
6. Ondas 2D e 3D.
7. 3D individual do Medir sobre o mesmo modelo.
8. Desempenho (3/10/30/100), matriz de viewports, offline, projetos antigos, documentação.

## 7. Impactos

- **Celular**: câmera com um dedo (girar), dois dedos (deslocar e aproximar), botões de vista e reenquadrar; renderização sob demanda poupa bateria. **Não há medição em aparelho** nesta fase nem haverá extrapolação do desktop.
- **Funcionalidades futuras**: ver tabela da seção 3; nenhuma exige trocar de biblioteca.

## 8. Plano de testes

- **Unitários** (Node, sem WebGL): `buildSceneModel` (coordenadas negativas, alturas diferentes, portas, corredores, polígonos não retangulares válidos, espaços e sobreposições, APs, projeto incompleto); `camera.js` (órbita, limites, enquadramento, presets); `labels.js` (oclusão, sem sobreposição).
- **Regressão geométrica**: novo modelo × `floorScene` atual, e `render-svg.js` × SVG atual (polígonos e rótulos).
- **TypeScript e build**: `tsc --noEmit`, `vite build`, tamanho do HTML registrado.
- **Playwright (desktop-1440 e mobile-375)**: abrir/expandir/fechar 3D, presets, órbita por arraste, zoom por roda, teclado, seleção sincronizada com a planta e o painel, camadas, ondas ligar/desligar com `prefers-reduced-motion`, redimensionamento, contingência SVG (forçada), importação/exportação (JSON idêntico), projetos antigos e demos, **offline** (bloqueio de qualquer requisição externa), sem rolagem horizontal, alvos ≥ 44 px.
- **Desempenho**: mesmos cenários e metodologia de hoje (3/10/30/100), tempo de construção da cena, quadros durante a órbita, memória, tamanho do HTML.
- Validações 2D existentes preservadas sem alteração.

---

**Atualização:** a proposta foi aprovada (alternativa C) e implementada na Fase 6B. Resultados e limites: [`MARCO-0.md`](MARCO-0.md), [`DESEMPENHO.md`](DESEMPENHO.md), capturas "depois" em [`img/`](img/) e a decisão em [`../DECISOES.md`](../DECISOES.md) (item 13).
