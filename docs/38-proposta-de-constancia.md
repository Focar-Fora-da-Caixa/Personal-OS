# Proposta: Constância

A primeira entrega foi implementada em 6 de dezembro de 2026: cartão semanal, frequência recente, conquistas acumuladas e taxa de hábitos. Regras em [Constância](39-constancia.md). As evoluções abaixo continuam como proposta; sequências ainda não foram implementadas.

## Primeira entrega recomendada

Um cartão compacto no início com os sete dias da semana, dias ativos e a frequência das últimas quatro semanas. Tocar no dia abre seus registros. Conquistas discretas em 3, 7 e 14 dias ativos acumulados reconhecem retomadas; um intervalo não apaga o histórico.

Um dia ativo exige registro real de um hábito ou conclusão de uma tarefa planejada, uma única vez por dia. Abrir o app, criar itens e editar preferências não geram pontos. Desmarcar ou remover a execução recalcula o resultado. Tarefas compartilhadas contam uma vez. A apresentação deve distinguir registro de atividade de meta diária cumprida.

Hábitos diários e por dias específicos consideram somente os dias previstos; pausas e descanso ficam neutros. Metas semanais e mensais são avaliadas no seu período, sem inventar falha diária. O dia atual continua em andamento. O calendário e os limites seguem o fuso da pessoa.

A porcentagem de constância só deve aparecer quando houver histórico suficiente e um denominador claro: execuções cumpridas / execuções previstas no período encerrado. Mostrar a conta na ajuda contextual. Não misturar finanças, eventos de agenda, quantidade de tarefas e hábitos em uma nota arbitrária sobre a vida da pessoa.

## Evolução

Depois de validar uso real: a pessoa escolhe até três compromissos da semana; o cartão acompanha esse acordo e sugere revisão quando o ritmo não cabe na rotina. Sequências devem seguir dias previstos por hábito. Manter o percurso já existente das metas para prazo, plano, ação e constância, sem criar uma segunda pontuação concorrente.

Antes de implementar, definir tratamento de edições retroativas e exclusões, metas que mudam de frequência, datas locais na troca de fuso e preservação de histórico de tarefas. Usar primeiro os registros existentes; criar snapshots somente se o produto precisar preservar conquistas contra mudanças posteriores.

Referência consultada: [Duolingo e flexibilidade das sequências](https://blog.duolingo.com/how-duolingo-streak-builds-habit/). A proposta acima é uma decisão para o Personal OS, considerando rotinas semanais, mensais e pausas que já existem no app.
