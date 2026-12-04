# Modelo relacional — versão 0.1

Modelo lógico originalmente desenhado para PostgreSQL, com portabilidade para MySQL/MariaDB definida na seção 11. A fundação possui migrations reais de sete tabelas; as demais continuam contratos futuros. Tabelas são introduzidas na entrega que as utiliza, sem criar antecipadamente estruturas vazias de todos os módulos.

## 1. Convenções obrigatórias

- `id uuid PK`, gerado no servidor. `user_id uuid NOT NULL FK users` em toda tabela de dados pessoais, inclusive junções, logs e jobs associados ao usuário.
- Entidades mutáveis: `created_at`, `updated_at timestamptz NOT NULL`, `version integer NOT NULL DEFAULT 1 CHECK > 0`. `archived_at` para arquivamento; `deleted_at` para lixeira quando indicado. Arquivado continua consultável; lixeira não entra em métricas.
- Cada pai pessoal tem `UNIQUE(user_id,id)`; FKs pessoais usam `(user_id,parent_id) REFERENCES parent(user_id,id)`. Isso impede relações entre proprietários diferentes, mesmo se o serviço falhar. FK opcional tem somente `parent_id` nullable.
- Índices, unicidades e consultas sempre consideram proprietário. Junções têm PK composta indicada e não precisam de UUID. Todas as FKs são indexadas.
- `text` não significa entrada ilimitada: validar limites no servidor; títulos até 240 caracteres, descrições até 20 mil e notas/diário até 100 mil inicialmente. Rich text, caso adotado, tem schema e versão; HTML externo nunca é renderizado sem sanitização.
- `jsonb` apenas para configuração validada/versionada, payload externo mínimo e snapshots. Relações, dinheiro e status permanecem tipados. Não usar `entity_type/entity_id` sem FK para relações de negócio.
- Exclusão física de pai com histórico usa `RESTRICT`; preferir arquivar. Exclusão física de junções pode usar `CASCADE`. Apagamento de conta é fluxo próprio, com confirmação, exportação opcional, retenção definida e expurgo controlado.
- Valores monetários: `amount_minor bigint`, serializado como string na API, e `currency char(3)`. BRL usa centavos. Quantidades não monetárias: `numeric(18,6)`. Nunca usar ponto flutuante para dinheiro.

Na descrição abaixo `?` indica nullable, `FK` relação e `UQ` unicidade. Campos comuns acima são implícitos; tabelas append-only não recebem versão ou edição arbitrária.

## 2. Identidade, experiência e valores

| Tabela | Campos específicos e restrições |
|---|---|
| `users` | `id`, `display_name text`, `email text`, `status text` active/disabled; timestamps. Identidade externa pela tabela abaixo |
| `auth_identities` | `user_id`, `provider text`, `subject text`; UQ(provider,subject). Não contém tokens de integração |
| `sessions` | `user_id`, `token_hash text UQ`, `expires_at`, `revoked_at? timestamptz`; gerenciada pelo adapter da biblioteca |
| `preferences` | PK `user_id`; `timezone text`, `locale text`, `currency char(3)`, `week_starts_on smallint CHECK 0..6`, `theme text` system/light/dark, `density text`, `daily_score_config jsonb`, `notification_config jsonb` |
| `personal_values` | `code text`, `name`, `icon`, `definition`, `encouragement?`, `quote?`, `quote_source?`, `practical_application?`, `sort_order integer`; UQ(user_id,code); citação exige fonte; cinco códigos iniciais |
| `areas` | `name`, `description?`, `icon`, `color`, `sort_order`, `archived_at?` |
| `goal_horizons` | `name`, `duration_months integer CHECK >0`, `sort_order`; seeds 6,24,60 meses; prazo real continua em goals |
| `dashboard_layouts` | `name`, `schema_version integer`, `is_active boolean`; índice único parcial(user_id) WHERE is_active; um layout ativo por usuário |
| `dashboard_widgets` | `layout_id FK`, `kind text`, `config_version integer`, `config jsonb`, `color?`, `icon?`, `hidden boolean`; tipos permitidos em registro de código |
| `widget_placements` | PK(user_id,widget_id,breakpoint); `widget_id FK`, `breakpoint text` desktop/tablet/mobile, `x,y,w,h integer`; coordenadas não negativas, tamanhos positivos; colisão validada pelo serviço |

