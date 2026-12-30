# API BYO-AI — Fase 1

Data: 30/12/2026. **Implementação concluída; SQL 0026 importado pelo usuário e publicação autorizada.** A especificação enviada pela Muse foi usada como referência, com adaptação às entidades reais. Fases 2 e 3 continuam no escopo, não entregues nesta etapa.

## Arquitetura e mapa de entidades

A API é um adaptador sobre o domínio existente, não um sistema paralelo. `src/features/agents-api` separa autenticação, validação, contratos, consultas, resumo, comandos, HTTP e OpenAPI. Os Route Handlers em `/api/v1` são pequenos adaptadores. A interface fica em `/settings/assistants` e usa as primitivas de UI do Pepu.

| Referência da Muse | Entidade real / adaptação |
|---|---|
| Usuário e fuso | `users`, `preferences`; dono derivado do PAT validado |
| Tarefa | `tasks`, com estados `inbox`, `todo`, `in_progress`, `done`, `canceled` |
| Inbox | A própria tarefa em `inbox`, sem data; não há segunda tabela de captura |
| Área, projeto e objetivo | `areas`, `projects`, `goals`, `task_goals`; relações por proprietário |
| Prazo `due_at` | O Pepu possui agendamento, não uma coluna de deadline. Forma canônica: `scheduled_date`, `scheduled_time`, `duration_minutes`. `due_at` é apenas alias ISO de agendamento, com precisão de minuto e duração obrigatória quando há horário. Não combinar as duas formas. |
| Prioridades | `daily_plans`, `daily_priorities` e guia existente; não criar um ranking paralelo |
| Hábitos previstos | Regras e execuções existentes, somente resumo pendente nesta fase; streak indisponível retorna null |
| Metas sem atualização | `goal_progress_events` de medidas; não inferir execução a partir de alterações cadastrais |
| Revisões e notas | Revisões e Diário já existem, mas não são expostos nesta fase. Diário não foi renomeado para uma entidade genérica de notas. |
| Autorização da IA | Nova `agent_tokens`; independente de sessão web e de tokens da extensão |
| Repetição de comando | Nova `agent_requests`; guarda hashes, referência do recurso e status, sem corpo de tarefa/nota ou token bruto |

`captureTask` e `updateTask` continuam atendendo o app. Foram extraídos `writeCapturedTask` e `writeTaskUpdate` para compartilhar a transação com autorização e idempotência da API. Assim status, horário, histórico e limpeza de prioridades seguem as regras do produto.

## Endpoints entregues

Base prevista após publicação: `https://pepuos.com/api/v1`.

| Método e rota | Resultado |
|---|---|
| `GET /me` | Identidade mínima, fuso, escopos, filosofia resumida e capacidades |
| `GET /today` | Guia, tarefas de datas anteriores, tarefas de hoje, próximas ações, hábitos pendentes, metas sem atualização de medida e conclusões recentes |
| `GET /tasks` | Lista contextual, filtros e cursor |
| `GET /tasks/{id}` | Tarefa própria não arquivada, com versão e contexto |
| `POST /tasks` | Criação real, com vínculos opcionais próprios |
| `POST /inbox` | Captura de texto sem classificação nem notificações |
| `PATCH /tasks/{id}` | Alteração explícita de campos, conclusão, reabertura ou arquivo com versão atual |
| `GET /openapi.json` | Contrato público, sem dados de usuário ou credenciais |

`/me` preserva a leitura por cookie já usada pelo app. Quando há Authorization, a credencial PAT é obrigatoriamente validada e não existe fallback para cookie. As demais rotas de assistentes exigem PAT, mesmo que o navegador tenha uma sessão web válida. A API da extensão e o guia por cookie permanecem separados.

Não há DELETE. Métodos não disponíveis nas rotas implementadas recebem 405 JSON. Cabeçalhos de cache privado/no-store e erros padronizados protegem as respostas com dados. O contrato OpenAPI é metadado público.

## Token e permissões

O usuário gera um PAT em **Configurações → Assistentes e API**, com nome, validade de 7/30/90 dias e leitura por padrão. Pode habilitar criação, edição, conclusão e arquivo de tarefas. Não há escopo admin nem gestão de credenciais pela API pública.

O token aleatório aparece somente no resultado da geração autenticada e no diálogo dessa operação. Não pode ser recuperado pelo servidor depois. Essa é a exceção necessária à frase “token nunca aparece em resposta”: respostas normais, erros, listas, logs e exportações nunca incluem o segredo. O banco guarda SHA-256 e um sufixo de quatro caracteres para identificação. O frontend não o persiste em localStorage, URLs ou documentos.

Há no máximo dez tokens ativos por conta. Credenciais expiradas e revogadas antigas são limpas ao emitir novas; a lista histórica também tem limite. Revogação é individual e consultada no banco a cada chamada. Escritas revalidam e bloqueiam a concessão dentro da transação, depois de ler o corpo. As sessões/cookies web não são compartilhadas com a Muse.

O token autoriza chamadas nas permissões escolhidas; não prova que houve confirmação humana para cada comando da IA. Por isso a escrita vem desligada. Quem a habilita autoriza as operações descritas, incluindo concluir/arquivar. A instrução ao assistente deve exigir pedido explícito e nova confirmação ao resolver conflito. Aprovações verificáveis para ações de maior impacto ficam para outra fase; não há ações externas ou exclusões nesta API.

## Datas e contexto

Datas civis usam `YYYY-MM-DD`; horários locais usam `HH:mm`; timestamps usam ISO 8601. Cada tarefa informa o fuso usado para reconstruir `scheduled_at`. A interpretação segue o fuso atual da conta, assim como o app: mudar o fuso pode mudar o instante derivado de uma data/hora local.

