# Google Calendar — primeira entrega

Implementado na branch `codex/google-calendar-read`. Publicação depende da importação da migration 0008 e da configuração Google abaixo. A autorização real da conta e a consulta real continuam pendentes até o titular conectar a agenda no app.

## Comportamento

- `/calendar` mostra uma semana no fuso e no início de semana das preferências.
- Login Google permanece com suas permissões atuais. O botão de Calendar inicia outra autorização, para a mesma identidade Google já associada ao usuário.
- Seleção explícita de até cinco calendários, inclusive calendários compartilhados com leitura de detalhes. Nenhum calendário é selecionado automaticamente.
- Eventos recorrentes são expandidos pelo Google (`singleEvents=true`). Dias inteiros respeitam a data final exclusiva; eventos atravessando a meia-noite são divididos visualmente pelos dias, sem duplicar registros internos.
- Somente leitura. Alterações continuam no Google Calendar, com links externos validados.
- Consulta ao abrir/navegar a agenda, sem cache persistente de eventos, cron ou sincronização em segundo plano. Links da agenda não fazem prefetch.
- Falhas por calendário deixam a agenda explicitamente incompleta. Ausência de resposta não equivale a ausência de compromissos.

## Configuração manual no Google Cloud

Usar o **mesmo projeto e cliente OAuth Web do login existente**. Não substituir credenciais nem remover o retorno atual do login.

1. Habilitar **Google Calendar API** em APIs e serviços → Biblioteca.
2. No cliente OAuth Web, acrescentar este URI de redirecionamento autorizado, exatamente:

   `https://ethical-plum-toad-20.hostingersite.com/api/integrations/google/calendar/callback`

3. Na configuração de consentimento / Google Auth Platform → Acesso a dados, adicionar:

   - `https://www.googleapis.com/auth/calendar.calendarlist.readonly`
   - `https://www.googleapis.com/auth/calendar.events.readonly`

4. Se o app estiver externo em teste, manter a conta proprietária como usuário de teste. A permissão adicional deve ser aceita pelo titular no botão **Conectar Google Calendar** do app após a publicação.

Não há variável de ambiente nova. São usados os identificadores do cliente existentes e uma chave derivada do `BETTER_AUTH_SECRET`. Não importar novamente um `.env` antigo. Alterar o segredo de autenticação exige reconectar a agenda e invalida sessões existentes.

A autorização de app externo em teste com escopos adicionais pode expirar após sete dias. O app reconhece expiração/revogação e pede reconexão. A publicação/validação do consentimento depende da configuração Google; não é simulada pelos testes locais.

## Banco e publicação

Migration `0008_fancy_sabretooth` cria apenas:

- `google_connections`: concessão por usuário, escopos, credenciais cifradas, expirações, geração/versão e lease de renovação.
- `google_oauth_states`: estado de autorização de uso único, vinculado à sessão, com validade de dez minutos e conteúdo cifrado.
- `google_calendar_selections`: calendários explicitamente selecionados e seus metadados. A chave usa SHA-256 do identificador original, preservando diferenciação entre maiúsculas/minúsculas.

Gerar SQL incremental após a migration 0007 com `npm run db:upgrade:export -- 7 /private/tmp/novo-arquivo.sql`. O SQL valida o journal completo anterior e rejeita repetição antes das mudanças persistentes. Importar no banco `u278354893_personal_os` via phpMyAdmin, com interrupção no primeiro erro. DDL MariaDB não é atômico: não repetir depois de falha parcial.

Somente publicar `main` após confirmação da importação. A branch não ativa o deploy de produção.

## Segurança e limites

- `openid-client` valida código OAuth com PKCE S256, state, nonce, issuer, audience, expiração e assinatura do ID token via JWKS. O subject deve coincidir com a conta Google do login e o email deve estar verificado.
- Estado de autorização armazenado como hash; conteúdo e tokens com AES-256-GCM, nonce aleatório e chave derivada via HKDF-SHA256 com separação de domínio. Credenciais vinculadas a usuário, conexão, geração e finalidade por AAD.
- Callback consome o estado uma vez e confirma sessão válida antes de gravar a concessão. Geração impede que callbacks e renovações antigas restaurem uma conexão desfeita.
- Renovação usa lease curto no banco; chamadas Google ocorrem fora da transação. `invalid_grant` limpa credenciais e exige reconexão; falhas temporárias permitem nova tentativa. Primeiro HTTP 401 força renovação; segundo exige reconexão.
- URLs Google fixas no servidor, sem redirects externos; timeouts, limite de corpo de 2 MB, até oito páginas de 250 itens e orçamento de 20 segundos por consulta de fonte. Retry curto apenas para 429, 403 com código de rate limit e erros transitórios 5xx. Não há tentativas ilimitadas.
- Tokens não são enviados ao navegador nem incluídos em mensagens de erro. Metadados públicos da conexão são selecionados explicitamente.
- **Desconectar no app** remove as credenciais e seleção local. A revogação Google é manual em Conta Google → Conexões: revogar um token pode retirar todos os escopos do projeto, afetando também outros acessos. Esta entrega não chama o endpoint global de revogação automaticamente.

## Custos

Manter o **Standard Tier** gratuito da Calendar API. A implementação usa a API REST existente e a hospedagem atual, sem serviço novo. Não habilitar Scaled Tier pago. Quotas do Google continuam sujeitas a limites e throttling.

## Validação e o que continua pendente

Testes cobrem cifragem/adulteração, state/sessão/subject, replay, escopo incompleto, revogação, renovação concorrente e desconexão durante renovação; o SDK OIDC real é exercitado com respostas HTTP e chaves de teste. Datas incluem DST, eventos noturnos e fim exclusivo. O SQL exportado exato foi aplicado sobre o baseline local 0000–0007 e a repetição foi rejeitada.

O fluxo local de interface cobre estado desconectado e callback inválido. A visualização com eventos usa dados sintéticos no teste, sem endpoint fictício de autenticação ou de agenda em produção. Isso não comprova consentimento nem acesso real ao Google.

Ainda previstos no escopo: consentimento real e primeira consulta, eventos com escrita, sincronização incremental persistente com `syncToken`, fila, resolução de conflitos, vínculo com tarefas e reconciliação das recorrências. Os contratos completos de `03-integracoes-e-api.md` são a arquitetura alvo; não são declarados concluídos por esta consulta semanal.

Referências oficiais: [OAuth Web](https://developers.google.com/identity/protocols/oauth2/web-server), [expiração de tokens](https://developers.google.com/identity/protocols/oauth2), [events.list](https://developers.google.com/workspace/calendar/api/v3/reference/events/list), [calendarList.list](https://developers.google.com/workspace/calendar/api/v3/reference/calendarList/list), [quotas](https://developers.google.com/workspace/calendar/api/guides/quotas).
