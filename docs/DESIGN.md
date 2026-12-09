# Design system

Registro da identidade visual que já existe em [index.html](../index.html). Em caso de dúvida, o CSS do arquivo manda; este documento resume e fixa as regras para não derivar. Não é uma proposta de redesign.

## Princípios

- **Ferramenta de campo.** Usada em pé, com trena na mão, no celular. Alvos grandes, texto legível, uma ação principal por tela.
- **Calmo e técnico.** Fundo frio e neutro, um único acento verde-azulado. Cor extra só para estado (aviso, erro).
- **Offline e autônomo.** Fonte do sistema, sem imagens, fontes ou scripts externos. Desenhos são SVG.

## Tokens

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

Valores fixos recorrentes (ainda não tokenizados): cabeçalho `#133344`; hover da ação primária `#005348`; foco `#2469c9`; borda de controle `#8199a4`; aviso fundo `#fff4e5`, borda `#e4be8e`, texto `#713a15`; erro `#9a360c` com fundo `#fff8f1`. Ao tocar nesses pontos, prefira promover a token em vez de repetir o hex.

## Tipografia

- `system-ui, sans-serif`, 16 px/1.5 no corpo. Sem fonte web.
- Título da página: `clamp(1.55rem, 4vw, 2.35rem)`, entrelinha 1.15, tracking `-.025em`.
- Texto auxiliar `.875rem`; rótulos em peso 650; botões 650.

## Espaço e forma

- Escala em múltiplos de 4/8 px: 8, 12, 16, 24. Respiro de seção `clamp(15px, 2.5vw, 26px)`.
- Raios: 16 px (seção), 12 px (grupo, `fieldset`, desenho), 9 px (controles), 6 px (etiquetas).
- Bordas de 1 px em `--line`. Sem sombras: a hierarquia vem de fundo e borda.
- Largura máxima 1200 px, centralizada.

## Componentes

- **Botão:** altura mínima 44 px, borda `#8199a4`, fundo branco. `.primary` usa `--accent` com texto branco. Desabilitado: opacidade .48.
- **Campo:** largura total, 44 px mínimo, rótulo acima em peso 650. Inválido: `aria-invalid="true"` (borda e fundo de erro).
- **Navegação de área:** barra com `aria-pressed`; a ativa fica em `--accent`.
- **Etapa:** `.step-indicator` em `--accent-soft`; `.edit-indicator` (âmbar) quando está editando.
- **Aviso/estado:** caixa âmbar (`#status`, `#floor-note`). Vazia, some (`:empty`).
- **Diálogo de medição:** `dialog` com raio 18 px, largura `min(94vw, 36rem)`.
- **Desenhos (planta, 3D, enlace):** SVG com fundo `#f2f7f8`/`#f4f7fa`, raio 10–12 px.

## Acessibilidade e interação

- Foco visível sempre: `outline: 3px solid #2469c9; offset 3px`. Nunca remover.
- Alvos de toque de 44 px. Estado nunca só por cor: acompanhe com texto ou ícone.
- Contraste mínimo AA (4,5:1 no texto). `--accent` sobre branco e branco sobre `--accent` já cumprem.
- Movimento só para explicar (ex. fita estendendo) e sempre com `prefers-reduced-motion` desligando.
- Linguagem: português do Brasil, direta, sem jargão; mensagens de erro dizem o que fazer.

## Responsivo

- Ponto de quebra único em 740 px: grades de 2 colunas viram 1, a navegação quebra em linhas, o desenho encolhe.
- Teste mínimo em 375 px e em desktop; sem rolagem horizontal; `min-width: 0` em itens de grid.

## Evitar

Gradientes decorativos (o único existente é a hachura funcional da capacidade), sombras, novos acentos, fontes externas, animações de entrada, ícones sem rótulo, texto abaixo de 14 px, e qualquer dependência que quebre o HTML autônomo.
