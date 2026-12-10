# Design system

Dois sistemas visuais convivem por enquanto:

- **Technical Workspace** (direção aprovada): usado na medição guiada e no Pavimento. CSS em [src/medir.css](../src/medir.css) e [src/pavimento.css](../src/pavimento.css), desenho da prancheta em [src/prancheta.js](../src/prancheta.js). Mockups e decisões de origem em [docs/piloto](piloto/DECISOES-VISUAIS.md).
- **Sistema anterior**: Início (fora do Pavimento), navegação de área, Medir fora da medição guiada, Wi-Fi e Capacidade seguem o CSS de [index.html](../index.html) até a migração ser aprovada. A transição entre os dois é aceita por ora.

Em dúvida, o CSS manda; este documento resume e fixa as regras para não derivar. Em conflito entre skills, vale este documento.

## Princípios

- **Ferramenta de campo.** Usada em pé, com trena na mão, no celular. Alvos grandes, texto legível, uma ação principal por tela.
- **Offline e autônomo.** Fonte do sistema, sem imagens, fontes ou scripts externos. Desenhos são SVG.
- **Technical Workspace:** prancheta de desenho, modo claro, superfícies retas, filetes de 1 px, sem sombras, gradientes nem cartões aninhados. Cor só com significado: azul = ação e item atual, verde = concluído, âmbar = revisar, vermelho = erro.
- Estado nunca só por cor: ícone com forma própria (check, seta, círculo, triângulo "!") mais palavra.

## Technical Workspace (medição guiada)

### Tokens

Declarados em `.wk` (escopo da medição guiada), sem tocar no `:root` do sistema anterior.

| Grupo | Token | Valor |
| --- | --- | --- |
| Superfície | `--paper` / `--surface` | `#fff` / `#f4f5f7` |
| Filetes | `--line` / `--line-ui` / `--grid` | `#d5d9df` / `#8c95a1` (bordas de campo, 3,03:1 sobre branco) / `#e3e6ea` |
| Texto | `--ink` / `--ink-2` / `--ink-3` | `#14181f` / `#454d5a` / `#5a6472` |
| Linha-guia | `--guide` | `#6b7480` |
| Acento | `--accent` / `--accent-tint` / `--accent-band` | `#1f5fbf` / `#eaf1fb` / `#dce8f8` (hover `#1a52a6`, ativo `#164792`) |
| Estado | `--ok` / `--warn` (texto) / `--warn-ink` (traço) / `--warn-tint` / `--err` | `#17703a` / `#8a5300` / `#b86e00` / `#fff4dc` / `#b42318` |
| Botão secundário | `--btn-line` / `--btn-hover` / `--btn-active` | `#c9ced6` / `#eef0f3` / `#e3e6eb` |
| Fontes | `--ui` / `--mono` | `system-ui, -apple-system, "Segoe UI", Roboto, sans-serif` / `ui-monospace, "Cascadia Mono", Consolas, monospace` com `tabular-nums` |

Contrastes calculados (WCAG): ink/paper 17,79; ink-3/paper 6,00; accent/paper 6,09; branco/accent 6,09; ok/paper 6,15; warn/paper 6,33; guide/paper 4,74. Reprovado e evitado: `--line-ui` sobre `--surface` (2,78), por isso campos ficam sobre branco.

### Tipografia, forma e espaço

- Interface em `system-ui`, 13 px base; escala 12 / 13 / 14 / 16 / 20 px. 12 px só em rótulos auxiliares. Cotas, valores e o campo de medida em mono com `tabular-nums` (campo 20 px).
- Raio 0 a 2 px: botões e campos 2 px, o resto 0. Sem sombra, gradiente nem blur.
- Alvos: desktop com mouse 36 px (primária 40, campo 40); toque e telas menores que 900 px 44 px (primária 52, campo 48, navegação inferior 56). Campo com 16 px ou mais no celular.

### Estrutura

Elemento `<dialog id="measurement-dialog" class="wk">` aberto **não modal** (`show()`), em tela cheia (`position: fixed; inset: 0; height: 100dvh`), com o resto da página `inert` enquanto ativo e `html.wk-open` travando a rolagem do fundo. O Esc é tratado à mão (equivale a Pausar ou a sair da edição de cota) e o foco volta a quem acionou.

