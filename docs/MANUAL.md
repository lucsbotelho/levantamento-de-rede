# Manual de utilização: Levantamento de Rede

Versão candidata 1.0.0-rc.2. Este manual explica o uso em campo e no escritório, sem precisar do código-fonte. Leia antes a seção **"Onde ficam seus dados"**: é a que evita perder trabalho.

## Onde ficam seus dados (leia primeiro)

- O aplicativo é **um único arquivo HTML** que funciona **sem internet**. Basta abri-lo no navegador.
- Os dados ficam **só neste navegador, neste aparelho** (armazenamento local). **Não há servidor, banco de dados nem sincronização automática.** O que você mede no celular não aparece sozinho no computador.
- Limpar os dados do navegador, trocar de navegador ou de aparelho, ou abrir o arquivo de outro endereço, **mostra um projeto vazio**. Isso não significa que o projeto foi apagado, mas ele não está visível ali.
- **Faça backup:** use **Exportar JSON** com frequência (ao terminar cada ambiente e sempre antes de sair do local) e guarde o arquivo fora do aparelho. O JSON é a única cópia de segurança.
- Se o navegador não conseguir salvar, o aplicativo avisa ("O navegador não salvou a sessão"). Exporte o JSON na hora.
- Se os dados salvos estiverem ilegíveis, o aplicativo avisa e guarda uma cópia à parte (só afirma isso quando a cópia foi conferida). Se **não** conseguir guardar a cópia, ele diz isso e **pausa o salvamento automático** para não apagar os dados originais: exporte o JSON e importe o último backup (ou use Novo projeto) para continuar.
- **Novo projeto** apaga o projeto deste navegador (com confirmação). Exporte antes.

## Como iniciar um levantamento

1. Abra o HTML. Em **Início**, escreva o nome do primeiro ambiente (por exemplo "Quarto 01") e toque em **Iniciar medições**.
2. As quatro ferramentas ficam na barra superior (no celular, embaixo): **Medir**, **Pavimento**, **Wi-Fi**, **Capacidade**. Cada uma mostra seu estado ("Pendente", "Concluída").
3. O botão principal do **Início** sempre diz o próximo passo ("Continuar: medir Quarto 02, cota 4 de 9").

## Como medir um ambiente (Medir)

A medição guiada pede nove cotas, uma por vez, com a trena:

| # | Cota | Como medir |
|---|---|---|
| 1 a 4 | Paredes A→B, B→C, C→D, D→A | Escolha um canto como A e siga no mesmo sentido |
| 5 | Diagonal A→C | Estique a trena entre cantos opostos; ela confere o esquadro |
| 6 | Posição da porta | Na parede A–B, do canto A até a borda da porta |
| 7 | Largura da porta | A abertura entre as duas bordas |
| 8 | Altura do forro | Do piso ao forro |
| 9 | Altura da abertura | Do piso à borda superior da porta |

- **Como digitar:** `4,2`, `4.2`, `420 cm`, `4m20` e `4,2 m` valem. Número sem unidade é metro. O aplicativo mostra como leu ("Lido como 4,20 m") antes de salvar.
- **Medida que não fecha** (por exemplo uma diagonal incompatível): o aplicativo explica e deixa **Salvar mesmo assim**. A cota fica marcada como **Revisar**. Isso não trava o campo; confira depois pelo **Checklist**.
- **Pausar** fecha a janela e guarda o ponto onde parou; **Retomar medição** continua dali, também depois de fechar o navegador.
- Para corrigir uma cota depois, use o **Checklist de campo** (no Início) ou o botão da própria cota.
- **Tolerância:** 2 cm por padrão para o encaixe da porta na parede e da altura da porta no pé-direito; pode ser ajustada no Checklist.
- Cada ambiente tem croqui em escala, vista frontal e **Vista 3D do ambiente**.

## Como montar corredores (Pavimento)

O **corredor** é a peça central do pavimento. Ambientes ficam encostados nele, de um lado ou do outro, com a porta voltada para o corredor.

1. Em **Pavimento**, dê nome ao corredor e informe **largura** (de parede a parede) e **altura**.
2. Em "Ambientes no corredor", adicione cada ambiente e informe o **lado** (cima ou baixo) e a **posição da porta**: metros do início do corredor até o centro da porta. Valores negativos são aceitos (ambiente que começa antes do "zero" do corredor).
3. Ou **arraste** o ambiente na vista de cima: ele encaixa nos vizinhos e nas portas em frente.
4. A caixa **Cotas entre ambientes** mostra as distâncias entre portas e os intervalos. O *intervalo* é o espaço entre dois ambientes seguidos: **não é uma parede medida**, pode ser parede, porta ou outro ambiente.
5. Em **Ligações entre ambientes** registre distâncias que você mediu entre ambientes ("reta" ou "percurso").
6. O aviso **A revisar** indica sobreposição ou dado faltante e leva ao campo que precisa de correção.

Cada corredor aparece separadamente: use o seletor **Corredor** para trocar. Ainda não existe uma planta com todos os corredores ou pavimentos juntos (veja *Limitações*).

## Como interpretar as plantas

