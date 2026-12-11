# Etapa 07: relatório da homologação automatizada

Versão candidata **1.0.0-rc.2** (artefato e SHA-256 em [`candidato/`](candidato/LEIA-ME.md)). **A homologação não está concluída:** faltam os testes físicos obrigatórios (seção 9). Nada aqui declara a V1.0 lançada.

Ambiente da automação: Chrome for Testing 158 (headless, Linux), Xeon 2,3 GHz, 4 vCPU, **sem GPU física**. Tudo que for dito "aprovado" vale **para esse ambiente**.

## 1. Resultado em números (G.1)

| Verificação | Resultado |
|---|---|
| `npm test` (unidade) | 136 de 136 |
| TypeScript (`tsc --noEmit`) | sem erros |
| `npm run build` | ok; HTML de 755,4 kB (gzip 200 kB); build determinístico (mesmo SHA-256 em duas execuções) |
| Playwright completo, Chrome for Testing 158 (desktop-1440 + mobile-375) | **340 passaram, 0 falharam**, 176 ignorados (specs que definem o próprio viewport rodam em um projeto só) |
| Playwright em **Firefox 159** (automatizado, headless, sem GPU) | **305 passaram, 0 falharam**, 171 ignorados; 29 testes que exigem WebGL 2 foram **excluídos por ambiente** (ver seção 5) |
| Playwright em **WebKit 27.2 do Playwright** (automatizado; **não é o Safari**) | **337 passaram**, 3 falharam na primeira execução; após ajustes de teste, 2 se mostraram instáveis só no WebKit (seção 5) |
| Matriz versionada (`e2e/matriz-viewports.spec.js`) | **60 de 60**: 3 estados × 5 viewports × 4 ferramentas; sem erro de console, sem requisição externa, sem rolagem horizontal, sem alvo de toque < 44 px (≤ 768 px) |
| Offline | passou: contexto sem rede abre, importa, desenha o 3D e exporta; o pacote não referencia endereços externos |
| Persistência, importação e exportação | passou (seção 4) |

A matriz deixou de depender de script temporário: está no repositório e roda em `npm run test:e2e`. Testes anteriores não foram enfraquecidos. Quatro foram **atualizados** porque codificavam o defeito D2 abaixo (contagens com o ambiente em branco): `fluxos.spec.js` (3 expectativas), e a abertura do diálogo no `ds-global.spec.js` (projeto sem ambiente pendente abre a janela pela edição de uma cota). Nenhuma verificação foi removida; foi acrescentado um teste de cotas ausentes que preserva a checagem de pendências.

## 2. Defeitos encontrados e correções

| # | Defeito | Gravidade | Correção | Teste de regressão |
|---|---|---|---|---|
| D1 | O laço de animação das ondas seguia ativo com a camada de pisos desligada (a cobertura é pintada nos pisos) | Média | `animated()` exige pisos visíveis, APs e cobertura | `vista-3d.spec.js`: pisos, cobertura, aba oculta, retomada |
| D2 | **Ambiente fantasma:** importar em projeto novo adicionava um "Ambiente 1" vazio; ele ia para o arquivo exportado e distorcia a contagem de ambientes e de cotas pendentes ("36 de 37 ambientes" com 36 reais) | **Alta (integridade)** | Projeto recém-criado e vazio é substituído pelo importado; falha no meio restaura o ambiente | `integridade.spec.js` (equivalência semântica do ciclo) |
| D3 | **Perda silenciosa:** dados salvos ilegíveis (corrompidos ou de outra versão) eram ignorados e **sobrescritos** na primeira edição, sem aviso | **Alta (integridade)** | Cópia guardada em `rede-levantamento-v1-ilegivel`, aviso persistente e projeto utilizável | `integridade.spec.js` |
| D4 | **Aviso de cópia inverídico:** a gravação da cópia dos dados ilegíveis tinha `catch` vazio, mas o aviso afirmava "uma cópia foi guardada" mesmo quando ela falhava; uma segunda corrupção sobrescrevia a cópia anterior | **Alta (integridade)** | A cópia é gravada em chave livre (`-ilegivel`, `-ilegivel-2`...) e **conferida lendo de volta**; nunca sobrescreve uma cópia diferente. O aviso só afirma a cópia quando ela existe. Se não foi possível guardá-la, o aviso diz isso e o **salvamento automático fica pausado** (o original permanece no armazenamento) até Novo projeto ou a importação de um backup; exportar JSON continua funcionando | `integridade.spec.js`: cópia não gravada (aviso honesto, original intacto, exportação, liberação por backup); cópia confirmada e segunda corrupção |
| D5 | **Ambiente cadastrado confundido com o espaço reservado:** `isBlankProject()` não olhava o nome, então um ambiente deliberadamente cadastrado ou renomeado, ainda sem medidas, era descartado pela importação seguinte | **Alta (integridade)** | O espaço reservado passa a ser rastreado (só o ambiente criado pelo próprio aplicativo) e exige o nome "Ambiente 1" sem dados; renomear, editar ou criar o ambiente o retira dessa condição. Resíduo: um único ambiente chamado exatamente "Ambiente 1", vazio, e **recarregado do armazenamento** continua tratado como espaço reservado (documentado em `LIMITACOES.md`) | `integridade.spec.js`: ambiente renomeado antes e depois de recarregar não é descartado; espaço reservado intocado continua sendo substituído |

