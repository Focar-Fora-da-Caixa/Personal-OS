# Contratos de API e integrações — versão 0.1

> Arquitetura alvo. O incremento atual de Calendar é uma consulta semanal somente de leitura, sem fila ou `syncToken`: ver [entrega Calendar](21-google-calendar.md).

Contratos propostos, ainda não implementados. As regras específicas do Google foram verificadas na documentação oficial; links ao final. Revalidar limites, escopos e políticas na implementação.

## 1. API interna

Prefixo `/api/v1`, JSON UTF-8, sessão por cookie. Usuário obtido da sessão; não aceitar `user_id` para selecionar proprietário. Datas civis `YYYY-MM-DD`, instantes RFC 3339 com offset, UUIDs em string e dinheiro em string de unidades menores. Paginação por cursor opaco, `limit` padrão 30 e máximo 100; ordenação estável por campo + id. Filtros com whitelist.

Sucesso: `{ "data": ..., "meta": { "requestId": "...", "nextCursor": null } }`.

Erro: `{ "error": { "code": "VERSION_CONFLICT", "message": "Este registro mudou. Revise a versão atual.", "fields": {}, "requestId": "..." } }`. Não retornar erro bruto Google ou SQL. `fields` só para validação.

| HTTP | Uso |
|---|---|
| 200 / 201 / 204 | Leitura ou mutação local concluída / criação / remoção de relação |
| 202 | Job aceito; inclui jobId e estado, sem afirmar sincronização concluída |
| 400 / 422 | Formato inválido / regra de domínio inválida |
| 401 / 404 | Sem sessão / recurso inexistente ou inacessível |
| 409 | Versão, idempotência ou conflito de domínio |
| 429 / 503 | Limite local / indisponibilidade temporária |

PATCH e comandos mutáveis recebem `expectedVersion`. UPDATE usa `WHERE id=? AND user_id=? AND version=?`, incrementa versão; zero linhas retorna conflito ou ausência conforme verificação autorizada. Criações, conversões e comandos externos aceitam `Idempotency-Key`; reenvio do mesmo payload retorna mesma referência, payload diferente com mesma chave devolve 409. Registrar resposta e mutação na mesma transação. Sem idempotência não repetir POST automaticamente.

### Catálogo de endpoints

| Domínio | Contratos |
|---|---|
| Sessão | `GET /me`; login/callback/logout em `/auth/*` sob biblioteca selecionada |
| Home | `GET /dashboard?date=`; agregados da mesma base, não cache independente de tarefas |
| CRUD central | `GET/POST /tasks`, `/projects`, `/goals`, `/areas`, `/habits`, `/skills`; `GET/PATCH /{collection}/{id}` |
| Tarefas | `POST /tasks/{id}/complete`, `/reopen`, `/reschedule`, `/archive`, `/trash`; reagendar `{scheduledDate,expectedVersion}` |
| Relações | `PUT/DELETE /tasks/{id}/goals/{goalId}`; equivalente projects/goals e habits/goals; PUT idempotente |
| Captura | `GET/POST /inbox`; `POST /inbox/{id}/convert` com `{target:"task"|"event", ...}`; retentativa não duplica destino |
| Planejamento | `GET/PUT /daily/{date}`; `PUT /daily/{date}/priorities`; `POST /daily/{date}/close`; `GET/PUT /weekly/{startsOn}` e `/weekly/{startsOn}/priorities` |
| Blocos | `GET/POST /time-blocks`; `PATCH /time-blocks/{id}`; `POST /time-blocks/{id}/publish` com calendário selecionado |
| Hábitos | `PUT /habits/{id}/logs/{date}` com `{quantity,state,expectedVersion?}`; `POST /habits/{id}/schedules`, `/pauses`; `GET /habits/{id}/history?from=&to=` |
| Agenda | `GET /calendar/events?from=&to=&calendarId=`; `POST /calendar/events`; `PATCH /calendar/events/{id}`; `POST /calendar/events/{id}/cancel`; retorno de escrita 202 |
| Conexões | `GET /integrations`; `POST /integrations/google/connect` com capacidades; callback valida vínculo à sessão; `POST /integrations/{id}/disconnect`; `GET /integrations/{id}/calendars`; `PUT /integrations/{id}/calendars/{calendarId}` |
| Sync | `POST /integrations/{id}/sync` → 202; `GET /jobs/{id}`; `GET /integrations/{id}/runs`; `GET /sync-conflicts`; `POST /sync-conflicts/{id}/resolve` |
| Drive | `POST /drive/selections` com IDs escolhidos, validados no servidor; `GET /drive/items?query=&recent=`; `GET/POST /drive/shortcuts`; `PATCH/DELETE /drive/shortcuts/{id}`; DELETE exclui só atalho |
| Finance | `GET /finance/summary?month=`; CRUD `/finance/accounts`, `/finance/categories`, `/finance/transactions`, `/finance/budgets`; `POST /finance/transfers`; `GET /finance/projection?until=` |
| Sheets | `POST /sheets/bindings`; `PATCH /sheets/bindings/{id}`; `POST /sheets/bindings/{id}/preview` → 202; `GET /sheets/import-runs/{id}`; `POST /sheets/import-runs/{id}/apply`; `POST /sheets/bindings/{id}/enable-write` com modo e confirmação específica |
| Reflexão | CRUD `/journal`, `/reviews`; `POST /reviews/{id}/complete`, `/reopen`; `POST /skills/{id}/sessions`; métricas de `/goals/{id}/metrics/{metricId}/entries` |
| Layout | `GET/POST /dashboard/layouts`; `PUT /dashboard/layouts/{id}` com versão e snapshot validado; `POST /dashboard/layouts/{id}/activate`, `/restore-default` |
| Preferências | `GET/PATCH /settings/preferences`; `GET/PATCH /settings/notification-rules`; `GET /sessions`; `DELETE /sessions/{id}` |
| Busca / alertas | `GET /search?q=&types=&cursor=`; `GET /notifications`; `POST /notifications/{id}/read`; inscrição push somente na fase correspondente |
| Dados | `POST /exports` → 202; `GET /exports/{id}`; restauração inicialmente operacional, fora da API pública |