Os cinco valores são criados de forma idempotente: disciplina, constância, confiança, confiabilidade e temperança. Não inventar citações. O bloco de valores é fixo no shell da Home e não pode ser removido pelo editor de widgets; detalhes e aparência podem ser personalizados.

## 3. Metas, projetos, tarefas e captura

| Tabela | Campos específicos e restrições |
|---|---|
| `goals` | `area_id FK`, `horizon_id FK`, `parent_goal_id? FK goals`, `title`, `description?`, `expected_outcome?`, `due_date? date`, `status`, `priority smallint 0..3`, `progress_mode text` manual/metric/milestones, `manual_progress? numeric CHECK 0..100`, `notes?` |
| `goal_metrics` | `goal_id FK`, `name`, `kind text` money/quantity/frequency/percentage, `unit text`, `currency?`, `baseline numeric`, `target numeric`, `direction text` increase/decrease, `aggregation text` latest/sum; se money, baseline/target em unidades menores inteiras; alvo diferente da base |
| `goal_metric_entries` | `metric_id FK`, `value numeric`, `recorded_at timestamptz`, `note?`; append-only; correções criam entrada substituta com `supersedes_id? FK` |
| `goal_milestones` | `goal_id FK`, `title`, `position integer`, `weight numeric CHECK >0`, `completed_at?`, `due_date?` |
| `projects` | `area_id FK`, `title`, `description?`, `start_date?`, `due_date?`, `status`, `priority`, `owner_user_id FK users`, `notes?`; proprietário inicial é o próprio usuário; início <= prazo quando ambos existem |
| `project_goals` | PK(user_id,project_id,goal_id); duas FKs pessoais |
| `task_categories` | `name`, `color?`, `archived_at?` |
| `tasks` | `title`, `description?`, `notes?`, `status`, `priority`, `area_id? FK`, `project_id? FK`, `category_id? FK`, `parent_task_id? FK tasks`, `scheduled_date? date`, `due_at? timestamptz`, `completed_at?`, `recurrence_rule_id? FK`, `occurrence_key? text`, `deleted_at?`, `archived_at?` |
| `task_goals` | PK(user_id,task_id,goal_id) |
| `task_recurrence_rules` | `template_title`, `template_config jsonb`, `frequency text`, `interval integer CHECK >0`, `weekdays smallint[]?`, `month_day? smallint`, `timezone text`, `starts_on date`, `ends_on? date`, `next_generation_on date`, `active boolean` |
| `inbox_items` | `body text`, `kind text` idea/task/commitment, `state text` captured/processed/archived, `converted_task_id? FK`, `converted_event_id? FK calendar_events`, `processed_at?`; conversão idempotente; no máximo um destino |

Status de execução: tarefas `inbox/todo/in_progress/done/canceled`; projetos `not_started/planned/in_progress/paused/completed`; metas `planned/active/paused/completed/canceled`. Arquivamento é timestamp separado e não apaga o status anterior. Não forçar todos os domínios a um único enum. Tarefa concluída exige `completed_at`; reabertura remove esse campo e registra histórico.

Tarefa pode ter uma área explícita, um projeto e várias metas. Na criação pelo projeto, a área é preenchida como sugestão e salva explicitamente; trocar projeto não altera a área sem decisão explícita. Consultas usam a área salva, evitando regras de herança diferentes por tela.

Hierarquias de metas e tarefas não podem conter ciclos: validação recursiva dentro da transação com lock do conjunto do usuário afetado. Recorrência gera instâncias com UQ(user_id,recurrence_rule_id,occurrence_key), inclusive após arquivar instâncias; não reabrir a mesma tarefa repetidamente nem gerar backlog ilimitado. Gerar janela móvel de 30 dias; pausa preserva histórico; dia 31 inexistente no mês é pulado por padrão explícito.

## 4. Planejamento e hábitos

