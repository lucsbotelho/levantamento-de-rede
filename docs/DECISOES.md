# Registro de decisões

Cada entrada diz o que foi decidido, por quê e como foi validado. Uma decisão validada não é reaberta sem evidência nova (um bug, um caso real que ela não cobre).

## 1. Faxina de dados (PR #1)

- **Decisão:** excluir ambiente, ligação e AP; importar sem duplicar; *Novo projeto*; HTML autônomo gerado pelo build (`vite-plugin-singlefile`, versão fixa); CI com testes, build e artefato.
- **Por quê:** o usuário não podia desfazer um erro, e importar duas vezes duplicava tudo.
- **Validação:** testado no navegador (importação repetida, exclusão com reindexação de ligações e montagem); CI verde no GitHub.
- **Limite conhecido:** sem desfazer, só confirmação. (O exemplo deixou de ser gravado: item 5.)

## 2. O corredor é o objeto do pavimento (RF-11)

- **Decisão:** o pavimento é um corredor (`width`, `height`) com ambientes encaixados por **lado** (`-1` cima, `1` baixo) e **posição da porta** (`at`, metros desde o início do corredor). Fica em `project.corridor` ([`src/project.ts`](../src/project.ts)).
- **Por quê:** o modelo anterior só representava dois quartos de frente um para o outro. Quartos lado a lado, ou vários no mesmo lado do corredor, não podiam ser montados.
- **Como:** o `roomFrame` já posicionava um ambiente por lado e por posição, então o corredor reaproveita essa função. O modelo antigo é um caso particular: um ambiente de cada lado.
- **Migração:** `layoutToCorridor` roda ao abrir e ao importar, e remove `layout`. O desenho resultante é o mesmo. O formato continua `version: 1`: `layout` segue válido na leitura e `corridor` é um campo opcional novo.
- **Posição sugerida:** ao adicionar um ambiente com uma ligação medida a um ambiente já posicionado, `at = posição do vizinho + metros`, no mesmo lado. É só sugestão; o app avisa para conferir lado e sentido.
- **Validação:** 3 testes de modelo e migração em [`tests/project.test.js`](../tests/project.test.js), 3 de geometria do corredor em [`tests/modules.test.js`](../tests/modules.test.js); no navegador, projeto antigo migrado e [`demos/Rede-Demo-Corredor.json`](../demos/Rede-Demo-Corredor.json) (2 quartos no mesmo lado, 1 no oposto, portas voltadas ao corredor, aviso de sobreposição).
- **Ainda não feito:** os lados são "de cima" e "de baixo" na vista de cima, sem nomes de usuário. (Aba de Ligações e corredor único foram resolvidos no item 4.)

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

## 4. Ligações dentro do pavimento e vários corredores (RF-12)

- **Decisão:** a aba *Ligações* deixa de existir; as medidas entre portas aparecem na tela do pavimento. Ao salvar uma ligação, os ambientes que ainda não estão em nenhum corredor são colocados no corredor atual com a posição sugerida pela medida (`placeDistance`). O projeto passa a ter uma lista `corridors`, cada corredor com nome, e um seletor para trocar de corredor.
- **Por quê:** o usuário media a distância e depois digitava a mesma informação de novo no pavimento. Uma ala com corredor próprio era impossível.
- **Regras:** um ambiente pertence a no máximo um corredor (`validCorridors`). Se um dos dois ambientes da ligação já está em um corredor, o outro entra nele. A medida só **sugere**: ambientes já posicionados não são movidos, e editar uma ligação não reposiciona. Importar o mesmo arquivo de novo não duplica corredores.
- **Migração:** `upgradeProject` (em `project.ts`, testável) leva `layout` e `corridor` para `corridors`; o corredor migrado se chama "Corredor 1". O `version` segue 1.
- **Validação:** 2 testes novos (migração e validação entre corredores); no navegador, projeto salvo no formato anterior migrado, importação dupla sem duplicar (1 corredor, 4 ambientes), corredor novo/nome/troca/exclusão, ambiente repetido recusado, e ligação de 4,2 m colocando os Quartos A e B em 0 m e 4,2 m, com a segunda ligação (3 m) colocando o Quarto C em 7,2 m.
- **Não feito:** pavimento sem corredor (largura 0 já permite quartos encostados); posicionamento automático durante a medição guiada. (Arrastar no desenho foi feito: item 6.)

## 5. O exemplo existe só na tela (RF-05)

- **Decisão:** *Abrir exemplo* continua adicionando a sala a `project.rooms`, para a interface funcionar normalmente, mas tudo que sai da tela passa por `stored()`, que a remove: o `localStorage`, o JSON exportado e o CSV do checklist.
- **Por quê:** a sala fictícia era gravada no projeto real e exportada junto.
- **Como:** `withoutRoom` (em `project.ts`, testável) devolve uma cópia sem o ambiente, descarta as ligações dele e reindexa ligações e corredores. É a mesma função que o botão *Excluir* usa. Se o exemplo for o único ambiente, grava-se um projeto vazio padrão.
- **Validação:** teste de `withoutRoom` (remover o primeiro e o último ambiente, original intacto, resultado válido); no navegador, exemplo colocado em um corredor continua na tela, mas o projeto salvo tem 4 ambientes, sem o exemplo e com o corredor `[1,2,3]`; JSON e CSV exportados sem ele; recarregar não o traz de volta.
- **Limite:** o que o usuário mudar no exemplo se perde ao recarregar, de propósito.

## 6. Arrastar o ambiente na vista de cima (RF-12a)

- **Decisão:** na vista de cima do pavimento, cada ambiente pode ser arrastado. Ao soltar, o app define o **lado** (pela metade do corredor onde o ponteiro caiu) e a **posição** (deslocamento ao longo do corredor), com encaixe. Os campos de lado e posição continuam existindo e ficam sincronizados.
- **Como:** `src/plan-drag.js` cuida só dos eventos de ponteiro (mouse e toque) e move o desenho durante o arrasto; nada é recalculado até soltar. `roomXRange` e `snapPosition` (em `floor.js`, puras e testadas) calculam a faixa do ambiente e o encaixe: até 15 cm de encostar em um vizinho do mesmo lado ou de ficar de frente para a porta do lado oposto; sem encaixe, arredonda para 5 cm.
- **Por quê:** digitar "lado e distância" é o que o usuário de campo menos quer fazer; o resultado visual já está na tela.
- **Validação:** 3 testes novos (faixa, encaixe, quartos encaixados sem sobreposição); no navegador, com arrasto real: Quarto 02 de 5,4 para 7,95 m; posto do lado de baixo para o de cima, com lado e posição salvos e aviso de sobreposição mantido; nenhum texto selecionado no arrasto.
- **Limite:** arrastar não impede sobreposição, só avisa (como a digitação). Sem desfazer.

