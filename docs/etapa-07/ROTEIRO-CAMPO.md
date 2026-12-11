# Roteiro de homologação em campo

Para quem executa: um técnico, **sem precisar do código-fonte**. Cada item tem **como fazer** e **o que deve acontecer**. Marque **Passou**, **Falhou** ou **Não testado** e anote o que viu (modelo do aparelho, navegador e versão, foto da tela se falhar). Não invente resultado: se não deu para testar, marque "Não testado" e diga por quê.

**Material:** o arquivo `Levantamento-de-Rede-v1.0.0-rc.2.html` (a versão aparece no rodapé do aplicativo), o arquivo `Rede-Demo-Hospital-Completo.json` (projeto fictício), uma trena e um celular Android. O resultado vai na tabela do fim (`docs/etapa-07/RESULTADOS-CAMPO.md`, modelo no fim deste arquivo).

**Regra de ouro:** exporte o JSON antes de sair de cada etapa. Nenhum dado real de paciente.

## E.1 Android (celular)

Aparelho: ______ Android ____ Navegador/versão: ______ Tela: ______

| # | Teste | Como fazer | Esperado | Resultado |
|---|---|---|---|---|
| A1 | Abrir offline | Ative o modo avião. Abra o arquivo HTML pelo gerenciador de arquivos (escolha o navegador). | O aplicativo abre, mostra o Início e o rodapé com a versão, sem erro. | |
| A2 | Uma mão | Segure o celular com uma mão e use só o polegar para navegar entre Medir, Pavimento, Wi-Fi e Capacidade e para medir. | Todos os botões principais são alcançáveis e não é preciso dar zoom. | |
| A3 | Teclado decimal | Toque em um campo de medida. | O teclado numérico aparece com vírgula ou ponto. | |
| A4 | Sinal negativo | Na área Wi-Fi, no campo **Sinal mínimo (dBm)**, digite `-67`. No Pavimento, digite `-0,6` na posição da porta (ou use o botão **±**). | O sinal de menos pode ser digitado e é aceito. Se o teclado não tem o "−", anote qual teclado. | |
| A5 | Rolagem | Role cada uma das 4 áreas. | Nada fica cortado; não há rolagem para os lados. | |
| A6 | Medição guiada | Digite o nome "Sala Teste", **Iniciar medições** e meça um ambiente de verdade com a trena, usando `420 cm` em uma cota e `4,2` em outra. | Cada cota é lida certo ("Lido como…"), as 9 cotas fecham e o ambiente fica completo. | |
| A7 | Medida incompatível | Digite uma diagonal absurda (por exemplo `1`). | Aparece explicação em linguagem simples e **Salvar mesmo assim**; a cota fica "Revisar". | |
| A8 | Pausa e retomada | No meio da medição toque **Pausar**, feche o navegador, abra de novo o arquivo. | Em **Retomar medição**, continua na cota onde parou, com as anteriores salvas. | |
| A9 | Toque | Toque em botões, abas e nos nomes dos ambientes no 3D. | Cada toque acerta o alvo certo, sem toques "no vazio". | |
| A10 | Pinça | No Pavimento (3D), faça pinça e depois arraste com dois dedos. | Aproxima e afasta; dois dedos deslocam. A página não "pula". | |
| A11 | Rotação 3D | Arraste com um dedo sobre o 3D (repita várias vezes: no WebKit automatizado o arraste falhou de forma intermitente). | O desenho gira. Os botões **Isométrica / Superior / Frontal / Lateral** e **Enquadrar** funcionam. | |
| A12 | Vista ampliada | Toque **Expandir**, depois feche (botão ou tecla de voltar). | Ocupa a tela, mostra as propriedades do ambiente e fecha. | |
| A13 | Posicionar AP | Em Wi-Fi, toque no mapa para posicionar o AP, preencha nome, EIRP e frequência e **Salvar AP**. | O AP aparece no ponto tocado e continua após reabrir. | |
| A14 | Exportar | **Exportar JSON** (no menu Projeto, se a tela for estreita). | O arquivo é baixado/compartilhado. Anote onde foi salvo. | |
| A15 | Reabertura | Feche o navegador por completo, abra de novo o HTML. | O projeto continua lá (ambientes, AP, corredor). **Se aparecer vazio, anote: é a limitação de armazenamento do navegador**; importe o JSON exportado para recuperar. | |
| A16 | Importar | Em **Novo projeto**, confirme, e importe o JSON exportado em A14. | Volta tudo, sem ambiente em branco sobrando. | |
| A17 | 3D acelerado | No Pavimento, veja se o 3D aparece e se há aviso amarelo ("vista simplificada"). | Sem aviso = WebGL 2 ativo. Com aviso, o 3D é a versão simplificada: anote. | |

