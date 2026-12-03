# Recorrências e histórico de hábitos

Primeiro incremento em 03/12/2026. Migration `0004_amused_venus` adiciona regras de recorrência, identidade da ocorrência em tarefas e pausas de hábitos. As regras anteriores dos hábitos já eram tabelas separadas e passam a ter edição por vigência.

## Tarefas recorrentes

Em `/tasks/recurring`, criar série diária com intervalo, em dias específicos com intervalo de semanas ou mensal com intervalo de meses. Dia inexistente no mês é pulado. A série guarda título/descrição, área/projeto, datas e fuso. Projeto sugere sua área quando nenhuma é escolhida explicitamente.

Ao abrir listas de tarefas, gera-se uma janela de 30 dias no fuso da regra. Não há worker, cron ou notificação em segundo plano nesta entrega. Sem acesso ao app, não são geradas novas ocorrências; ao voltar, gera de hoje em diante, sem backlog retroativo. O botão de atualização usa o mesmo serviço.

Cada ocorrência tem ID próprio e chave única `(user_id, recurrence_rule_id, occurrence_date)`. Reagendar altera a data planejada, preservando a data original da ocorrência. Conclusão, edição e arquivamento não reabrem nem recriam uma ocorrência. O serviço trava a regra dentro da transação, consulta as chaves existentes incluindo arquivadas, cria tarefas/eventos e avança o cursor. Leituras fora da janela já preparada evitam novas transações. Séries de projeto/área arquivados deixam de gerar.

Pausar interrompe somente novas gerações. Ocorrências já criadas continuam no planejamento e podem ser tratadas individualmente. Retomar não preenche lacunas do período pausado. Limite inicial de 50 séries ativas na criação/retomada. Nesta fatia, modelos não têm edição/exclusão: pausar a série antiga e criar outra quando necessário. Não inferir que pausar cancela compromissos já planejados.

## Hábitos

Abrir o gerenciamento de um hábito em `/habits/[id]`:

- Frequência diária ou dias específicos, meta e unidade podem mudar a partir de amanhã. A regra anterior termina na véspera e a nova recebe ID próprio. No máximo uma alteração futura pendente; pode ser cancelada antes da vigência.
- Registros preservam `schedule_id` e continuam mostrando a meta/unidade que valia na data. Mudanças não recalculam o passado.
- Pausas começam hoje ou depois, com fim inclusivo ou sem data final. Intervalos sobrepostos ou que já contenham registros são recusados. Pausas não aparecem como falha nem como hábito previsto no Daily/Home; registros no intervalo são bloqueados pelo servidor.
- Pausa futura pode ser cancelada. Para uma pausa já iniciada, “Retomar a partir de amanhã” encerra o intervalo hoje, mantendo o registro da pausa. Uma pausa com data final retoma automaticamente no dia seguinte, conforme a frequência.
- Configurações usam a versão do hábito e lock por hábito, compartilhado com a gravação de logs. Dados e FKs são isolados por proprietário. Arquivamento mantém histórico.

O componente de dias da semana é compartilhado pelos formulários existentes e novos. O servidor decide frequência, vigência e pausas; esconder um controle não substitui validação.

## Verificação

Lint, typecheck e build aprovados; 19 testes unitários e 4 testes MariaDB. O teste de rotinas usa pool com conexões separadas para duas gerações simultâneas: 30 ocorrências únicas. Inclui retry com ocorrência concluída/arquivada, pausa/retomada sem backlog, FKs/isolamento, meta histórica, cancelamento de mudança futura e pausa bloqueando registro.

E2E local autenticado ampliado: criar série limitada a três datas, gerar novamente, pausar/retomar e conferir três tarefas; mudar meta de 8 para 10 amanhã, manter o registro de hoje em 8, pausar amanhã, conferir ausência no dia, cancelar pausa e conferir a nova meta. Percurso anterior de Daily/Weekly/projetos/metas continua aprovado. Dez telas verificadas sem overflow horizontal em 360/768/1280/1440 px. Capturas das telas novas inspecionadas. Credenciais/sessão são fictícias somente no banco local `_test`; nenhum bypass foi adicionado à aplicação.

## Publicação

Backup privado antes da atualização; validar restauração e SQL incremental sobre cópia isolada. Exportação desta entrega:

```sh
npm run db:upgrade:export -- 3 /tmp/personal-os-routines-upgrade.sql
```

Importador deve parar no primeiro erro. DDL MySQL não é atômico. Aplicar o banco antes do código e preservar variáveis existentes. Publicado após autorização do proprietário: commit `62853e3`, pacote `personal-os-routines_20261203_172141.zip`. Backup atual preservado de forma privada e restaurado em banco local isolado; migração conferida nessa cópia antes da produção. phpMyAdmin confirmou 18 consultas executadas com sucesso. Hostinger confirmou implantação concluída e atual. Tarefas recorrentes, hábitos e Daily abriram com a sessão real existente. CI passou. O percurso de escrita foi validado localmente; nenhum registro fictício foi criado em produção.

## Continua pendente

Hábitos N vezes por semana/mês e regra customizada; edição de modelos recorrentes; alterações em lote de ocorrências futuras; hierarquias, marcos e métricas; revisões e áreas editáveis; integrações Google e demais módulos. E3 continua parcial.
