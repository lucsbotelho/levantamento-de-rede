# Levantamento de Rede

Protótipo em HTML/JS sem framework (Vite + arquivo único). Leia o [README](README.md) para uso e comandos. Decisões consolidadas ficam em [docs/DECISOES.md](docs/DECISOES.md) e não se reabrem sem evidência nova. Requisitos em [docs/REQUISITOS.md](docs/REQUISITOS.md); identidade visual em [docs/DESIGN.md](docs/DESIGN.md).

## Delegação

- Trabalho de interface (layout, CSS, acessibilidade, responsividade, revisão visual) vai para o agente `frontend-specialist` (Sonnet). O agente principal só orquestra, revisa o diff e valida.
- Lógica (`src/project.ts`, geometria, Wi-Fi, capacidade, formato do JSON) fica fora do agente de frontend.
- Um agente por vez em um mesmo arquivo. Nunca dois escrevendo em `index.html` ou `src/app.js` ao mesmo tempo.
- O agente está validado e autorizado para tarefas de interface ([decisão 7](docs/DECISOES.md)). Ajustes na definição dele só a partir de problemas reais observados e só valem depois do merge: o subagente lê a definição do checkout principal, não da worktree.

## Skills: carregue sob demanda

Instaladas localmente em `.claude/skills/` (não versionadas). Uma por tarefa, a mais específica:

- `impeccable`: direção e refinamento visual. Auditoria sob demanda (`/impeccable audit`); sem hooks por edição, e as demos ficam fora da auditoria.
- `web-design-guidelines`: auditoria de UI e acessibilidade.
- `ui-ux-pro-max`: consulta pontual de padrões, nunca carga integral.
- `webapp-testing`: verificação no navegador. Não usar `with_server.py`; sem instalação global do Playwright (detalhes no agente).

Disponibilidade e versões: [.worktreeinclude](.worktreeinclude) copia as quatro skills do checkout principal para novas worktrees; [.claude/skills-manifest.json](.claude/skills-manifest.json) fixa versão, origem e hash. Confira com `node .claude/skills-check.mjs`. Não reinstale se o resultado for `OK`; nada é instalado globalmente.
- `frontend-design` (plugin): só para tela nova sem referência. Em ajustes, não use.
- Fora do escopo: `design`, `brand`, `banner-design`, `slides`, `ui-styling`, `design-system`.

Em conflito entre skills, vale `docs/DESIGN.md`.

## Economia de contexto

- Use Grep e leitura por faixa de linhas. `index.html` e `src/app.js` são grandes; não os leia inteiros.
- Não releia arquivos já lidos na sessão, nem `docs/DECISOES.md` por inteiro.
- Pesquisa ampla ou verificação em navegador: delegue e traga só a conclusão.

## Prevenção de regressões

- Antes de concluir: `npm test` e `npm run build`.
- Mudança visual: verifique em 375 px e em desktop; foco por teclado visível; sem rolagem horizontal.
- Preservar: HTML autônomo e offline, sem fontes ou scripts externos, `demos/` intocado, formato do JSON (`version: 1`).
- Dados reais de rede nunca entram no repositório (`dados-reais/`, `Rede-projeto*.json`).
- Commits seguem o padrão do README (título, "O que foi feito", "Próximo passo"). Nada de `git add .`: adicione arquivos por nome.
