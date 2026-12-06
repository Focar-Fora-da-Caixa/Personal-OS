# Constância

Primeira entrega do cartão no início, derivada dos registros existentes. Não exige migration, novas permissões ou serviço externo.

## Atividade e conquistas

Um dia ativo contém quantidade positiva em um registro de hábito não marcado como ignorado, ou uma tarefa planejada que está concluída. Datas de hábitos são as datas civis dos registros. Conclusões de tarefas usam a data de `completed_at` no fuso atual do usuário; não a data para a qual foram planejadas. Cada dia conta uma vez, mesmo com várias tarefas, hábitos ou vínculos a metas e projetos.

A semana respeita o início configurado. Hoje permanece em andamento; os dias futuros não têm link nem cobrança. Dias sem meta diária são neutros. Um registro parcial reconhece atividade, sem afirmar cumprimento da meta. Tocar no dia abre Meu dia naquela data.

Os marcos de 3, 7 e 14 dias ativos usam todo o histórico disponível e não exigem sequência. Arquivamento mantém evidência de atividade. Reabrir tarefas, zerar registros, ignorá-los ou removê-los recalcula a evidência; não há conquistas congeladas. Sem execução, abrir o app e criar itens não aumenta o total.

## Taxa de hábitos

A taxa considera metas previstas com encerramento nos 28 dias anteriores a hoje. Metas diárias e de dias específicos contam por ocorrência. Metas semanais e mensais contam uma vez por período encerrado, somando quantidades somente da mesma regra e comparando com seu alvo original. A leitura inclui os dias anteriores à janela necessários para completar um mês de 31 dias.

Hoje e períodos ainda abertos não entram. Pausas excluem a ocorrência diária; qualquer pausa em um período semanal ou mensal torna aquele período neutro. Períodos agrupados que atravessam a data de arquivamento também ficam fora. Metas parciais por vigência preservam o alvo original, como no restante do app. O dia do arquivamento e dias seguintes não geram novas ocorrências previstas.

A porcentagem só aparece com ao menos duas metas previstas e datas de encerramento separadas por seis dias ou mais (uma semana de observação). Antes disso, mostra Histórico em construção. O texto apresenta a conta de metas cumpridas / previstas; tarefas e finanças não entram nessa porcentagem.

## Dados e limites

Todas as consultas recebem o usuário da sessão. A atividade de hábitos usa datas distintas; tarefas retornam apenas o instante de conclusão. Regras, pausas e quantidades usam uma janela limitada. O histórico acumulado não é salvo em outra tabela, evitando divergência após uma correção. Mudanças no fuso podem deslocar a data civil de conclusões de tarefas antigas; isso é descrito na ajuda.

A proposta de compromissos escolhidos, sequências por hábito e snapshots de conquistas permanece futura. Não há competição entre pessoas, nota global da vida ou notificações de cobrança.

## Validação

Build, lint e TypeScript passaram. Suíte unitária: 61 testes; MariaDB: 22 testes; interface: 14 fluxos validados, com repetição dos três afetados pelo novo cartão. O teste novo verifica dados reais do banco, conclusão/reabertura de tarefa, marcação/desmarcação de hábito, período encerrado, link do dia, ajuda contextual e ausência de rolagem horizontal em 390px. Os testes de domínio cobrem metas diárias, dias específicos, semanas e meses, pausas, arquivamento, mudança de regra e insuficiência de histórico. Integração verifica isolamento, datas locais, deduplicação e recálculo após correções. A composição mobile foi revisada em captura local de Chromium.

O incremento Habilidades acrescenta sessões de estudo realizadas aos dias ativos pela data civil informada. A deduplicação por dia reúne hábitos, tarefas e estudos; a taxa de cumprimento de hábitos permanece específica dos hábitos. Depende da publicação após o SQL 0017.
