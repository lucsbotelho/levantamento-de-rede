# Design system

Um único sistema visual, **Technical Workspace v2**, vale para toda a aplicação (Início, Medir, medição guiada, Pavimento, Ligações, Wi-Fi e Capacidade). Fonte de verdade das cores, tipografia, espaço, raios e estados: [src/styles/tokens.css](../src/styles/tokens.css). Componentes compartilhados: [src/styles/components.css](../src/styles/components.css). Referência visual de cada componente em cada estado: [docs/design-system/index.html](design-system/index.html). Mockups e decisões de origem do piloto: [docs/piloto](piloto/DECISOES-VISUAIS.md).

Em dúvida, o CSS manda; este documento resume e fixa as regras para não derivar. Em conflito entre skills, vale este documento.

## Princípios

- **Ferramenta de campo.** Usada em pé, com trena na mão, no celular. Alvos de 44 px, texto legível, uma ação principal por contexto.
- **Offline e autônomo.** Fonte do sistema, sem imagens, fontes ou scripts externos. Desenhos são SVG. O build é um único `index.html`.
- **Technical Workspace:** modo claro, hierarquia por tom de superfície, peso e espaço (não por bordas), sem sombras, gradientes nem cartões aninhados. Cor só com significado: azul = ação e item atual, verde = concluído, âmbar = revisar, vermelho = erro, cinza = pendência.
- Estado nunca só por cor: glifo ou palavra junto.
- **Uma fonte de verdade.** Nenhuma ferramenta declara cor, raio ou escala própria: ferramentas só acomodam o conteúdo (camada `tools`) e leem os tokens.

## Direção: Technical Workspace, versão 2

Objetivo: parecer ferramenta contemporânea de engenharia, não software técnico antigo. A hierarquia vem de **tom de superfície, peso e espaçamento**, não de bordas.

| Referência | Peso | O que entra | O que foi evitado |
| --- | --- | --- | --- |
| Linear | alto | Refino, tipografia sóbria, hierarquia por tom, botões tonais sem moldura, estados consistentes, raios pequenos | Paleta roxa, atalhos de teclado em toda parte, modo escuro (fora do escopo) |
| UniFi Design Center | alto | Planta como protagonista, painel de propriedades à direita, lista de objetos à esquerda, acabamento limpo | Mapas decorativos, cartões de estatística |
| AutoCAD | apoio | Cotas com ticks, linhas-guia tracejadas, valores em mono tabular | Barras de ferramentas densas, ícones minúsculos |
| QGIS | apoio | Separação entre lista de camadas e propriedades | Painéis empilhados, texto de 11 px |

Evitados em todo o sistema: gradientes, sombras, vidro, cartões aninhados, ícones decorativos, selos em excesso, animação sem função, bordas cinzas em todo controle, texto abaixo de 12 px, raios acima de 8 px.


## Tokens (`src/styles/tokens.css`, única fonte de verdade)

- **Superfícies:** `--bg-canvas #fff` (desenho, campos, diálogo), `--bg-panel #f6f7f9` (zonas laterais), `--bg-hover #eceef2`, `--bg-press #e1e4e9`. Quatro tons bastam; o filete `--line #e1e4e9` só separa as zonas do shell e as seções do painel.
- **Texto:** `--ink #14181f`, `--ink-2 #3f4753`, `--ink-3 #5a6472`. `--ink-off #8c95a1` só no desabilitado (isento de contraste).
- **Acento:** `#1f5fbf` (já aprovado), hover `#1a52a6`, ativo `#164792`, tint `#eaf1fb`, band `#dce8f8`. Mantido sem alteração; só `--ink-2` foi escurecido (`#454d5a` para `#3f4753`) para dar margem sobre `--bg-hover` e `--accent-tint`.
- **Borda de controle `--line-ui`:** `#8c95a1` para `#818a96`. Motivo: o antigo dava 2,83 sobre `--bg-panel`; o novo dá 3,49 (canvas), 3,26 (painel) e 3,07 (tint), todos acima de 3.
- **Semânticas (texto forte + tint):** ok `#17703a` / `#e6f4ea`; aviso `#8a5300` / `#fff4dc` (traço `--warn-mark #b86e00`); erro `#b42318` / `#fdeceb`; pendência `#5a6472` / `#eef0f3` (cinza, para não criar acento novo); info = acento. Cada uma é sempre acompanhada de palavra e glifo.
- **Tipografia:** fonte do sistema (offline, sem custo de carga). Escala 12 / 13 / 14 / 16 / 20 / 24; base 14, texto corrido nunca abaixo de 13, 12 só em rótulo auxiliar. Pesos 400 / 500 / 600. Entrelinha 1,45 (corrido) e 1,25 (títulos).
- **Mono só para valores técnicos** (`--mono` + `tabular-nums`): cotas, medidas, coordenadas, colunas numéricas de tabela, campo de medida. Motivo: alinhar casas decimais e dar leitura de instrumento ao dado, sem transformar rótulos e botões em "terminal". Rótulos, botões e prosa ficam na fonte da interface.
- **Espaçamento:** grade de 4 px (`--sp-1` 4 a `--sp-10` 40). Sem passos de 2 px nem de 6 px.
- **Raios:** 4 (marcas e checkbox), 6 (botões, campos, itens), 8 (painéis, avisos, diálogo). Os 0 a 2 px atuais ficam duros ao lado de superfícies tonais; 4/6/8 suavizam sem chegar ao aspecto de aplicativo de consumo (nada acima de 8).
- **Elevação:** nenhuma sombra. O diálogo se separa por `--scrim` (véu de 40%), fundo claro e contorno `--line-strong`; o rodapé do diálogo usa `--bg-panel`. Não foi preciso nem a exceção permitida.
- **Foco, hover, seleção, ativo, desabilitado:** foco `2px solid --accent`, deslocamento 2 px (1 px em campos, com borda azul). Hover desce um tom (`--bg-hover` para `--bg-press`). Selecionado usa `--accent-tint` (e `--accent-band` com hover). Ativo desce mais um tom. Desabilitado: texto `--ink-off`, sem fundo e `cursor: not-allowed`.
- **Densidade:** `--control-h` 36 px (desktop com mouse); 44 px (`--control-h-touch`) em `(pointer: coarse)` ou abaixo de 900 px. Componentes só leem `--control-h`; trocar o modo é trocar uma variável. Campos a 16 px no toque.
- **Camadas (z-index):** `--z-base 0`, `--z-sticky 10`, `--z-nav 20`, `--z-dialog 50` (igual ao `.wk` atual), `--z-toast 60`.
- **Desenho SVG:** `--draw-grid`, `--draw-grid-major`, `--draw-wall`, `--draw-dim` (cota), `--draw-guide`, `--draw-door` (= ok), `--draw-ap` (= acento), `--draw-select`, `--draw-fs 13px`, `--draw-fs-label 12px`.

