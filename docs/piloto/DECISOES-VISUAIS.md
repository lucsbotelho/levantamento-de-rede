# Piloto "Medição guiada": decisões visuais

Mockups estáticos, sem JS, offline: `mockup-desktop.html` (1440×900) e `mockup-mobile.html` (375×812). Estado mostrado: Quarto 01 · demo, etapa 4 de 9 (Parede D → A), etapas 1–3 salvas, a 3 marcada para revisar.

Nota de dados: a ordem real em `src/project.ts` faz a etapa 4 ser "Parede D → A" (a B → C é a etapa 2). Os mockups seguem a ordem real. Valores 5,00 / 4,00 / 5,00 vêm de `demos/Rede-Demo-Corredor.json` (ab, bc, cd). A etapa 3 aparece "salva e para revisar" apenas para exibir esse estado.

## Tokens

| Grupo | Token | Valor |
| --- | --- | --- |
| Superfície | paper / surface | #ffffff / #f4f5f7 |
| Filetes | line / line-ui (bordas de campo) / grid | #d5d9df / #8c95a1 / #e3e6ea |
| Texto | ink / ink-2 / ink-3 | #14181f / #454d5a / #5a6472 |
| Linha-guia | guide | #6b7480 |
| Acento | accent / tint / faixa | #1f5fbf / #eaf1fb / #dce8f8 |
| Estado | ok / warn (texto) / warn-ink (traço) / tint / erro | #17703a / #8a5300 / #b86e00 / #fff4dc / #b42318 (definido, sem uso na tela) |
| Fontes | interface; cotas e valores | `system-ui`; `ui-monospace, "Cascadia Mono", Consolas, monospace` + `tabular-nums` |
| Escala | 12 / 13 / 14 / 16 / 20 px | 12 só em rótulos e rótulos de desenho |
| Raio | 0–2 px | botões e campos 2 px; resto 0 |
| Sombra, gradiente, blur | nenhum | |
| Alvos | desktop 36 px (primária 40); mobile 44 px (primária 52, campo 48, nav 56) | |
| Escala do desenho | desktop 100 px = 1 m; mobile 44 px = 1 m | barra gráfica de 2 m com 200 px e 88 px |

## Decisões e justificativa

- Três zonas no desktop, uma tela no mobile: a prancheta é o que se confere com a trena na mão; lista e propriedades ficam nas laterais e deixam de ser modal.
- Estado nunca só por cor: ícone com forma própria (check, seta, círculo, triângulo "!") mais palavra ("Salva", "Em edição", "Pendente", "Salva · revisar"). Na navegação, ponto cheio/vazio mais negrito e filete.
- Parede atual: faixa azul chapada, traço tracejado azul de 3 px e cota em azul. Paredes medidas: traço escuro cheio. Para revisar: cota âmbar com a palavra "revisar".
- Cotas só onde há medida; D → A mostra "— m". A diagonal e a porta não são desenhadas porque não foram medidas e, por isso, não entram na legenda. O estilo de linha-guia neutra tracejada para parede pendente não aparece nesta etapa (a única parede sem medida é a atual); fica como regra de desenho para etapas anteriores ao preenchimento.
- Contorno marcado "provisório (esquadro presumido)": sem a diagonal A–C, o retângulo é uma suposição, e o desenho diz isso.
- Sem norte e sem coordenadas geográficas; orientação só por cantos A–D e paredes.
- Grade de 1 m ancorada no canto A, para que 1 quadrado = 1 m; a escala gráfica usa o mesmo px/m do SVG.
- Mobile: prancheta ~48% da altura (estimativa pelo cálculo de linhas: 48 + 40 + 56 fixos + painel ~278), lista de cotas em `<details>` (sem JS) para não ocupar a tela, ações no terço inferior.

## Contrastes calculados (WCAG, fórmula de luminância relativa)

| Par | Razão |
| --- | --- |
| ink #14181f / paper | 17,79 |
| ink / surface | 16,31 |
| ink-2 #454d5a / paper | 8,53 |
| ink-3 #5a6472 / paper; / surface | 6,00; 5,50 |
| accent #1f5fbf / paper; / surface; / tint | 6,09; 5,58; 5,36 |
| branco / accent (botão primário) | 6,09 |
| ok #17703a / paper; / surface | 6,15; 5,64 |
| warn #8a5300 / paper; / surface; / tint #fff4dc | 6,33; 5,80; 5,79 |
| ink / tint âmbar | 16,29 |
| guide #6b7480 / paper | 4,74 |
| Não texto: line-ui #8c95a1 / paper (borda de campo) | 3,03 (mínimo 3:1) |
| Não texto: warn-ink #b86e00 / paper (traço da cota) | 3,99 |

Reprovados e evitados: line-ui sobre surface (2,78), por isso campos ficam sobre branco.

## Autocrítica: possível AI slop e pontos fracos

- Estrutura de painéis com cabeçalho de seção em cinza pequeno repete o padrão "dashboard SaaS"; foi mantida por servir à leitura, mas é o ponto mais genérico.
- Ponto + texto na navegação e ícones de estado são comuns; cada um carrega estado, por isso foram mantidos.
- O texto "Contorno provisório" dentro do croqui adiciona ruído; pode migrar para a legenda.
- O desktop repete a lista de porta/forro (esquerda e direita); a direita reproduz o rótulo real do app, a esquerda é o índice das nove etapas. Pode ser redundante.
- Âmbar claro (#fff4dc) cobre a linha inteira de "revisar"; é cor com estado, mas pesa na lista.
- Não verificado em navegador: ver relatório.

## Diferenças em relação ao app atual

- Hoje a medição é um diálogo modal (`<dialog>`) com um croqui esquemático ao lado, sem cotas desenhadas sobre as paredes. O mockup a transforma em área de trabalho: planta em escala com cotas ao vivo, lista de cotas e propriedades da etapa visíveis juntas. É uma proposta de mudança estrutural, a validar.
- Campo: placeholder fiel ao app ("Ex. 3,25 ou 325 cm"), sem sufixo fixo, com dica "metros ou cm".
- "Repetir animação" foi mantido como botão secundário (cabeçalho da prancheta no desktop; canto da prancheta no mobile, 44 px). A animação da fita na parede atual não é implementada no mockup; a legenda só indica que existe no app.
- Porta e forro (passos 6–9) aparecem só na lista de cotas do desktop, para não duplicar; o painel direito fica só com a etapa atual. Os rótulos "Distância até a porta / Abertura / Forro" do croqui atual não aparecem como bloco à parte.
- "Salva · revisar" usa filete âmbar à esquerda mais texto, sem fundo cheio.