| Tabela | Campos específicos e restrições |
|---|---|
| `daily_plans` | `date date`, `timezone text`, `notes?`, `closed_at?`, `score_policy_snapshot jsonb`; UQ(user_id,date) |
| `daily_priorities` | PK(user_id,daily_plan_id,slot); `daily_plan_id FK`, `task_id FK`; slot smallint 0..3; 0 principal, 1..3 secundárias; UQ(user_id,daily_plan_id,task_id) |
| `time_blocks` | `daily_plan_id? FK`, `task_id? FK`, `title`, `starts_at`, `ends_at timestamptz`, `timezone`, `publish_state text` local/pending/synced/conflict, `calendar_event_id? FK`; CHECK ends_at > starts_at; múltiplos blocos por tarefa |
| `weekly_plans` | `starts_on date`, `ends_on date`, `week_starts_on_snapshot smallint`, `notes?`, `closed_at?`; UQ(user_id,starts_on); CHECK ends_on = starts_on + 6; serviço impede períodos sobrepostos |
| `weekly_priorities` | PK(user_id,weekly_plan_id,slot); `weekly_plan_id FK`, `task_id FK`; slot 1..3; UQ(user_id,weekly_plan_id,task_id) |
| `weekly_targets` | `weekly_plan_id FK`, `area_id FK`, `goal_id? FK`, `title`, `target numeric`, `unit`, `current numeric`, `completed_at?` |
| `weekly_projects` | PK(user_id,weekly_plan_id,project_id); `position integer` |
| `planned_habit_days` | PK(user_id,habit_id,date); `habit_id FK`, `date date`, `daily_plan_id? FK`, `weekly_plan_id? FK`; seleção explícita de dias para hábitos com frequência por período; sem duplicar execução |
| `habits` | `area_id FK`, `name`, `description?`, `category?`, `icon`, `color`, `status text` active/paused, `started_on date`, `notes?`, `archived_at?` |
| `habit_schedules` | `habit_id FK`, `effective_from date`, `effective_until? date`, `frequency text` daily/weekdays/x_per_week/monthly/custom, `weekdays smallint[]?`, `times_per_period integer`, `month_days smallint[]?`, `custom_rule? jsonb`, `suggested_time? time`, `timezone`, `target numeric CHECK >0`, `unit text`, `week_starts_on smallint`; períodos de vigência sem sobreposição por hábito |
| `habit_logs` | `habit_id FK`, `schedule_id FK`, `date date`, `quantity numeric CHECK >=0`, `state text` partial/completed/skipped, `note?`, `recorded_at timestamptz`; UQ(user_id,habit_id,date); schedule deve pertencer ao hábito e vigorar na data |
| `habit_pauses` | `habit_id FK`, `starts_on date`, `ends_on? date`, `reason?`; sem períodos sobrepostos |
| `habit_goals` | PK(user_id,habit_id,goal_id) |
| `habit_values` | PK(user_id,habit_id,value_id); `value_id FK personal_values` |
| `goal_values` | PK(user_id,goal_id,value_id) |

Daily lista tarefas por `scheduled_date`, prioridades e blocos, sempre deduplicadas por task ID. Adiar altera a mesma tarefa; não clona. Revisão do dia preserva seleção e score de fechamento, mas o histórico de tarefas continua acessível. Alterações posteriores são identificadas como feitas após fechamento.

Mudança de frequência de hábito encerra uma vigência e cria outra. Não recalcula o passado com a regra nova. Frequência customizada só aceita regras suportadas e versionadas pelo motor; primeira versão suporta intervalo em dias e N ocorrências por período, sem linguagem livre de regras.

Para `x_per_week`, os dias não são obrigações fixas: cada dia com execução válida conta uma vez; taxa = min(dias concluídos, N)/N por semana. Mostrar quantidade acumulada de água, por exemplo, separadamente da contagem de dias. Pausas retiram períodos elegíveis; pausas parciais de semana reduzem N até o número de dias elegíveis, sem reduzir abaixo de zero. `skipped` voluntário conta como não concluído; ausência em período pausado não conta como falha.

## 5. Agenda e Drive