### Contrastes calculados (WCAG 2.x, gerados por `tests/design-tokens.test.js`)

Rodar `DS_PRINT=1 node --test tests/design-tokens.test.js` imprime esta lista; o teste falha se algum par ficar abaixo do mínimo.

| Primeiro plano | Fundo | Razão | Mín. | Uso |
| --- | --- | --- | --- | --- |
| `--ink` | `--bg-canvas` | 17,79 | 4,5 | texto |
| `--ink` | `--bg-panel` | 16,60 | 4,5 | texto |
| `--ink` | `--bg-hover` | 15,32 | 4,5 | texto |
| `--ink` | `--bg-press` | 13,96 | 4,5 | texto |
| `--ink-2` | `--bg-canvas` | 9,39 | 4,5 | texto secundário |
| `--ink-2` | `--bg-panel` | 8,76 | 4,5 | texto secundário |
| `--ink-2` | `--bg-hover` | 8,08 | 4,5 | texto secundário |
| `--ink-2` | `--bg-press` | 7,36 | 4,5 | texto secundário |
| `--ink-3` | `--bg-canvas` | 6,00 | 4,5 | ajuda, placeholder |
| `--ink-3` | `--bg-panel` | 5,60 | 4,5 | ajuda, placeholder |
| `--ink-3` | `--bg-hover` | 5,16 | 4,5 | ajuda, placeholder |
| `--ink-3` | `--bg-press` | 4,71 | 4,5 | ajuda, placeholder |
| `--ink` | `--accent-tint` | 15,65 | 4,5 | texto selecionado |
| `--ink` | `--accent-band` | 14,35 | 4,5 | texto selecionado + hover |
| `--ink-2` | `--accent-tint` | 8,26 | 4,5 | texto |
| `--ink` | `--line-strong` | 11,26 | 4,5 | botão pressionado |
| `--accent` | `--bg-canvas` | 6,09 | 4,5 | texto de acento |
| `--accent` | `--bg-panel` | 5,68 | 4,5 | texto de acento |
| `--accent` | `--bg-hover` | 5,24 | 4,5 | texto de acento |
| `--accent` | `--accent-tint` | 5,36 | 4,5 | texto de acento |
| `--accent` | `--accent-band` | 4,91 | 4,5 | texto de acento |
| `--on-accent` | `--accent` | 6,09 | 4,5 | texto sobre acento |
| `--on-accent` | `--accent-hover` | 7,50 | 4,5 | texto sobre acento (hover) |
| `--on-accent` | `--accent-press` | 8,93 | 4,5 | texto sobre acento (ativo) |
| `--on-accent` | `--ok` | 6,15 | 4,5 | texto sobre ok |
| `--on-accent` | `--warn` | 6,33 | 4,5 | texto sobre aviso |
| `--on-accent` | `--err` | 6,57 | 4,5 | texto sobre erro |
| `--on-accent` | `--pend` | 6,00 | 4,5 | texto sobre pendência |
| `--on-accent` | `--info` | 6,09 | 4,5 | texto sobre info |
| `--ok` | `--bg-canvas` | 6,15 | 4,5 | texto ok |
| `--ok` | `--bg-panel` | 5,74 | 4,5 | texto ok no painel |
| `--ok` | `--ok-tint` | 5,41 | 4,5 | texto ok sobre tint |
| `--ink` | `--ok-tint` | 15,67 | 4,5 | texto sobre tint ok |
| `--warn` | `--bg-canvas` | 6,33 | 4,5 | texto warn |
| `--warn` | `--bg-panel` | 5,90 | 4,5 | texto warn no painel |
| `--warn` | `--warn-tint` | 5,79 | 4,5 | texto warn sobre tint |
| `--ink` | `--warn-tint` | 16,29 | 4,5 | texto sobre tint warn |
| `--err` | `--bg-canvas` | 6,57 | 4,5 | texto err |
| `--err` | `--bg-panel` | 6,13 | 4,5 | texto err no painel |
| `--err` | `--err-tint` | 5,75 | 4,5 | texto err sobre tint |
| `--ink` | `--err-tint` | 15,57 | 4,5 | texto sobre tint err |
| `--pend` | `--bg-canvas` | 6,00 | 4,5 | texto pend |
| `--pend` | `--bg-panel` | 5,60 | 4,5 | texto pend no painel |
| `--pend` | `--pend-tint` | 5,25 | 4,5 | texto pend sobre tint |
| `--ink` | `--pend-tint` | 15,59 | 4,5 | texto sobre tint pend |
| `--info` | `--info-tint` | 5,36 | 4,5 | texto info sobre tint |
| `--ink` | `--info-tint` | 15,65 | 4,5 | texto sobre tint info |
| `--err` | `--err-tint-hover` | 4,88 | 4,5 | botão destrutivo hover |
| `--draw-dim` | `--bg-canvas` | 9,39 | 4,5 | cota (texto) |
| `--draw-guide` | `--bg-canvas` | 4,74 | 4,5 | rótulo de guia |
| `--line-ui` | `--bg-canvas` | 3,49 | 3 | borda de campo |
| `--line-ui` | `--bg-panel` | 3,26 | 3 | borda de campo no painel |
| `--line-ui` | `--accent-tint` | 3,07 | 3 | borda de controle sobre selecionado |
| `--accent` | `--bg-canvas` | 6,09 | 3 | foco |
| `--accent` | `--bg-panel` | 5,68 | 3 | foco no painel |
| `--accent` | `--bg-hover` | 5,24 | 3 | foco sobre hover |
| `--accent` | `--accent-tint` | 5,36 | 3 | foco sobre selecionado |
| `--err` | `--bg-canvas` | 6,57 | 3 | borda de erro |
| `--draw-wall` | `--bg-canvas` | 17,79 | 3 | parede |
| `--draw-door` | `--bg-canvas` | 6,15 | 3 | porta |
| `--draw-ap` | `--bg-canvas` | 6,09 | 3 | ponto de acesso |
| `--warn-mark` | `--bg-canvas` | 3,99 | 3 | traço de aviso |
| `--ok` | `--bg-press` | 4,82 | 3 | segmento concluído |
| `--warn-mark` | `--bg-press` | 3,13 | 3 | segmento a revisar |
| `--accent` | `--bg-press` | 4,78 | 3 | segmento atual / progresso |

