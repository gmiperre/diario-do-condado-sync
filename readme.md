# Diário do Condado · versão interativa (5)

Planner local para a gestação, o enxoval e a rotina do bebê. Não precisa de conta, instalação de pacotes, API ou internet: o código e as ilustrações estão nesta pasta. Os dados ficam no seu navegador, no endereço onde o app é aberto.

## Abrir no computador

1. Se já usa a versão anterior, abra-a e baixe um backup em **Backup e dados → Baixar backup JSON**. Guarde o arquivo e o original em local privado.
2. Extraia o ZIP numa pasta nova e entre nela (onde está o `index.html`).
3. Pare qualquer servidor antigo que esteja usando a mesma porta. Rode:
   - `python -m http.server 5500 --bind 127.0.0.1`
   - ou `py -m http.server 5500 --bind 127.0.0.1` no Windows
   - ou `python3 -m http.server 5500 --bind 127.0.0.1` no Mac/Linux
4. Abra `http://localhost:5500` no navegador. Não abra o `index.html` direto do disco.

Para reaproveitar os registros, use o mesmo protocolo, host e porta de antes: `localhost` e `127.0.0.1` são origens diferentes para o navegador. Se mudou de endereço, de navegador ou de perfil, importe o JSON em **Dados**. A importação mostra um resumo e só substitui os dados depois da confirmação.

Backups das versões 2, 3 e 4 são aceitos. O formato novo é a versão 5 e acrescenta contrações, memórias, estoque de fraldas e crescimento.

## O que mudou nesta versão (5)

**Contador de contrações** (Cuidados → Parto)

- Um botão grande começa e outro encerra: o app calcula a duração e o intervalo entre as contrações.
- Mostra quantas houve na última hora, a duração média, o intervalo médio, o total registrado e o histórico do dia com edição e exclusão.
- **Registrar horários** serve para lançar o que já aconteceu, sem cronômetro.
- O texto de orientação sobre quando ir para a maternidade fica na própria tela, editável. O app só mede; a hora de sair é combinada com a equipe.

**Preparar consulta** (botão no topo de Hoje)

- Uma página que junta o que foi registrado no período: perguntas no topo, depois glicose, ocorrências, água, sono, rotina do bebê, crescimento, vacinas e compromissos.
- Períodos: desde a última consulta, últimos 7 dias, últimos 30 dias ou uma data escolhida. Dá para fixar a data inicial para as próximas vezes.
- **Baixar PDF** gera o arquivo no próprio navegador, sem internet, com data, hora e páginas numeradas.
- Depois do nascimento o mesmo botão serve para a consulta do pediatra: rotina, crescimento e vacinas entram no relatório.

**A semana de vocês** (Hoje)

- Cartão com o desenho em pixel art do tamanho aproximado do bebê na semana, o nome da fruta, comprimento e peso médios, o que está se desenvolvendo e uma sugestão de uma coisa para o pai fazer por ela naquela semana.
- Muda a cada semana. Os valores são médias e o próprio cartão avisa que cada bebê cresce no seu ritmo.
- De onde vêm os números: comprimento cabeça-nádega (4ª a 19ª semana) e cabeça-calcanhar (20ª a 40ª) e peso médio por semana, arredondados, a partir de tabelas de crescimento fetal publicadas em referências de obstetrícia (as mesmas usadas em ultrassom, como as de Hadlock). São referências de população, não a medida do seu bebê nem avaliação de adequação.
- Os desenhos são pixel art feitos para o app, um para cada fruta ou legume da semana.

**Memórias do Condado** (aba nova)

- Linha do tempo de momentos com data, uma frase e, se quiser, uma foto.
- A foto é reduzida no próprio navegador antes de ser guardada, e o backup em JSON leva as fotos junto.
- Editar e excluir com desfazer, e um indicador de quanto do espaço do navegador já foi usado.

**Estoque de fraldas** (Bebê → Rotina)

- Você informa quantas fraldas tem e qual tamanho está em uso; cada troca registrada desconta uma.
- Mostra quantas restam, a média por dia desde a última contagem, uma estimativa de dias restantes e um aviso para pesquisar oferta quando o estoque fica curto, com atalho para o enxoval.
- O tamanho é definido uma vez; ao trocar de tamanho, a contagem de cada tamanho fica guardada.

**Crescimento** (Bebê → Crescimento)

- Peso, altura e perímetro cefálico por consulta, com gráfico de linha (como o da glicose), tabela com edição e exclusão, e o ganho entre a primeira e a última medição.
- Os valores são os que a equipe mediu. O app só desenha o gráfico; não avalia se estão adequados.

**Enxoval**

- Excluir item na visualização em **Grade**: cada linha tem os botões de editar e excluir. Itens com vários tamanhos abrem o painel do item, que também tem **Excluir**.
- **Mais de um filtro ao mesmo tempo**: os filtros ligam em conjunto, por exemplo Faltando + Antes do parto, e a linha de contagem mostra quantos itens sobraram.

## O que veio na versão 4

**Menos formulário, mais toque**

- Atalhos de um toque em **Hoje** e em **Bebê**: mamada, troca, banho, água e anotação registram na hora com o horário atual, com **Desfazer** na mensagem que aparece.
- **Sono** virou cronômetro: um toque inicia, outro encerra e a duração é calculada. O cronômetro continua valendo se você recarregar a página.
- Água da mãe tem botões de 200, 250, 300 e 500 mL; sono tem 6h, 7h e 8h. Formulário completo só quando você quiser detalhes.
- Listas de preparação e enxoval aceitam inclusão direta na tela (escrever e Enter).