| Tabela | Campos específicos e restrições |
|---|---|
| `integrations` | `provider` google, `provider_subject`, `display_email`, `state text` connected/needs_reauth/disconnected/error, `generation integer CHECK >0`, `granted_scopes text[]`, `last_success_at?`, `disconnected_at?`; UQ(user_id,provider,provider_subject); incrementar generation ao desconectar/reconectar para invalidar jobs antigos |
| `integration_credentials` | PK(user_id,integration_id); FK integrations; `refresh_token_ciphertext`, `key_version`, `access_token_expires_at?`; acesso somente servidor |
| `google_calendars` | `integration_id FK`, `external_id text`, `name`, `timezone`, `access_role`, `selected boolean`, `write_enabled boolean`, `sync_token? text`, `sync_query_hash? text`, `cache_generation integer`; UQ(user_id,integration_id,external_id) |
| `calendar_events` | `calendar_id FK`, `external_id? text`, `origin text` google/personal_os, `title`, `description?`, `starts_at?`, `ends_at?`, `start_date?`, `end_date_exclusive?`, `timezone?`, `is_all_day boolean`, `remote_status`, `etag?`, `recurrence text[]?`, `recurring_external_id?`, `original_start_key?`, `remote_updated_at?`, `synced_at?`, `base_snapshot? jsonb`, `remote_missing_at?`, `deleted_at?`; UQ parcial(user_id,calendar_id,external_id) quando external_id existe |
| `drive_items` | `integration_id FK`, `external_id`, `name`, `mime_type`, `web_view_link?`, `modified_at?`, `availability text` available/trashed/forbidden/missing, `metadata_checked_at?`; UQ(user_id,integration_id,external_id) |
| `drive_shortcut_groups` | `name`, `position integer` |
| `drive_shortcuts` | `drive_item_id FK`, `group_id? FK`, `label`, `icon`, `color`, `position`, `is_favorite boolean` |
| `project_files` | PK(user_id,project_id,drive_item_id) |
| `skill_resources` | `skill_id FK`, `drive_item_id? FK`, `url?`, `label`; exatamente um de arquivo ou URL |

Evento temporizado exige par starts_at/ends_at e ausência das datas de dia inteiro; evento de dia inteiro exige par start_date/end_date_exclusive e ausência dos instantes. Fim posterior ao início, exceto tombstones remotos com campos incompletos preservados como tal. Nunca converter evento de dia inteiro em meia-noite UTC. Cancelamentos recorrentes são tombstones e conservam a chave da ocorrência.

## 6. Financeiro

O primeiro incremento implementado e suas decisões específicas estão em [finanças](25-financas.md). O modelo abaixo inclui também as extensões ainda previstas.

| Tabela | Campos específicos e restrições |
|---|---|
| `finance_accounts` | `name`, `kind text` checking/cash/savings/investment, `currency`, `opening_balance_minor bigint`, `opening_date date`, `is_reserve boolean`, `archived_at?` |
| `finance_categories` | `name`, `kind text` income/expense, `parent_id? FK finance_categories`, `archived_at?`; sem ciclos |
| `transactions` | `account_id FK`, `category_id? FK`, `description`, `amount_minor bigint CHECK >0`, `currency`, `kind text` income/expense/transfer_in/transfer_out, `status text` planned/settled/void, `occurred_on date`, `settled_on? date`, `notes?`, `transfer_id? FK`, `recurrence_rule_id? FK`, `occurrence_key?`, `source text` local/sheets, `sheet_binding_id? FK`, `external_row_key? text`, `deleted_at?`; UQ parcial(user_id,sheet_binding_id,external_row_key) |
| `finance_transfers` | `from_account_id FK`, `to_account_id FK`, `amount_minor bigint`, `currency`, `occurred_on date`; contas diferentes, mesma moeda inicialmente; duas pernas criadas/editadas na mesma transação |
| `finance_recurrence_rules` | `account_id FK`, `category_id? FK`, `description`, `amount_minor`, `kind`, `frequency`, `interval`, `starts_on`, `ends_on?`, `next_generation_on`, `active`; instâncias UQ(user_id,recurrence_rule_id,occurrence_key) |
| `budgets` | `month date` primeiro dia do mês, `category_id FK`, `amount_minor bigint CHECK >=0`, `currency`; UQ(user_id,month,category_id,currency) |
| `savings_policies` | `effective_from date`, `effective_until?`, `rate numeric CHECK 0..1`; primeira política 0,20; vigências não sobrepostas |
| `finance_goal_accounts` | PK(user_id,goal_id,account_id); define contas que contribuem para meta financeira; não cria saldo paralelo |
| `sheet_bindings` | `integration_id FK`, `spreadsheet_id text`, `sheet_id integer`, `range_a1 text`, `header_row integer`, `mapping_version integer`, `column_mapping jsonb`, `locale`, `timezone`, `currency`, `authority text` personal_os/sheets, `mode text` import/export/bidirectional, `state`, `last_success_at?`; impedir ranges ativos sobrepostos para o mesmo conjunto de lançamentos |
| `sheet_row_links` | `binding_id FK`, `external_row_key text`, `transaction_id FK`, `last_row_index? integer`, `base_hash text`, `base_snapshot jsonb`, `last_seen_at`; UQ(user_id,binding_id,external_row_key) e UQ(user_id,binding_id,transaction_id) |
| `sheet_import_runs` | `binding_id FK`, `state text` preview/validated/applied/failed, `source_hash`, `mapping_version`, `row_count`, `error_count`, `applied_at?` |
| `sheet_import_rows` | PK(user_id,run_id,row_number); `run_id FK`, `normalized_payload? jsonb`, `row_key?`, `validation_errors jsonb`, `action text` create/update/skip/conflict |