`--ink-off` sobre `--bg-canvas` dá 3,03 e não é exigido (componente desabilitado). Fica fora da lista: não deve carregar informação que só ele diga.


## Estrutura dos estilos (como está hoje)

```
src/styles/layers.css      ordem das camadas: tokens, base, components, layout, tools
src/styles/tokens.css      valores: único lugar com cores, tamanhos, raios, tipografia, densidade, camadas, desenho
src/styles/base.css        reset mínimo, tipografia, foco global, rolagem fina, [hidden], movimento reduzido
src/styles/components.css  classes ds-*: botão, campo, seleção, checkbox, slider, painel, aviso, progresso,
                           diálogo, lista, tabela, estado vazio, abas, etapas, divulgação, indicadores, página/divisão
src/styles/layout.css      zonas do workspace e utilitários de composição
src/styles/shell.css       App Shell: barra, abas, ações do projeto, faixa de Início, status, navegação inferior
src/medir-page.css         Medir fora da janela (camada tools)
src/medir.css              janela de medição guiada (camada tools)
src/pavimento.css          Pavimento e Ligações (camada tools)
src/wifi.css, capacity.css Wi-Fi e Capacidade (camada tools)
src/draw-colors.js         espelho dos tokens --draw-* e --heat-* para SVG gerado por string (o SVG exportado não resolve var())
```

