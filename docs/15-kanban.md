# Kanban de tarefas

A etapa E3 ganha uma visualização por status em `/tasks?view=board` e `/projects/:id?view=board`. A opção Lista continua disponível; a URL preserva a visualização ao recarregar e pode ser compartilhada entre os próprios dispositivos. Preferência global de visualização continua prevista para E6.

## Comportamento

- Colunas Inbox, A fazer, Em andamento, Concluídas e Canceladas. Na lista geral, os filtros Em aberto e Concluídas mostram apenas as colunas correspondentes. Alternar Lista/Quadro preserva o filtro.
- Cada cartão mostra título, data, destino de status e link para detalhes. A movimentação usa select + botão, com suporte a teclado e toque. Arrastar cartões e ordenar manualmente não estão incluídos nesta entrega.
- Mover usa a mesma ação transacional e versão da edição de tarefas. Não cria cópia, preserva título, descrição, data, recorrência e vínculos. Concluir registra o instante; reabrir limpa a conclusão; cancelar remove prioridades conforme regras existentes.
- Tarefas com data não oferecem Inbox como destino, mantendo a regra atual: tarefa agendada deixa o Inbox. Para remover a data, abra os detalhes. Tarefas sem data podem mudar entre Inbox e os demais estados.
- Editar uma ocorrência não modifica a regra de recorrência nem outras ocorrências. Concluir tarefas muda o progresso derivado do projeto; o status do projeto e o percentual manual da meta permanecem independentes.
- O quadro permite rolagem horizontal interna e foco por teclado, inclusive dentro da página do projeto. A página inteira não deve ganhar rolagem horizontal.

## Implementação

`TaskBoard` e `TaskMoveForm` compartilham tipos e ações com a lista e o Daily. `ViewSwitch` constrói links de navegação com filtro. Sem nova dependência ou migration; nenhuma variável de ambiente adicional.

## Verificação

E2E autenticado local: mover tarefa concluída para Em andamento, recusar edição de aba desatualizada, conferir quantidade/ID/data/projeto no banco, recarregar, preservar filtros, concluir pelo quadro do projeto e verificar a mesma conclusão no Daily. Layouts geral e do projeto avaliados em 360, 768, 1280 e 1440 px. Inspeção visual por capturas desktop/mobile. Lint e build complementam a verificação.

E3 continua parcial: áreas editáveis, relações de hábitos com metas, frequências por período, hierarquias, marcos, métricas e revisões ainda exigem entregas próprias. Este quadro organiza tarefas; não é um kanban de status dos próprios projetos ou metas. Timeline e calendário continuam pendentes.