Conta determina moeda; categoria deve corresponder a income/expense. Transferências não têm categoria de receita/despesa. Lançamento liquidado exige settled_on; void não afeta saldo. Binding é FK opcional composto, criado na migration de integração; `source=sheets` exige binding e chave. Tabelas de estágio financeiro têm retenção proposta de 7 dias após aplicação; exportações não as incluem por padrão.

### Cálculos oficiais

- Receita mensal recebida: soma de `income/settled` por `settled_on` no mês; despesa mensal paga: `expense/settled` no mesmo critério. Previsto aparece separado.
- Saldo mensal = receitas recebidas − despesas pagas. Não confundir com saldo das contas.
- Saldo de conta em D = saldo inicial + entradas liquidadas − saídas liquidadas, desde opening_date até D, incluindo transferências; impedir lançamentos anteriores ao saldo inicial sem ajuste explícito.
- Meta de economia = receita recebida × taxa vigente, com arredondamento decimal para centavos. Se política mudar no mês, somar meta por receita segundo a vigência em settled_on.
- Taxa de economia = (receita − despesa)/receita; receita zero mostra “sem receita no período”, não 0% fictício. Pode ser negativa.
- Reserva = soma de saldos das contas marcadas como reserva. Aportar reserva é transferência; não é despesa nem nova receita.
- Evolução patrimonial inicial = ativos registrados nas contas. Mostrar “patrimônio registrado”; dívidas e valorização de investimentos precisam de modelo próprio posterior, sem prometer patrimônio completo.
- Projeção usa lançamentos planejados e recorrências, identificada como estimativa. BRL inicial; não somar moedas distintas sem taxa e data de conversão formalizadas.

## 7. Habilidades, diário e revisão

| Tabela | Campos específicos e restrições |
|---|---|
| `skills` | `area_id FK`, `name`, `objective?`, `current_level text`, `desired_level text`, `study_plan?`, `archived_at?` |
| `study_sessions` | `skill_id FK`, `started_at`, `duration_minutes integer CHECK >0`, `notes?`, `learning?` |
| `skill_goals` / `skill_habits` / `skill_projects` | PK(user_id,skill_id,destination_id); cada tabela usa FK explícita ao destino indicado |
| `journal_entries` | `date date`, `title?`, `body text`, `kind text` journal/note/reflection/gratitude, `area_id? FK`, `daily_plan_id? FK`, `deleted_at?`; múltiplos registros por dia permitidos |
| `journal_goals` / `journal_projects` / `journal_reviews` | PK(user_id,journal_entry_id,destination_id); FKs explícitas |
| `reviews` | `type text` daily/weekly/monthly/quarterly/annual, `starts_on`, `ends_on`, `daily_plan_id? FK`, `weekly_plan_id? FK`, `template_version integer`, `answers jsonb`, `metrics_snapshot jsonb`, `state text` draft/completed, `completed_at?`; UQ(user_id,type,starts_on); fim >= início |