## 7. Infraestrutura de agentes e skills (PRs #7 e #9)

- **Decisão:** o trabalho de interface passa pelo agente `frontend-specialist` (Sonnet), com quatro skills locais sob demanda e regras em [CLAUDE.md](../CLAUDE.md). Auditoria do Impeccable só sob demanda, sem hooks por edição. O agente está autorizado a atuar nas tarefas funcionais seguintes dentro dessas regras.
- **Por quê:** concentrar o conhecimento de interface sem inflar o contexto principal, com resultados verificáveis.
- **Como:** skills fixadas por hash em `.claude/skills-manifest.json` e levadas às worktrees por `.worktreeinclude`. `webapp-testing` sem `with_server.py` e sem instalar Playwright. Definição do agente com modos (Auditoria, Implementação, Consultoria), evidência por afirmação e obediência ao formato e ao limite do chamador.
- **Validação:** worktree nova com as quatro skills conferidas; agente reconhecido; a skill `web-design-guidelines` invocada. 1ª auditoria (definição antiga): 11 itens contra o limite de 6, itens conformes listados e ausência afirmada fora do trecho lido. Regressão com a mesma tarefa (definição corrigida): 6 itens, todos rotulados, sem conformes, lacunas declaradas, nenhuma estimativa como medição e nada editado.
- **Armadilha descoberta:** o subagente carrega a definição do **checkout principal**, não a da worktree; uma mudança no agente só vale depois do merge e de atualizar o checkout. Confirme pelo `systemCharCount` do `prefix.json` do subagente (em `~/.claude/projects/<projeto>/<sessão>/subagents/`): vale 1754 + caracteres do corpo da definição (4030 na versão atual, ou seja, 5784).
- **Limite:** teste de comportamento com uma única execução. Novas correções do agente partem de problemas concretos vistos no desenvolvimento real, não de hipóteses. Os seis achados visuais do Impeccable seguem abertos e as demos, intocadas. Registros brutos da validação ficam fora do repositório, na pasta local de notas das sessões.

## 7b. Medida como o usuário fala (RF-06)

- **Decisão:** os campos de medida aceitam `2,40`, `2.40`, `2,4 m`, `240 cm`, `2m40` e `2 m 40`. Quando a forma digitada não é um número simples, a tela confirma "Lido como 2,4 m." antes de salvar.
- **Como:** `parseMeasure` (em `project.ts`, pura e testada); `previewMeasurement` passou a usá-la e mantém os limites (acima de 0, até 1000 m; deslocamento pode ser 0). Todos os campos já passavam por `previewMeasurement`, então nenhum outro código mudou.
- **Regra de segurança:** número sem unidade é **metro**; a unidade nunca é adivinhada (`240` continua sendo 240 m e acusa o limite). Depois do "m", só dois dígitos valem como centímetros: `2m4` é recusado, por ser ambíguo.
- **Troca consciente:** os campos de medida passaram de `inputmode="decimal"` para `text`, porque o teclado numérico do celular não tem letras para "cm". Em troca, o teclado completo abre; os números continuam na linha de cima.
- **Validação:** 2 testes novos (formas aceitas, recusadas e limites); no navegador, `240 cm` e `2m40` mostram "Lido como 2,4 m." e salvam 2,4; `abc` mostra o erro.

## 8. Salvar a cota duvidosa para revisar (RF-07)

- **Decisão:** quando a medida conflita com as já salvas, o app continua explicando o conflito, mas deixa de bloquear: aparece **Salvar mesmo assim**. Enter sozinho não salva (leva o foco ao botão), para não gravar por engano.
- **Como:** só na tela (`app.js`). Nenhum modelo novo: o Checklist já calculava "Revisar" a partir de `measurementError` sobre as cotas salvas (`fieldRows`, testado), então a cota salva com conflito aparece lá, com a explicação, e entra no CSV. Medida ilegível (`abc`, zero) continua bloqueada.
- **Validação:** no navegador, paredes 3-4-3-4 e diagonal de 10 m: mensagem com "Meça de novo ou salve mesmo assim e confira depois", Enter não salva, o botão salva 10 m, o Checklist marca "Revisar". Os testes de `fieldRows` já cobrem o estado "Revisar".
- **Tolerância:** padrão de 2 cm, configurável de 0 a 10 cm no Checklist. A tela mostra **centímetros**; o projeto guarda **metros** em `tolerance` (campo opcional, `version` continua 1; ausente = 2 cm).
- **Onde ela vale:** só nas cotas de **encaixe**: porta dentro da parede A–B e altura da porta dentro do pé-direito (folga de trena e de batente). **Nunca** nas paredes e na diagonal: o triângulo segue estrito (cada lado menor que a soma dos outros), então uma geometria impossível não passa por causa da tolerância. No limite exato (2 cm) aceita; acima, recusa.
- **Salvar mesmo assim ainda vale** para o que a tolerância recusa. A decisão do que pode gravar saiu de `app.js` para `reviewEntry` e `canSave` (`project.ts`), puras e testadas: Enter não grava conflito, o botão grava, texto que não é medida nunca grava.
- **Limite do teste:** o clique no botão em si (DOM) não tem teste automático, porque não há ambiente de DOM no projeto e adicionar um navegador de testes só para isso pesa mais do que vale. A regra que o botão consulta (`canSave`) é testada e o clique foi verificado no navegador.
- **Efeito colateral aceito:** apagar o único ambiente mantém a tolerância e a capacidade; *Novo projeto* zera tudo.

## 9. Painel Início com uma ação principal (RF-01)

- **Decisão:** uma seção **Início** sempre visível, entre o cabeçalho e a navegação, com o progresso ("9 de 18 cotas registradas · 1 de 2 ambientes completos") e **um** botão grande com a próxima ação. Não é uma aba: abrir o app com projeto em andamento já mostra a ação, em um toque.
- **Ordem da decisão** (`nextAction`, em `src/home.js`, pura e testada): sem nenhuma cota → "Começar"; cota pendente → "Continuar: medir Quarto 02, cota 5 de 9" (o ambiente em pausa, senão o mais adiantado); só cota a revisar → "Revisar" com o motivo; tudo medido → "Ver o pavimento". Reaproveita `fieldRows`, `steps` e `toleranceOf`: nenhuma regra de cota foi duplicada. O ambiente de exemplo não entra na conta.
- **Preparo para o RF-02:** o Início não depende da ordem das abas nem da aba Checklist. A ação abre a tela por nome (`goToArea('rooms'|'field'|'floor'|'wifi'|'capacity')`). O RF-02 reordena os botões e pode ler `fieldRows` dentro de `renderHome`; o indicador de etapa é somar campos ao que `nextAction` devolve. Nada do RF-02 foi antecipado.
- **Feito por:** o `frontend-specialist` planejou e implementou; a verificação foi minha, no navegador.
- **Validação:** 10 testes novos (vazio, 4 de 9, pendência fora de ordem, revisão, tudo medido, vários ambientes, pausa, pendência antes de revisão, exemplo ignorado). No navegador, a 375 px: sem rolagem horizontal, botão de 64 px, Início inteiro acima da dobra; continuar abre a cota certa; tudo medido abre o Pavimento; projeto vazio mostra "Começar".
- **Limite conhecido:** em projeto vazio, o primeiro toque em "Começar" abre Ambientes e pede o nome do ambiente (fluxo que já existia); só o segundo inicia a medição. O botão "Iniciar medições" de Ambientes continua lá, duplicado de propósito até o RF-02.

