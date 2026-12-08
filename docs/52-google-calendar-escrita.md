# Google Calendar: escrita opcional

Entrega de 07/12/2026. Criar, editar/reagendar e excluir eventos Google no calendário original, sem migration, nova dependência ou variável de ambiente.

## Uso

1. Na Agenda, escolher Novo evento Google ou Editar evento em um compromisso Google.
2. Autorizar criação e edição, caso a conta tenha somente leitura. Login e leitura existentes continuam funcionando sem essa autorização.
3. Escolher explicitamente um calendário Google selecionado e com acesso de escrita. Preencher título, período, local e descrição. Dia inteiro usa Último dia inclusivo na interface e término exclusivo na API.
4. Para excluir, abrir Excluir evento/ocorrência e marcar a confirmação. A exclusão afeta o Google, não apenas a visualização do app.

Somente eventos comuns sem convidados. Ocorrências individuais de eventos recorrentes podem ser editadas/excluídas; a série inteira, eventos especiais/bloqueados e convites com participantes devem ser administrados no Google. iCloud permanece somente leitura.

O título aceita até 240 caracteres, local até 500 e descrição até 20 mil. Eventos existentes fora desses limites permanecem no provedor; o app não os trunca silenciosamente.

## Autorização

A opção de escrita solicita `https://www.googleapis.com/auth/calendar.events` e mantém `calendar.calendarlist.readonly`. A conexão padrão permanece nos escopos de leitura; o login não ganha permissões novas. Concessões de escrita também satisfazem a leitura, sem invalidar quem mantém apenas o acesso anterior.

No projeto Google Cloud, declarar o escopo adicional em Google Auth Platform → Acesso a dados ao preparar o consentimento/verificação do aplicativo. O cliente OAuth, segredo, API habilitada e callback atuais são reutilizados. Não trocar o `.env`, não revogar permissões de usuários e não adicionar testadores individualmente. A liberação real depende do consentimento e das políticas do Google; os testes não comprovam a autorização de uma conta real.

Referência: [escopos oficiais](https://developers.google.com/workspace/calendar/api/auth).

## Integridade

- O servidor consulta os papéis atuais e restringe a escrita aos calendários selecionados por aquela conta. Títulos, IDs e permissões enviados pelo navegador não são usados como prova de autorização.
- Formulário cifrado/autenticado vinculado ao usuário, sessão, calendário, geração/versão da conexão, fuso e prazo de duas horas. Alterar a seleção, desconectar/reconectar ou trocar o fuso exige reabrir o formulário.
- Escrita sob bloqueios da conexão e sessão, com chamada remota limitada a dez segundos. Uma desconexão concluída impede que um formulário antigo escreva depois. Revogação no Google também é aplicada pelo próprio provedor.
- Criação com UUID estável convertido em ID compatível e identificação privada do envio. Ao repetir após resposta perdida, um 409 só é aceito se o evento existente corresponder ao mesmo envio e conteúdo. Não há repetição automática de escritas após timeout/5xx.
- Edição e exclusão conferem a versão lida e enviam If-Match. Conflitos preservam os campos e exigem uma nova leitura, sem sobrescrever alterações silenciosamente.
- PATCH envia apenas título, local, descrição e período. Ao alternar entre dia inteiro e horário, limpa explicitamente os campos temporais incompatíveis. Mantém lembretes, anexos, conferência e outros campos existentes. Não cria convidados, convites ou séries recorrentes; `sendUpdates=none` nas operações aceitas.
- Horários inexistentes/ambíguos em mudanças de DST exigem correção ou uso do Google. Datas/segundos/offsets originais são preservados quando o usuário muda apenas outros campos, inclusive numa hora repetida.
- Não altera eventos reais durante testes e não registra tokens, corpos privados ou respostas do provedor em logs.

Referências: [ETag e alterações condicionais](https://developers.google.com/workspace/calendar/api/guides/version-resources), [criação](https://developers.google.com/workspace/calendar/api/v3/reference/events/insert), [PATCH](https://developers.google.com/workspace/calendar/api/v3/reference/events/patch), [exclusão](https://developers.google.com/workspace/calendar/api/v3/reference/events/delete), [horários ambíguos](https://moment.github.io/luxon/api-docs/index.html#datetimegetpossibleoffsets).

## Validação e limites

Testes unitários cobrem escopos, payloads, DST, preservação de segundos/offsets, restrições de eventos, vinculação/expiração/adulteração do formulário, criação idempotente e alterações condicionais.

Integração MariaDB cobre contas/sessões/calendários, permissão removida, conexão/seleção alteradas, reenvio após resposta perdida, conflitos e desconexão concorrente. A suíte usa a condição `react-server` para exercitar os módulos que mantêm o marcador `server-only` em produção.

E2E exercita as rotas/actions reais com transporte exclusivamente local: autorização opcional, seleção explícita, criar/reabrir/editar, dia inteiro, rascunho em conflito entre abas, exclusão confirmada, eventos não suportados, calendário não selecionado e acesso sem sessão. Consulta/consentimento reais no Google e uso físico no iPhone permanecem sujeitos a aceite.

Ainda pendentes: participantes/convites, séries completas, sincronização incremental periódica com reconciliação e vínculo de tarefas com horário/duração. Nenhum desses itens é declarado concluído por esta entrega.