- **Desktop (900 px ou mais):** barra superior de 44 px (projeto, ambiente, navegação das 4 áreas, Pausar, Importar, Exportar); esquerda a lista das 9 cotas agrupadas (Paredes, Conferência, Porta e forro); centro a prancheta; direita o painel da etapa (`#wizard`). Colunas `clamp(210px,19vw,260px) 1fr clamp(290px,23vw,320px)`.
- **Mobile (menos de 900 px):** barra de 48 px (ambiente, "Cotas n/9", Pausar), prancheta no topo (altura flexível, mínimo 120 px), faixa de progresso em nove segmentos no topo do painel, painel de ação abaixo, navegação inferior de 4 itens (56 px). "Cotas n/9" abre a lista como camada sobre a área de trabalho (`aria-expanded`).
- Navegar para outra área pela barra do workspace equivale a Pausar e trocar de área: o cursor persiste e a medição é retomada pelo Início ou por "Retomar medição guiada".

### Componentes

- **Botão secundário** (Voltar, Deixar pendente, Revisar, Repetir animação, Pausar): fundo transparente, borda `--btn-line`, peso 500; hover tinge o fundo e escurece a borda; ativo um tom abaixo; foco `outline: 2px solid --accent; offset 2px`; desabilitado sem hover, texto e borda esmaecidos, `cursor: not-allowed`. Variante `wk-quiet` (Importar, Exportar, Cotas) sem borda até o hover.
- **Botão primário** (Salvar e avançar): fundo `--accent`, texto branco, peso 600; hover, ativo e desabilitado próprios.
- **Campo:** borda `--line-ui`, fundo branco; foco com contorno azul e borda azul; inválido com borda `--err` e mensagem em `--err`.
- **Navegação de área:** abas com ponto cheio (atual) ou vazio, peso e filete de 2 px azul no item atual (`aria-current="page"`). No celular, barra inferior com o filete em cima.
- **Faixa de etapa** (`.step-indicator`): "Etapa n de 9" e resumo "n salvas · n para revisar"; no celular ganha os nove segmentos (verde salva, âmbar revisar, azul atual).
- **Lista de cotas (camadas):** uma linha por cota com número, ícone, nome, estado em palavra e valor mono. Estados: Salva (check verde), Em edição (seta azul, fundo `--accent-tint`, `aria-current="step"`), Pendente (círculo), Salva · revisar (triângulo âmbar e filete âmbar à esquerda, sem fundo cheio). Cota incompatível é salva e aparece como "Salva · revisar".

### Prancheta (croqui em escala)

- Desenha os dados reais do ambiente com `geometry()` e `fieldRows()`; nada de geometria própria. Com a diagonal e cotas compatíveis, usa o contorno calculado do app (girado para A na origem e A–B na horizontal); sem a diagonal, retângulo presumido com a legenda "Contorno provisório (esquadro presumido)"; com cotas que não fecham, "Cotas incompatíveis".
- Cotas só onde há medida salva. Parede sem medida: linha-guia tracejada com "—". Parede atual: faixa azul, traço tracejado azul de 3 px e cota azul "em edição" (mostra o rascunho digitado). Para revisar: cota âmbar com a palavra "revisar". Diagonal e porta só aparecem se medidas. Sem norte. Legenda só com o que existe no desenho.
- **Escala sempre verdadeira:** o SVG tem `viewBox` igual ao tamanho renderizado (1 unidade = 1 px) e é refeito por `ResizeObserver`; grade, barra e desenho saem do mesmo px/m (`k`). Grade ancorada no canto A: 1 m (2 m ou 5 m acima de 12 m e 30 m). Barra de 1 m (até 3 m de lado maior) ou 2 m, rotulada em metros; não há escala numérica em px.
- Texto de cota 13 a 14 px, rótulos 12 px; nunca menor que 12 px efetivos, porque a unidade é o pixel.
- Fita animada: a faixa azul da parede atual se estende (`extend-tape`) quando a etapa muda ou em "Repetir animação"; `prefers-reduced-motion` desliga.

### Teclado virtual (celular)

`100dvh` no diálogo, `interactive-widget=resizes-content` no meta viewport e, onde ele não vale (iOS), `visualViewport` ajusta a altura do diálogo. A prancheta é a linha flexível (mínimo 120 px) e cede altura; com menos de 560 px de altura somem a navegação inferior, a instrução e o botão "Repetir animação", e o campo e "Salvar e avançar" continuam à vista. Ao focar o campo, `scrollIntoView({block:'nearest'})`. Verificado só com viewport reduzida (375×480), não com teclado real.