## 10. Navegação por etapas e Checklist no Início (RF-02)

- **Decisão:** a barra de áreas segue a ordem do trabalho: **Medir → Pavimento → Wi-Fi → Capacidade**. "Ligar ambientes" não é botão próprio: já vive dentro do Pavimento (item 4). Cada botão mostra o estado **em texto**, nunca só por cor: *Concluída*, *Pendente* ou *A revisar*, com um resumo curto ("Pendente · 1 de 3 ambientes"). Nenhuma etapa é bloqueada: o técnico vai a qualquer uma.
- **Regras** (`stepStatus`, em `src/steps.js`, pura): *Medir* concluída se todos os ambientes têm as 9 cotas e nenhuma a revisar; a revisar se houver cota a revisar (mesmo com pendências); *Pavimento* concluído se todo ambiente está em algum corredor com posição; *Wi-Fi* concluído se algum ambiente tem ponto de acesso; *Capacidade* concluída se houver grupos (lista vazia conta como pendente). O ambiente de exemplo não entra. Reaproveita `fieldRows` e `toleranceOf`.
- **Checklist:** deixou de ser aba. É um bloco recolhível **dentro do Início** ("Checklist de campo · 3 para revisar · 7 pendentes"), com tudo que tinha: lista e revisão de cotas, tolerância (item 8) e exportação CSV. Os ids foram preservados. `goToArea('field')` abre o bloco, rola e foca, sem trocar a área; é por onde o botão "Revisar" do Início (item 9) continua funcionando. A lógica do Início não mudou.
- **Modularização:** o Checklist saiu de `app.js` para `src/checklist.js` (`setupChecklist`, com dependências passadas por parâmetro), seguindo a regra do item 3; `app.js` passou de 1257 para 1202 linhas.
- **Feito por:** o `frontend-specialist`; verificação minha no navegador.
- **Validação:** 11 testes novos: `stepStatus` (vazio, medido sem corredor, posicionado, posição nula, a revisar, parcial, AP, capacidade, exemplo) e `nav.test.js`, que lê o `index.html` e garante a ordem dos botões, a ausência de `show-field` e de `<section id="field">` e os ids do Checklist dentro do Início. No navegador: a 375 px a barra vira grade 2×2 e a 1280 px, 4 colunas, sem rolagem horizontal; contraste do estado 6,9:1 (ativo) e 11,2:1; lista, tolerância (45 cm recusado, 5 cm salvo), CSV (3 linhas "Revisar") e revisão de cota por diálogo funcionando; a navegação mostra só a área escolhida.
- **Fora do escopo:** o RF-03 (oferecer "Medir o próximo ambiente" ao concluir um ambiente).
- **Numeração:** a decisão sobre medida (RF-06) é a **7b**, para não colidir com a **7** (infraestrutura de agentes), que o `CLAUDE.md` cita.

## 11. Ao concluir um ambiente: próximo ambiente ou pavimento (RF-03)

- **Decisão:** a tela final da medição de um ambiente (Revisão) mostra um **resumo** e três ações empilhadas: **Medir o próximo ambiente** (primária), **Ver pavimento** e **Concluir por agora** (a de antes, mantida). Nenhuma é bloqueada por pendência ou revisão.
- **Registrada não é validada:** o resumo diz "9 de 9 cotas registradas." e, só quando existem, "3 cotas a revisar" e "2 cotas pendentes", seguido de "Elas continuam no Checklist do Início." Nunca usa "validado" ou "sucesso". A contagem sai de `fieldRows` com a tolerância do projeto (`roomSummary`, em `src/room-done.js`), a mesma fonte do Checklist e do Início.
- **Próximo ambiente sem seleção:** `nextRoomToMeasure` procura **outro** ambiente com cota pendente (o seguinte ao atual; se não houver, o primeiro de antes; o exemplo é ignorado) e abre direto a primeira cota pendente dele. Só ambiente com cota **pendente** conta: um ambiente apenas "a revisar" não é oferecido, porque a revisão tem o seu caminho (Início e Checklist). Se não houver nenhum, segue o fluxo que já existia: o formulário de passagem que cria o próximo ambiente.
- **Ver pavimento:** fecha o diálogo, limpa a pausa e abre o Pavimento (`goToArea('floor')`), sem passar pelos seletores de Ambientes. Nenhuma cota é alterada.
- **Modularização:** a lógica pura ficou em `src/room-done.js`; `app.js` ganhou só `measureNextRoom` e `leaveGuide` (+11 linhas líquidas). Reaproveita `fieldRows`, `nextMeasurementStep` e `toleranceOf`; `nextAction` e `stepStatus` não mudaram.
- **Feito por:** o `frontend-specialist`; verificação minha no navegador.
- **Validação:** 7 testes novos (resumo registrado/pendente/a revisar, texto sem "validado", próximo depois do atual, só antes, nenhum, exemplo ignorado, nunca o atual, primeira cota pendente). No navegador, a 375 px e 1280 px, sem rolagem horizontal: três botões de 44 px empilhados, foco na revisão; com A "a revisar" e B pendente, o próximo abre B na cota 3 (Parede C → D); "Ver pavimento" fecha o diálogo, abre só o Pavimento, zera a pausa e mantém as 9, 2 e 9 cotas; sem pendentes, o próximo abre o formulário de passagem e "Voltar" retorna; "Concluir por agora" faz o de antes; console sem erros.
- **Fora do escopo:** o RF-13 (botão que leva ao campo faltante quando algo impede o desenho). O auto-posicionamento do ambiente no corredor ao concluí-lo também não foi feito.

## 12. Do aviso ao campo faltante (RF-13)