Respostas de review possuem perguntas com IDs estáveis e schema versionado. Snapshot guarda números agregados e regra usada, não cópia de diário ou tokens. Reabrir revisão é ação explícita com histórico; novas métricas não reescrevem respostas passadas.

## 8. Plataforma, sincronização e entrega

| Tabela | Campos específicos e restrições |
|---|---|
| `jobs` | `kind`, `payload_version`, `payload jsonb` com referências mínimas, `idempotency_key text`, `state` queued/running/retry/succeeded/dead/canceled, `run_after`, `attempts`, `max_attempts`, `lease_until?`, `lease_owner?`, `last_error_code?`; UQ(user_id,idempotency_key) |
| `sync_runs` | `integration_id FK`, `resource_type`, `resource_id text`, `direction`, `state`, `started_at`, `finished_at?`, `read_count`, `written_count`, `error_count`, `error_code?`, `request_id` |
| `sync_conflicts` | `integration_id FK`, `calendar_event_id? FK`, `transaction_id? FK`, `time_block_id? FK`, `base_snapshot`, `local_snapshot`, `remote_snapshot jsonb`, `state` open/resolved/ignored, `resolution?`, `resolved_at?`; CHECK exatamente um destino; snapshots mínimos privados |
| `audit_events` | `actor_user_id`, `action`, `resource_type`, `resource_id uuid`, `changed_fields text[]`, `occurred_at`, `request_id`; append-only; referência informativa, não relação de negócio; sem conteúdo do diário |
| `notification_rules` | `category`, `channel text` in_app/web_push, `enabled boolean`, `quiet_hours jsonb`, `lead_minutes integer`, `timezone`; UQ(user_id,category,channel) |
| `notifications` | `rule_id? FK`, `title`, `body?`, `destination_path`, `scheduled_at`, `delivered_at?`, `read_at?`, `dedupe_key`; UQ(user_id,dedupe_key) |
| `push_subscriptions` | `endpoint` único por usuário, `p256dh`, `auth_ciphertext`, `expires_at?`, `revoked_at?`; introduzir somente na entrega de web push |
| `export_runs` | `format_version`, `state`, `requested_at`, `completed_at?`, `expires_at?`, `storage_key?`, `checksum?`; arquivo privado temporário |
| `idempotency_requests` | `route`, `key`, `request_hash`, `response_status`, `response_ref jsonb`, `expires_at`; UQ(user_id,route,key); TTL inicial 24 h; payload divergente com mesma chave retorna conflito |

Busca inicial usa índices PostgreSQL nas entidades, filtrados por proprietário e estado. Não precisa de tabela universal ou motor externo. Conteúdo sensível só é indexado no mesmo banco privado; snippets de diário não entram em logs ou notificações.

## 9. Indicadores de progresso

Progresso de projeto = tarefas done / tarefas elegíveis; excluir canceled, lixeira e arquivadas explicitamente excluídas da execução. Sem tarefas = sem indicador. Status de projeto não muda automaticamente só porque todas as tarefas foram concluídas.

Meta numérica crescente: clamp((atual − base)/(alvo − base), 0, 1). Decrescente: clamp((base − atual)/(base − alvo), 0, 1). Marcos usam pesos concluídos / pesos totais. Múltiplas métricas são exibidas individualmente; um agregado exige pesos configurados. Não inferir progresso de meta contando tarefas sem política explícita.

Score diário proposto: hábitos 40%, tarefas 30%, prioridades 30%, pesos configuráveis. Cada tarefa prioritária participa apenas do grupo prioridades; secundárias peso 1, principal peso 2; tarefas restantes peso 1 inicialmente. Grupo sem atividade elegível é excluído e pesos restantes renormalizados; nenhum grupo elegível = “sem planejamento”. Hábitos quantitativos usam min(quantidade/meta,1). `x_per_week` aparece como progresso semanal e só entra no score diário se um dia foi explicitamente planejado. Guardar política e resultado no fechamento para comparação honesta, sem cobrança por pausas.

## 10. Diagrama principal e índices