## Technical Workspace (Pavimento)

Mesmos tokens, tipografia, botões e foco da medição guiada (as variáveis de `.fl` repetem as de `.wk`; mudar uma exige mudar a outra). CSS isolado em `src/pavimento.css`, namespace `.fl`, que só vale com a área aberta (`html.fl-on`).

### Estrutura

- **Desktop (1000 px ou mais):** três zonas. Esquerda: corredor (seletor, nome, largura, altura) e lista de ambientes no corredor, com lado e posição da porta. Centro: vista de cima, a maior zona. Direita: avisos (`#floor-note`, `role="status"`), propriedades do ambiente selecionado, prévia 3D, ajustes da vista e teste de sinal Wi-Fi.
- **Celular (menos de 1000 px):** vista de cima fixa no topo (45% da altura útil; 50% com até 560 px de altura) e campos abaixo, na rolagem. Alvos de 44 px (botão primário 52), campos de 48 px com fonte de 16 px. `scroll-padding-top` impede que o desenho cubra o campo focado.
- **Cabeçalho e Início:** no Pavimento o cabeçalho encolhe (sem subtítulo) e o Início fica compacto, só com o progresso e a ação principal ("Continuar: …"). Isso não oculta o Início: o fluxo de retorno do RF-13 depende do botão. A largura máxima da página sobe de 1200 px para 1680 px, para a vista de cima ter espaço.

### Vista de cima

- SVG desenhado 1:1 em px (viewBox = tamanho do contêiner) e refeito pelo `ResizeObserver`. Grade de 1, 2 ou 5 m conforme a escala; barra de escala em metros; cotas estilo CAD (largura do corredor, posição de cada porta a partir do início, origem tracejada), em mono com `tabular-nums`.
- Selecionar por clique ou foco atualiza desenho, lista e propriedades sem refazer o SVG, para não interromper o arrasto. O arrasto é só por ponteiro; o teclado edita lado e posição nos campos da lista.
- Em telas muito baixas (375×480) a escala cai para cerca de 10 px/m e os nomes dos ambientes são abreviados; o nome completo fica nas propriedades.

### Cores semânticas do desenho

Porta `--ok` `#17703a` (verde); ponto de acesso `--accent` `#1f5fbf` (azul); traço do teste de sinal `--ink` `#14181f` (antes roxo). Ambiente selecionado: contorno `--accent` sobre `--accent-tint`. Aviso: faixa lateral com a palavra "A revisar" ou "Completo", para o estado não depender só da cor. Pendência: o desenho 3D de um ambiente isolado (fora do Pavimento) ainda usa o verde antigo `#00786a` na porta.

### Prévia 3D

Rótulos sem sobreposição, por prioridade: ambiente, depois AP, depois corredor. AP que não cabe perde o texto (o nome fica em `<title>`); corredor que não cabe some; nome de ambiente é abreviado antes de ser omitido. Rótulo de AP deslocado ganha linha-guia.

## Sistema anterior (áreas ainda não migradas)

Registro da identidade que existe em [index.html](../index.html) para Início, navegação de área, Medir fora da medição guiada, Wi-Fi e Capacidade. Não é proposta de redesign.

### Tokens

Definidos em `:root`. Reaproveite antes de criar valores novos.

| Token | Valor | Uso |
| --- | --- | --- |
| `--ink` | `#173145` | Texto e traços principais |
| `--muted` | `#476274` | Texto secundário, `small` |
| `--paper` | `#fff` | Seções e cartões |
| `--canvas` | `#edf3f4` | Fundo da página |
| `--line` | `#cad9dc` | Bordas e divisores |
| `--accent` | `#00665b` | Ação primária, item ativo, `progress` |
| `--accent-soft` | `#dcefeb` | Indicador de etapa, fundos de realce |
| `--radius` | `16px` | Seções e cabeçalho |

Valores fixos recorrentes (ainda não tokenizados): cabeçalho `#133344`; hover da ação primária `#005348`; foco `#2469c9`; borda de controle `#8199a4`; aviso fundo `#fff4e5`, borda `#e4be8e`, texto `#713a15`; erro `#9a360c` com fundo `#fff8f1`.

### Tipografia, espaço e forma