- **Decisão:** quando falta informação para desenhar, o aviso deixa de ser texto corrido e passa a ser uma **lista de pendências**, cada uma com o ambiente e a informação identificados e um **botão que leva direto ao campo**: "Medir: Parede C → D" ou "Revisar: Largura da porta" (abre aquela cota daquele ambiente), "Informar a posição da porta" (foca o campo do ambiente no corredor), "Informar a largura/altura do corredor" e "Adicionar ambiente ao corredor". O mesmo vale para o **modelo 3D do ambiente**, que agora diz qual cota falta.
- **Onde:** Pavimento (`#floor-note`) e a Vista 3D do ambiente. O aviso de **sobreposição** continua texto: não é informação faltante. O botão "Exportar croqui SVG" desabilitado não ganhou dica própria (a mensagem do modelo 3D, logo acima, já traz a ação).
- **Lógica pura** em `src/missing.js`: `roomBlocker` (a primeira cota que falta, na ordem das medições, ou a cota a revisar se tudo existe mas é inconsistente) e `floorBlockers` (a lista do corredor); `renderBlockers` monta a lista. Reaproveita `steps`, `geometry`, `measurementError`, `fieldRows` e a tolerância do projeto. Nada é alterado: as ações só navegam.
- **Navegação reaproveitada:** a cota abre pelo mesmo caminho do Checklist (`editReviewedMeasure`). Partindo do Pavimento **não troca de área**: o diálogo abre por cima e, ao fechar, o Pavimento se redesenha e o foco volta ao primeiro botão do aviso. Pendente ou a revisar, a cota é a mesma: a que `roomFrame` precisa.
- **Detalhe de coerência:** `roomFrame` usa folga de 1e-8, não a tolerância do projeto. Uma porta que passa da parede por menos que a tolerância não gera aviso de cota, mas o pavimento não a desenha; por isso `roomBlocker` aponta "Revisar: Largura da porta" nesse caso, em vez de dizer que está tudo certo sem desenho.
- **Defeito encontrado na verificação (e corrigido):** o código novo usava `toleranceOf(project)` dentro de `roomModel`, que tinha um auxiliar local também chamado `project`. Resultado: `ReferenceError` (zona morta temporal) sempre que faltava uma cota, o que quebrava `render()` e deixava o aviso desatualizado. Os testes de unidade não pegaram porque o `app.js` não tem teste de DOM. O auxiliar foi renomeado para `lift` e há um teste que impede a reintrodução (comprovado: ele falha com o defeito e passa sem). Lição: verificação no navegador é obrigatória em mudança de tela.
- **Feito por:** o `frontend-specialist`; verificação e correção minhas. O arraste do 3D foi tocado (`pointerdown` vindo de botão é ignorado, senão o arraste capturava o ponteiro e o botão não recebia o clique) e foi revalidado com mouse real.
- **Validação:** 20 testes novos (`missing.test.js`: ambiente vazio, sem porta, sem forro, completo, inconsistente com tolerância, geometria impossível, lista do corredor, sobreposição não listada, exemplo ignorado, sem mutar o projeto, e a guarda do `roomModel`). No navegador, a 375 px e 1280 px, sem rolagem horizontal: botões de 44 px; "Medir: Parede C → D" abre a cota certa do Quarto B, salva e o aviso avança sozinho (21 ms) até zerar; largura, altura e posição focam o campo certo; preenchê-los faz o aviso sumir e desenhar os 3 ambientes com as cotas preservadas; a mensagem do modelo 3D abre a cota que falta e o 3D aparece ao salvar; o arraste do 3D gira o modelo; sem erros novos no console.
- **Fora do escopo:** auto-posicionar o ambiente no corredor; dica no botão de exportar SVG.

## 13. Three.js como renderizador do 3D, SVG como contingência (Etapa 06)

- **Decisão:** a vista 3D do Pavimento e do Medir passa a usar Three.js 0.187.0 (devDependency, versão exata, embutido no HTML único), com WebGL 2. O SVG fica como contingência (sem WebGL 2, perda de contexto, `?renderer=svg`).
- **Por quê:** o algoritmo do pintor em SVG errava oclusão e não escalava (redesenho de 25,9 ms com 100 ambientes, contra 8,5 ms). Alternativas em [`etapa-06/FASE-6A.md`](etapa-06/FASE-6A.md).
- **Arquitetura:** modelo semântico (`src/scene/model.js`) → câmera pura (`camera.js`) → renderizadores com a mesma interface (`render-three.js`, `render-svg.js`) → camada 2D compartilhada (`overlay.js`: rótulos, cotas, APs) → `src/view3d.js` + `view3d-controls.js`. As regras (câmera, oclusão, rótulos, cotas) existem uma vez só, fora dos renderizadores. Mantidos: fórmulas Wi-Fi/Capacidade, JSON `version: 1`, HTML autônomo e offline, `demos/`.
- **Ondas Wi-Fi:** ilustrativas; nenhuma fórmula, EIRP, raio ou dBm foi alterada.
- **Limites:** desempenho medido só em software (sem GPU física, sem celular real); ver [`etapa-06/DESEMPENHO.md`](etapa-06/DESEMPENHO.md). Não há Planta Geral nem obstáculos (a arquitetura os comporta). O HTML cresceu de 195 kB para ~753 kB.
- **Validação:** testes de unidade (modelo, câmera) e e2e (`e2e/vista-3d.spec.js`: paridade de projeção WebGL × câmera pura, órbita, seleção, camadas, ondas, perda de contexto, descarte, contingência, vista ampliada); a suíte existente foi mantida e adaptada onde o SVG deixou de ser o renderizador padrão.

## 14. Desfazer a exclusão (RF-04, ciclo A)

- **Decisão:** toda exclusão que já pedia confirmação (ambiente, AP, ligação, corredor, grupo de capacidade) e o **Novo projeto** passam a oferecer **Desfazer por 10 s**. A confirmação continua, sem o texto "não dá para desfazer".
- **Como:** `src/undo.js` guarda **uma** cópia do projeto de antes da exclusão (com ambiente selecionado e corredor ativo). Um novo ponto substitui o anterior, e **qualquer outra alteração salva descarta o ponto** (`persist()`), para que desfazer nunca apague trabalho feito depois. Desfazer restaura o projeto inteiro e salva.
- **Interface:** botão `#undo-button` na barra de status (`.app-status`). Em telas até 899 px a barra sobe acima do menu inferior, para não cobrir as abas. Feito pelo `frontend-specialist`; o ajuste da barra sobre o menu foi achado na minha verificação.
- **Fora do escopo:** desfazer em vários níveis; remover ambiente de um corredor (linha da lista) continua sem confirmação nem desfazer.
- **Validação:** 4 testes de `undo.test.js` (uma vez só, substituição, expiração, cancelamento). No navegador a 375 px e 1280 px: excluir ambiente, desfazer (volta com a seleção), expirar em 10 s, barra sem sobrepor o menu, botão de 44 px, sem rolagem horizontal. e2e `medir-ds` passa.

## 15. Importar com escolha quando há conflito (RF-19, ciclo A)

