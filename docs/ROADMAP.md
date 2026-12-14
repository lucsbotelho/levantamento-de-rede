# Roadmap

Sete etapas. Cada uma termina com PR e aprovação do usuário antes de mesclar.

| Etapa | Escopo | Estado |
|---|---|---|
| 01 | Estabilização funcional do Pavimento | Concluída (PR #20) |
| 02 | Fundação do Design System v2 | Concluída (PR #21) |
| 03 | App Shell e unificação visual global | Concluída (PR #21) |
| 04 | Refinamento das ferramentas técnicas (Medir, Pavimento, Wi-Fi, Capacidade) | Concluída e aprovada pelo usuário (PR #22) |
| 05 | Acabamento profissional, acessibilidade e auditoria Anti-Slop | Concluída e aprovada pelo usuário (PR #23, integrada em `82144fb`) |
| 06 | Evolução do 3D | **Concluída e aprovada pelo usuário** (PR #24, integrada em `af137a8`; [`docs/etapa-06/`](etapa-06/FASE-6A.md)). Three.js 0.187.0 (WebGL 2) como renderizador principal, SVG como contingência; câmera orbital, presets, enquadramento, seleção sincronizada com a planta 2D, rótulos com oclusão, cotas das medidas, camadas/modos, vista ampliada, ondas ilustrativas 2D e 3D, 3D do Medir. Desempenho medido só em software, sem GPU física nem celular real |
| 07 | Homologação | Não iniciada |

## Ciclos de requisitos (A a E): encerrados

Entregues em PRs separados, cada um com testes e registro em [DECISOES.md](DECISOES.md) (itens 14 a 28). Estado por requisito em [REQUISITOS.md](REQUISITOS.md).

| Ciclo | Entrega |
|---|---|
| A | Desfazer exclusão, importar com escolha, auto-backup (RF-04, RF-19, RF-21 parcial) |
| B | Modelos de AP, sugerir posição, perfis de capacidade (RF-14 parcial, RF-15, RF-16) |
| C | Várias portas e aberturas por ambiente (RF-08) |
| D | Relatório final imprimível (RF-22) e PWA instalável e offline (RF-24 parcial) |
| E | Rótulos de sinal (RF-18), capacidade em palavras (RF-17), exportar planta SVG e inventário CSV (RF-23) |

**Publicado:** https://lucsbotelho.github.io/levantamento-de-rede/ (GitHub Pages, a cada push na `main`; `.github/workflows/pages.yml`).

**Ficou parcial ou de fora, de propósito:**
- **RF-24:** instalação e uso offline **ainda não testados num Android real** (só em localhost com Chromium).
- **RF-21:** salvar em pasta escolhida (File System Access API não existe no Chrome Android).
- **RF-14:** catálogo de fabricantes (exige ficha técnica para cada valor).
- **RF-17:** um AP por ambiente no modelo; o app diz quantos faltam, não resolve com vários.
- **RF-23:** o SVG avulso da planta não desenha APs (o relatório e a vista 3D em HTML, sim).
- **RNF-03 e RNF-06:** parciais (telas ainda em `app.js`; formato do JSON segue `version: 1`).
- **Não iniciados (P2):** RF-09 (ambiente em L), RF-10 (foto), RF-25 (mãos ocupadas), RF-26 (observação por cota).

**Para a etapa 07 (homologação), além do que já está listado acima:** instalar o PWA no Chrome Android e abrir em modo avião; conferir a atualização do app depois de uma nova versão; ver as frases de capacidade com grupos ligados a ambientes que têm AP.

## Pendências

**Resolvidas na etapa 04 (aprovadas pelo usuário):** (1) posição da porta decimal com negativos: `coordinateInRange`, 7 testes unitários + 14 e2e; (2) contraste dos anéis Wi-Fi: contornos com 3,0 a 10,1:1, testados em `draw-colors.test.js` (os preenchimentos vizinhos continuam < 3:1; limitação documentada); (3) matriz de viewports: 60 combinações, 0 erros, 0 rolagens horizontais, 0 alvos < 44 px.

**Novas (achadas na etapa 04, fora do escopo):**
- Wi-Fi: "Remover AP" continua desabilitado após "Salvar AP" até reselecionar o ambiente (`renderAP()` não é chamado no envio).
- Wi-Fi: marcar a posição do AP só por clique/toque, sem teclado.
- Wi-Fi: campos numéricos ainda `type=number` (mesmo defeito da vírgula).
- Capacidade: ordem visual por demanda difere da ordem salva em projetos antigos; "Remover grupo" sem confirmação.
- Pavimento: a coluna esquerda ainda rola no desktop com muitos ambientes.
- Nenhum teste com teclado virtual real, toque físico, Safari, Firefox ou leitor de tela.

## Etapa 05: resultado e pendências encaminhadas

Resolvidas (com evidência no PR): "Remover AP" habilitado após salvar; campos decimais de Wi-Fi/Capacidade/tolerância; confirmação ao remover grupo; AP por teclado; cotas entre portas e intervalos; rótulos sobre os anéis; texto SVG ≥ 12 px no celular; ações destrutivas padronizadas; link "Ir para o conteúdo".

Para a etapa 06 (3D): rótulos da prévia 3D ainda encostam em paredes e entre si (auditoria A8: "Quarto 102" e "Quarto 103 · isolamento" a poucos px).

Para a etapa 07 (homologação): teclado virtual real (inclusive o "−" nos campos de dBm e o ± da posição da porta), toque físico, leitor de tela, Safari/Firefox, Chrome pt-BR; parada de Tab em `body` ao sair do diálogo guiado (hipótese); itens da lista lateral do diálogo não focáveis; link de pular conteúdo leva ao `main` inteiro, não ao alvo da área; o status global some visualmente em 8 s (o texto da região continua).

**Para a homologação (Etapa 07), vindo da Etapa 06:**
1. **Ondas com a camada de pisos desativada:** verificar que a animação (laço de ondas) é suspensa quando a camada de pisos dos ambientes está desligada, e que volta ao religá-la. Hoje o laço só considera a existência de APs e a cobertura ligada.
2. **Desempenho real:** medir em GPU física e em celulares reais (as medições da Etapa 06 foram em software, sem GPU); ver `docs/etapa-06/DESEMPENHO.md`.
3. Contraste dos novos controles do 3D e do rodapé do Wi-Fi fora da auditoria do Design System; foco por teclado e leitor de tela na vista 3D; Safari e Firefox (WebGL 2 e contingência SVG).

## Pendências anteriores (registro)

1. **Posição da porta (Pavimento):** campo ainda `type=number`; migrar para entrada decimal (`type=text inputmode=decimal`, vírgula aceita) **preservando valores negativos**, reaproveitando `parseMeasure`; com teste.
2. **Contraste dos anéis de cobertura Wi-Fi:** vizinhos com 1,40:1 e 2,37:1 (< 3:1). Revisar a paleta de `--heat-*`/`draw-colors.js` e simular daltonismo.
3. **Revalidação da matriz de viewports:** 3 projetos × 5 viewports (1440×900, 1280×720, 768×1024, 375×812, 375×480) × 4 áreas, após o merge na `main`.
4. Menores: cabeçalho truncado em 375 px na medição guiada; "Remover grupo" sem confirmação; sem teclado na planta Wi-Fi; Safari/Firefox, leitor de tela, toque real e Chrome pt-BR não verificados.