- `system-ui, sans-serif`, 16 px/1.5 no corpo. Título da página `clamp(1.55rem, 4vw, 2.35rem)`, entrelinha 1.15, tracking `-.025em`. Texto auxiliar `.875rem`; rótulos e botões em peso 650.
- Escala em múltiplos de 4/8 px. Raios: 16 px (seção), 12 px (grupo, `fieldset`, desenho), 9 px (controles), 6 px (etiquetas). Bordas de 1 px em `--line`, sem sombras. Largura máxima 1200 px.

### Componentes

- **Botão:** altura mínima 44 px, borda `#8199a4`, fundo branco. `.primary` usa `--accent` com texto branco. Desabilitado: opacidade .48.
- **Campo:** largura total, 44 px mínimo, rótulo acima em peso 650. Inválido: `aria-invalid="true"`.
- **Navegação de área:** barra com `aria-pressed`; a ativa fica em `--accent`.
- **Etapa:** `.step-indicator` em `--accent-soft`; `.edit-indicator` (âmbar) ao editar (fora da medição guiada).
- **Aviso/estado:** caixa âmbar (`#status`, `#floor-note`). Vazia, some (`:empty`).
- **Desenhos (planta, 3D, enlace):** SVG com fundo `#f2f7f8`/`#f4f7fa`, raio 10–12 px.
- Responsivo: ponto de quebra único em 740 px; grades de 2 colunas viram 1.

## Acessibilidade e interação

- Foco visível sempre. Technical Workspace: `outline: 2px solid #1f5fbf; offset 2px` (campos, offset 1 px). Sistema anterior: `outline: 3px solid #2469c9; offset 3px`. Nunca remover.
- Alvos de toque de 44 px. Estado nunca só por cor: acompanhe com texto ou ícone.
- Contraste mínimo AA (4,5:1 no texto; 3:1 em bordas de campo).
- Medição guiada: a ordem de foco segue a ordem visual (Salvar e avançar, Voltar, Deixar pendente, Revisar); o foco inicial vai ao campo; o resto da página fica `inert`; Esc pausa; ao fechar, o foco volta a quem acionou.
- Movimento só para explicar (fita estendendo) e sempre com `prefers-reduced-motion` desligando.
- Linguagem: português do Brasil, direta, sem jargão; mensagens de erro dizem o que fazer.
- Teste mínimo em 375 px e em desktop; sem rolagem horizontal; `min-width: 0` em itens de grid.

## Evitar

Gradientes decorativos (o único existente é a hachura funcional da capacidade), sombras, novos acentos, fontes externas, animações de entrada, ícones sem rótulo, texto abaixo de 12 px (14 px no sistema anterior), cartões aninhados, e qualquer dependência que quebre o HTML autônomo.

---

# Design System global (v2, fundação)

**Status: fundação aprovável, ainda não aplicada ao app.** Tudo acima continua descrevendo o que está publicado. Os arquivos novos não são importados por `index.html` nem por `src/app.js`; o `dist/index.html` permanece idêntico ao anterior (sha256 conferido). Referência visual: [docs/design-system/index.html](design-system/index.html) (capturas em `docs/design-system/img/`).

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

## Estrutura dos arquivos

```
src/styles/tokens.css      valores (único lugar com cores, tamanhos, raios)
src/styles/base.css        reset mínimo, tipografia, foco global, rolagem fina, movimento reduzido
src/styles/components.css  classes ds-*: botão, campo, seleção, checkbox, slider, painel, aviso,
                           progresso, diálogo, lista, tabela, estado vazio, abas, etapas
src/styles/layout.css      shell em três zonas, breakpoints, utilitários de composição
src/tools/*.css            (futuro) CSS próprio de Medir, Pavimento, Wi-Fi e Capacidade
```

- Ordem de camadas, declarada no topo de cada arquivo: `@layer tokens, base, components, layout;`. As ferramentas entrarão numa camada posterior (`tools`).
- `base`, `components` e `layout` não têm seletores de elemento SVG (`svg`, `text`, `line`...). O desenho recebe cor por classe própria da ferramenta, lendo `--draw-*`.
- Cada arquivo é curto. Ferramentas só acrescentam o que é específico delas (prancheta, vista de cima, mapa de sinal, gráficos de capacidade); botões, campos e avisos vêm do sistema.
- Prefixo `ds-` em todas as classes (conferido por grep: não existe em `index.html`, `medir.css`, `pavimento.css` nem `src/*.js`). Estados por pseudo-classe real e por classe espelhada (`.is-hover`, `.is-focus`, `.is-active`, `.is-selected`, `.is-disabled`, `.is-error`), usadas na página de referência.

