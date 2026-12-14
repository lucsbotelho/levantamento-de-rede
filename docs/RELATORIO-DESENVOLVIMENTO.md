# Relatório de desenvolvimento: Levantamento de Rede

Relatório baseado nos pull requests e merges do repositório `lucsbotelho/levantamento-de-rede`, de 09 a 14/12/2026. Os números vêm da API do GitHub (PRs #1 a #40) e do histórico do `git`; nada aqui foi estimado.

## 1. Autoria e como o trabalho foi feito

- **Autor e responsável pelo produto:** `lucsbotelho`. É dele o problema (levantamento de rede em campo: medir ambientes, montar o pavimento, planejar Wi-Fi e capacidade), a direção do produto, as prioridades, os testes em campo e as decisões. Exemplos de decisões e achados dele registrados nos PRs: unidade em metros ou centímetros, diagonal automática, posição da porta opcional, direitos reservados, escolha do EAP615-Wall como equipamento padrão, e o caso real de campo em que as medidas em centímetros eram lidas como metros.
- **Como foi implementado:** com o Claude Code (assistente de programação), sob a direção do autor, usando um agente de interface (`frontend-specialist`) para o trabalho visual. Cada PR foi aberto e mesclado por pedido explícito do autor. Isto **não** é trabalho de assistente administrativo: é desenvolvimento de software, com código, testes automatizados, publicação e documentação.

- **Declaração do autor sobre origem e recursos:** o produto foi desenvolvido pelo autor com a conta pessoal dele no Claude. Nenhuma ferramenta, conta, licença, infraestrutura ou código foi fornecido por instituição. O repositório, a publicação (GitHub Pages) e a licença (todos os direitos reservados) são do próprio autor.

## 2. Números

| Item | Valor |
|---|---|
| Período | 09/12/2026 (primeiro PR) a 14/12/2026 (último merge) |
| Pull requests abertos | 40 |
| Mesclados na `main` | 39 |
| Em aberto | 1 (#25, homologação da V1.0: não mesclado de propósito, faltam testes físicos) |
| Commits dentro dos PRs mesclados | 100 |
| Linhas nos PRs mesclados | +18.951 / −5.805, em 492 arquivos alterados (soma dos diffs; PRs empilhados como o #21 sobre o #20 contam parte duas vezes) |
| Código-fonte atual (`src/`) | cerca de 5,5 mil linhas, JavaScript e TypeScript, sem framework |
| Testes unitários | 272, todos passando (`npm test`) |
| Testes de navegador (Playwright) | cerca de 280 execuções (desktop 1440 px e celular 375 px). Dez falhas já existiam no ambiente de verificação antes das últimas mudanças e não foram causadas por elas |
| Entrega | Aplicação em arquivo HTML único, que funciona offline e em `file://`, publicada no GitHub Pages a cada merge |

## 3. O que o produto faz hoje

1. **Medir** ambientes com trena, de forma guiada: quatro paredes, diagonal (calculada quando o ambiente é retangular), porta, altura do forro e da porta. Aceita metros ou centímetros, com aviso de unidade esquecida e revisão de cotas duvidosas.
2. **Pavimento:** monta corredores com ambientes dos dois lados, arrastar na vista de cima, ligações e distâncias entre ambientes, vista 3D (Three.js com contingência em SVG).
3. **Aberturas extras** por ambiente (várias portas e janelas), desenhadas no croqui, no pavimento e no 3D.
4. **Wi-Fi:** posição do AP, alcance teórico, rótulos de sinal (Sem sinal, Fraco, Bom, Muito bom), modelos de AP com catálogo de fabricante (TP-Link EAP615-Wall como padrão).
5. **Capacidade:** perfis prontos, premissas por AP editáveis e o resultado em frases ("pelo menos N APs").
6. **Entregáveis:** relatório imprimível em HTML/PDF (com planta e vista 3D), vista 3D em HTML interativo, planta em SVG, inventário de APs em CSV, backup automático e exportação do projeto em JSON (`version: 1`).
7. **Aplicativo instalável (PWA)** e publicado em https://lucsbotelho.github.io/levantamento-de-rede/.

## 4. Linha do tempo por fase, a partir dos PRs

### Fase 1. Fundação e correções do protótipo (09/12, PRs #1 a #10)

| PR | Entrega |
|---|---|
| #1 | Exclusão de ambiente, ligação e AP; importação sem duplicar; HTML único gerado pelo build; CI |
| #3 | Modelo de corredor: quartos lado a lado e nos dois lados (RF-11) |
| #4 | Ligações dentro do pavimento e vários corredores (RF-12) |
| #5 | Respiro interno dos grupos de campos |
| #6 | O exemplo deixa de ser salvo e exportado com o projeto (RF-05) |
| #8 | Arrastar o ambiente na vista de cima (RF-12a) |
| #7, #9, #10 | Infraestrutura de agentes (`frontend-specialist`, roteamento de skills, skills reproduzíveis) e registro da validação |

(O #2 é um PR automático de conexão do repositório.)

### Fase 2. Fluxo de campo e testes de navegador (10/12, PRs #11 a #18)

- #11 medida aceita como o usuário fala (RF-06); #12 e #13 cota duvidosa para revisar e tolerância de 2 cm nas cotas de encaixe (RF-07).
- #14 e #15 painel Início com a próxima ação e navegação por etapas (RF-01, RF-02); #16 oferece o próximo ambiente ao concluir (RF-03); #17 leva do aviso ao campo que falta (RF-13).
- #18 primeiros testes de navegador dos fluxos críticos (Playwright).

### Fase 3. Redesenho em sete etapas (10 a 11/12, PRs #19 a #25)

- #19 tela piloto **Medir** como área de trabalho de três zonas.
- #20 **Pavimento** como área de trabalho (vista de cima em escala real, grade, barra de escala, cotas).
- #21 **Design System v2** em toda a aplicação (55 arquivos, a maior unificação visual).
- #22 refinamento das ferramentas técnicas, usando um projeto hospitalar fictício como referência.
- #23 acabamento profissional, acessibilidade e auditoria Anti-Slop.
- #24 **evolução 3D** com Three.js 0.187.0 e SVG de contingência (67 arquivos): câmera orbital, presets, camadas, rótulos, cotas, ondas ilustrativas, desempenho medido.
- #25 homologação da V1.0 (candidata `1.0.0-rc.2`): **aberto**. A homologação automatizada passou; os testes físicos (Android, Safari real, piloto de campo, GPU física) não foram feitos, e por isso o PR não foi mesclado.

### Fase 4. Requisitos em ciclos A a E (11 a 12/12, PRs #26 a #37)

| Ciclo | PRs | Entrega |
|---|---|---|
| A | #26, #27, #28 | Desfazer exclusão por 10 s (RF-04); importar com escolha quando o ambiente já existe (RF-19); backup automático ao concluir cada ambiente (RF-21) |
| B | #29, #30, #31 | Seletor de modelo de AP (RF-14); sugerir posição do AP (RF-15); perfis de capacidade (RF-16) |
| C | #32 a #35 | Várias portas e aberturas por ambiente (RF-08): modelo e regras, medição guiada, desenho no croqui, pavimento e 3D, e Wi-Fi com aberturas |
| D | #36 | Relatório imprimível (RF-22) e PWA instalável e offline (RF-24); workflow de publicação no GitHub Pages |
| E | #37 | Capacidade em palavras (RF-17), rótulos de sinal (RF-18), exportar planta SVG e inventário CSV (RF-23) |

### Fase 5. Uso real em campo e refinamentos (12 a 14/12, PRs #38 a #40)

- **#38** unidade das medidas (metros ou centímetros), diagonal calculada, porta opcional, aviso de unidade esquecida e **direitos reservados** (`LICENSE`, `UNLICENSED`). Nasceu de um levantamento real: as medidas digitadas em centímetros eram guardadas como metros e o app recusava o arquivo.
- **#39** catálogo de fabricantes com o **TP-Link EAP615-Wall** (valores da ficha técnica enviada pelo autor, com a fonte registrada) e pré-selecionado em todo AP novo.
- **#40** relatório com **planta Wi-Fi e vista 3D**, e botão **Exportar vista 3D (HTML)**: arquivo autônomo, offline, que gira, aproxima e liga ou desliga camadas.

## 5. Práticas de engenharia aplicadas

- **Decisões registradas:** 31 decisões em `docs/DECISOES.md`, que só são reabertas com evidência nova; requisitos rastreados em `docs/REQUISITOS.md` (RF e RNF) e roteiro em `docs/ROADMAP.md`.
- **Testes antes de concluir:** cada PR passou por `npm test` e `npm run build`; mudanças visuais foram conferidas em 375 px e em desktop, com foco por teclado e sem rolagem horizontal.
- **CI** a cada PR (`test`) e **deploy automático** no GitHub Pages a cada merge na `main`.
- **Compatibilidade:** o formato do JSON do projeto continua em `version: 1`, só com campos aditivos; as medidas ficam sempre em metros no arquivo.
- **Segurança e privacidade:** dados reais de rede nunca entram no repositório (`dados-reais/` e `Rede-projeto*.json` ficam fora do git); todo texto do usuário é escapado nas exportações em HTML e SVG.
- **Independência de rede:** sem fontes nem scripts externos; o HTML funciona offline.
- **Honestidade nos limites:** o relatório e as telas dizem que o alcance Wi-Fi é teórico (espaço livre, sem paredes) e que "cota registrada" não é "cota conferida em campo".

## 6. Pendências conhecidas

- Homologação física (PR #25): instalar o PWA num Android real e abrir em modo avião, Safari e Firefox, leitor de tela, GPU física.
- RF-21: salvar em pasta escolhida pelo usuário (o Chrome Android não oferece essa API).
- Não iniciados (P2): RF-09 (ambiente em L), RF-10 (foto), RF-25 (mãos ocupadas), RF-26 (observação por cota).
- Capacidade ainda usa premissas fixas e editáveis (25 dispositivos e 200 Mb/s por AP); os dados do EAP615-Wall (120+ clientes, 1201 Mbps) não alimentam esse cálculo.
- Mensagens de aberturas ainda dizem "em metros" quando a unidade escolhida é centímetros.
- Dez testes de navegador já falhavam no ambiente de verificação e não foram investigados.