- **Decisão:** ambiente do arquivo **idêntico** a um existente (nome, cotas, observações e AP) continua sendo ignorado em silêncio. Se há **mesmo nome com dados diferentes**, um diálogo pergunta uma vez para o arquivo todo: **Manter os dois** (o do arquivo entra como "Nome (importado)"), **Substituir pelos do arquivo** (troca as medidas na mesma posição, então ligações e corredores seguem valendo) ou **Manter os que estão aqui** (só acrescenta o que é novo). Cancelar (ou Esc) não altera nada.
- **Montagem:** corredores já existentes continuam sendo mantidos, e a mensagem final avisa. Nada é sobrescrito sem aviso.
- **Desfazer:** a importação que muda algo oferece o Desfazer do RF-04 (item 14), o que torna "Substituir" reversível.
- **Lógica pura** em `src/import-merge.js` (`classifyIncoming`, `mergeRooms`), sem mutar a entrada; nome comparado sem diferença de maiúsculas ou espaços nas pontas. O diálogo (`#import-dialog`) é do `frontend-specialist`.
- **Validação:** 7 testes de `import-merge.test.js`; 3 e2e (manter, substituir com desfazer, cancelar); no navegador a 375 px e 1280 px, as quatro escolhas e o cancelamento. A mensagem de sucesso mudou ("N ambiente(s) acrescentado(s)…") e o e2e antigo foi atualizado.
- **Fora do escopo:** escolher caso a caso; comparar corredores e ligações em conflito.

## 16. Backup automático ao concluir cada ambiente (RF-21, ciclo A)

- **Decisão:** opção **Baixar um backup ao concluir cada ambiente**, **desligada por padrão**, no Checklist do Início (ao lado da tolerância, que também é configuração do projeto). Ligada, cada ambiente que passa a ter as 9 cotas registradas baixa `Rede-projeto-AAAA-MM-DD-HHMM.json` (hora local), com o projeto inteiro, e a mensagem diz o nome do arquivo. É preferência **deste aparelho** (chave própria no `localStorage`), não faz parte do JSON do projeto.
- **Quando dispara:** só quando um ambiente **fica** completo (completo = nenhuma cota pendente; a revisão continua sendo do Checklist). Editar um ambiente já completo não baixa de novo. Importar, desfazer e "Novo projeto" **não** disparam (`syncBackup`): não foi o técnico quem concluiu nada.
- **Lógica pura** em `src/backup.js` (`completedNames`, `newlyCompleted`, `backupName`), 4 testes.
- **Por que no Checklist e não no menu Projeto:** o controle foi feito primeiro no menu; em ≥ 1280 px o menu fica na barra superior e o controle a fez crescer (o e2e de forma da barra pegou). Configuração fica junto da tolerância.
- **Aviso de falha ao salvar:** já existia (`persist()` mostra "O navegador não salvou a sessão" e fica visível); não foi alterado.
- **Pendente do RF-21:** salvar numa **pasta escolhida** (File System Access API). Não existe em Chrome Android, que é o aparelho de campo, e exige permissão a cada sessão; o download datado cobre o caso do celular. Fica como evolução.
- **Validação:** 4 testes unitários, 2 e2e (ligado baixa uma única vez com nome datado e conteúdo certo; desligado não baixa); no navegador a 375 px: marcar, preferência persiste ao recarregar, concluir o ambiente baixa um arquivo, importar ambiente completo não baixa. Suíte e2e completa passa (249).
- **Cuidado de verificação:** o Playwright serve o `dist/`; depois de mudar o HTML é preciso `npm run build` antes de rodar os e2e (uma falha aparente de barra superior era dist velho).

## 17. Modelos de AP (RF-14, ciclo B)

- **Decisão:** no formulário do AP, o seletor **Modelo do equipamento** preenche EIRP e frequência de uma vez. As informações técnicas ficam em `Informações técnicas (avançado)`, fechadas quando há modelo escolhido; abrem sozinhas em "Outro", sem modelo, e quando a validação falha em campo escondido.
- **Sem catálogo de fabricantes, de propósito:** não incluí modelos comerciais com EIRP "de memória", porque um valor errado entra no cálculo de cobertura como se fosse da ficha técnica. O seletor traz **duas referências genéricas** (2,4 GHz, EIRP 20 dBm; 5 GHz, EIRP 23 dBm), rotuladas como não sendo de fabricante e a conferir, e **modelos próprios**: "Guardar como modelo" a partir de um AP preenchido com a ficha técnica; "Excluir modelo" para os próprios. Quem tiver a ficha cadastra uma vez e reusa em todos os projetos.
- **Onde ficam:** `localStorage` deste aparelho (`rede-levantamento-v1-ap-models`), compartilhados entre projetos; **não** vão no JSON do projeto, que continua em `version: 1` sem campo novo. O AP salvo já leva EIRP e frequência, então exportar e importar não perde nada.
- **Lógica pura** em `src/ap-models.js` (mesmos limites de `validAP`; nome repetido atualiza; nome de referência genérica é recusado; `modelOf` pré-seleciona pelos dados do equipamento). 7 testes. Interface pelo `frontend-specialist`.
- **Catálogo de fabricantes (`CATALOG_MODELS`):** cada valor leva a fonte (ficha técnica) em `source`. Primeiro item: TP-Link EAP615-Wall, 2,4 GHz e 5 GHz, EIRP 24 dBm (máximo CE, única região que a ficha rotula como EIRP; FCC: 4–21 dBm, sem rótulo de EIRP), canais de referência 2,437 e 5,18 GHz. Aparece no seletor de todos os APs, em todos os ambientes. Outros fabricantes só entram com ficha técnica.
- **Validação:** 7 testes unitários, 3 e2e (referência preenche e salva; guardar persiste e exclui; inválido não guarda), suíte e2e completa (255). Navegador a 375 px e 1280 px: preencher, guardar, recarregar, pré-seleção, envio com campo obrigatório escondido abre o details.

## 18. Sugerir a posição do AP (RF-15, ciclo B)

- **Decisão:** botão **Sugerir posição (centro)** no formulário do AP: um toque coloca o AP no centro do ambiente e a mensagem diz isso; o ajuste manual (toque na planta, setas do teclado) continua valendo. Nada é salvo até "Salvar AP".
- **Centro de quê:** o AP pertence ao ambiente (`room.ap`), então a sugestão é o centro **do ambiente**. O requisito original fala também em centro do corredor, mas o corredor não tem AP no modelo; fica fora até existir esse vínculo (RF-17).
- **Ponto sempre dentro:** `apCenter` (`src/wifi.js`) usa a média dos vértices (a mesma da primeira seta do teclado); se o ambiente for côncavo e ela cair fora, tenta o centroide de área e o meio das diagonais; sem ponto interno devolve `null` e o app orienta a marcar na planta. 5 testes, inclusive um quadrilátero em dardo e polígono em sentido horário e anti-horário.
- **Interface:** botão secundário (o DS permite um primário por tela e "Salvar AP" já é o primário; um e2e de DS global pegou o primeiro desenho, que usava primário). Feito pelo `frontend-specialist`.
- **Validação:** testes unitários, 1 e2e (um toque, salvar com AP dentro do ambiente, seta move a partir do centro), suíte e2e completa (257); navegador a 375 px: antes "Não marcada", depois "Marcada na planta", AP visualmente no centro.