- `layers.css` é ligado por `<link>` antes dos demais para que a ordem valha no build (o Vite coloca o `<style>` inline depois dos `<link>`). Camadas posteriores vencem as anteriores, independentemente de especificidade.
- `base`, `components` e `layout` não têm seletores de elemento SVG (`svg`, `text`, `line`...); `tests/design-tokens.test.js` confere. O desenho recebe cor por classe própria da ferramenta, lendo `--draw-*`.
- Prefixo `ds-` nos componentes. Estados por pseudo-classe real e, na página de referência, por classe espelhada (`.is-hover`, `.is-focus`, `.is-active`, `.is-selected`, `.is-disabled`, `.is-error`).
- Não existe mais `<style>` no `index.html` nem camada `legacy`. O CSS embutido tem cerca de 53 mil caracteres; `dist/index.html` tem 172,81 kB (gzip 50,45 kB).
- Quem muda um token de desenho muda também `src/draw-colors.js`; `tests/draw-colors.test.js` falha se divergirem.

## App Shell

Estrutura única, a mesma em todas as áreas (`src/styles/shell.css`, `tests/`: `e2e/shell.spec.js`).

- **Barra superior** (48 px, fixa a partir de 1000 px): identificação do projeto, abas das 4 áreas (Medir, Pavimento, Wi-Fi, Capacidade) com o estado em texto ("Pendente · 3 de 4 ambientes"; a parte do detalhe só aparece a partir de 1680 px, mas fica sempre no nome acessível), e ações do projeto discretas (Importar projeto, Exportar JSON, Novo projeto). Não muda de altura, cor nem comportamento ao trocar de área. Aba atual: filete de acento e peso, não preenchimento.
- **Aba ativa (etapa 04):** fundo `--accent-tint`, peso forte e filete inferior de acento, em todas as áreas e na barra do diálogo guiado.
- **Ações do projeto:** em linha a partir de 1280 px; abaixo disso ficam atrás de "Projeto" (disclosure com `aria-expanded`, Esc, clique fora, foco devolvido). "Novo projeto" mantém a confirmação.
- **Faixa de Início** (`#home`): progresso, descrição, a próxima ação como **único** botão primário da página, e o checklist de campo (revisão de cotas, tolerância, exportação CSV) numa divulgação. Igual em todas as áreas.
- **Ambiente ativo** (`#room-toolbar`): faixa de contexto abaixo do Início, na mesma posição em Medir e Wi-Fi.
- **Status:** região `role="status"` única, em linha logo abaixo da faixa de contexto, componente `ds-alert` com glifo; some quando vazia. Não flutua (não cobre ação nem intercepta cliques).
- **Largura:** `--shell-max: 1680px`, recuo de 24 px (16 px no celular), igual em todas as áreas.
- **Celular (< 900 px):** barra de uma linha; navegação principal em barra inferior de 56 px, alvos de 44 px, sempre visível, que some **apenas** enquanto um campo editável está focado em tela baixa (teclado aberto); o conteúdo ganha o mesmo `padding-bottom`. Em largura ≥ 600 px e altura < 560 px (celular deitado) as abas voltam à barra superior. Nada essencial desaparece: só muda de lugar (ex.: "Retomar medição", "Excluir" e "Abrir exemplo" atrás de "Mais").
- **Diálogo de medição guiada:** usa as mesmas classes da barra (`app-top`, `app-nav`, `ds-tab`, `ds-btn`): altura, fundo, filete e tipografia iguais, conferidos por teste. Mantém `aria-labelledby`, `inert` no resto da página, Esc que pausa e foco de retorno.

## Responsividade

Breakpoints (valores literais; `var()` não vale em `@media`): **menos de 900 px** mobile (alvos de 44 px, navegação inferior, desenho no topo e campo abaixo); **900 px ou mais** desktop; **1280 px** ações do projeto em linha e zonas laterais mais largas (`--shell-left 264`, `--shell-right 336`); altura abaixo de 560 px: desenho cede e a navegação inferior some só com campo focado. `(pointer: coarse)` aplica alvos de 44 px em qualquer largura. Exceções locais ao conjunto do DS, documentadas por serem de estrutura: **1000 px** (barra fixa e três zonas do Pavimento, que precisa de 350 px de prancheta) e **1680 px** (detalhe de estado nas abas; antes disso a barra reserva o espaço para a unidade das medidas).

- **Mobile:** desenho no topo (Medir guiado 45% da altura; Pavimento 45% ou 50% com altura ≤ 560 px), campo e ação principal logo abaixo, ao alcance do polegar. Campos de 16 px (sem zoom no iOS). Sem rolagem horizontal; `min-width: 0` em itens de grid.
- **Desktop:** três zonas onde a ferramenta é espacial (Medir guiado, Pavimento): lista à esquerda, desenho no centro, propriedades à direita. Wi-Fi e Capacidade usam planta/conteúdo com painel lateral (`ds-split`), que empilha abaixo de 900 px. O Início não ocupa três zonas.

## Catálogo de componentes e estados

Todos têm padrão, hover, foco visível por teclado, ativo, selecionado (quando faz sentido), desabilitado e erro (campos). Estado nunca só por cor.

