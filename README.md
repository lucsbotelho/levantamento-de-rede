# Levantamento de Rede

Protótipo desenvolvido para uso no meu local de trabalho para medir ambientes com trena, montar o pavimento e planejar a rede Wi-Fi. O HTML funciona localmente no navegador, sem servidor nem dependências externas.

## Uso

1. Online: https://lucsbotelho.github.io/levantamento-de-rede/ (no Chrome do Android, menu ⋮ → Instalar app). Ou abra o `index.html` gerado em `dist/` (veja **Desenvolvimento**) no Chrome ou Edge. É um arquivo único: funciona offline e pode ser copiado para o celular. Para **instalar** no Android (PWA), a pasta `dist/` inteira precisa ser servida por HTTPS; por `file://` o navegador não instala. A cada push, o GitHub também publica esse arquivo como artefato do CI, com o nome `Rede-Levantamento`.
2. Para testar com dados fictícios, use **Importar projeto** e selecione [Rede-Demo-Enlace.json](demos/Rede-Demo-Enlace.json). Importar o mesmo arquivo de novo não duplica ambientes nem ligações.
3. No **Início**, abra o **Checklist de campo** para revisar pendências e inconsistências por ambiente, ajustar a tolerância e exportar o CSV das cotas e do estado. A barra de etapas (Medir, Pavimento, Wi-Fi, Capacidade) mostra o que está concluído, pendente ou a revisar.
4. Use **Exportar JSON** para guardar o levantamento. Escolha **Metros** ou **Centímetros** no seletor de unidade: número sem unidade vale a unidade escolhida. A diagonal é calculada sozinha e a distância até a porta é opcional (sem ela, a porta é desenhada no meio da parede). Em **Pavimento** e **Wi-Fi** há exportação da planta (SVG) e do inventário de APs (CSV). Use **Relatório** para baixar um HTML imprimível (salve em PDF pelo navegador). Arquivos com dados operacionais devem ficar fora do repositório.
5. **Excluir** remove o ambiente ativo e as ligações dele, e cada ligação e AP tem seu próprio botão. **Novo projeto** limpa tudo no navegador, por isso exporte antes. **Abrir exemplo** mostra uma sala fictícia só na tela: ela não é salva nem exportada e some ao recarregar.

## Demonstrações

| Exemplo | O que mostra |
| --- | --- |
| [Capacidade](demos/Rede-Demo-Capacidade.html) | Demanda de internet e intranet por grupo, pico e reserva. |
| [Enlace](demos/Rede-Demo-Enlace.html) | Estimativa de sinal do posto ao quarto, com perdas por barreira. |
| [Corredor](demos/Rede-Demo-Corredor.json) | Projeto para **Importar projeto**: dois quartos lado a lado e um posto do lado oposto do corredor. |
| [Pavimento](demos/Rede-Demo-Pavimento-3D.html) | Maquete 3D com corredor, portas, APs e cobertura no piso. |
| [Ambientes](demos/Rede-Demo-Ambientes-3D.html) | Croquis e vistas individuais. |
| [Wi-Fi](demos/Rede-Demo-WiFi.html) | Posicionamento do AP e cobertura estimada por ambiente. |

As demos são cópias autônomas de etapas diferentes. Para trabalhar com a versão atual, abra o HTML da raiz. Para executar um HTML baixado do GitHub, abra a cópia local no navegador.

## Escopo do protótipo

- Levantamento guiado, planta cotada, vista frontal, maquete 3D e exportação do croqui em SVG.
- Montagem de dois ambientes e do trecho intermediário, cadastro de AP e mapa de calor por ambiente.
- Orçamento de enlace por ponto, com perdas ajustáveis por parede e porta.
- Estimativa de capacidade por grupo, com demanda de internet, intranet e margem de pico.

## Próximas etapas

1. Testar um setor com medidas reais e comparar o sinal previsto com leituras em campo.
2. Montar pavimentos com vários ambientes e aplicar perdas por obstáculos ao mapa contínuo.
3. Vincular grupos aos ambientes e APs e ampliar as exportações da planta e do inventário. O Packet Tracer entra na topologia lógica.
4. Validar o fluxo Android–Windows e preparar os instaladores.


## Mensagens de commit

Cada commit novo deve ter um título curto, seguido de duas seções no corpo.

```text
Título que identifica a mudança

O que foi feito
- Descreva a mudança entregue e a verificação realizada.

Próximo passo
- Registre a próxima ação concreta ou indique que não há pendência neste escopo.
```

## Desenvolvimento

A versão em desenvolvimento usa Vite. Com Node.js 22.18 ou mais recente:

```sh
npm install
npm test
npm run dev
```

### Testes de navegador (e2e)

`npm test` roda só a lógica (`node --test`). Os fluxos críticos na interface ficam em `e2e/` e usam Playwright (`@playwright/test`, versão fixa), sobre o `dist/index.html` aberto por `file://`, sem servidor e sem rede:

```sh
npm run test:e2e
```

O comando constrói o `dist/` antes. Roda em 1440 px e em 375 px e leva cerca de 20 s. Por padrão usa o Microsoft Edge já instalado (sem baixar nada); `PW_CHANNEL=chrome` usa o Chrome, e `PW_CHANNEL=` (vazio) usa o Chromium do cache do Playwright, que exige `npx playwright install chromium`. Os testes localizam elementos por papel e rótulo acessível, não por classe CSS, e falham com qualquer erro de script ou requisição externa.

**CI:** o workflow atual não roda o e2e, de propósito. Para incluir quando for decidido, acrescente depois de `npm run build` no `.github/workflows/ci.yml`: `PW_CHANNEL=chrome npx playwright test` (o Chrome já vem no `ubuntu-latest`, então não há download), de preferência num job separado com `continue-on-error: true` até estabilizar, e envie `test-results/` como artefato em caso de falha.

O núcleo de validação, geometria e leitura do projeto está em `src/project.ts`. A interface roda em `src/app.js` e consome esse núcleo. A lógica pura (Wi-Fi, pavimento, desenhos, CSV) fica em módulos próprios de `src/`, com testes em `tests/`. O registro das decisões está em [docs/DECISOES.md](docs/DECISOES.md) e os requisitos em [docs/REQUISITOS.md](docs/REQUISITOS.md). `npm run build` verifica os tipos e gera `dist/index.html`, um arquivo único com script e estilo embutidos, que abre direto no navegador sem servidor. Essa é a única fonte do HTML autônomo; não edite cópias à mão.

## Direitos autorais

© 2026 lucsbotelho. **Todos os direitos reservados.** O código está público apenas para consulta; não há licença para copiar, modificar ou distribuir sem autorização por escrito. Veja [LICENSE](LICENSE). Componentes de terceiros mantêm as próprias licenças ([THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md)).
