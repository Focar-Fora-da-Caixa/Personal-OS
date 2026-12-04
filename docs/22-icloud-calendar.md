# Agenda iCloud — leitura direta

Entrega implementada em branch; publicação depende da migration 0009. A conexão real ainda exige validação pelo titular no app. A API Google não participa da leitura iCloud.

## Uso

1. No [site da Conta Apple](https://account.apple.com/), em Início de sessão e segurança → Senhas específicas de apps, gerar uma senha chamada **Personal OS**. A Conta Apple precisa ter autenticação de dois fatores.
2. Após publicar, abrir Agenda → iCloud, informar o email da Conta Apple e essa senha no próprio app. Nunca enviar senhas pelo chat. A senha principal da Apple não deve ser usada.
3. Escolher até cinco calendários. A semana respeita o fuso e o início de semana das preferências.

A página de agenda permite alternar entre iCloud e Google Calendar; a visualização é por provedor. A conta Apple pode ter email diferente da conta Google usada para entrar no Personal OS. O login e a lista de usuários autorizados permanecem independentes das agendas.

A senha é cifrada no servidor. Desconectar limpa a credencial e a seleção local; revogar a senha no site Apple também encerra seu uso remoto. Alterar a senha principal da Apple pode revogar senhas específicas e exigir reconexão.

## Limites desta entrega

- Somente leitura pelo app, com consulta ao abrir a semana. Sem criação/edição de eventos, cron, cache persistente de eventos ou sincronização com tarefas.
- A senha específica da Apple não possui o mesmo modelo de escopos OAuth Google. Ela pode permitir outros serviços iCloud; este conector só executa métodos de leitura CalDAV, em hosts Apple permitidos. A interface não promete que a senha em si tem escopo restrito à agenda.
- Recorrências e exceções são expandidas pelo iCloud com `CALDAV:expand`, usando `tsdav`. O conteúdo iCalendar é interpretado por `ical.js`. Uma série devolvida sem expansão é rejeitada, evitando mostrar um único evento como se fosse toda a série.
- Eventos de dia inteiro respeitam fim exclusivo. Datas flutuantes usam o fuso das preferências; datas com VTIMEZONE são resolvidas no componente, sem registro global entre usuários.
- Erros de consulta aparecem como agenda incompleta. Credenciais recusadas são apagadas e exigem reconexão; falhas transitórias preservam a concessão.
- A resposta por etapa tem limite de 2 MB; no máximo 12 requisições com até três redirecionamentos, 25 segundos por transporte e 10 segundos por requisição. Até 200 calendários descobertos, 1.000 recursos e 2.000 eventos por consulta. Não há retry ilimitado nem acesso a links arbitrários.

## Segurança e banco

Migration `0009_familiar_speedball` adiciona `icloud_connections` e `icloud_calendar_selections`, sem modificar os eventos ou as tabelas Google. O SQL incremental deve ser exportado após o índice 8; precisa de journal 0000–0008 completo e interrompe antes das mudanças persistentes se o baseline não corresponder. Não repetir importação depois de erro parcial de DDL.

Cada consulta recebe o usuário da sessão autenticada. Conexões são únicas por usuário; seleções são acessadas por join com a conexão do mesmo usuário. Uma nova conexão limpa a seleção anterior para não herdar calendários de outra Conta Apple. A gravação da seleção reconsulta os calendários acessíveis e aceita somente IDs descobertos com essa credencial.

Credenciais com AES-256-GCM e nonce aleatório, usando a derivação HKDF já existente. AAD inclui usuário, conexão, geração e finalidade `icloud:credentials`. O contexto separa credenciais iCloud das Google sem invalidar as concessões Google existentes. Rotacionar `BETTER_AUTH_SECRET` exige reconectar as integrações e refazer sessões.

Descoberta começa em `https://caldav.icloud.com`; somente esse host e `p<numero>-caldav.icloud.com` podem receber Basic Auth. Redirecionamentos são manuais e revalidados; hosts externos, URLs com credenciais, portas alternativas, query e fragmentos são bloqueados. Calendários precisam pertencer ao home descoberto da conta. XML com DTD/ENTITY é rejeitado. O parser DAV valida erros de multistatus; o app não exibe respostas remotas nem credenciais em erros.

Conexão reserva uma versão antes de chamar a Apple e revalida a versão ao concluir. Desconectar ou trocar a conta invalida trabalho em andamento; consultas concluídas depois da desconexão não retornam seus dados. Tentativas de conexão têm intervalo mínimo de 15 segundos por usuário. Isso não substitui a proteção de abuso necessária ao futuro cadastro público.

Não há variável nova nem contratação de serviço intermediário nesta entrega. O teste real depende da conta do titular e não é substituído pelos testes com dados sintéticos.

## Validação

Testes exercitam o SDK CalDAV real com HTTP simulado, descoberta, namespace XML, `REPORT` com expansão e janela temporal, exceções canceladas, IDs por ocorrência, datas flutuantes, all-day, bloqueio de URLs, redirecionamentos e tamanho de resposta. Integração MariaDB cobre isolamento entre dois usuários, cifragem, versões concorrentes, desconexão durante conexão/leitura, falha temporária e revogação. O fluxo de interface não usa credencial real nem adiciona endpoint fictício à produção.

Referências: [Apple: senhas específicas](https://support.apple.com/en-us/102654), [tsdav](https://github.com/natelindev/tsdav), [ical.js](https://github.com/kewisch/ical.js), [CalDAV expand](https://datatracker.ietf.org/doc/html/rfc4791#section-9.6.5).