## E.2 Windows (computador)

Computador: ______ Windows ____ Navegador/versão: ______ GPU: ______

| # | Teste | Como fazer | Esperado | Resultado |
|---|---|---|---|---|
| W1 | Importar o arquivo do celular | Copie o JSON do celular, abra o HTML, **Importar projeto**. | Mensagem "N ambiente(s) … importado(s)"; N igual ao do celular. | |
| W2 | Integridade | Compare, ambiente a ambiente, as medidas, o AP, o corredor e a capacidade com o celular. | Tudo igual. | |
| W3 | Planta 2D | Pavimento: troque o corredor, arraste um ambiente, ligue **Cotas entre ambientes**. | O desenho acompanha os dados; sem avisos inesperados. | |
| W4 | 3D | Gire, aproxime, desloque (Shift + arrastar), use as vistas, selecione um ambiente pelo nome e ampliar (**Expandir**, **Esc**). | Tudo responde; a seleção aparece na planta 2D e no painel. | |
| W5 | Cobertura Wi-Fi | Em Wi-Fi, confira o mapa; no Pavimento ligue/desligue as camadas e as **Ondas ilustrativas**. | A cobertura aparece rotulada como estimativa; as ondas ligam e desligam. | |
| W6 | Teste de sinal | Pavimento > **Teste de sinal Wi-Fi**: marque um ponto dentro de um ambiente e outro no corredor. | Os dois calculam (dBm estimado e a conta explicada). | |
| W7 | Capacidade | Cadastre 3 grupos e uma margem; confira com a calculadora (veja o manual). | Os números batem. | |
| W8 | Exportações | **Exportar JSON**, **Exportar croqui SVG** e **Exportar checklist em CSV**. | Os três arquivos abrem (JSON em editor de texto, SVG no navegador, CSV na planilha). | |
| W9 | Offline | Desligue a rede e repita a abertura do HTML e uma importação. | Funciona igual, sem mensagens de rede. | |
| W10 | Desempenho | Siga `docs/etapa-07/medicao/PROCEDIMENTO.md` (10, 30 e 100 ambientes). | Anote os números pedidos. | |

## E.3 Levantamento piloto (setor real, sem dados de pacientes)

Objetivo: levantar um **pequeno setor hospitalar real** (por exemplo, um posto de enfermagem com 4 a 6 ambientes e 1 corredor) e verificar se o resultado é útil. **Não registre nomes de pacientes nem informações assistenciais.** Use nomes de ambientes como "Quarto 01", "Posto de enfermagem", "Sala de medicação".

1. **Antes de sair:** instale o HTML no celular, abra uma vez, teste a reabertura e exporte um JSON vazio de teste. Leve trena e uma folha para anotar discrepâncias.
2. **Ambientes:** para cada sala, meça as 9 cotas (paredes, diagonal, porta, forro, abertura). Use **Salvar mesmo assim** se a medida do campo não fechar (e anote por quê). **Exporte o JSON ao terminar cada ambiente.**
3. **Corredor:** meça a largura e a altura e a posição de cada porta desde o início do corredor (anote o ponto zero escolhido). Monte o corredor em **Pavimento** e compare o desenho com o que você vê no local.
4. **APs existentes (se houver):** posicione e cadastre (nome/modelo, frequência e EIRP da ficha técnica, sinal mínimo usado pelo setor). Marque um ponto de teste em um ambiente e no corredor e **compare a estimativa com uma medição real** de sinal feita com seu equipamento ou app (anote os dois números; a ferramenta é estimativa, esperam-se diferenças).
5. **Capacidade:** cadastre os grupos de dispositivos do setor (quantidades e uso de pico informados pela equipe do setor).
6. **Fechamento:** exporte o JSON; importe-o no computador; compare.

Perguntas a responder no fim: (a) o desenho representa o setor? O que ficou fora? (b) quanto tempo levou por ambiente? (c) algum passo travou o campo? (d) a estimativa de Wi-Fi ficou próxima da medição? (e) em algum momento o aplicativo perdeu ou escondeu dados? (f) o que você precisou anotar fora do aplicativo?

## Modelo de registro de resultados (copie para `docs/etapa-07/RESULTADOS-CAMPO.md`)

```
Data:            Responsável:
Aparelho/SO:     Navegador/versão:       Versão do app (rodapé):
Item   Resultado (Passou/Falhou/Não testado)   Observações / evidência
A1 ...
```
