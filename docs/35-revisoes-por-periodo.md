# Revisões por período

Entrega de 05/12/2026. Amplia a revisão semanal para mês, trimestre e ano. A tabela existente já admite esses tipos; não há alteração de schema, SQL ou variável de ambiente.

## Uso

Revisões reúne todos os tipos e permite filtrar por frequência, estado e texto, incluindo versões concluídas do histórico. Nova revisão oferece Semanal, Mensal, Trimestral e Anual, com navegação entre períodos. Abrir um período já salvo leva à revisão existente.

As perguntas seguem o período escolhido, com as mesmas quatro chaves de resposta: avanços, dificuldades, aprendizados e próximo foco. Orientações ficam no `i`. Não há registros ou respostas fictícias.

- Semana segue a preferência do usuário; revisões antigas preservam seus limites originais.
- Mês vai do primeiro ao último dia do mês civil, incluindo fevereiro bissexto.
- Trimestre usa janeiro–março, abril–junho, julho–setembro ou outubro–dezembro.
- Ano vai de janeiro a dezembro.

Rascunhos podem ser salvos depois do início do período. Conclusão exige ao menos uma resposta e só fica disponível no último dia do período ou depois, usando a data no fuso configurado pelo usuário. Não há revisão de um período futuro.

## Consistência

`reviewPeriod` centraliza limites e navegação. `saveReview` valida tipo e limites canônicos, proprietário, versão e sobreposição entre revisões do mesmo tipo. Frequências distintas podem coexistir sobre as mesmas datas. O tipo de uma revisão salva não pode ser convertido por formulário adulterado. O wrapper `saveWeeklyReview` preserva o contrato dos chamadores semanais anteriores.

Somente revisões semanais mantêm vínculo com planejamento semanal. As métricas continuam usando as tarefas planejadas no intervalo e registros de hábitos até a data atual. A conclusão preserva respostas e métricas; reabrir mantém o evento anterior, e a busca consulta essas versões. Os snapshots são resumos do app, não auditoria de todas as mudanças de execução. Remoção de revisões permanece disponível no gerenciamento de registros.

Diário e revisões diárias não são incluídos nesta entrega. Os tipos de revisão oferecidos são validados por whitelist; não basta existir um valor no enum do banco para disponibilizá-lo.

## Validação

Testes de domínio cobrem calendário civil, semana configurável, ano bissexto, trimestre e perguntas por período. Integração cobre criação concorrente única, isolamento entre contas, adulteração de tipo/datas, conclusão prematura, snapshots, reabertura, busca histórica e filtros.

E2E usa sessões e banco locais de teste: salvar/concluir/reabrir revisão mensal, confirmar persistência, buscar uma resposta histórica, recusar acesso por outra conta e concluir revisões trimestral/anual. A regressão semanal continua na suíte diária. Capturas em desktop e viewport de 390 px ficam em `docs/local/qa/icons-reviews-release`.
