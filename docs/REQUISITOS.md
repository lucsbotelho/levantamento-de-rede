# Requisitos de melhoria

Análise do estado do projeto em 09/12/2026 (branch `main` + trabalho recente da medição guiada). Os requisitos seguem um princípio central: **facilitar para o usuário**. Veja a seção "O que significa facilitar" antes da lista.

## Resumo da análise

**O que existe**

- Aplicação web (Vite + TypeScript no núcleo, JavaScript na interface) para medir ambientes com trena, montar o pavimento em 3D, posicionar APs e estimar capacidade.
- Núcleo de validação e geometria em [`src/project.ts`](../src/project.ts) (142 linhas, com 3 testes que passam). Interface em [`src/app.js`](../src/app.js) (1271 linhas, sem testes).
- Medição guiada com animação da trena, revisão de cotas, checklist de campo com exportação CSV e salvamento automático no navegador (`localStorage`).
- Um HTML autônomo na raiz e cinco demos, que são cópias de etapas anteriores.

**Pontos fortes**

- O histórico recente (`Simplifica…`, `Refina a interface de medição para uso em campo`) mostra que o projeto já caminha para o campo.
- Boa base de acessibilidade: `aria-*`, foco visível, alvos de 44 px, `prefers-reduced-motion`, layout para celular.
- Mensagens de validação em português e a geometria checada pelas desigualdades triangulares.

**Fraquezas encontradas**

| # | Achado | Onde |
| --- | --- | --- |
| A1 | Todo ambiente é um quadrilátero com uma única porta, sempre na parede A–B. Sala em L, vários acessos e janelas não cabem. | `steps` em `src/project.ts` |
| A2 | Não há como excluir ambiente, ligação nem AP. O botão **Abrir exemplo** grava a sala fictícia dentro do projeto real, e ela é exportada junto. | `src/app.js` (`example`, `persist`) |
| A3 | Importar o mesmo JSON duas vezes duplica todos os ambientes. A importação também sobrescreve a montagem (`layout`) existente. | `byId('file').onchange` |
| A4 | O pavimento só guarda **um par** de ambientes (`project.layout` é um objeto único). O último commit precisou explicar por que o segundo ambiente não aparece. Veja também A14. | `renderFloor`, `readLayout` |
| A5 | A distância cadastrada em **Ligações** não alimenta o **Pavimento 3D**: o usuário mede e digita de novo (largura, deslocamento, altura). Veja RF-12. | `openDistanceLayout` |
| A6 | Formulário de Wi-Fi exige EIRP, GHz, dBm e perda adicional. Capacidade exige simultaneidade e Mb/s por dispositivo. Sem modelos prontos nem explicação. | `index.html` seções `wifi` e `capacity` |
| A7 | Wi-Fi e capacidade não se ligam: nada diz quantos APs um setor precisa nem se o link aguenta a demanda. | `renderCapacity`, `renderAP` |
| A8 | As seis abas têm o mesmo peso. Não há "próximo passo", nem indicação do que falta no projeto como um todo. | `.workspace-nav` |
| A9 | Erros de cota usam termos como "triângulo A–B–C" e bloqueiam o salvamento. Uma trena imprecisa em 1 cm trava o fluxo em campo. | `measurementError` |
| A10 | Campos numéricos misturam `type=number` com `step`, `inputmode=decimal` com vírgula e valores com ponto. O comportamento muda entre Android e Windows. | `index.html` |
| A11 | Só existe salvamento no navegador e exportação manual. Limpar dados do navegador apaga o levantamento. | `persist` |
| A12 | Duas fontes de verdade: `Rede-Levantamento.html` (1699 linhas) e `src/app.js`. O README também descreve botões que já mudaram ("Importar ambientes", "Exportar projeto"). | raiz, `README.md` |
| A13 | Sem CI, sem lint, sem testes de interface. Só `project.ts` tem cobertura. | `tests/`, ausência de `.github/` |
| A14 | **O modelo do pavimento é "dois ambientes de frente um para o outro, com um vão no meio".** O primeiro ambiente fica sempre de um lado (`roomFrame(…, -1, …)`) e o segundo sempre do lado oposto (`+1`). Não existe corredor com ambientes enfileirados, nem quarto ao lado de quarto, nem dois quartos abrindo para o mesmo lado do corredor. O seletor "O que há à frente da porta A–B?" (corredor, parede, espaço aberto, porta) descreve o vão entre dois quartos, e não o corredor real. Um JSON com quartos lado a lado não pode ser montado pela interface. Achado em 09/12/2026 a partir de capturas de tela do próprio usuário. | `roomFrame`, `floorScene`, `readLayout` |