## Responsividade

Breakpoints (valores literais; `var()` não vale em `@media`): **menos de 900 px** mobile; **900 px ou mais** desktop em três zonas; **1280 px ou mais** zonas laterais mais largas (`--shell-left 264`, `--shell-right 336`). Altura abaixo de 560 px: desenho cede, navegação inferior some (teclado virtual). `(pointer: coarse)` aplica alvos de 44 px em qualquer largura.

- **Mobile:** barra de 44 px, desenho no topo (45% da altura, mínimo 120 px), campo e ação abaixo (rolável), navegação inferior de 56 px com 4 áreas. A lista da esquerda não aparece; abre como camada, como na medição guiada.
- **Desktop:** barra com abas de área; esquerda (lista de objetos), centro (desenho), direita (propriedades e campo). Sem rolagem horizontal; `min-width: 0` em todos os filhos do shell.
- Os pontos 740 / 900 / 1000 px do sistema atual convergem em **900** na migração.

## Catálogo de componentes e estados

Todos têm padrão, hover, foco visível por teclado, ativo, selecionado (quando faz sentido), desabilitado e erro (campos). Estado nunca só por cor.

| Componente | Classes | Notas |
| --- | --- | --- |
| Botão | `ds-btn` (+ `--primary`, `--quiet`, `--danger`) | Primário: uma ação por contexto, azul cheio. Secundário (padrão): tonal, sem moldura. Quiet: transparente. Destrutivo: tint vermelho, vira cheio ao pressionar; só em confirmação. |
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
| Texto para leitor de tela | `ds-sr-only` | Completa o nome acessível sem repetir o que a marca já mostra (ex.: " — " na revisão). |
| Progresso nativo | `progress.ds-progress` | Mesma barra de `ds-progress`, com o valor lido pelo leitor de tela. |

## Migração dos estilos antigos (proposta, não executada)

**Fontes de verdade duplicadas hoje:** `:root` em `index.html` (verde-azulado `#00665b`, `#173145`, `#edf3f4`, raios 6 a 16 px, rem), `.wk` em `medir.css` e `.fl` em `pavimento.css` (mesmos 20 tokens azuis repetidos, `--accent` etc.; mudar um exige mudar o outro) e valores soltos no `<style>` do `index.html` (`#133344`, `#8199a4`, `#2469c9`).

Ordem sugerida, uma etapa por PR, cada uma com `npm test`, build e comparação visual em 375 px e desktop:

1. **Ligar a fundação em camada.** Importar os quatro CSS no ponto de entrada (`@layer tokens, base, components, layout` declarado antes de tudo). Como CSS sem camada vence CSS em camada, nada muda visualmente: é a prova de que a ligação é segura (comparar capturas).
2. **Pavimento e Medir guiado (já Technical Workspace).** Trocar as variáveis duplicadas de `.wk` e `.fl` pelos tokens globais (`--accent`, `--ink` etc. passam a ser os de `tokens.css`, com os nomes novos); remover as duas listas. Em seguida trocar botões e campos pelas classes `ds-*`. Critério para apagar uma regra antiga: nenhum seletor dela casa mais com o DOM (grep), o equivalente `ds-*` está em uso e a captura antes e depois só difere pelo raio/tom previstos.
3. **Shell global.** Aplicar `ds-shell` e a barra de áreas; substituir o cabeçalho escuro `#133344` e a navegação em `aria-pressed`.
4. **Início, Medir (fora do guiado), Wi-Fi e Capacidade.** Trocar o sistema verde-azulado do `<style>` do `index.html` por componentes `ds-*`, uma área por vez; os `:root` do `index.html` só saem quando nenhuma regra os lê (grep por `var(--accent-soft)`, `var(--canvas)` etc.).
5. **Limpeza.** Remover `:focus-visible` de 3 px azul-claro, o breakpoint 740 e as sobras; mover o CSS de cada ferramenta para `src/tools/*.css` em camada própria.

**Fica por ferramenta (nunca no sistema):** prancheta e cotas da medição (`src/prancheta.js`), vista de cima e prévia 3D do Pavimento, mapa de sinal Wi-Fi, gráficos e hachura da Capacidade. Elas só leem `--draw-*` e os tokens globais.

**Riscos conhecidos:** a unificação dos raios (0 a 2 px para 4/6/8) e dos alvos (36 px para `--control-h`) muda a aparência do Pavimento e do Medir guiado, que hoje estão aprovados com raio reto; por isso a etapa 2 exige nova aprovação visual. O verde antigo `#00786a` na porta do 3D isolado sai na etapa 4.