Defeitos de contraste ou foco nos controles da Etapa 06: **nenhum encontrado**; as medições estão em `contraste-3d.spec.js`. Os controles deslizantes têm foco pelo polegar (padrão do DS); verificado por captura: [`img/foco-slider.png`](img/foco-slider.png).

## 3. Bloco A: pendências técnicas

**A.1 Ondas:** resolvido (D1). Condições testadas: pisos desligados, cobertura desligada, sem APs, vista fora da janela (já coberto), aba oculta, movimento reduzido (já coberto), reativação de cada uma.

**A.2 Contraste e acessibilidade (medido, WCAG 2.x):** texto de presets, vistas, Enquadrar/Expandir, rótulos de camadas e modos, dica, propriedades da vista ampliada, rótulo selecionado, legenda e controle de ondas do Wi-Fi e rodapé: todos ≥ 4,5:1. Contorno de foco ≥ 2 px e ≥ 3:1 em presets, Enquadrar, Expandir, camadas, modos, ondas, a própria vista e os rótulos. Seleção não depende só de cor (sublinhado e `aria-pressed`).

**A.3 Triagem das pendências do ROADMAP**

| Pendência | Classe | Situação |
|---|---|---|
| Ambiente fantasma / perda silenciosa de dados salvos | **Bloqueante** (integridade) | Corrigido (D2, D3) |
| Teclado virtual real: "−" nos dBm e ± da posição da porta | **Alta prioridade** | Depende de aparelho: roteiro A4 |
| Persistência de `localStorage` em HTML aberto por `file://` no celular | **Alta prioridade** | Depende de aparelho: roteiro A15; mitigação documentada (exportar) |
| Compatibilidade além do Chromium (Edge, Safari, Android, Windows) | **Alta prioridade** | Firefox e WebKit automatizados na seção 5; o restante depende de homologação física |
| Desempenho em GPU física e em celular | **Alta prioridade** | Depende de aparelho: `medicao/PROCEDIMENTO.md` |
| Parada de Tab em `body` ao sair do diálogo guiado | Melhoria futura | **Hipótese refutada:** o foco volta a "Iniciar medições" |
| Cabeçalho truncado em 375 px na medição guiada | Melhoria futura | **Não reproduzido:** sem estouro medido |
| Itens da lista lateral de cotas do diálogo não focáveis | Melhoria futura | Lista informativa; as cotas são editáveis pelo Checklist e pelo painel da etapa |
| Link "Ir para o conteúdo" leva ao `main` inteiro | Melhoria futura | Funciona; refinamento de foco |
| Status global some visualmente em 8 s | Melhoria futura | O texto permanece na região de leitura; avisos e erros ficam até a próxima mensagem |
| Coluna esquerda do Pavimento rola no desktop com muitos ambientes | Melhoria futura | Comportamento de lista; sem perda |
| Pavimento/Bloco, Divisória, Planta Geral, obstáculos | Melhoria futura | `docs/BACKLOG.md` |