## Estado de implementação

Detalhes e validações em [DECISOES.md](DECISOES.md).

| Requisito | Estado |
| --- | --- |
| RF-04 excluir ambiente, ligação e AP | Feito (PR #1 e item 14 de DECISOES.md). Confirmação e **Desfazer por 10 s**. |
| RF-05 exemplo fora do projeto | Feito (item 5 de DECISOES.md). O exemplo não é salvo nem exportado. |
| RF-11 modelo de corredor | Feito (critérios 1 a 6, exceto "nomes do usuário para os lados"). |
| RF-12 ligações e pavimento unificados | Feito (item 4 de DECISOES.md). Sem aba própria; várias alas; a medida posiciona os ambientes. RF-12a (arrastar no desenho) também feito (item 6 de DECISOES.md). |
| RF-06 medida como o usuário fala | Feito (item 7b de DECISOES.md). `240 cm`, `2m40`, `2,40`; mostra "Lido como…". |
| RF-07 salvar para revisar | Feito (item 8 de DECISOES.md). Tolerância de 2 cm configurável no Checklist (item 8). |
| RF-01 painel Início | Feito (item 9 de DECISOES.md). Progresso e uma ação principal. Feito junto com o RF-02 (item 10). |
| RF-02 navegação por etapas | Feito (item 10 de DECISOES.md). Medir, Pavimento, Wi-Fi, Capacidade com estado; Checklist dentro do Início. |
| RF-03 ao concluir um ambiente | Feito (item 11 de DECISOES.md). Resumo honesto e "Medir o próximo ambiente" / "Ver pavimento". |
| RF-13 botão até o campo faltante | Feito (item 12 de DECISOES.md). Avisos do Pavimento e do modelo 3D com ação direta. |
| RF-14 modelos de AP | **Parcial** (item 17 de DECISOES.md). Seletor com referências genéricas e modelos próprios; **sem modelos de fabricante** (ver decisão). |
| RF-15 sugerir posição do AP | Feito (item 18 de DECISOES.md). Botão "Sugerir posição (centro)"; o AP é do ambiente, então não há centro de corredor. |
| RF-16 perfis de capacidade | Feito (item 19 de DECISOES.md). Cinco perfis com valores iniciais **estimados** e uma frase por campo. |
| RF-08 várias portas por ambiente | Feito (ciclo C, itens 20 a 23 de DECISOES.md): modelo aditivo, medir, desenho e Wi-Fi. Fora: janelas, escolher a porta do corredor, ligar dois ambientes. RNF-06 (formato v2) fica parcial de propósito. |
| RF-22 relatório final | Feito (ciclo D, item 24 de DECISOES.md). HTML imprimível com ambientes, pavimento (tabelas), APs e capacidade. Com planta e vista 3D do pavimento (item 31). |
| RF-24 PWA instalável e offline | **Parcial** (ciclo D, item 25 de DECISOES.md). Manifest, service worker e ícones prontos e testados em localhost; falta hospedar em HTTPS e testar num Android real. O arquivo único por `file://` não é instalável. |
| RF-17 capacidade em linguagem simples | Feito (ciclo E, item 27 de DECISOES.md). Grupo ligado ao ambiente; "precisa de pelo menos N APs" e "o link comporta / não comporta", com premissas estimadas e editáveis. Fora: vários APs por ambiente. |
| RF-18 rótulos de sinal | Feito (ciclo E, item 26 de DECISOES.md). Sem sinal / Fraco / Bom / Muito bom, relativos ao limiar do AP. |
| RF-23 exportar inventário e planta | Feito (ciclo E, item 28 de DECISOES.md). CSV do inventário de APs e SVG da planta; PDF pelo relatório. O relatório traz a planta com APs e cobertura e a vista 3D, e há exportação da vista 3D em HTML (item 31). O SVG avulso da planta não desenha APs. |
| RF-21 auto-backup | **Parcial** (item 16 de DECISOES.md). Baixa um JSON datado ao concluir cada ambiente, opcional. Falta salvar em pasta escolhida (File System Access API). |
| RF-19 importar sem duplicar | Feito (PR #1 e item 15 de DECISOES.md). Mesmo nome com medidas diferentes: mesclar, substituir ou ignorar. |
| RF-20 novo projeto | Feito (PR #1). |
| RNF-01 uma fonte do HTML autônomo | Feito (PR #1). |
| RNF-02 README atualizado | Feito. |
| RNF-03 dividir `app.js` | **Parcial.** Lógica pura extraída e testada; as telas seguem em `app.js` (ver DECISOES.md, item 3). |
| RNF-05 CI | Feito (PR #1). |
| RNF-06 migração do formato | Parcial: `layout` e `corridor` migram para `corridors` (`upgradeProject`); o `version` segue 1. |

## O que significa "facilitar para o usuário"

O usuário é um técnico em campo, com uma trena na mão e um celular na outra, num corredor ou quarto, sem tempo para interpretar uma tela. Facilitar, para este projeto, quer dizer:

1. **Fazer pelo usuário o que o programa consegue fazer.** Preencher, calcular, inferir e lembrar. O usuário informa só o que só ele sabe (a medida).
2. **Falar a língua do local, não da rede.** "Porta do quarto 02", não "EIRP". Termos técnicos ficam em "Avançado", com explicação curta.
3. **Perguntar uma coisa de cada vez**, na ordem em que o trabalho acontece, e sempre dizer qual é o próximo passo.
4. **Perdoar erros.** Poder desfazer, excluir, voltar e salvar mesmo com dúvida, marcando "revisar", sem bloquear.
5. **Nunca perder trabalho.** Salvar sozinho, avisar quando o salvamento falhar, restaurar depois de fechar o navegador.
6. **Mostrar resultado cedo.** Cada medida já deve aparecer no desenho, e o que falta deve estar visível.

Cada requisito abaixo traz o princípio que o justifica entre colchetes.

## Requisitos funcionais

Prioridade: **P0** (corrige perda de dados ou bloqueio), **P1** (maior ganho de uso), **P2** (evolução).

### Fluxo e navegação

- **RF-01 (P1)** Painel **Início** com o progresso do projeto e uma única ação principal: "Continuar: medir o Quarto 02, cota 4 de 9". Substitui a decisão entre seis abas. *Critério:* abrir o app com projeto em andamento mostra a próxima ação em um toque. [3]
- **RF-02 (P1)** Reorganizar a navegação na ordem do trabalho: Medir → Ligar ambientes → Montar pavimento → Wi-Fi → Capacidade, com indicador de etapa concluída ou pendente. A aba Checklist vira um resumo no Início. [3, 6]
- **RF-03 (P1)** Ao concluir um ambiente, oferecer direto "Medir o próximo ambiente" e "Ver pavimento", sem retornar à tela de seleção. [3]

### Medição

- **RF-04 (P0)** Permitir **excluir** ambiente, ligação e AP, com confirmação que diz o que será apagado, e **desfazer** por alguns segundos. [4]
- **RF-05 (P0)** **Abrir exemplo** deve abrir o exemplo em modo separado, sem gravar no projeto nem no `localStorage`. [4, 5]
- **RF-06 (P1)** Aceitar a medida como o usuário fala: `2,40`, `2.40`, `240 cm`, `2m40`. Normalizar e mostrar "2,40 m" antes de salvar. [1]
- **RF-07 (P1)** Em vez de bloquear cotas incompatíveis, permitir **"Salvar mesmo assim"**, marcar a cota como "Revisar" e explicar sem jargão ("A diagonal parece curta para essas paredes. Meça de novo ou salve e confira depois."). Aplicar uma tolerância configurável (padrão 2 cm). [4, 2]
- **RF-08 (P1)** Suportar **mais de uma porta ou abertura por ambiente** e portas em qualquer parede. Hoje só existe a porta A–B. [1]
- **RF-09 (P2)** Suportar ambientes que não sejam quadriláteros (sala em L, nichos), por meio de vértices adicionais ou de composição de dois retângulos.
- **RF-10 (P2)** Anexar uma **foto** a cada ambiente ou cota (armazenada no projeto), para conferir no escritório.

### Ligações e pavimento

- **RF-11 (P0)** **Modelo de corredor.** O corredor passa a ser o objeto principal do pavimento. Cada ambiente é encaixado nele com três informações: **lado** (esquerdo ou direito), **posição ao longo do corredor** (distância desde uma referência, como o início do corredor ou o ambiente anterior) e **porta** (qual abertura do ambiente dá para o corredor). Os campos do corredor são comprimento, largura e altura. [1, 2, 3]
  - *Critérios de aceitação:*
    1. É possível montar **dois ou mais quartos lado a lado no mesmo lado do corredor**, com as portas abrindo para ele.
    2. É possível montar quartos **nos dois lados** do corredor, de frente ou deslocados entre si.
    3. A vista de cima e o 3D mostram as portas na face que dá para o corredor, nunca nas faces internas entre dois quartos.
    4. Uma parede (ou espessura de parede) entre dois quartos vizinhos é um valor opcional, e não um tipo de "corredor".
    5. Os arquivos de `demos/` com quartos lado a lado podem ser abertos e editados pela interface, sem editar o JSON à mão.
    6. O seletor "O que há à frente da porta A–B?" deixa de existir. A pergunta passa a ser "Em que lado do corredor está este quarto, e a quantos metros do início?".
- **RF-12 (P0)** **Ligações e pavimento unificados.** As "Ligações" deixam de ser uma aba separada e passam a ser a **forma de preencher o corredor**: a distância medida entre as portas já define a posição do quarto no corredor, e o programa pergunta só o que falta (a largura do corredor, por exemplo). Quando houver mais de um corredor ou um pavimento sem corredor, permitir vários grupos no mesmo projeto (`layout` como lista). [1, 3]
- **RF-12a (P1)** **Escolher a posição tocando no desenho.** Em vez de "esquerda / direita / distância", o usuário arrasta o quarto ao longo do corredor e o programa converte em metros, com encaixe nas portas. [1]
- **RF-13 (P1)** Quando algo impede o desenho (segundo ambiente sem medidas, por exemplo), mostrar um **botão que leva ao campo faltante**, em vez de apenas uma mensagem. [3]

### Wi-Fi e capacidade

- **RF-14 (P1)** Catálogo de **modelos de AP** com os valores de EIRP e bandas já preenchidos; o usuário escolhe o modelo, e os campos técnicos ficam em "Avançado". Permitir cadastrar modelo próprio. [1, 2]
- **RF-15 (P1)** **Sugerir a posição do AP** (centro do ambiente ou do corredor) com um toque, deixando o ajuste manual como opção. [1]
- **RF-16 (P1)** **Perfis prontos** de capacidade (paciente, enfermagem, médico, administrativo, visitante) com valores iniciais editáveis e uma frase explicando cada campo. [1, 2]
- **RF-17 (P2)** Vincular grupos de capacidade a ambientes e APs, e dizer em linguagem simples: "Este setor precisa de pelo menos 2 APs" e "O link atual comporta / não comporta". [1, 6]
- **RF-18 (P2)** Rotular o resultado de sinal com faixas compreensíveis ("Bom", "Fraco", "Sem sinal") além do valor em dBm.

### Dados, importação e exportação

- **RF-19 (P0)** **Importar** deve detectar ambientes já existentes (mesmo nome e mesmas cotas) e perguntar: mesclar, substituir ou ignorar. Não sobrescrever a montagem sem avisar. [4]
- **RF-20 (P0)** Botão **Novo projeto** (com confirmação e oferta de exportar antes). [4]
- **RF-21 (P1)** **Auto-backup**: baixar um JSON datado ao concluir cada ambiente, ou salvar numa pasta escolhida (File System Access API quando disponível). Avisar de forma visível se o navegador não conseguir salvar. [5]
- **RF-22 (P1)** **Relatório final** em PDF ou HTML imprimível: ambientes com croqui e cotas, pavimento, APs e capacidade. Hoje só há croqui em SVG e CSV de cotas. [6]
- **RF-23 (P2)** Exportar o inventário de APs e a planta do pavimento (SVG/PDF).

### Uso em campo

- **RF-24 (P1)** **PWA instalável e offline** (manifest + service worker) para o celular Android, com o app funcionando sem internet. [5]
- **RF-25 (P2)** Modo **mãos ocupadas**: botões maiores, entrada de medida por voz ("dois quarenta") e avanço automático.
- **RF-26 (P2)** Campo de **observação rápida** em cada cota, não só no ambiente.

## Requisitos não funcionais

- **RNF-01 (P0)** Uma só fonte de verdade da interface. Gerar o HTML autônomo a partir de `src/` (build de arquivo único) e remover `Rede-Levantamento.html` editado à mão. As demos passam a ficar numa pasta `demos/` marcada como histórica.
- **RNF-02 (P0)** Atualizar o `README.md` para refletir a interface atual (nomes de botões, fluxo, comandos) e manter um único lugar para a documentação de uso.
- **RNF-03 (P1)** Dividir `src/app.js` em módulos (`medicao`, `ligacoes`, `pavimento`, `wifi`, `capacidade`, `exportacao`) e migrar para TypeScript. Eliminar as variáveis globais compartilhadas (`step`, `selected`, `pickLink`).
- **RNF-04 (P1)** Testes para a lógica hoje sem cobertura (capacidade, orçamento de enlace, montagem do pavimento, importação com mesclagem, normalização de medidas) e ao menos um teste de interface com Playwright cobrindo o fluxo "medir um ambiente → exportar".
- **RNF-05 (P1)** CI no GitHub Actions: `npm ci`, `npm test`, `npm run build` em cada PR.
- **RNF-06 (P1)** Versionar o formato do JSON com migração (`version: 1 → 2`) em vez de recusar arquivos antigos, para acomodar RF-08, RF-11, RF-12 e RF-17. A migração converte o `layout` atual (par de ambientes com vão) em um corredor com um ambiente de cada lado, e os testes de ida e volta de `demos/*.json` continuam valendo.
- **RNF-07 (P2)** Padronizar a entrada numérica (um componente só, com `inputmode="decimal"` e vírgula) e centralizar a formatação `pt-BR`.
- **RNF-08 (P2)** Linter e formatação (ESLint + Prettier) e revisão de acessibilidade com leitor de tela nos modais de medição.
- **RNF-09 (P2)** Privacidade: manter `dados-reais/` e `Rede-projeto*.json` fora do repositório (já no `.gitignore`) e avisar no app que o projeto fica só no aparelho.

## Ordem sugerida

1. **Primeiro, sem perder dados:** RF-04, RF-05, RF-19, RF-20, RNF-01, RNF-02.
2. **Em paralelo, o modelo do pavimento (é a base do resto):** RF-11, RF-12, RNF-06. Sem isso, o 3D e o Wi-Fi do pavimento não representam o que existe no local.
3. **Depois, menos esforço por medida:** RF-06, RF-07, RF-01, RF-02, RF-03, RF-13.
4. **Em seguida, o que torna o resultado útil:** RF-08, RF-12a, RF-14, RF-15, RF-16, RF-21, RF-22, RF-24, RNF-03 a RNF-06.
5. **Evolução:** RF-09, RF-10, RF-17, RF-18, RF-23, RF-25, RF-26.
