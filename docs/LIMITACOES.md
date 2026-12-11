# Limitações conhecidas (versão candidata 1.0.0-rc.2)

Este documento é o registro honesto do que a ferramenta **não** faz ou **não foi comprovada** que faça. Ela **não substitui um levantamento profissional de radiofrequência** (site survey com equipamento de medição).

## Modelo e desenho

- **Planta restrita ao modelo de corredores.** Cada ambiente é um quadrilátero com uma única porta, sempre na parede A–B, encostado em um corredor. Salas em L, vários acessos e janelas não cabem.
- **Sem Planta Geral integrada.** Cada corredor é desenhado a partir da própria origem; não existe vista com vários corredores ou pavimentos juntos, nem posição relativa entre eles. O corredor faz o papel de pavimento e de bloco.
- **Sem obstáculos arquitetônicos** (pilares, divisórias, mobiliário, elevadores) e **sem espessura ou material de parede**. As paredes do 3D não têm espessura; o espaço entre dois ambientes é um intervalo não caracterizado (pode ser parede, porta ou outro ambiente).
- **Sem divisória como objeto** nem agrupamento por setor.
- Não é um sistema CAD ou BIM.

## Estimativas de Wi-Fi

- A cobertura e o teste de sinal são **estimativas teóricas** (espaço livre mais perdas informadas por você). Não consideram obstáculos reais, reflexão, interferência, ocupação do canal, orientação da antena nem equipamentos concretos.
- As **ondas animadas** são ilustrativas: não representam propagação.
- Frequência, EIRP e perdas dependem da ficha técnica e de medições que o usuário informa; valores fictícios das demonstrações não servem para projeto.
- O cálculo de capacidade usa o cenário de pico simultâneo dos grupos cadastrados; não modela contenção de canal nem qualidade de serviço.

## Dados

- **Sem banco de dados centralizado, sem servidor, sem sincronização e sem múltiplos usuários.** Os dados ficam no armazenamento local do navegador, neste aparelho.
- Limpar os dados do navegador, trocar de navegador/aparelho ou usar navegação privativa pode esconder ou apagar o projeto. **O backup é a exportação do JSON.** Não há backup automático.
- Importar **acrescenta** ao projeto atual (sem duplicar o idêntico); não há tela de conflito para o mesmo ambiente editado em dois lugares.
- Não há desfazer. Excluir pede confirmação, mas é definitivo.
- Em alguns navegadores de celular, arquivos abertos por `file://` podem não manter o armazenamento entre sessões: **teste a reabertura no seu aparelho** (roteiro de campo) e exporte sempre.

## 3D

- **Contingência SVG:** quando o WebGL 2 não está disponível ou o contexto é perdido, a vista usa SVG com o mesmo conteúdo, porém **mais lento com muitos ambientes** (medido em software: fluidez cai com 100 ambientes) e com oclusão aproximada (algoritmo do pintor).
- Desempenho medido **apenas em renderização por software** (sem GPU física) e **não em celular real**. Não se extrapola esses números para aparelhos de campo.

## Compatibilidade

Comprovada em **Chrome/Chromium 158** (suíte completa), **Firefox 159** (automatizado, sem WebGL 2: só a contingência SVG foi exercitada; a vista 3D em WebGL no Firefox **não** foi testada) e **WebKit 27.2 do Playwright** (automatizado; **não é o Safari**; dois testes de gesto/teclado instáveis só nele). **Não testados:** Edge, Safari real (macOS e iOS), Chrome em Android e em Windows, teclado virtual real, toque físico e leitores de tela. Nenhuma compatibilidade é declarada além do que consta aqui; ver o relatório de homologação e o roteiro de campo.

## Outras

- Um único ambiente chamado exatamente "Ambiente 1", sem nenhuma medida, e **recarregado do armazenamento**, continua sendo tratado como o espaço reservado inicial e é substituído pela importação de um backup. Um ambiente com outro nome, com dados ou criado na sessão nunca é descartado.

- Sem PWA instalável nem modo mãos ocupadas; sem fotos por ambiente; sem relatório final em PDF.
- Sem catálogo de modelos de AP nem sugestão automática de posição ou de quantidade de APs.