## 4. Blocos B e C: o que foi exercitado

Cobertura por teste (novos e anteriores reaproveitados):

| Item | Teste |
|---|---|
| B.1 formatos de entrada, pausa e retomada, medidas incompatíveis, "salvar mesmo assim", checklist, tolerância | `homologacao-fluxo.spec.js` (do zero), `medicao-guiada.spec.js`, `medicao.spec.js`, `fluxos.spec.js`, `tests/steps.test.js`, `tests/room-done.test.js` |
| B.2 corredor, coordenada negativa, arraste/encaixe, sobreposição, intervalos, distâncias, ligações, seleção | `homologacao-fluxo.spec.js`, `corredor.spec.js`, `porta-posicao.spec.js`, `cotas-entre-ambientes.spec.js`, `pavimento.spec.js`, `tests/coordinate.test.js` |
| B.3 3D: Three, SVG, perda de contexto, câmera, presets, seleção, expandido, camadas, cotas, ondas | `vista-3d.spec.js`, `contraste-3d.spec.js`, `tests/scene-*.test.js` |
| B.4 AP (cadastro, nome, frequência, EIRP, sinal, perdas, teclado, remoção), enlace no ambiente e no corredor, estimativa rotulada | `homologacao-fluxo.spec.js`, `wifi-ap.spec.js`, `vista-3d.spec.js` (regressões) |
| B.5 capacidade e **conferência manual** | `homologacao-fluxo.spec.js` |
| C.1 persistência | `integridade.spec.js`, `medicao-guiada.spec.js` (retomada após recarregar) |
| C.2 portabilidade (equivalência semântica, sessão limpa, reexportação) | `integridade.spec.js` |
| C.3 recuperação (6 tipos de arquivo inválido, duplicada, armazenamento ilegível, falha ao gravar, armazenamento indisponível, exclusão acidental) | `integridade.spec.js` |
| C.4 histórico (todos os `demos/*.json` e `docs/demos/*.json`, JSON `version: 1`) | `integridade.spec.js` |

**Conferência manual de capacidade** (cenário do teste): grupos 18 × 60 % (1,5 / 3 Mb/s), 44 × 90 % (0 / 0,25), 25 × 50 % (0,8 / 0,4). Ativos: ⌈10,8⌉ = 11, ⌈39,6⌉ = 40, ⌈12,5⌉ = 13, total 64 de 87. Internet: 11 × 1,5 + 0 + 13 × 0,8 = 26,9 Mb/s; intranet: 33 + 10 + 5,2 = 48,2 Mb/s; reserva 30 % = 8,07; **total 34,97 Mb/s**. O aplicativo mostra os mesmos valores e ordena os grupos por demanda de internet (16,5 > 10,4 > 0).

**Mecanismos de recuperação disponíveis:** (1) o JSON exportado é a cópia de segurança; (2) arquivo inválido é recusado sem alterar o projeto; (3) falha ao gravar mostra aviso e o projeto segue exportável; (4) dados salvos ilegíveis são guardados à parte (chave `rede-levantamento-v1-ilegivel`, recuperável pelas ferramentas do navegador) e o app avisa; (5) importar não duplica o que já existe. **Não existem** desfazer, backup automático nem histórico de versões.

Lacunas conhecidas desta frente: a seleção do arquivo ilegível guardado à parte só é recuperável manualmente (DevTools); e importar acrescenta, não substitui, quando o projeto atual já tem dados (documentado no manual).

## 5. Bloco D: compatibilidade e desempenho