| Componente | Classes | Notas |
| --- | --- | --- |
| Botão | `ds-btn` (+ `--primary`, `--quiet`, `--danger`) | Primário: uma ação por contexto, azul cheio. Secundário (padrão): tonal, sem moldura. Quiet: transparente. Destrutivo (`--danger`): tint vermelho, vira cheio ao pressionar; só em confirmação. Destrutiva persistente (Excluir, Remover): `ds-btn--quiet ds-btn--err`, texto `--err`, afastada do primário. Desabilitado (inclusive o primário): sem fundo, texto `--ink-off`. |
| Campo | `ds-field`, `ds-label`, `ds-hint`, `ds-msg`, `ds-input` (`--num`), `ds-group`, `ds-unit` | Borda 3:1; erro com borda e mensagem em texto ("Erro: ..."). |
| Seleção | `ds-select-wrap` + `ds-select` | Seta desenhada por CSS (sem imagem). |
| Checkbox | `ds-check` + `ds-check__box` | Área clicável é o rótulo. |
| Slider | `ds-range` | Trilho de 3 px; polegar azul; foco no polegar. |
| Painel de propriedades | `ds-panel`, `__head`, `__sec`, `ds-props` | Seções por filete; valores em mono. |
| Aviso | `ds-alert` (`--ok`, `--warn`, `--error`, `--pending`) | Fundo tint, glifo e palavra em negrito no texto. |
| Progresso | `ds-progress` (`--value`), `ds-segs` | Sempre com texto "n de m" ao lado. |
| Diálogo | `ds-dialog` (`__head`, `__body`, `__foot`) | Sem sombra; `::backdrop` com `--scrim`. |
| Lista | `ds-list`, `__item`, `__mark`, `__state`, `__val` | `aria-current` marca o item atual. |
| Tabela | `ds-table`, `is-num` | Colunas numéricas em mono, à direita. |
| Estado vazio | `ds-empty` | Diz o que fazer; sem ilustração. |
| Navegação | `ds-tabs`/`ds-tab`, `ds-stepper`/`ds-step` | Filete de 2 px no atual; etapas com número, palavra e cor. |
| Divulgação | `ds-disclosure` (`details`) | Resumo de 44 px no toque, marca própria; não leva `main summary` do legado. |
| Pular para o conteúdo | `ds-skip` | Primeiro item de foco; fora da tela até receber foco; leva a `main#conteudo`. |
| Texto para leitor de tela | `ds-sr-only` | Completa o nome acessível sem repetir o que a marca já mostra (ex.: " — " na revisão). |
| Progresso nativo | `progress.ds-progress` | Mesma barra de `ds-progress`, com o valor lido pelo leitor de tela. |


## Ferramentas

Cada ferramenta só acrescenta o que é específico dela; botões, campos, avisos e listas vêm do sistema.

### Medir: prancheta (croqui em escala)

**Etapa 04.** No desktop a coluna do croqui é a larga (a lista Revisão tem ~22 rem); o croqui é recortado (`viewBox` 28 14 364 244, sem mudar a escala) e chega a `clamp(280px, 46vh, 420px)`; cotas em 14 px (600 nas do croqui). Estado de relance: parede medida 3 px, pendente tracejada 2 px com rótulo "A–B", em edição 4 px azul, a revisar âmbar; legenda só com o que existe; na lista, "· revisar" em texto e linhas de 44 px. Barra de ambiente: Novo/Editar/Retomar à esquerda, Excluir e Abrir exemplo à direita (≥ 900 px). Celular guiado: cabeçalho curto ("grade de 1 m").

- Desenha os dados reais do ambiente com `geometry()` e `fieldRows()`; nada de geometria própria. Com a diagonal e cotas compatíveis, usa o contorno calculado do app; sem a diagonal, retângulo presumido com a legenda "Contorno provisório (esquadro presumido)"; com cotas que não fecham, "Cotas incompatíveis".
- Cotas só onde há medida salva. Parede sem medida: linha-guia tracejada com "—". Parede atual: faixa azul, traço tracejado azul e cota azul "em edição". Para revisar: cota âmbar com a palavra "revisar". Sem norte. Legenda só com o que existe no desenho.
- **Escala sempre verdadeira:** `viewBox` igual ao tamanho renderizado (1 unidade = 1 px), refeito por `ResizeObserver`; grade, barra e desenho saem do mesmo px/m. Grade de 1 m (2 m ou 5 m acima de 12 m e 30 m). Texto de cota 13 a 14 px, nunca abaixo de 12 px.
- Fita animada na parede atual; `prefers-reduced-motion` desliga.
- **Teclado virtual:** `100dvh` no diálogo, `interactive-widget=resizes-content` e, onde não vale (iOS), `visualViewport`. A prancheta é a linha flexível e cede altura; campo e "Salvar e avançar" ficam à vista. Verificado só com viewport reduzida (375×480), não com teclado real.
- Uma ação primária por contexto: Início tem a da página; o lançamento "Iniciar medições" é secundário; cada etapa da janela (entrada, revisão, passagem) tem um primário.