## 19. Perfis prontos de capacidade (RF-16, ciclo B)

- **Decisão:** o formulário de grupo ganha **Perfil de uso (opcional)** com Paciente, Enfermagem, Médico, Administrativo e Visitante. Escolher um perfil preenche pico, internet e intranet (todos editáveis), preenche o nome se estiver vazio, mostra uma frase sobre o perfil e leva o foco à **quantidade de dispositivos**, a única informação que só o técnico sabe. Cada campo numérico tem uma frase de ajuda na língua do local (ligada por `aria-describedby`).
- **Os números são estimativas, não norma nem medição.** Pico: 30 a 70 %; internet 1 a 3 Mb/s; intranet 0 a 3 Mb/s por aparelho ativo (tabela em `src/capacity-profiles.js`). A tela diz "pontos de partida: ajuste ao setor real". Ajustar os valores com dados de campo é só trocar a tabela.
- **Lógica pura** em `src/capacity-profiles.js`; 4 testes (cinco perfis pedidos, cada um vira grupo válido, uma frase por campo). Interface pelo `frontend-specialist`.
- **Fora do escopo:** perfis próprios do usuário; vincular grupo a ambiente (RF-17, P2).
- **Validação:** testes unitários, 2 e2e (perfil preenche e o grupo salvo leva os valores editados; ajuda ligada a cada campo), suíte e2e completa (261); navegador a 375 px: perfil, foco na quantidade, grade em duas colunas alinhada, formulário limpo depois de adicionar.

## 20. Várias portas e aberturas por ambiente: modelo aditivo (RF-08, ciclo C)

- **Decisão:** a porta do corredor continua nas três cotas de sempre (`offset`, `door`, `doorHeight`, parede A–B, é ela que encaixa o ambiente no corredor). As **outras** portas e aberturas ficam num campo opcional novo, `room.openings`: `{wall: 'ab'|'bc'|'cd'|'da', offset, width, height}`, cada cota no mesmo formato das demais (`{metres, method}`, mesma tolerância de 2 cm).
- **Por que aditivo e não formato v2:** a migração só se justifica quando um dado antigo não cabe no modelo novo; aqui cabe. Ambiente sem `openings` desenha, calcula e exporta exatamente como antes, **`version` segue 1** e os demos abrem sem migrar. Evita tocar 13 arquivos de lógica e todos os testes de porta no meio da entrega. **RNF-06 fica parcial de propósito**; reavaliar se um dado futuro não couber.
- **Regras** (`openingError`, em `project.ts`): cabe no comprimento da parede (com tolerância); altura até o pé-direito (com tolerância); **não se sobrepõe** a outra abertura da mesma parede, **inclusive à porta do corredor** na A–B (bordas coladas ou invasão até a tolerância não contam); o que ainda não foi medido (parede, pé-direito) não gera erro. Mensagens em linguagem simples, com o máximo possível. Até `MAX_OPENINGS` (20) por ambiente, validado ao importar.
- **Importar:** `openings` entra na identidade do ambiente (`import-merge.js`): ambiente com aberturas diferentes não é tratado como "igual" em silêncio; lista vazia equivale a ausente.
- **Fora do escopo do ciclo C:** janelas (sinal diferente, não vou fingir que atenuam como porta); escolher qual abertura liga ao corredor (exigiria girar o ambiente no pavimento); ligar dois ambientes por uma porta; ambientes não quadriláteros (RF-09).
- **Etapas:** C1 modelo e regras (este PR); C2 Medir; C3 desenho (croqui, planta, 3D); C4 Wi-Fi; C5 demo e fechamento.
- **Validação do C1:** 13 testes novos em `openings.test.js` (dentro, no limite e fora da tolerância; sobreposição; paredes diferentes; porta do corredor; o que falta medir; limite de quantidade; ida e volta do JSON; todos os demos válidos; importação). Sem tela. Suíte e2e completa passa (261).

## 21. Medir outras portas e aberturas (RF-08, C2)

- **Onde:** no painel **Revisão**, ao fim do ambiente, a seção **Outras portas e aberturas** (opcional): lista com estado, botão **Adicionar outra porta ou abertura**, e um formulário com Parede, Posição, Largura e Altura (mesmas regras de digitação das cotas: vírgula, cm).
- **Um formulário, não três passos:** o plano falava em uma cota por vez; como a abertura é um conjunto curto de três números e a parede, um formulário só é mais rápido em campo. A dica sob os campos diz de qual canto a posição conta.
- **Conflito avisa, não impede:** se não cabe ou se sobrepõe, a mensagem explica e diz que pode salvar (fica "Revisar"), igual às cotas. Valor não lido (texto) não salva.
- **Opcional de verdade:** abertura extra não entra na conta de "9 de 9 cotas", então não deixa o ambiente pendente. Entra no **CSV do checklist** (3 linhas por abertura, só quando existem).
- **Excluir:** o Desfazer global fica inerte com o diálogo aberto, então a seção tem o seu (aparece após excluir, some ao adicionar ou salvar).
- **Validação:** 4 testes novos (`openings.js`, CSV), 4 e2e novos (adicionar/editar, valor inválido e sobreposição, excluir e desfazer, CSV); suíte completa 269; navegador a 375 e 1280 px, sem rolagem horizontal.

## 22. Desenho das aberturas extras (RF-08, C3)

- **Onde aparecem:** croqui do Medir (traço verde na parede, como a porta do corredor), pavimento e vista 3D do ambiente (vão real na parede, com verga acima). Cotas escritas (largura/altura em texto) seguem só para a porta do corredor, para não poluir o desenho.
- **Como:** `roomFrame`/`roomPreviewFrame` devolvem `openings` já em coordenadas da cena; `buildSceneModel` divide cada parede em trecho cheio, vão e verga (`room.doors` junta a porta do corredor e as extras; `doorOutlines` e o 3D usam essa lista). A barreira de cada parede guarda as extras em `extra`, para o Wi-Fi (C4) usar.
- **Casos de borda:** abertura que passa do fim é cortada no canto; sem a parede medida não há como situá-la e ela não é desenhada; altura limitada ao pé-direito; aberturas sobrepostas (cota marcada para revisar) não geram trecho negativo: vale a primeira.
- **Nada muda sem aberturas:** o oráculo de cena congelado (`scene-model.test.js`) continua passando sem alteração, e há teste de que lista vazia = sem campo, no croqui e na cena.
- **Validação:** 8 testes novos (`scene-openings.test.js`), suíte e2e completa (269, incluindo paridade de projeção do 3D), navegador: croqui e 3D com três aberturas.