| Navegador | Situação |
|---|---|
| Chrome for Testing 158 (Linux, headless) | **Testado** (toda a suíte) |
| Chromium incluído no Playwright | Mesmo motor; não é navegador distinto |
| Edge | **Não testado** (não instalado) |
| Firefox 159 (Playwright, automatizado, Linux, headless, sem GPU) | **Testado**: 305 passaram. **Sem WebGL 2 neste ambiente:** o aplicativo caiu sozinho na contingência SVG (comportamento projetado), e os 29 testes que afirmam o renderizador WebGL/Three.js foram excluídos. **A vista 3D em WebGL no Firefox não foi exercitada** |
| WebKit 27.2 do Playwright (automatizado, Linux) | **Testado, mas é um motor automatizado e não o Safari.** WebGL 2 disponível: 337 passaram. Dois testes de gesto/teclado ficaram **instáveis só no WebKit** (abaixo) |
| Safari (macOS/iOS), Chrome Android, Chrome/Edge Windows | **Depende de homologação física** |

Nenhuma compatibilidade é declarada além do que foi efetivamente testado: Chromium 158 e Firefox 159 (com a ressalva do WebGL) e WebKit do Playwright automatizados. **Resultado em WebKit automatizado não vale como resultado em Safari.**

**Diferenças de motor encontradas (nenhum defeito do aplicativo; todas absorvidas nos testes, sem enfraquecê-los):**

- WebKit registra como `console.error` a chave `interactive-widget` do `<meta viewport>`, que ele ignora. O aviso é do motor; o filtro é exato, só para essa mensagem (`e2e/helpers.js` e teste offline).
- Firefox inclui o traço de 1 px na caixa de um retângulo SVG (barra de escala: 83,1 px contra 82,1 px): tolerância de 1,5 px no teste de escala.
- Firefox não informa a caixa de elementos fora da janela (`boundingBox` zerada): o teste de alvos de toque rola até o elemento antes de medir.
- Teste de vista ampliada media a altura antes de ela assentar no Firefox: passou a esperar a altura.

**Instabilidade observada só no WebKit automatizado (não resolvida; não concluída como defeito):**

- `corredor.spec.js` "girar o modelo (arrastar...)" no viewport 375: 4 falhas em 10 repetições no WebKit contra 0 em 10 no Chrome. Com instrumentação de eventos (que altera o tempo) não reproduziu. A sequência de eventos de ponteiro observada é a esperada. Fica como **item da homologação física** (arrastar a vista 3D com o dedo no iPhone e no Safari do Mac).
- `wifi-ap.spec.js` "setas posicionam o AP" no 375: falhou uma vez na execução paralela completa e passou em duas execuções isoladas; carga da máquina provável, não comprovada.

Os dois testes passam sempre no Chrome. A execução do WebKit não substitui o roteiro de campo.

**Desempenho:** benchmarks da Etapa 06 reaproveitados (`docs/etapa-06/DESEMPENHO.md`). As correções desta etapa só **retiram** trabalho (menos laços de animação, nenhuma carga nova no desenho); não houve motivo para repetir as medições. Continuam sendo valores de CPU em renderização por software. O procedimento para GPU física, Windows e Android com 10, 30 e 100 ambientes está em [`medicao/PROCEDIMENTO.md`](medicao/PROCEDIMENTO.md), com projetos de teste versionados (`Rede-Teste-10|30|100.json`).

## 6. Blocos E e F: entregues

- Roteiro de campo (Android, Windows, piloto): [`ROTEIRO-CAMPO.md`](ROTEIRO-CAMPO.md); registro de resultados em branco: [`RESULTADOS-CAMPO.md`](RESULTADOS-CAMPO.md). **Nenhum resultado físico foi executado nem inventado.**
- Manual: [`../MANUAL.md`](../MANUAL.md). Limitações: [`../LIMITACOES.md`](../LIMITACOES.md). Backlog futuro: [`../BACKLOG.md`](../BACKLOG.md); o ROADMAP ficou só com as etapas.
- Versão candidata: [`candidato/`](candidato/LEIA-ME.md) (HTML autônomo, offline, licença do Three.js incluída, versão no rodapé, SHA-256). Sem tag e sem release.

## 7. Classificação dos requisitos (G.2)

Critério: **Aprovado** = há teste automatizado verde no Chromium 158. **Dependente de homologação física** = a parte que resta só se prova em aparelho. **Não testado** = não implementado na V1.0 ou sem evidência. **Reprovado** = nenhum.