### Pavimento e Ligações

**Etapa 06, vista 3D (Pavimento e Medir).** Renderizador principal: Three.js (WebGL 2); contingência SVG com a mesma câmera, rótulos e seleção (`?renderer=svg`, falha de WebGL 2 ou perda de contexto, com aviso `#v3-renderer`). Câmera orbital ortográfica: presets Isométrica/Superior/Frontal/Lateral, enquadramento automático (reenquadra só ao mudar a janela ou o modelo, não ao girar), arrastar orbita, Shift/botão direito desloca, roda e pinça aproximam; teclado: setas, Shift+setas, `+`/`−`, `0` enquadra, `1`–`4` vistas, Esc. Vista ampliada (`#v3-expand`): diálogo com foco preso; Esc sempre fecha. Rótulos de ambiente são botões (clique seleciona e sincroniza planta 2D e painel), com prioridade e oclusão por parede. **Cotas só mostram valores medidos** (ambiente selecionado e corredor); forro e paredes sem espessura são convenções gráficas, identificadas como tais. Camadas e modos (Completo, Arquitetônico, Infraestrutura, Técnico) só mudam a apresentação. Cobertura Wi-Fi é estimativa teórica, e as **ondas** (2D por SMIL, 3D por uniform de tempo) são ilustrativas, não simulam propagação; ligam/desligam, param fora de vista e com `prefers-reduced-motion`. Rótulos sobre o desenho têm área de toque ampliada por `::after` (`pointer: coarse`). Licença MIT do Three.js embutida no HTML (`#licencas-terceiros`).

**Etapa 05, cotas entre ambientes (opcional, caixa "Cotas entre ambientes" no cabeçalho da planta; desligada por padrão).** São quatro grandezas distintas, nunca misturadas: (1) *acumulada*: posição da porta desde a origem do corredor (já salva); (2) *encadeada*: distância **longitudinal** entre centros de portas consecutivas do mesmo lado, **na ordem das portas** e não na dos limites dos ambientes (linha extra além das cotas acumuladas; **não é percurso**); (3) *intervalo*: espaço do corredor, do mesmo lado, **não coberto por nenhum ambiente anterior** (parte do limite mais distante já alcançado, de modo que um ambiente contido em outro nunca cria intervalo), **não caracterizado** (o app não presume parede, pilar, outro ambiente nem espessura); sobreposição é calculada por pares (um ambiente pode se sobrepor a vários) e aparece em âmbar como "sobrep." com a largura da faixa comum; encostado (≤ 5 mm) não gera cota; (4) *ligação medida*: valor registrado pelo técnico em "Ligações" ("Medida · Reta|Percurso"), nunca calculado. Tudo é derivado em leitura por `src/corridor-dims.js` (sem alterar JSON, encaixe ou arraste); rótulos que não cabem na planta ficam nas propriedades do ambiente selecionado ("Entre portas (longitudinal)", "Intervalo até o anterior"). Limitação: só vale para ambientes do mesmo lado e com contorno calculável; entre lados opostos nada é calculado.

**Etapa 04.** Coluna direita de 336 a 440 px; prévia 3D de 280 a 440 px de altura (407×360 em 1440×900), mesma renderização. Linhas do corredor em duas linhas: ambiente + Remover; lado + posição da porta + botão ±. **Posição da porta:** texto decimal lido por `coordinateInRange` (reaproveita `parseMeasure`; aceita sinal, de −200 a 200 m; "1," vale 1 durante a digitação); dimensões físicas continuam sem negativos; o ± existe porque o teclado decimal de celulares pode não ter o "−" (não testado em aparelho). Nomes na planta quebram por palavra, depois só a parte antes de " · ", depois abreviação. Propriedades listam as pendências do ambiente com a ação que leva ao campo (RF-13). Arraste: contorno tracejado azul e cursor `grabbing`.

- **Desktop (1000 px ou mais):** esquerda corredor (seletor, nome, largura, altura) e ambientes no corredor; centro vista de cima; direita avisos, ambiente selecionado, prévia 3D (aberta), ajustes da vista e teste de sinal Wi-Fi (fechados), em uma só coluna rolável. **Celular:** vista de cima fixa no topo e avisos logo abaixo dela.
- **Vista de cima:** SVG 1:1 em px, grade de 1, 2 ou 5 m, barra de escala, cotas estilo CAD em mono. Selecionar por clique ou foco atualiza desenho, lista e propriedades sem refazer o SVG (não interrompe o arrasto). Arrasto só por ponteiro; o teclado edita lado e posição pelos campos.
- **Aviso** (`#floor-note`): `ds-alert` com a palavra "Completo" ou "A revisar" (`#floor-state`), `role="status"`; as ações corretivas (RF-13) levam ao campo faltante.
- **Largura e altura do corredor:** texto lido por `measureInRange` (reaproveita `parseMeasure`: vírgula, ponto, cm), com os limites de cada campo.
- **Prévia 3D:** rótulos sem sobreposição por prioridade (ambiente, AP, corredor); o preenchimento das faces é remapeado para tokens de desenho (`FLOOR_PAINT`, por `data-face`). Dimensionada pelo contêiner (1 unidade = 1 px).
- **Ligações:** linhas com filete (título, medida, ações), sem cartões; "Nova ligação" é secundário e "Salvar ligação" o único primário do formulário.
- Em 375×480 a vista de cima fica com cerca de 10 px/m e os nomes são abreviados; o nome completo fica nas propriedades.

