# Sincronização periódica — primeira entrega

31/12/2026. A rotina agendada gera as ocorrências de tarefas dos próximos 30 dias por meio do serviço existente, verifica o acesso às agendas e à aba selecionada no Sheets e atualiza metadados de arquivos no Drive. O painel Configurações → Sincronização apresenta o último resultado por fonte. O aviso junto ao guia aparece quando há reconexão necessária ou falha conhecida.

## Contrato e comportamento

- As agendas e a planilha mantêm suas consultas atuais diretamente às fontes. A verificação agendada de calendários confere se as coleções escolhidas continuam disponíveis. A do Sheets verifica a existência do arquivo e da aba. Não há cache novo de eventos nem importação automática de valores financeiros.
- Drive atualiza até três atalhos elegíveis por ciclo e por conta. A última tentativa é registrada mesmo quando o arquivo falha para que outros atalhos possam avançar. A verificação tem intervalo de 24 horas por arquivo. O resultado da fonte descreve a última amostra de atalhos verificada.
- Recorrências são geradas usando a regra, o fuso e o bloqueio existentes. Repetição do job preserva os IDs das ocorrências e não completa tarefas ou hábitos. O digest REST permanece somente leitura de dados de negócio.
- `sync_observations` contém somente fonte, estado, versão da conexão e horário da última verificação. Uma observação antiga não substitui outra mais recente. Mudanças de conexão tornam resultados anteriores inaplicáveis. Nenhum título de evento, valor financeiro ou credencial é copiado para essa tabela.
- A rota interna POST `/api/internal/sync` usa um segredo dedicado com pelo menos 32 caracteres. Ela fica indisponível sem esse segredo, não aceita cookies nem tokens de usuários e não recebe parâmetros de seleção arbitrária de contas. O cursor interno pagina contas elegíveis em lotes de uma conta, mantendo as chamadas curtas. Cada conta tem seus serviços e isolamento existentes. A resposta e o log do job contêm contagens de sucesso/falha; o cursor permanece no cliente do agendador.
- A leitura periódica não resolve todos os conflitos de alterações externas. Continuam pendentes cache/reconciliação de eventos, detecção detalhada de alterações de conteúdo e histórico completo de falhas. A aba original da planilha continua sendo a fonte de visualização financeira escolhida pelo usuário.

## Ativação na Hostinger

1. Importe a atualização SQL 0027–0028 no banco selecionado explicitamente pelo arquivo de release. Confirme a presença das duas migrations antes de publicar o código dependente.
2. Após publicar, adicione somente a variável `PEPU_SYNC_SECRET` à configuração de ambiente existente. Use um valor aleatório longo, exclusivo do agendador. Guarde-o no painel de ambiente, junto às variáveis do app. Nunca use o token da Muse ou coloque o segredo na URL.
3. No painel Cron Jobs do site, configure um agendamento a cada 15 minutos usando o executável Node.js da versão selecionada no hPanel. Passe `--env-file` apontando para o `.env` de configuração e o caminho de `scripts/run-sync.mjs` na pasta de código-fonte `hbuilds/last-source`. Na publicação Next.js da Hostinger, a pasta de runtime `current/nodejs` não contém `scripts`. O script usa o endereço `BETTER_AUTH_URL` já configurado e transmite o segredo no cabeçalho HTTP.
4. Confira a saída do agendamento, com contagens agregadas. Abra Configurações → Sincronização para validar a data e o estado das fontes da conta real. Um agendamento sem execução confirmada permanece pendente.

Exemplo de comando com caminhos segundo o padrão documentado pela Hostinger, ajustando a versão Node.js no painel:

```sh
/opt/alt/alt-nodejs24/root/bin/node --env-file=/home/u278354893/domains/pepuos.com/hbuilds/config/.env /home/u278354893/domains/pepuos.com/hbuilds/last-source/scripts/run-sync.mjs
```

Consulte [como executar cron jobs Node.js na Hostinger](https://www.hostinger.com/support/how-to-run-cron-jobs-for-node-js-websites-at-hostinger/). A rota limita trabalho por requisição e o script encerra ao terminar ou falhar. Ele não exige VPS, fila externa ou serviço pago adicional.

## Validação

Banco local com SQL exportado testado em uma base descartável, preservando usuário e tarefa existentes e bloqueando repetição. 169 testes unitários e de ferramentas e 41 testes de integração aprovados. Teste de navegador local cobre proteção da rota, verificação Google simulada com calendário ausente, recuperação de acesso e layout desktop/mobile. A ativação do cron e a consulta dos provedores reais dependem da configuração da hospedagem.

## Aceite em produção

SQL e variável confirmados. Em 31/12, a execução inicialmente apontava para um script ausente do runtime. O arquivo foi encontrado em `hbuilds/last-source/scripts/run-sync.mjs` e um cron novo com a mesma frequência foi cadastrado. A execução automática das 12h45 retornou duas contas concluídas, nenhuma falha. A conta do autor confirmou Google Calendar e iCloud OK; Drive e Sheets pedem reconexão. Em 01/01/2027, o usuário autorizou a remoção do agendamento inválido e confirmou a reconexão. O painel confirmou a exclusão, manteve somente o cron correto e a tela do Pepu mostrou as quatro fontes com última verificação OK.
