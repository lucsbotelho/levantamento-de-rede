# Etapa 07: plano da homologação

Estado: **superado** pela execução descrita em [HOMOLOGACAO.md](HOMOLOGACAO.md). Mantido como registro do plano inicial. A homologação confirma que o que foi construído nas etapas 01 a 06 funciona fora do ambiente de desenvolvimento (outros navegadores, aparelhos reais, uso real), sem acrescentar funcionalidade.

## Fora do escopo (decidido com o usuário)

Os itens abaixo ficam para **depois** da homologação, em planejamento próprio, porque reabrem o modelo de dados (`docs/DECISOES.md`):

- Nível **Pavimento/Bloco** acima do corredor, com nome, posição e cota de piso; seletor de pavimento e vista do edifício com andares empilhados.
- Elemento **Divisória** entre ambientes (parede, vidro, porta), sem inventar espessura.
- Eventual agrupamento por **Setor**.

Hoje cada corredor faz o papel de pavimento e de bloco, e o espaço entre duas salas é só um intervalo não caracterizado. Isso é uma limitação conhecida, a registrar na homologação, não um defeito a corrigir nela.

## O que dá para validar aqui e o que exige o aparelho do usuário

| Item | Onde | Como |
|---|---|---|
| Matriz 3 projetos × 5 viewports × 4 áreas | contêiner | script já usado (0 erros nas 60 combinações) |
| Ondas suspensas com a camada de pisos desligada | contêiner | teste e2e; corrigir se o laço seguir ativo |
| Chrome pt-BR, foco por teclado, contraste dos controles do 3D e do rodapé Wi-Fi | contêiner | auditoria automática e medição de contraste |
| Firefox e WebKit (WebGL 2 e contingência SVG) | contêiner, se os navegadores do Playwright estiverem disponíveis | senão, roteiro para o usuário |
| Desempenho em GPU física | **aparelho do usuário** | página de medição fornecida, resultados colados em `docs/etapa-07/` |
| Celular real: toque, pinça, teclado virtual (inclusive "−" nos dBm e o ± da porta) | **aparelho do usuário** | roteiro curto com resultado por item |
| Leitor de tela (NVDA, VoiceOver ou TalkBack) | **aparelho do usuário** | roteiro por área |
| Safari em macOS ou iOS | **aparelho do usuário** | roteiro |

## Fases

1. **7A, plano** (este documento). Aprovação do usuário.
2. **7B, validação automatizada:** itens do contêiner acima; correções pequenas e pontuais com teste de regressão; pendências já registradas (parada de Tab ao sair do diálogo guiado, itens da lista lateral não focáveis, link de pular conteúdo, status global que some em 8 s).
3. **7C, roteiros de campo:** checklists e a página de medição de desempenho para o usuário executar nos aparelhos; resultados registrados por item (passou, falhou, não testado).
4. **7D, relatório final:** o que passou, o que falhou, o que não foi testado e por quê; ROADMAP atualizado; PR da Etapa 07. Sem mesclar sem aprovação.

## Regras

Sem funcionalidade nova, sem redesenho, sem mudar fórmulas, JSON (`version: 1`), Design System nem `demos/`. A branch `feat/importar-datasheet-ap` é preservada. Dados reais nunca entram no repositório. Resultado não verificado é relatado como "não testado", nunca como aprovado.