Coleções de domínio com arquivamento seguem `POST /{collection}/{id}/archive`; lixeira/restauração nas entidades com deleted_at seguem `/trash` e `/restore`. Expurgo definitivo não entra no CRUD comum.

### DTOs de referência

```json
{
  "title": "Preparar proposta",
  "priority": 2,
  "scheduledDate": "2026-12-04",
  "projectId": null,
  "areaId": null,
  "goalIds": []
}
```

Criar tarefa exige título; área, projeto, metas e data são opcionais para captura rápida. Resposta inclui id, version, status, timestamps e IDs relacionados; não traz entidades privadas completas desnecessariamente.

```json
{
  "description": "Receita recebida",
  "accountId": "<uuid>",
  "categoryId": "<uuid>",
  "amountMinor": "100000",
  "currency": "BRL",
  "kind": "income",
  "status": "settled",
  "occurredOn": "2026-12-03",
  "settledOn": "2026-12-03"
}
```

Exemplos são contratos ilustrativos, não dados pessoais reais. Nomes e IDs de calendário ou planilha vindos do browser são revalidados contra a conexão do usuário. Resolução de conflito recebe `{resolution:"keep_local"|"keep_remote"|"merge", expectedVersion, mergedFields?}`; jamais recebe token Google.

## 2. Adapters Google

Interface de domínio independe do SDK: `CalendarAdapter.listCalendars/pullChanges/create/update/cancel`, `DriveAdapter.getMetadata/searchAccessible`, `SheetsAdapter.readMappedRange/writeMappedRows`, `GoogleCredentialService.getAccessToken`. DTOs internos não expõem resposta bruta do provedor. Cliente HTTP tem timeout, classificação de erro, backoff e redaction.

### OAuth e escopos

| Capacidade | Escopos propostos | Limite |
|---|---|---|
| Login | `openid email profile` | Não concede acesso a arquivos ou agenda |
| Agenda somente leitura | `calendar.calendarlist.readonly` + `calendar.events.readonly` | URIs com prefixo `https://www.googleapis.com/auth/` |
| Escrita em agenda | `calendar.events`, mantendo listagem readonly | Pedir apenas ao ativar escrita; ACL e tipo de evento podem limitar alterações |
| Arquivos selecionados e Sheets | `drive.file` + Picker | Acesso a arquivos autorizados para o app; não acesso global ao Drive |
| Busca/listagem global de metadados Drive | Avaliar `drive.metadata.readonly` em consentimento adicional | Metadados mais amplos; revisar classificação/validação antes de ativar |