| Requisito | Classe | Evidência / nota |
|---|---|---|
| RF-01 Início com ação principal; RF-02 navegação por etapas; RF-03 próximo ambiente | Aprovado | `fluxos`, `shell`, `homologacao-fluxo` |
| RF-04 excluir ambiente, ligação, AP, com confirmação | Aprovado | `integridade` (exclusão), `wifi-ap`; **desfazer não existe**: Não testado/não implementado |
| RF-05 exemplo fora do projeto | Aprovado | `tests/home.test.js`, `tests/steps.test.js` |
| RF-06 medida como o usuário fala | Aprovado | `homologacao-fluxo`, `tests/steps.test.js`; teclado virtual real: Dependente de homologação física |
| RF-07 salvar para revisar | Aprovado | `medicao-guiada`, `fluxos` |
| RF-11 corredor; RF-12 ligações e pavimento; RF-12a arrastar | Aprovado | `corredor`, `pavimento`, `fluxos`, `homologacao-fluxo`; toque real: Dependente de homologação física |
| RF-13 botão até o campo faltante | Aprovado | `medicao-guiada`, `tests/missing.test.js` |
| RF-19 importar sem duplicar; RF-20 novo projeto | Aprovado | `integridade` |
| RNF-01 um HTML autônomo; offline | Aprovado | `integridade` (offline, sem URLs externas); Android: Dependente de homologação física |
| RNF-05 CI | Aprovado | GitHub Actions (`test`) |
| RNF-06 formato JSON | Aprovado (v1 preservado; `layout` e `corredor` migram) | `integridade` (demos históricos) |
| Persistência local e recuperação | Aprovado no Chromium | `integridade`; comportamento de `file://` em celular: Dependente de homologação física |
| 3D (Three.js, SVG, perda de contexto, câmera, seleção, camadas, cotas, ondas) | Aprovado no Chromium | `vista-3d`, `contraste-3d` |
| Desempenho em GPU física e celular | Dependente de homologação física | medido só em software |
| Acessibilidade: contraste/foco medido; leitor de tela | Aprovado (contraste/foco); leitor de tela: Dependente de homologação física | `contraste-3d`, `ds-global` |
| Compatibilidade Firefox e WebKit (automatizados) | Testado, com ressalvas (WebGL no Firefox não exercitado; instabilidade em gesto no WebKit) | seção 5 |
| Compatibilidade Edge, Safari, Android, Windows | Não testado / Dependente de homologação física | seção 5 |
| RF-08 várias portas, RF-09 não quadrilaterais (L), RF-10 fotos, RF-14 catálogo de APs, RF-15 sugerir AP, RF-16 perfis de capacidade, RF-17, RF-18, RF-21 auto-backup, RF-22 relatório PDF, RF-23, RF-24 PWA, RF-25, RF-26, RNF-03 (parcial), RNF-04 a 09 | Não testado | não implementados (ou parciais) na V1.0; ver `docs/LIMITACOES.md` e `docs/BACKLOG.md` |

## 8. Limitações

Resumo; texto completo em [`../LIMITACOES.md`](../LIMITACOES.md): modelo de corredores sem Planta Geral nem obstáculos; estimativas de Wi-Fi teóricas, não substituem site survey; dados só no navegador; contingência SVG mais lenta; desempenho e compatibilidade fora do Chromium não comprovados.

## 9. Critérios restantes para liberar a V1.0

1. Roteiro de campo Android (A1 a A17) e Windows (W1 a W10) executados e registrados, sem item bloqueante em aberto.
2. Piloto de um setor real (E.3) concluído, com a comparação estimativa × medição registrada e o veredito do usuário sobre a utilidade.
3. Desempenho medido em GPU física, Windows e Android (10, 30, 100 ambientes), aceito pelo usuário.
4. Decisão do usuário sobre os navegadores que a V1.0 declarará compatíveis (Edge, Firefox, Safari), com teste correspondente ou ressalva escrita.
5. Aprovação final do PR; só então tag e release (**nada disso foi feito**).
