# Backlog de evolução do produto

Este arquivo reúne ideias **fora** do desenvolvimento da V1.0. Nada aqui está em andamento, estimado ou priorizado: **a ordem e o escopo serão decididos depois da homologação**. O roadmap de execução das etapas atuais está em [ROADMAP.md](ROADMAP.md).

## Modelo espacial

- **Pavimento / Bloco / Setor** com nome, posição e cota de piso; seletor de pavimento e vista do edifício com andares empilhados.
- **Planta Geral** integrada.
- **Integração de corredores** (posição relativa entre corredores).
- **Posicionamento livre** de ambientes, sem depender do corredor.
- **Obstáculos arquitetônicos** (pilares, divisórias, mobiliário) e **divisória** como objeto, com tipo e, só com medida real, espessura.
- Ambientes não quadrilaterais, várias portas por ambiente.

## Rede

- **Biblioteca de APs** (modelos com EIRP e bandas).
- **Planejamento de cabeamento** (pontos, racks, percursos).
- Sugestão de posição e de quantidade de APs; vínculo entre capacidade, setores e APs.

## Saídas

- **Relatórios profissionais** (PDF/HTML imprimível) e exportação da planta e do inventário.
- Fotos por ambiente e por cota; observação por cota.

## Plataforma

- **Backend** e **PostgreSQL**.
- **Múltiplos usuários**, **colaboração** e **sincronização offline**.
- PWA instalável, backup automático, modo mãos ocupadas.
