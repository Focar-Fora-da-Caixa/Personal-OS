# Horário e duração das tarefas

Entrega de 07/12/2026. Acrescenta horário opcional e duração estimada, exibe blocos de tarefas no calendário junto de Google/iCloud e resume as estimativas no planejamento. A tarefa mantém seu ID; não é copiada para calendários externos.

## Uso

Em Editar e planejar, informar Planejada para, Horário e Duração (min). Duração aceita inteiros de 1 a 1440 minutos. Pode haver estimativa sem data ou horário; um bloco exige os três campos. Remover a data remove o horário e mantém a estimativa. Remover só o horário mantém a tarefa e a estimativa.

- Mês, Semana, Dia e Lista mostram as tarefas com bloco em Todas ou no novo filtro Tarefas. Os filtros Google/iCloud continuam restritos aos respectivos provedores.
- A agenda local funciona sem conectar Google/iCloud. Eventos externos e tarefas simultâneas permanecem lado a lado nas grades.
- Um bloco noturno aparece nas duas datas, apontando para a mesma tarefa. A consulta inclui o dia anterior para não perder a continuação da madrugada.
- Concluir/reabrir preserva horário e duração. Concluídas continuam visíveis; cancelar ou arquivar retira o bloco. Excluir a tarefa também elimina sua representação no calendário.
- Home, Meu dia e Minha semana mostram os blocos com os compromissos existentes. O detalhe abre a tarefa original; não apresenta ações de escrita Google para um registro local.
- O tempo estimado soma as durações das tarefas da data/período, incluindo as concluídas e excluindo canceladas. Não representa tempo trabalhado nem desconta sobreposições. Tarefas sem estimativa não recebem duração fictícia.

## Datas, fusos e recorrências

A data e a hora continuam civis, seguindo o fuso atual da conta, como o planejamento existente. Não são compromissos fixos em UTC. Alterar o fuso mantém a hora local planejada e muda o instante correspondente.

Um novo horário inexistente ou ambíguo numa transição de horário de verão é rejeitado. Se uma mudança de fuso tornar inválido um bloco existente, o registro é mantido e a agenda avisa para revisá-lo. A conclusão/abertura de uma tarefa não é bloqueada por uma inconsistência antiga no horário. Duração é somada em minutos decorridos, inclusive ao atravessar meia-noite ou uma transição de DST.

Horário/duração de recorrências são definidos por ocorrência nesta etapa. Materializar novamente não sobrescreve o bloco de uma ocorrência existente; as demais continuam sem horário. Não foram acrescentados padrões de horário ao cadastro da série.

## Persistência e publicação

Migration 0020 adiciona somente `tasks.scheduled_time` e `tasks.duration_minutes`, ambos opcionais, e três CHECKs de formato, faixa e dependência de data/duração. Registros existentes começam com NULL. Eventos de auditoria incluem os campos nas alterações, e a exportação da conta preserva os valores.

Formulários legados que omitem os campos mantêm os valores existentes. Limpar um campo envia NULL explicitamente. A edição segue a versão da tarefa e a restrição por usuário, preserva rascunhos em erro e mantém os botões Salvar/Arquivar distintos.

O [SQL incremental 0020](local/releases/personal-os-task-time-0020-20261207.sql) parte exatamente do journal 0000–0019. Aplicação exata testada em MariaDB local temporário: dados preservados, restrições aplicadas e reimportação bloqueada antes de alterações persistentes. SHA-256: `e50db2e587dfd6692dd83786290e59edbbc67900c853ee22e5ad83aba105819e`.

O usuário confirmou a importação sem erros em `u278354893_personal_os` em 07/12/2026. Não repetir a importação. Sem nova variável, serviço pago ou permissão Google/iCloud.

## Validação e limites

Testes unitários: campos ausentes/limpos, consistência de data/hora/duração, limites, DST, meia-noite, identidade única, canceladas/arquivadas e estimativas. Integração: isolamento por conta, conflitos de versão, compatibilidade de formulários antigos, conclusão, remoção de data, exportação, arquivo e preservação de ocorrências geradas.

E2E: edição real, tarefa local sem conexão, mistura com Google/iCloud, filtros, cores de conclusão, Home/dia/semana, estimativas, continuação noturna, arquivo e largura mobile. Integrações externas são simuladas somente no ambiente isolado de testes. Aceite em conta real e no iPhone físico continua separado.

Continuam pendentes arrastar/reagendar na grade, encerramento diário, padrões de horário em séries, alertas de conflitos/capacidade e notificações. Não há publicação automática dos blocos locais no Google/iCloud nem medição de tempo efetivamente trabalhado.