- **Vista de cima:** desenho em escala (grade de 1 m, barra de escala), cotas em fonte monoespaçada. **Verde** é a porta, **azul** é AP.
- Cotas de **medidas** vêm do que você digitou. **Estimativas** (cobertura, sinal) vêm de cálculo e são sempre rotuladas assim.

## Como manipular o 3D

Há 3D no **Pavimento** e em **Medir** ("Vista 3D do ambiente").

| Ação | Mouse | Toque | Teclado |
|---|---|---|---|
| Girar | arrastar | arrastar com um dedo | setas |
| Deslocar | Shift + arrastar, botão direito ou do meio | dois dedos | Shift + setas |
| Aproximar | roda | pinça | `+` e `−` |
| Enquadrar tudo | botão **Enquadrar** | idem | `0` |
| Vistas prontas | **Isométrica, Superior, Frontal, Lateral** | idem | `1` a `4` |
| Selecionar ambiente | clicar no nome ou no piso | tocar | Tab até o nome, Enter |

- **Expandir** abre a vista em tela cheia, com as propriedades do ambiente selecionado. **Esc** fecha.
- **Camadas e ajustes:** ligue e desligue ambientes, corredor, paredes, portas, APs, cobertura, nomes, cotas e forro; escolha o modo (Completo, Arquitetônico, Infraestrutura, Técnico). Mudam só a apresentação.
- **Convenções gráficas:** paredes sem espessura e forro translúcido são só desenho; as cotas mostram o que foi medido.
- **Ondas ilustrativas:** a animação em volta dos APs só ilustra a emissão; **não simula propagação**. Podem ser desligadas, e param sozinhas com "reduzir movimento" no sistema.
- Se o navegador não tiver WebGL 2 ou perder o contexto gráfico, a vista passa sozinha para uma versão simplificada (SVG), com aviso. Os dados não são afetados.

## Como cadastrar APs (Wi-Fi)

1. Em **Wi-Fi**, escolha o ambiente e **toque no mapa** para posicionar o AP (também funciona com o teclado).
2. Preencha: identificação e modelo, **sinal mínimo (dBm)**, **perda adicional estimada (dB)**, **frequência (GHz)** e **EIRP (dBm)**. Frequência e EIRP vêm da ficha técnica do fabricante. Sinais aceitam o sinal de menos (`-67`).
3. **Salvar AP**. **Remover AP** apaga só o AP.

## Como interpretar as estimativas de Wi-Fi

- O mapa mostra a **cobertura estimada** (limiar, +6 dB, +12 dB) com modelo de espaço livre e perdas informadas. **É uma estimativa teórica, não uma medição.**
- **Teste de sinal** (Pavimento, "Teste de sinal Wi-Fi"): escolha o AP, marque um ponto no piso (ambiente ou corredor) e informe altura e ganho do receptor e as perdas por parede e por porta. O resultado é uma **previsão em dBm**, com a conta explicada.
- Obstáculos, mobiliário, equipamentos, interferência e materiais reais **não entram**. Valide com medição de campo (site survey) antes de decidir quantidade e posição de APs.

## Como dimensionar capacidade

1. Em **Capacidade**, cadastre grupos: nome, **quantidade** de dispositivos, **simultaneidade** (% em uso no pico), **Mb/s de internet** e **Mb/s de intranet** por dispositivo ativo.
2. Informe a **margem** (0 a 300 %).
3. Contas: dispositivos ativos = quantidade × simultaneidade, arredondado para cima; demanda = ativos × Mb/s; reserva = internet × margem.
4. Exemplo: 18 computadores a 60 % com 1,5 Mb/s de internet e 3 Mb/s de intranet: 11 ativos, 16,5 Mb/s de internet, 33 Mb/s de intranet.
5. Os grupos aparecem do maior para o menor consumo de internet. Grupos idênticos repetidos geram um aviso com a opção de manter uma cópia.

## Como salvar e recuperar projetos

- O aplicativo **salva sozinho** neste navegador a cada alteração.
- **Exportar JSON** gera o arquivo do projeto (backup e transferência). **Importar projeto** lê um arquivo e **acrescenta** os ambientes ao projeto atual, sem duplicar o que já existe. Em um projeto novo e vazio, o importado ocupa o lugar do ambiente em branco.
- Arquivo inválido ou de versão incompatível é recusado com aviso, **sem alterar** o projeto.
- **Excluir** ambiente, ligação, AP, corredor ou grupo pede confirmação e **não há desfazer**. Em dúvida, exporte antes.

## Como transferir projetos entre dispositivos

1. No celular: **Exportar JSON**; envie o arquivo (e-mail, mensageiro, cabo, nuvem).
2. No computador: abra o HTML, **Importar projeto**, escolha o arquivo e confira a contagem de ambientes na mensagem.
3. Para trazer de volta, o caminho inverso. Não há sincronização automática: **o último arquivo exportado é a versão de referência**.
4. Evite editar o mesmo projeto em dois aparelhos ao mesmo tempo; a importação junta, não resolve conflitos.

## Privacidade

Nenhum dado sai do aparelho: o aplicativo não faz requisições de rede. Não grave dados de pacientes ou dados reais sensíveis nos nomes e observações; use identificadores do setor.