## Verificação feita nesta fundação

`npm test` e `npm run build` passam; `dist/index.html` com o mesmo sha256 do baseline; página de referência aberta no Chrome do sistema em 1440×900 e 375×812, sem erro de console, sem requisição externa e sem rolagem horizontal. Não verificado: Safari/Firefox (o estilo do slider tem regras `::-moz-*` não testadas), leitor de tela, teclado virtual real, e uso dentro do app (a fundação ainda não está ligada).

## Medir no Design System v2 (etapa 03, bloco 2)

- **Páginas e janela:** `src/medir-page.css` (lançamento, ambiente, revisão, croqui, vistas) e `src/medir.css` (janela de medição) só usam tokens e componentes `ds-*`, na camada `tools`. A barra da janela é a do app (`app-top`, `app-nav`, `ds-tab`, `ds-btn--quiet`); só se acomoda o conteúdo.
- **Uma ação primária por contexto:** Início (`#home`) tem o primário da página; o lançamento "Iniciar medições" e o formulário do ambiente na página são secundários; cada etapa da janela (entrada, revisão, passagem) tem um primário.
- **Desenhos:** `src/draw-colors.js` espelha os tokens `--draw-*` em valores literais (o SVG exportado não resolve `var()`); `tests/draw-colors.test.js` confere o espelho. Mudou o token, muda o espelho.
- **Celular:** retomar, excluir e abrir exemplo ficam atrás de "Mais" (`app-room__more`); a descrição do Início fica em uma linha. Em telas largas as ações seguem em linha.
- **Verificação:** `e2e/medir-ds.spec.js` mede raio, fonte, cor e alvo pelo estilo calculado nos viewports 1440×900, 1280×720, 768×1024, 375×812 e 375×480.

## Wi-Fi, Capacidade e fim do legado (etapa 03, bloco 4)

- **Legado encerrado:** não há mais `@layer legacy`, `layout.compat` nem `<style>` no `index.html`. Ordem única em `src/styles/layers.css`: `tokens, base, components, layout, tools`. `[hidden]` virou regra de `base.css`; aviso vazio some por `.ds-alert:empty`; `.tape-stroke` foi para `medir.css`; `.row` virou `.med-actions` e `.plan-state` virou `.med-state` (Medir); `.viewport-3d` virou `ds-viewport`; os cartões do checklist são `.app-chk` (`shell.css`).
- **Componentes novos (`components.css`):** `ds-page` e `ds-split` (quadro da área com conteúdo e painel lateral por tom; empilha abaixo de 900 px), `ds-panel--groups` (grupos cabeçalho + seção com um só filete), `ds-meter` (progresso de várias partes; a reserva é vazada, não só cor), `ds-stats` (indicadores, valor em mono), `ds-rows` (linhas informativas com filete, sem cartões), `ds-viewport`.
- **Wi-Fi e Capacidade:** `src/wifi.css` e `src/capacity.css` (camada `tools`) só acomodam o conteúdo. Cálculos e textos preservados; "Remover AP" é destrutivo com confirmação por palavra (`confirm`).
- **Cobertura Wi-Fi (`--heat-0/6/12`, espelhados em `DRAW.heat0/6/12` e nos literais de `heatLayer`; `tests/draw-colors.test.js` confere os três):** limiar `#e9bd5b` (âmbar), +6 dB `#7ea7e0`, +12 dB `#2a62bd`. Âmbar para o limite do alcance, azul para o sinal com folga; luminância relativa 0,545 / 0,375 / 0,129 (decrescente, lê-se em tons de cinza). Razões de contraste calculadas (WCAG 2.x): contra o piso `#f6f7f9` 1,65 / 2,31 / 5,47; entre anéis vizinhos 1,40 e 2,37. Os anéis vizinhos NÃO chegam a 3:1 (critério 1.4.11 não atendido só pelo preenchimento): a distinção também vem da legenda em texto (planta e resumo) e do raio em metros; a camada só altera cores, não o desenho. Visão de cores: não simulado.
- **Auditoria global:** `e2e/ds-global.spec.js` (raio, fonte, mono só em valor, cores e variáveis legadas, um primário por contexto, alvos de 44 px abaixo de 900 px, rolagem horizontal) em seis áreas, cinco viewports, três projetos.
