# Revisão semanal integrada

O módulo Revisões permite refletir sobre uma semana, guardar um rascunho, concluir e reabrir. Acesso pelo menu, pela Home e pelo planejamento semanal. Mensais, trimestrais e anuais permanecem pendentes; a tabela admite esses períodos sem apresentar funcionalidades inexistentes na interface.

## Reflexão e períodos

Quatro perguntas com IDs estáveis e template versão 1: o que funcionou (`wins`), dificuldades (`challenges`), aprendizados (`lessons`) e foco da próxima semana (`nextSteps`). Cada resposta aceita até 20 mil caracteres. Não é necessário preencher todas, mas a conclusão exige ao menos uma reflexão. Rascunho vazio é permitido.

A semana acompanha um planejamento já salvo quando existir; caso contrário, usa o início da semana das preferências. As datas ficam preservadas no registro. Alterar preferências depois não muda uma revisão existente. Criação é serializada por proprietário e recusa períodos sobrepostos. O servidor confere o intervalo apresentado pelo formulário para impedir mudança silenciosa da semana enquanto o usuário escreve.

Semanas futuras ainda não abrem revisão. É possível refletir durante a semana e concluir no último dia ou depois. Concluir não marca tarefas/hábitos como feitos nem altera a semana seguinte; o link de próximos passos abre o planejamento correspondente.

## Resumo e histórico

O resumo mostra tarefas atualmente planejadas para as datas da semana, suas concluídas/em aberto, número de registros positivos de hábitos e dias distintos com esses registros. Tarefas arquivadas ou canceladas ficam fora. Quantidades de unidades diferentes não são somadas.

Em rascunho, os números refletem o estado atual dos dados. São preservados na conclusão, com versão da regra de cálculo e instante da consulta. Portanto, editar ou reagendar uma tarefa depois não altera a conclusão anterior. O resumo não pretende reconstruir toda a história de reagendamentos ou a data de execução de cada tarefa.

Reabrir é uma ação explícita. A versão concluída mantém respostas e resumo em `review_events`; o rascunho passa a mostrar dados atuais e pode ser ajustado. Cada nova conclusão preserva outra versão. O histórico permite abrir essas versões e mostra os instantes de conclusão/reabertura.

## Busca, privacidade e uso

A busca aceita texto das respostas atuais e das versões concluídas, além de datas em ISO ou dd/mm/aaaa. Filtros: todas, rascunhos e concluídas. A lista mostra até 50 resultados recentes por filtro; a busca pode encontrar períodos mais antigos. Não exibe trechos íntimos na listagem.

Todas as operações usam a sessão e o proprietário no servidor, incluindo subconsultas de histórico. Métricas e estado não são aceitos do cliente. Versões desatualizadas geram conflito e preservam o texto no formulário controlado. Há aviso ao seguir links que saiam da página e ao tentar recarregá-la com alterações não salvas. Isso não é autosave nem proteção contra todo encerramento do navegador; o usuário deve salvar o rascunho. Reflexões não são gravadas no armazenamento do navegador.

## Modelo e publicação

Migration `0007_zippy_scarlet_spider` cria `reviews` e `review_events`. Há unicidade por proprietário/tipo/início, referência opcional ao planejamento semanal, FK composta para eventos, constraints de período semanal e consistência de conclusão. Respostas e métricas usam JSON tipado e versionado.

Aplicar após a migration índice 6 e antes do código:

```sh
npm run db:upgrade:export -- 6 /tmp/personal-os-weekly-reviews-upgrade.sql
```

O SQL verifica o journal exato das sete migrations anteriores, não contém dados pessoais ou segredos e não altera tabelas existentes. Interromper no primeiro erro e não repetir após falha parcial. Fazer backup se já existirem dados a preservar. O código permanece na branch `codex/weekly-reviews` até a confirmação da importação.

## Verificação

Testes de banco cobrem conclusão imutável após reagendamento, reabertura com histórico, referência ao Weekly, busca atual/histórica, período congelado, sobreposição, criação concorrente, versão desatualizada, conclusão antecipada/vazia e isolamento na aplicação/FK. E2E autenticado cobre aviso de alterações não salvas, rascunho persistido, conclusão/reabertura, comparação antes/depois de reagendar, conflito entre abas com texto preservado, versões anteriores, busca e entrada pelo Weekly. Inspeção visual e verificação de largura em 360, 768, 1280 e 1440 px; tipos, lint e build complementam a validação.

A próxima frente recomendada é a integração Google Calendar/Drive. Planejamento ainda tem hierarquias, marcos, métricas e visualizações adicionais pendentes; revisões dos outros períodos e finanças continuam em E5.