## 23. Wi-Fi com várias aberturas por parede (RF-08, C4)

- **Regra:** o raio do teste de enlace que atravessa uma parede por **qualquer** abertura (a porta do corredor ou uma extra, abaixo da altura dela) paga a perda de **porta**; fora dos vãos ou acima deles paga **parede**. Antes só a porta do corredor valia.
- **Como:** `linkBudget` junta `wall.door` e `wall.extra` (guardado pela cena, item 22). Sem extras o cálculo é o mesmo de antes (testes antigos intactos).
- **Limite honesto:** a abertura é tratada como porta (perda de porta), mesmo que seja um vão sem folha. Não há tipo de abertura (porta de madeira, vidro, vão livre); se vier, é cota nova por abertura.
- **Demo:** não foi criado demo novo (`demos/` segue intocado por regra do projeto); o e2e e os testes montam os casos.
- **Validação:** 6 testes novos (`wifi-openings.test.js`: pela extra, sem extra, acima da altura, entre aberturas, porta do corredor, ponta a ponta com a cena), suíte e2e completa passa.

## 24. Relatório final imprimível (RF-22, ciclo D)

- **Decisão:** o botão **Relatório** (menu do projeto) baixa `Rede-relatorio-AAAA-MM-DD.html`: um HTML autônomo, sem script nem recurso externo além de um botão "Imprimir ou salvar em PDF". Seções: estado das etapas, um bloco por ambiente (croqui, cotas com estado em texto, aberturas, observações), pavimento (corredores, posições, distâncias), inventário de APs e capacidade (com margem se informada).
- **Por quê HTML e não PDF gerado:** funciona offline, sem biblioteca; o navegador salva em PDF (A4, quebras de página tratadas em `@media print`).
- **Honestidade:** "Registrada" não é "validada"; alcance de Wi-Fi é dito estimativa teórica; valores de perfil de capacidade, estimativas iniciais. O ambiente de exemplo não entra.
- **Como:** `buildReport` em `src/report.js` (pura; reaproveita `fieldRows`, `openingRows`, `croqui`, `radiusFor`, `stepStatus`). Todo texto do usuário passa por `esc`.
- **Fora:** desenho do pavimento e do Wi-Fi em SVG (RF-23); fotos (RF-10).
- **Validação:** 12 testes em `tests/report.test.js` (escape, duplicados, exemplo, APs, capacidade, corredor, autonomia). Verificado no build com `Rede-Demo-Corredor.json`: baixa, abre e imprime sem erro de console.

## 25. PWA instalável e offline (RF-24, ciclo D)

- **Limite que molda tudo:** o Chrome Android não registra service worker nem instala PWA a partir de `file://`. O arquivo único continua abrindo offline por `file://`, como sempre; o **modo instalável só existe quando o app é servido por HTTPS** (ou localhost). Até haver um endereço HTTPS, o RF-24 fica **parcial**.
- **Decisão:** acréscimo, sem tocar o arquivo único. `public/manifest.webmanifest`, `public/sw.js` e ícones (SVG de origem e PNG 192, 512 e maskable) vão para `dist/` ao lado do `index.html`. `src/pwa.js` (`setupPwa`) liga o manifest e o ícone e registra o service worker **só** em https ou localhost; em `file://` não faz nada (os guardas do e2e proíbem erro de console e requisição fora de `file://`).
- **Estratégia do service worker:** rede primeiro com limite de 4 s, cache como reserva; assim o técnico recebe a versão nova quando há sinal e o app abre sem rede. Só GET da mesma origem. Não lê nem guarda dados do projeto (ficam no armazenamento local do navegador).
- **Validação:** 6 testes em `tests/pwa.test.js` (origem segura, `file://` inerte, registro que falha não derruba o app, manifest com ícones nos tamanhos declarados, pré-cache cobre o manifest, `index.html` sem `<link rel="manifest">` fixo). Verificado no build servido em localhost: o service worker assume a página, o pré-cache tem os 7 arquivos, recarregar **sem rede** abre o app, sem erro de console; `file://` sem manifest e sem erro.
- **Hospedagem:** `.github/workflows/pages.yml` publica o `dist/` no GitHub Pages a cada push na `main` (após `npm test` e build). Aprovado pelo dono do projeto; o repositório já é público e nada além do build é publicado. Ativação manual única: Settings → Pages → Source: **GitHub Actions**.
- **Pendente:** (1) ativar o Pages e conferir a URL publicada; (2) testar a instalação e o uso offline num Android real (etapa 07); (3) aviso na tela de "atualização disponível" fica fora: a versão nova entra na abertura seguinte com sinal.

## 26. Faixas de sinal em palavras (RF-18, ciclo E)

- **Decisão:** o sinal ganha rótulo junto do dBm: **Sem sinal** (abaixo do limiar do AP), **Fraco** (0 a 6 dB acima), **Bom** (6 a 12) e **Muito bom** (12 ou mais). Aparece na legenda e no resumo de alcance da cobertura, no resultado do enlace e no relatório.
- **Limite dito em voz alta:** as faixas são **relativas ao limiar que o técnico configurou no AP** (os anéis limiar, +6 e +12 dB), não uma classificação absoluta em dBm. O valor em dBm continua visível.
- **Como:** `signalLabel`/`ringLabel` em `src/signal.js` (pura; margem inválida devolve `null`, nunca um rótulo inventado). 4 testes.

## 27. Capacidade em linguagem simples (RF-17, ciclo E)

- **Decisão:** o grupo de capacidade pode ser ligado a um **ambiente** (`room`, opcional); como o AP já pertence ao ambiente, isso o liga ao AP. A tela e o relatório dizem "Ambiente X precisa de pelo menos 2 APs… Há 1 cadastrado: faltam 1" e "O link de N Mb/s comporta / não comporta a demanda de M Mb/s", cada frase com o estado também em texto.
- **Premissas são estimativas e editáveis** (`capacityPlan`: dispositivos por AP, Mb/s por AP, link contratado). Valores iniciais 25 dispositivos e 200 Mb/s por AP; link vazio = "Informe o link". Internet e intranet somam na conta por AP (passam pelo Wi-Fi). "Pelo menos" é um piso, não um projeto de rede; nenhum dado de fabricante.
- **Formato:** aditivo, **`version` segue 1**; arquivos antigos abrem iguais. `room` é validado (inteiro dentro dos ambientes); excluir um ambiente **mantém o grupo**, sem vínculo, e desloca os índices; importar remapeia o vínculo pelo resultado de `mergeRooms` (`mergeCapacity`) e a chave de duplicidade considera o ambiente. O ambiente de exemplo não é listado nem entra na conta.
- **Fora:** vários APs por ambiente (o modelo guarda um por ambiente, então "faltam N" é dito, não resolvido); vínculo de grupo a AP específico.
- **Validação:** `tests/capacity-plan.test.js` (piso de APs por dispositivos e por tráfego, link, margem inválida, exemplo, exclusão, importação, formato antigo) e verificação no navegador a 375 e 1440 px.

