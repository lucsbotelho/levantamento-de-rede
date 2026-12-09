# Registro de decisões

Cada entrada diz o que foi decidido, por quê e como foi validado. Uma decisão validada não é reaberta sem evidência nova (um bug, um caso real que ela não cobre).

## 1. Faxina de dados (PR #1)

- **Decisão:** excluir ambiente, ligação e AP; importar sem duplicar; *Novo projeto*; HTML autônomo gerado pelo build (`vite-plugin-singlefile`, versão fixa); CI com testes, build e artefato.
- **Por quê:** o usuário não podia desfazer um erro, e importar duas vezes duplicava tudo.
- **Validação:** testado no navegador (importação repetida, exclusão com reindexação de ligações e montagem); CI verde no GitHub.
- **Limite conhecido:** *Abrir exemplo* ainda grava a sala fictícia no projeto (há aviso e *Excluir*). Sem desfazer, só confirmação.

## 2. O corredor é o objeto do pavimento (RF-11)

- **Decisão:** o pavimento é um corredor (`width`, `height`) com ambientes encaixados por **lado** (`-1` cima, `1` baixo) e **posição da porta** (`at`, metros desde o início do corredor). Fica em `project.corridor` ([`src/project.ts`](../src/project.ts)).
- **Por quê:** o modelo anterior só representava dois quartos de frente um para o outro. Quartos lado a lado, ou vários no mesmo lado do corredor, não podiam ser montados.
- **Como:** o `roomFrame` já posicionava um ambiente por lado e por posição, então o corredor reaproveita essa função. O modelo antigo é um caso particular: um ambiente de cada lado.
- **Migração:** `layoutToCorridor` roda ao abrir e ao importar, e remove `layout`. O desenho resultante é o mesmo. O formato continua `version: 1`: `layout` segue válido na leitura e `corridor` é um campo opcional novo.
- **Posição sugerida:** ao adicionar um ambiente com uma ligação medida a um ambiente já posicionado, `at = posição do vizinho + metros`, no mesmo lado. É só sugestão; o app avisa para conferir lado e sentido.
- **Validação:** 3 testes de modelo e migração em [`tests/project.test.js`](../tests/project.test.js), 3 de geometria do corredor em [`tests/modules.test.js`](../tests/modules.test.js); no navegador, projeto antigo migrado e [`demos/Rede-Demo-Corredor.json`](../demos/Rede-Demo-Corredor.json) (2 quartos no mesmo lado, 1 no oposto, portas voltadas ao corredor, aviso de sobreposição).
- **Ainda não feito:** *Ligações* continua uma aba própria (só alimenta a posição sugerida); um único corredor por projeto; arrastar o ambiente no desenho (RF-12a); os lados são "de cima" e "de baixo" na vista de cima, sem nomes de usuário.

## 3. Modularização de `src/app.js`

- **Por que o arquivo é grande:** é histórico. O app nasceu como um script dentro de um HTML e foi extraído sem dividir. As seis telas compartilham `project`, `selected`, `step` e chamam `render()`, e esse acoplamento é o que mantém o arquivo junto, não a falta de vontade de dividir.
- **Decisão:** sai de `app.js` a **lógica pura**, aquilo que recebe dados e devolve dados ou SVG, em módulos pequenos e com teste. As telas ficam onde estão.

  | Módulo | Responsabilidade |
  | --- | --- |
  | [`geometry.js`](../src/geometry.js) | produto vetorial, ponto em polígono, câmera 3D |
  | [`wifi.js`](../src/wifi.js) | alcance do AP, camada de calor, orçamento de enlace |
  | [`floor.js`](../src/floor.js) | ambiente no corredor (`roomFrame`) e cena 3D (`floorScene`) |
  | [`room-drawings.js`](../src/room-drawings.js) | croqui e vista frontal, a partir das cotas |
  | [`field.js`](../src/field.js) | estado das cotas e CSV do checklist |
  | [`capacity.js`](../src/capacity.js) | identidade de um grupo de capacidade |

- **Não feito, de propósito:** um módulo de estado compartilhado para dividir as telas. Mexeria em centenas de referências para ganho só estético. **Regra:** uma tela sai de `app.js` junto com uma mudança real nela, nunca isolada. Reavaliar se uma segunda pessoa passar a trabalhar no código ou se uma tela precisar de teste de interface.
- **Validação:** `tsc` e build; percurso por todas as telas no navegador sem erro; 8 testes novos em [`tests/modules.test.js`](../tests/modules.test.js) cobrindo `roomFrame`, `floorScene`, `linkBudget`, `radiusFor`, `fieldRows` e `fieldCSV` (inclui a proteção contra fórmulas no CSV).

## Como proteger uma funcionalidade validada

1. Registrar aqui (o quê, por quê, como foi validada).
2. Se for lógica pura, um teste em `tests/` com valores numéricos específicos.
3. Se só dá para ver na tela, anotar o roteiro de verificação na entrada, para repeti-lo sem redescobrir.
