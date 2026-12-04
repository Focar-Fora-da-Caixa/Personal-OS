# Da intenção à realização

O Início apresenta até três metas em acompanhamento, priorizando revisão, falta de prazo e falta de plano. Metas pausadas, canceladas, concluídas ou arquivadas ficam fora dessa seleção. Cada diagnóstico leva ao campo de prazo, ao planejamento da meta ou à tarefa correspondente.

O painel mostra cartões por meta, com um placar de 0 a 4 pilares e blocos clicáveis de Prazo, Plano, Ação e Constância. Dentro de cada meta, os mesmos blocos aparecem em tamanho maior, acompanhados do próximo passo e da barra de execução recente. O placar conta evidências presentes, com peso igual por pilar; não é percentual de sucesso. Sem ações na janela, a execução aparece sem percentual, em vez de um zero artificial.

O percurso é construir prazo, plano, execução e constância, revisando o resultado nos detalhes da meta. São evidências independentes: ter uma tarefa concluída não comprova o resultado da meta. O usuário marca a conclusão do resultado nos detalhes da meta; o progresso manual permanece independente.

A filosofia fornecida pelo usuário aparece em uma seção expansível, tanto no Início quanto no percurso. Não existe nota de sucesso.

## Regras de evidência

- Plano: ao menos uma tarefa válida vinculada diretamente ou por projeto. Ter somente um projeto não basta. A meta permite criar uma tarefa já vinculada, na mesma transação da captura.
- Execução: ao menos uma tarefa válida concluída. Ações restantes sem data pedem planejamento; ações atrasadas pedem revisão. Sem ações restantes, o diagnóstico pede revisão do resultado.
- Continuidade: janela dos 28 dias encerrados, excluindo hoje. Exige ao menos duas datas planejadas separadas por sete dias e 80% das ações da janela concluídas até a data escolhida, no fuso do usuário. Permite ritmos semanais e diários. Uma única conclusão não basta.
- Tarefas canceladas e arquivadas ficam fora. Projetos pausados ou arquivados não contribuem pelo vínculo de projeto; vínculos diretos continuam válidos. Tarefas com os dois tipos de vínculo contam uma vez.
- O indicador usa o planejamento atual. Reagendar altera a leitura; não se trata de uma auditoria histórica. Hábitos ainda não possuem vínculo com metas e ficam fora.
- Sem prazo, o diagnóstico pede uma data; com prazo vencido, pede revisão. Estados terminais e pausa prevalecem sobre esses avisos.

## Implementação e validação

Regras puras compartilhadas em `src/features/planning/journey.ts`, consulta limitada ao proprietário e componentes de servidor. Sem migration, dependência ou serviço pago adicional.

Testes unitários cobrem estados, deduplicação, exclusões, frequência semanal, janela e fuso. Integração MariaDB cobre captura vinculada e rejeição de meta de outro usuário sem criar tarefa parcial. O percurso autenticado de interface cobre diagnóstico, edição de prazo, criação vinculada, atualização do painel e viewport mobile.
