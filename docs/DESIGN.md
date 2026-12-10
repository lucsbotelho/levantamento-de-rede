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