### Wi-Fi

**Etapa 05.** O AP pode ser posicionado pelo teclado: com a planta em foco, setas movem 0,1 m (Shift 0,5 m); sem AP, a primeira seta o coloca no centro do ambiente; o limite do ambiente é respeitado. Rótulos de AP e dBm ficam sobre uma placa `--bg-canvas` (contraste medido pelo pixel renderizado: 17,8:1; sem a placa, 3,0 a 10,1:1). "AP salvo" aparece junto do botão. Campos numéricos do AP, do receptor, da margem e da tolerância são texto decimal (`parseDecimal`: vírgula ou ponto, sinal, sem unidades; limites de cada campo preservados); campos com sinal (dBm, ganho) usam `inputmode="text"` porque o teclado decimal de celulares pode não ter o "−" (não testado em aparelho).

**Etapa 04.** Planta recortada no ambiente (~650 px de altura no desktop), AP com nome e "frequência · EIRP", rótulos de dBm sobre os anéis em tamanho constante de tela (13 px; omitidos se não couberem), legenda com dBm e escala. Painel em três blocos: **Configuração** (definido pelo usuário), **Informações técnicas** (da ficha do fabricante) e **Resultados** (calculados, "estimativa teórica, não é medição de campo"). Os formulários de ambiente do Medir não ficam mais abertos nas outras áreas (`openArea`).

**Cobertura, contorno (etapa 04):** cada anel tem contorno `--heat-edge` (= `--ink`, espelhado em `DRAW.heatEdge` e no literal de `heatLayer`) com contraste 10,1 / 7,2 / 3,0:1 contra limiar / +6 / +12 dB; o limiar é tracejado, a legenda repete o traço. Uma rampa de três níveis sobre piso claro não chega a 3:1 em todos os pares (a conta fecha em luminância negativa), por isso o contorno, não a cor, separa os anéis; preenchimentos inalterados.

Planta no centro e painel do AP à direita (`ds-split`); "Salvar AP" é o único primário e "Remover AP" é destrutivo, com a confirmação que já existia. Campos numéricos mantêm `type=number` (só estilo). Estado vazio da planta com `ds-empty`.

**Cobertura (`--heat-0/6/12`, espelhados em `DRAW.heat0/6/12` e nos literais de `heatLayer`):** limiar `#e9bd5b` (âmbar), +6 dB `#7ea7e0`, +12 dB `#2a62bd`; luminância relativa 0,545 / 0,375 / 0,129 (decrescente, lê-se em tons de cinza). Contraste contra o piso `#f6f7f9`: 1,65 / 2,31 / 5,47; entre anéis vizinhos 1,40 e 2,37. **Os anéis vizinhos não chegam a 3:1** (WCAG 1.4.11 não é atendido só pelo preenchimento): a distinção também vem da legenda em texto (planta e resumo) e do raio em metros. Visão de cores: não simulada. Só as três cores de apresentação de `heatLayer` mudaram; nenhum cálculo.

### Capacidade

**Etapa 04.** "Internet com margem" é o indicador principal (28 px, mono, acento); os outros três em grade menor. Grupos em linhas compactas (colunas Internet e Intranet com barra de 6 px na escala comum; no celular, nome + Remover e os dois valores lado a lado), ordenadas **só na tela** por demanda de internet; `project.capacity` mantém a ordem salva. Formulário em duas colunas.

Indicadores em `ds-stats` (valores em mono), barras em `ds-meter` (a reserva é uma barra vazada, não hachura nem só cor), grupos em `ds-rows` (linhas com filete, sem cartões), aviso de duplicata em `ds-alert--warn`, lista vazia em `ds-empty`. Cálculos e textos preservados.

## Migração dos estilos antigos (executada)

**Estado anterior:** três fontes de verdade (`:root` verde-azulado em `index.html` com raios de 6 a 16 px, `.wk` em `medir.css` e `.fl` em `pavimento.css` com 20 tokens azuis repetidos) e componentes duplicados com aparências distintas.

**Mecânica usada:** camadas CSS. O CSS antigo foi para `@layer legacy` (prioridade mais baixa) e o novo para camadas posteriores; cada bloco migrou uma área, removeu as regras dela e provou por grep (`index.html`, `src/*.js`, `src/*.css`, incluindo marcação gerada por JS) que não eram mais usadas. Ao final a camada `legacy` ficou vazia e foi apagada.