## 28. Exportar planta e inventário de APs (RF-23, ciclo E)

- **Decisão:** em **Pavimento**, "Exportar planta (SVG)" baixa a vista de cima como SVG autônomo (sem atributos de arrastar, com namespace e fonte própria). Em **Wi-Fi**, "Exportar inventário de APs (CSV)" baixa uma linha por AP: frequência, EIRP, perda, limiar, alcances por faixa, posição no ambiente e APs pedidos pela capacidade. CSV no padrão do checklist (BOM, `;`, vírgula decimal, proteção contra fórmula).
- **PDF:** não há gerador próprio; o relatório (item 24) imprime em PDF pelo navegador.
- **Fora:** a planta não desenha os APs (a vista de cima não os mostra hoje) e não entra no relatório; ficam como evolução.
- **Como:** `apInventoryCSV` e `standalonePlanSvg` em `src/inventory.js` (puras, 6 testes); `csvCell` extraída de `field.js` e reutilizada.

## 29. Aviso de unidade esquecida (caso real de campo)

- **Evidência nova:** um levantamento de três quartos foi digitado em **centímetros sem a unidade** (`414`, `340`, `190`). Como número sem unidade vale metro (item 7b), o app gravou 414 m, aceitou cada cota isoladamente e só recusou o arquivo na importação, com a mensagem enganosa "versão incompatível". As medidas estavam certas (diagonais conferem com Pitágoras em 1 cm); só a unidade estava errada.
- **Decisão:** a regra do item 7b **não muda** (nunca se adivinha a unidade). Acrescenta-se um **aviso**, não uma conversão: acima de um teto plausível por cota (parede 60 m, diagonal 85 m, porta 10 m, pé-direito e altura da abertura 15 m) a revisão diz "414 m é muito para parede A → B. Número sem unidade vale metros. Se foi em centímetros, escreva 414 cm." e o botão "Salvar mesmo assim" continua valendo.
- **Importação:** `explainInvalid` diz o motivo (JSON quebrado, versão, sem ambientes, medidas grandes demais) em vez de "versão incompatível".
- **Como:** `sizeWarning`, `PLAUSIBLE_MAX` e `explainInvalid` em `src/project.ts`; 5 testes novos. Arquivos já gravados não são alterados: o aviso só atua na digitação.
- **Fora:** campos do corredor e da posição de ambiente (largura, posição) ainda aceitam valores grandes dentro dos limites de importação; reavaliar se aparecer outro caso.

## 30. Diagonal calculada, posição da porta opcional e unidade das medidas

- **Origem:** o técnico mede em centímetros, não entendia "a diferença até a porta" e a diagonal é redundante num quarto retangular. Pedido do dono do projeto, valendo para o projeto todo.
- **Diagonal A→C:** calculada (Pitágoras) quando as paredes opostas diferem até 5 cm (`diagonalOf`, `RECTANGLE_TOLERANCE`); a medida digitada, se existir, vale mais. Com paredes opostas diferentes a diagonal **volta a ser exigida** (`diagonalNeeded`), porque sem ela a forma não fica definida. O passo é pulado sozinho; a prancheta e o croqui mostram "(calc.)". O arquivo exportado não traz `ac` quando ele foi calculado.
- **Distância do canto A até a porta (`offset`):** opcional. Sem ela a porta fica no **meio** da parede A–B e isso é dito ("no meio, presumida") (`doorOffset`). "Altura da abertura" passou a **"Altura da porta"**, continua obrigatória. Se a porta não está no meio, a pessoa deve informar a distância: a presunção não substitui a medida.
- **Contagens:** "n de N cotas" considera só as cotas obrigatórias e as já medidas (`counted`); estados novos **Calculada** e **Opcional**, sempre em texto. Um quarto completo e retangular é "7 de 7".
- **Unidade:** seletor Metros/Centímetros na barra do projeto e dentro da medição guiada, para todos os campos de comprimento (cotas, aberturas, distâncias, corredor, posição, altura do receptor). **Número sem unidade vale a unidade escolhida**; quem escreve "cm" ou "m" vale o que escreveu. Isso **substitui a regra "sem unidade é metro" do item 7b**, mantendo o princípio de não adivinhar: agora a pessoa escolhe. Padrão: Metros. A escolha fica neste aparelho (`localStorage`, lido com acesso protegido: armazenamento bloqueado não derruba o app) e **não entra no arquivo**, que segue em metros. O aviso de valor grande (item 29) continua e cita a unidade escolhida. A exibição continua em metros; só a digitação muda.
- **Bug relatado, não reproduzido:** "porta no canto pula para o meio". Medidos porta no canto A e no canto B no croqui, prancheta, vista frontal, 3D e Pavimento (2D e 3D, com arrastar e posição digitada): a porta fica onde foi medida. Hipótese de causa corrigida: "Deixar pendente" num passo já medido apagava a medida. Se voltar a acontecer, anotar a tela e os passos exatos.
- **Validação:** 264 testes unitários (21 novos em `tests/units.test.js`, `project.test.js`, `home.test.js`, `missing.test.js`); e2e completa 267 passam, as mesmas 10 falhas que já existiam neste ambiente, nenhuma nova; `e2e/unidade-diagonal-porta.spec.js` (centímetros, diagonal calculada, pular a porta, ambiente irregular).
- **Fora:** mensagens de abertura extra ainda dizem "em metros" mesmo em centímetros (`openings.js`).

## 31. Planta com Wi-Fi no relatório e vista 3D em HTML

- **Relatório:** nova seção "Planta com os pontos Wi-Fi": planta de cima com ambientes, portas, APs e a cobertura teórica (três anéis relativos ao limiar), tabela "sinal no ponto mais distante do AP" e vista 3D isométrica estática, por corredor. Ambientes sem posição ou medidas completas ficam de fora, e o texto diz quais.
- **Exportar vista 3D (HTML):** arquivo autônomo e offline (sem Three.js, sem rede): SVG com a mesma câmera ortográfica do app, girar por arrastar ou setas, aproximar, presets e camadas. Dados embutidos como JSON; `<` escapado para o texto do usuário nunca fechar o `<script>`.
- **Lógica pura** em `src/floor-export.js`; botão no Pavimento. A cobertura continua sendo alcance em espaço livre, sem paredes: é estimativa, não medição.

## Como proteger uma funcionalidade validada

1. Registrar aqui (o quê, por quê, como foi validada).
2. Se for lógica pura, um teste em `tests/` com valores numéricos específicos.
3. Se só dá para ver na tela, anotar o roteiro de verificação na entrada, para repeti-lo sem redescobrir.