**Cards e visual**

- Cartões com faixa de cor por área, números grandes, barras de progresso e botões de ação em cada item.
- No celular, navegação inferior fixa e cartões em uma coluna; no computador, barra lateral.

**Retorno dos registros**

- **Bebê → Rotina** mostra o que os dados significam: mamadas do dia e intervalo médio, tempo desde a última mamada, trocas por tipo, sono total e maior período, último banho, e gráficos dos últimos 7 dias de mamadas, trocas e sono. O histórico de cada dia abre com um resumo no cabeçalho e cada linha mostra o detalhe do registro.
- **Cuidados → Cuidado da mãe** mostra água do dia contra a sua referência, média de 7 dias, sono do dia e de ontem, ocorrências por tipo nos últimos 7 dias e gráficos de água e sono.
- **Hoje** resume tudo em um cartão ("O que os registros dizem") e nas estatísticas do topo.

**Glicose**

- Registro de medições com valor, data, hora e momento (jejum, antes da refeição, 1h ou 2h depois, aleatória), com gráfico de linha ao longo do tempo, média, mínima e máxima.
- A faixa de referência é opcional, preenchida por você, e só desenha uma faixa no gráfico. O app não classifica nem interpreta resultados.

**Vacinas**

- Caderneta com nome, dose, data, local e lote. Atalhos para os nomes mais comuns e botão "Aplicada hoje" para as previstas.
- O calendário é o da caderneta e da equipe de saúde; o app só guarda o registro.

**Enxoval**

- Comprados e presentes ficaram em uma única coluna "Tenho" (x de y), com o detalhe "N comprados, N presentes".
- Duas visualizações: **Grade**, com colunas RN/P/M e totais por peça, e **Cartões**, com ações rápidas.
- Cadastro, edição e remoção direto na aba: itens, categorias (renomear move os itens junto) e filtros salvos (criar, editar, excluir). Filtros prontos: Faltando, Comprados, Presentes, Antes do parto, Pode esperar.
- Lista base com 98 itens e 185 peças, a partir da sua lista. Itens que apareciam em duas categorias (trocador portátil, aspirador nasal, gaze, soro e escova macia) ficaram uma vez só.
- Orçamento, parcelas e subtotais por categoria continuam, agora em uma seção que abre e fecha.

**Listas de preparação**

- Cada lista abre e fecha, com contagem e barra de progresso no cabeçalho, e existe o botão "Expandir tudo". Tarefas aceitam prazo e responsável.

## O que foi testado

Testes no Chrome, com servidor local e dados fictícios:

- atalhos de mamada, troca e banho; cronômetro de sono iniciado, encerrado e sobrevivendo ao recarregamento;
- água por dia, sono, ocorrências e referência de água; registro de glicose e gráfico com faixa;
- agenda em semana, mês e lista, navegação para frente e para trás, criação de consulta e exame, troca de tipo do mesmo registro, status do pré-natal;
- enxoval nas duas visualizações, compra e presente de um toque, painel do item, oferta por link (inclusive link sem `https`), filtros criados e editados, categorias criadas e renomeadas;
- vacinas: inclusão por atalho, edição, "aplicada hoje";
- listas: inclusão e conclusão de tarefas, renomear, excluir;
- backup exportado, importado de volta e restauração de um backup no formato antigo (versão 3), com os dados preservados;
- contador de contrações: começar, cronômetro correndo, parar, duas marcações no histórico, orientação editada e salva;
- preparar consulta: troca de período, perguntas no topo, PDF gerado e conferido (duas páginas, A4, perguntas antes dos registros);
- semana de vocês: desenho renderizado e conteúdo da semana corretos;
- memórias: momento com foto reduzida no navegador, exibição na linha do tempo, edição e exclusão;
- estoque de fraldas: contagem ajustada, troca descontando uma, média e dias restantes recalculados;
- crescimento: duas medições, gráfico, ganho e exclusão;
- enxoval: dois filtros ligados ao mesmo tempo e exclusão de item na grade;
- backup da versão 4 importado com todos os dados preservados e migrado para a versão 5, e dados da versão 4 no navegador abertos sem perda;
- nenhuma requisição externa e nenhuma exceção de JavaScript durante a rodada.

A interface foi verificada em tamanho de tela de computador (1440 px) e de celular (390 px) no Chrome, não em aparelhos físicos, Safari ou Firefox. Abrir o anúncio de uma oferta depende de internet.

## Limites conhecidos

- Os dados ficam só neste navegador e neste endereço. Não há sincronização entre aparelhos.
- O app não consulta lojas, não busca preço ou frete e não compra nada. O cadastro por link salva o endereço, reconhece a loja pelo domínio e deixa o resto com você.
- Nada aqui é orientação clínica: glicose, sono, água, vacinas, contrações e crescimento são registros, sem metas, classificação ou diagnóstico.
- O PDF da consulta é só texto: não leva fotos nem gráficos.
- As fotos das memórias ficam no espaço do navegador (cerca de 5 MB). O app avisa quando passa de 70% e o backup em JSON fica maior com fotos.
- A estimativa de dias de fralda usa a média desde a última contagem; é uma estimativa, não uma previsão.
- O tamanho por semana é uma média de população: o ultrassom e a equipe dizem o tamanho do seu bebê.