Horários precisam de duração e devem existir sem ambiguidade no fuso. Um `due_at` com segundos não nulos é rejeitado, não arredondado silenciosamente. Uma tarefa datada sem horário não ganha meia-noite fictícia. Dados antigos cujo horário ficou inválido aparecem com `timing_warning=true`, mantendo os campos locais.

`status=open` abrange Inbox, a fazer e em andamento. `workflow_status` preserva o estado real. `canceled` aparece nas leituras `all`, mas não é criado por um novo comando implícito. Tarefa sem data permanece no Inbox. Filtrar `due_before` significa data planejada estritamente anterior à data civil informada.

Cada resposta de tarefa inclui nomes e IDs de área/projeto/metas, notas, versão e timestamps. `GET /today` omite o texto de notes dos resumos, indicando `has_notes`; detalhes podem ser consultados quando necessários.

## Idempotência e concorrência

Todas as escritas exigem `Idempotency-Key`, com 8–128 caracteres permitidos. A chave pertence ao token e é vinculada ao comando normalizado. Repetir a mesma intenção não cria outra tarefa nem repete uma atualização. Outra intenção com a mesma chave retorna 409.

A janela lógica é de 24 horas. O registro guarda apenas metadados e o ID do recurso, não cópia do conteúdo. A repetição devolve o mesmo recurso no estado atual; se ele foi removido pela interface, retorna 404 em vez de recriá-lo. Após expirar a janela, a chave pode ser usada como nova intenção. A limpeza dos registros expirados ocorre em novas escritas; não foi criado um serviço de cron nesta fase.

Edições exigem `expected_version`. Versão antiga retorna 409 sem sobrescrever a mudança atual. Não basta o assistente buscar a versão nova e aplicar cegamente a intenção antiga: ele deve conferir o conflito com o usuário. Permissões, comando, eventos existentes e registro de idempotência ficam na mesma transação.

## Limites e erros

- Janela fixa por token: 120 leituras/minuto e 30 escritas/minuto; 429 inclui Retry-After.
- Até 1000 intenções ativas de escrita por 24h/token; replays não criam novas intenções.
- Corpo JSON até 64 KiB, títulos até 240 e notas/texto até 20 mil caracteres.
- Paginação por cursor opaco: padrão 25, máximo 50. Cursor vinculado aos filtros e sempre aplicado sob o dono da credencial.
- Recursos de outra conta e inexistentes retornam 404 indistinguível. Sem write, uma escrita disponível retorna 403 antes de interpretar o corpo.
- Erros não refletem cabeçalhos, tokens, payload privado ou mensagens internas de SQL.

Formato: `{ "error": { "code": "not_found", "message": "Tarefa não encontrada." } }`.

## Digest: fatos, não suposições

`/today` usa o fuso da conta e limita listas a dez itens. Primeiro usa prioridades escolhidas no planejamento; sem elas, sugere tarefa de data anterior ou prevista para hoje, com motivo factual. “Atrasada” significa tarefa de uma data planejada anterior ainda em aberto, não um deadline independente.

O histórico de medida de uma meta pode indicar falta de atualização, não falta de progresso real. O digest usa `days_without_measurement_update` e explica isso no motivo. Streak por hábito fica null, sem fabricar um número. O guia não é confirmado por uma consulta e um hábito não é marcado como executado.

O digest HTTP roda em snapshot consistente e transação SQL de leitura. Leituras não geram ocorrências de tarefas recorrentes. `coverage.ungenerated_recurring_rules` informa regras pendentes de geração; `coverage` também informa limites, fontes omitidas e que calendários externos não foram consultados. A lista não deve ser tratada como agenda completa quando houver essas lacunas. Atualizações de autenticação/rate limit não são mudanças no planejamento.

## Fases seguintes

Fase 2: leituras de áreas/metas/projetos, hábitos detalhados, check-in, revisões, busca e `/week`, reutilizando modelos reais. Notas genéricas exigem uma decisão de produto; não duplicar o Diário automaticamente.

Fase 3: eventos/webhooks e adaptador MCP sobre os mesmos serviços. Webhook envolve consentimento, destino HTTPS público, defesa contra SSRF, assinatura, repetição/deduplicação, limites e histórico. MCP não muda autorização. Nenhuma dessas funções foi anunciada como pronta na Fase 1.

Uma API não cria lembretes sozinha. A Muse precisa configurar o agendamento/canal que sua conta suporta. Não foram contratados modelos, criado chat embutido ou feita integração paga de IA no Pepu.

## Evidências e aceite

O SQL 0026 acrescenta somente credenciais de assistentes e controle de repetição. O arquivo exato foi importado em banco descartável: preservou usuário e tarefa anteriores, registrou a migration e bloqueou repetição. Publicação depende da confirmação explícita da importação no banco real.

Testes cobrem escopos, duas contas, contexto, corpo estrito, timezone/DST, paginação, concorrência/idempotência, versões, replays após alteração/remoção, expiração, revogação antes da gravação, cotas e ausência de segredos no erro/exportação. Os testes de navegador usam apenas servidor/banco locais, tokens sintéticos revogados e limpeza dos registros. A geração única e a separação Bearer/cookie também são verificadas na interface.

A validação final dentro da Muse ainda exige configurar seu Custom Connector e fornecer o PAT pelo mecanismo seguro de credenciais. Nunca enviar token real em conversa ou neste repositório. Instruções de conexão em [Guia da Muse](77-conectar-muse-api-fase-1.md).