Sheets permite usar `drive.file` para arquivos selecionados. Não pedir `spreadsheets` global por padrão. Não há permissão OAuth restrita a uma aba: limitação por range é política da aplicação, não garantia Google. Selecionar uma pasta não deve ser tratado como autorização recursiva a todos os filhos. O modo inicial pesquisa e mostra recentes entre itens autorizados; a experiência de seleção pode usar o Picker. Busca global completa no Drive exige escopo adicional ou fica explicitamente indisponível. Validar isso num teste real antes de prometer navegação irrestrita.

Fluxo servidor: criar state aleatório de uso único vinculado à sessão, intenção/capacidades e redirect permitido → autorização por code flow com biblioteca mantida e PKCE quando suportado → validar state, emissor/audience/nonce no login e redirect exato → trocar código no servidor → identificar conta pelo subject → persistir escopos concedidos e refresh token criptografado. Autorizações adicionais podem ser recusadas parcialmente; habilitar só capacidades realmente concedidas.

Pedir `access_type=offline` para tarefas de fundo; preservar refresh token existente se a nova resposta não trouxer outro. Refresh concorrente usa lock por conexão. `invalid_grant` muda estado para needs_reauth e suspende jobs dependentes. Não forçar consentimento em cada login. Em apps externos no estado Testing, refresh tokens com esses escopos podem expirar em sete dias; a configuração OAuth precisa ser validada antes de uso contínuo. Ver [OAuth Google](https://developers.google.com/identity/protocols/oauth2/web-server) e [expiração de tokens](https://developers.google.com/identity/protocols/oauth2#expiration).

Desconectar: suspender novos jobs, invalidar leases pendentes, remover credenciais locais e tentar revogação remota, informando falha se ocorrer. Cache não fica apresentado como atual. Revogação pode afetar grants compartilhados do mesmo projeto Google; usar conexão única por conta e explicar o alcance na UI. Não apagar diário, tarefas ou arquivos originais ao desconectar.

## 3. Google Calendar

### Leitura e estado remoto

1. Listar calendários e permissões; usuário seleciona explicitamente quais importar e qual aceita escrita. Nunca escrever em calendário apenas por ele estar visível.
2. Uma sincronização inicial por calendário usa `events.list` paginado, `singleEvents=false`, sem janela móvel timeMin/timeMax; guarda séries, exceções e tombstones. Expandir recorrências só na janela visual com biblioteca RFC 5545 validada, sem reinventar RRULE. Não solicitar campos pessoais além do necessário.
3. Salvar páginas por upsert da chave `(user,connection,calendar,eventId)`. Só confirmar `nextSyncToken` após aplicar todas as páginas. Guardar fingerprint dos parâmetros compatíveis.
4. Incremental usa token persistido e parâmetros permitidos. Não misturar syncToken com timeMin/timeMax/orderBy/q. Persistir novo token só no fim; falha no meio reaplica páginas idempotentemente.
5. HTTP 410 invalida somente o cursor/cache remoto daquele calendário: reconstruir em nova geração e trocar geração ativa após sucesso. Preservar tarefas, blocos, jobs pendentes e conflitos. Não apagar dados locais como efeito de reconstruir cache.
6. Data de dia inteiro tem fim exclusivo. Recorrências usam event ID, recurringEventId e originalStartTime; iCalUID sozinho não identifica ocorrência. Exceções e cancelamentos não podem reaparecer na expansão.

Essa estratégia segue as [regras de sincronização incremental](https://developers.google.com/workspace/calendar/api/guides/sync) e as [restrições de events.list](https://developers.google.com/workspace/calendar/api/v3/reference/events/list).

### Escrita e conflito

- Criar evento é ação explícita. Tarefa com data/horário aparece como camada local; publicação cria vínculo do bloco com evento, sem criar uma segunda tarefa. Ao renderizar, bloco publicado e cache remoto são uma única entrada visual.
- Job de criação calcula ID remoto determinístico compatível com formato Google a partir de UUID do job; se resposta se perder, consultar o mesmo ID antes de repetir. `409` de ID existente exige conferir vínculo, não criar novo ID.
- Enviar apenas campos suportados e alterados. Edição usa `If-Match: <etag>`; `412` carrega estado remoto e abre conflito de três versões: base, local e remoto. Não decidir por relógio ou “último a salvar”.
- Se campos alterados forem distintos, merge conservador pode ser automatizado com auditoria; alterações concorrentes de horário, recorrência, exclusão ou descrição vão para resolução manual.
- Evento externo não modifica título/status da tarefa vinculada. Mover evento publicado pode propor atualização do bloco; tarefa continua entidade própria. Concluir tarefa não cancela evento.
- Edição de recorrente exige escolher “esta ocorrência”, “série inteira” ou “esta e futuras”. Primeira implementação oferece ocorrência e série; “esta e futuras” fica desabilitado até implementar e testar divisão correta da série.
- Cancelar evento remoto exige confirmação específica, especialmente com convidados. Envio de atualizações a convidados deve ser explícito e refletido na operação Google. Sem essa confirmação, não alterar participantes nem enviar convites automaticamente.
- Google é oficial para o evento: alterações locais ficam como intenção pendente até confirmação remota. Cancelamento remoto preserva tarefa, marca vínculo e propõe despublicar bloco ou republicar com confirmação.

Condições de escrita são sustentadas por [ETags e modificações condicionais](https://developers.google.com/workspace/calendar/api/guides/version-resources).

### Periodicidade proposta

Polling com alvo de cinco minutos para calendários selecionados enquanto a conexão estiver ativa, configurável entre 5 e 60 min conforme quota/infraestrutura. Atualização manual coalescida com job existente. UI mostra última atualização, sem prometer tempo real. Webhooks ficam para otimização posterior; exigem HTTPS público, validação de canal e renovação antes de expirar. Notificação remota é sinal para buscar mudanças, não payload autoritativo.

## 4. Google Drive

Guardar ID estável, nome, tipo, link de visualização e estado de acesso. Nunca usar nome como identidade. Atalhos iniciais “Dinheiro”, “Guitar Rig” e “Modo Digital” aparecem como “Vincular arquivo ou pasta” até seleção real. Não inventar URL ou apontar a outro arquivo pelo mesmo nome.

Picker seleciona; servidor valida item e autorização. Abrir atalho usa link confiável obtido do Google, nova aba com proteção contra opener. Não buscar URLs arbitrárias fornecidas pelo usuário como proxy. Renomear ou excluir atalho é operação local. Arquivo indisponível exibe motivo conhecido e permite religar; não exclui automaticamente vínculos.

Referências: [escopos Drive](https://developers.google.com/workspace/drive/api/guides/api-specific-auth) e [Picker web](https://developers.google.com/workspace/drive/picker/guides/web-picker).

## 5. Google Sheets e finanças

### Modos e autoridade

| Modo | Autoridade | Comportamento |
|---|---|---|
| Importação inicial | Sheets para o conjunto selecionado | Ler, validar, pré-visualizar e confirmar; sem escrita remota |
| Exportação | Personal OS | Publicar em aba dedicada; mudanças remotas viram conflito, não entrada contábil automática |
| Bidirecional restrito | Definida por binding | Opt-in; ID estável por linha, schema acordado e resolução de conflitos obrigatórios |

Recomendação: novos lançamentos locais têm Personal OS como fonte oficial. Não assumir que a planilha atual pode ser substituída: primeiro inspecionar estrutura numa etapa autorizada. Durante importação de fonte Sheets, bloquear edição local dos campos governados pela planilha ou oferecer desvincular lançamento explicitamente. Não ativar dois bindings que governem o mesmo lançamento/range.

### Contrato de colunas

Mapear `external_id`, `description`, `amount`, `kind`, `occurred_on`, `settled_on`, `status`, `account`, `category`, `currency` e `notes` opcionais conforme regra. `amount` obrigatório, positivo, com separador decimal determinado por locale. `account` pode vir de valor fixo no binding. Validar conta e categoria antes de aplicar; não criar categorias silenciosamente por erro de digitação.

Importação pode usar um ID existente único. Sem ID, primeira importação é assistida e não suporta sincronização recorrente segura até introduzir chave estável com autorização. Hash de conteúdo só sinaliza possível duplicação; não serve como identidade de lançamento editável. Número da linha nunca é identidade.

Para modo bidirecional: coluna técnica `_personal_os_id` com UUID persistente e `_personal_os_version`/hash da base; não sobrescrever colunas do usuário. Developer metadata pode ajudar a localizar linhas, mas não dispensa validação de unicidade e vínculos. Ordenar/inserir linhas não deve quebrar identidade.

### Pipeline

1. Ler intervalo e cabeçalho; normalizar apenas colunas mapeadas e guardar hash de origem e versão do mapping.
2. Parsear moeda/data sem adivinhação. Ler valor calculado de fórmulas para preview; não reescrever fórmula na coluna de origem.
3. Mostrar novas linhas, alterações, possíveis duplicações, inválidas e totais por moeda. Se houver linha inválida, bloquear aplicação completa por padrão; permitir corrigir e repetir preview.
4. Na confirmação, reler origem: hash/mapping diferente invalida preview. Aplicação local é transação atômica por run; falha não deixa metade dos lançamentos importada.
5. Para cada linha existente, comparar hash da última base, estado local e estado remoto. Só um lado mudou: aplicar segundo modo/autoridade; ambos mudaram: conflito; nenhum mudou: ignorar.
6. Linha removida da planilha não cancela lançamento automaticamente. Marcar ausência e solicitar ação. ID duplicado bloqueia sync das linhas afetadas.
7. Escrita usa valores RAW para conteúdo originado do usuário quando não se pretende fórmula; não converter texto em fórmula. CSV exportado recebe neutralização de fórmulas quando necessário.
8. Depois de escrever, reler e confirmar resultado antes de atualizar a base local. Retentativa procura `_personal_os_id`, sem append cego. Timeout ambíguo exige reconciliação antes de repetir.

Sheets não oferece transação distribuída com o banco local. Uma chamada `spreadsheets.batchUpdate` é atômica dentro da própria chamada, mas não protege contra edições humanas concorrentes entre leitura e escrita. Releitura e hashes detectam muitos conflitos, porém não são compare-and-swap por célula. Portanto, bidirecional só será habilitado para aba dedicada com regras explícitas de edição; em planilha arbitrária ou de alta concorrência, manter importação confirmada/exportação em aba separada. Essa limitação é critério de produto, não algo a esconder com retries.

Periodicidade inicial: importação manual; automatização de leitura com alvo de 15 min somente após contrato estável. Backfill limitado ao intervalo configurado. Nunca importar toda uma planilha indiscriminadamente.

Referências: [escopos Sheets](https://developers.google.com/workspace/sheets/api/scopes), [atomicidade de batch requests](https://developers.google.com/workspace/sheets/api/guides/batch), [developer metadata](https://developers.google.com/workspace/sheets/api/guides/metadata).

## 6. Fila e recuperação

Jobs são capturados com lock transacional e lease, sem segurar conexão SQL durante chamada HTTP. Máximo inicial de cinco tentativas; backoff exponencial com jitter (base 2 s, teto 5 min), obedecendo Retry-After. Expiração de lease permite retomada; processador verifica idempotência antes de efeito externo.

| Falha | Ação |
|---|---|
| 401 / token expirado | Tentar refresh uma vez; invalid_grant → needs_reauth |
| 403 | Distinguir quota, ACL e escopo; só quota transitória usa retry |
| 404 remoto | Verificar remoção/permissão; sem recriar automaticamente |
| 409 / 412 | Reconciliar ID / abrir conflito de versão |
| 410 Calendar | Reconstruir cache daquele calendário |
| 429 / 5xx / timeout | Retry limitado; efeito ambíguo exige consulta de identidade |
| Erro permanente / tentativas esgotadas | dead + estado visível com ação de corrigir e tentar novamente |

Uma sincronização ativa por recurso/conexão; solicitações simultâneas são coalescidas. Chave de job inclui operação, recurso, versão e geração da conexão para que desconectar/reconectar não execute intenções antigas. Antes de enviar, worker verifica conexão ativa e geração. Logs mostram contagens, timestamps e código seguro. “Conectado” e “sincronizado” são estados diferentes.