```mermaid
erDiagram
  USERS ||--o{ AREAS : owns
  AREAS ||--o{ GOALS : organizes
  AREAS ||--o{ PROJECTS : organizes
  AREAS ||--o{ HABITS : organizes
  PROJECTS ||--o{ TASKS : contains
  PROJECTS ||--o{ PROJECT_GOALS : links
  GOALS ||--o{ PROJECT_GOALS : links
  TASKS ||--o{ TASK_GOALS : links
  GOALS ||--o{ TASK_GOALS : links
  TASKS ||--o{ DAILY_PRIORITIES : selected
  DAILY_PLANS ||--o{ DAILY_PRIORITIES : contains
  TASKS ||--o{ TIME_BLOCKS : scheduled
  HABITS ||--o{ HABIT_SCHEDULES : versions
  HABITS ||--o{ HABIT_LOGS : records
  INTEGRATIONS ||--o{ GOOGLE_CALENDARS : connects
  GOOGLE_CALENDARS ||--o{ CALENDAR_EVENTS : caches
  FINANCE_ACCOUNTS ||--o{ TRANSACTIONS : contains
  SHEET_BINDINGS ||--o{ SHEET_ROW_LINKS : maps
  TRANSACTIONS ||--o{ SHEET_ROW_LINKS : linked
```

Índices iniciais: tasks(user_id,scheduled_date,status), tasks(user_id,project_id,status), habits(user_id,status), habit_logs(user_id,habit_id,date), transactions(user_id,account_id,settled_on), transactions(user_id,status,settled_on), calendar_events(user_id,calendar_id,starts_at), journal_entries(user_id,date DESC), jobs(state,run_after) parcial para pendentes, sync_runs(user_id,integration_id,started_at DESC). Índices de texto e dias inteiros conforme queries reais. Unicidades de identidade remota nunca são removidas ao arquivar registros.

Migrations devem materializar CHECKs, FKs compostas e restrições de vigência (exclusion constraint ou mecanismo transacional equivalente). Testes de integração validam concorrência, ciclos, isolamento, saldo e idempotência. O diagrama resume relações centrais; as tabelas deste documento são o catálogo completo proposto.

## 11. Dialeto atual e implementação incremental

Banco escolhido: MySQL/MariaDB, com testes locais em MariaDB 11.4. A versão exata do servidor Hostinger ainda deve ser consultada antes do deploy. As convenções iniciais de tipos PostgreSQL neste documento devem ser traduzidas conforme abaixo; não aplicar literalmente SQL PostgreSQL.

| Modelo lógico | Implementação MySQL/MariaDB |
|---|---|
| `uuid` | `varchar(36)` com UUID gerado no servidor; mesmo tipo/collation em todas as FKs |
| `timestamptz` | `datetime(3)` em UTC; conexão com timezone Z; timezone IANA em campo separado |
| `jsonb` | JSON validado no serviço; não depender de igualdade/indexação idêntica ao PostgreSQL |
| Arrays | Junções para relações; JSON validado para dias e escopos pequenos sem necessidade de FK |
| Índice único parcial | Coluna gerada nullable com índice único, ou ponteiro único no proprietário; decidir na migration correspondente |
| Exclusion constraint de vigência | Lock transacional na entidade-pai + validação de sobreposição, testado sob concorrência |
| Busca textual PostgreSQL | Busca por proprietário com índices; avaliar FULLTEXT na entrega de pesquisa |

A implementação de autenticação usa `users`, `auth_accounts`, `sessions` e `auth_verifications` conforme o contrato do adapter Better Auth. `auth_accounts` contém a identidade por provider/subject; tokens OAuth são criptografados pela biblioteca. Sessões seguem o formato da biblioteca, inclusive armazenamento do token de sessão, em vez de impor a coluna token_hash do modelo preliminar. Revogação e autorização são verificadas no servidor. Credenciais futuras das integrações Google serão separadas das contas de login.

As outras três tabelas implementadas são `preferences`, `personal_values` e `areas`. Seeds não inserem usuário, tarefas, hábitos executados ou números de progresso. Não há migração de dados de cliente/produção nesta etapa. O schema físico vigente é `src/lib/db/schema.ts` e as migrations estão em `db/migrations/`.