| Bloco | Conteúdo | Resultado |
| --- | --- | --- |
| Fundação | `src/styles/*`, página de referência, teste de contraste | Aplicação intacta (hash do build idêntico) |
| 1. App Shell | barra, abas, Início/Checklist, status, navegação inferior | Mesma estrutura em todas as áreas |
| 2. Medir | página, janela guiada, desenhos (só cores) | Tokens próprios de `.wk` removidos |
| 3. Pavimento e Ligações | três zonas, prancheta, 3D, avisos | Tokens próprios de `.fl` removidos |
| 4. Wi-Fi, Capacidade, fim do legado | componentes novos, paleta de calor, auditoria global | `legacy`, `layout.compat` e `<style>` removidos |

**Fica por ferramenta (nunca no sistema):** prancheta e cotas da medição (`src/prancheta.js`), vista de cima e prévia 3D do Pavimento, mapa de sinal Wi-Fi, medidores da Capacidade. Elas só leem `--draw-*`, `--heat-*` e os tokens globais.

**Sobras conhecidas:** `FLOOR_PAINT` em `app.js` traduz as cores pastel que `floor.js` entrega (lógica fora de escopo) para tokens; os desenhos que o app também exporta como SVG mantêm `font-family="system-ui,sans-serif"` literal (na tela vale a fonte do DS); `e2e/medir-ds.spec.js` e `e2e/pavimento-ds.spec.js` ainda contam `button.primary` (agora sempre zero, inofensivo); o teste de design proíbe gradiente e seletor de SVG em `components.css`, então a hachura da reserva de capacidade virou barra vazada.

- **Etapa 05:** status global (`#status`) flutua no pé da janela (fixo, sem eventos de ponteiro; informativas somem em 8 s, avisos ficam), sem deslocar o conteúdo; "AP salvo" aparece junto de "Salvar AP" (`#ap-saved`). Rótulos do mapa Wi-Fi têm placa `--bg-canvas` (contraste medido pelo pixel: 17,8:1; sem placa, 3,04:1 sobre o azul escuro). Texto de SVG no celular tem corpo de tela de 13 px (`--k` gravado por `fitSvgText`).

## Verificação

- `npm test` (94), `npm run build` (um único `index.html`, sem recurso externo) e Playwright completo (165 passam, 79 pulados por serem cenários exclusivos de um projeto, 0 falhas).
- `e2e/ds-global.spec.js` audita, pelo estilo calculado, todas as áreas em 5 viewports e 3 projetos: raio ≤ 8 px, fonte do DS, mono só em valor técnico, nenhuma cor ou variável legada, um primário por contexto, alvos de 44 px abaixo de 900 px, sem rolagem horizontal. Contra a interface anterior (`bc3e421`) acusa mais de 113 mil ocorrências, então não é vazia.
- Matriz independente (3 projetos × 5 viewports × 4 áreas = 60 combinações): sem rolagem horizontal, sem erro de console e sem alvo de toque abaixo de 44 px em celular e tablet.
- **Não verificado:** Safari e Firefox (slider em `::-moz-*`, `:has()`), leitor de tela, teclado virtual real, simulação de daltonismo, toque físico.

## Acessibilidade e interação

**Exceção documentada (etapa 05):** no diálogo de medição guiada o foco inicial vai ao campo da cota, não ao primeiro item visual (a barra do diálogo), porque a tarefa do diálogo é digitar a medida. A auditoria também registrou uma parada de Tab em `document.body` ao sair do diálogo (hipótese: foco indo para a interface do navegador; não investigada) e que os itens da lista lateral do diálogo não são focáveis.

- Foco visível sempre: `outline: 2px solid var(--accent); offset 2px` (campos, offset 1 px). Nunca remover.
- Alvos de toque de 44 px (`--control-h-touch`). Estado nunca só por cor: acompanhe com texto ou glifo.
- Contraste mínimo AA (4,5:1 no texto; 3:1 em bordas de campo e componentes), calculado por `tests/design-tokens.test.js`.
- Medição guiada: ordem de foco segue a ordem visual; o foco inicial vai ao campo; o resto da página fica `inert`; Esc pausa; ao fechar, o foco volta a quem acionou.
- Landmarks: um `header`, uma navegação "Área de trabalho", um `main`, um `h1`; `aria-pressed` e `aria-current` coerentes nas abas.
- Movimento só para explicar (fita estendendo) e sempre com `prefers-reduced-motion` desligando.
- Linguagem: português do Brasil, direta, sem jargão; mensagens de erro dizem o que fazer.
- Teste mínimo em 375 px e em desktop; sem rolagem horizontal.

## Evitar

Gradientes, sombras, novos acentos, fontes externas, animações de entrada, ícones sem rótulo, texto abaixo de 12 px, raios acima de 8 px, cartões aninhados, mono fora de valores técnicos, e qualquer dependência que quebre o HTML autônomo.
