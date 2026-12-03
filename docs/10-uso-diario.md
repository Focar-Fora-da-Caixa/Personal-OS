# Primeiro uso diário

Implementado em 03/12/2026. Este incremento usa os módulos `features/daily` e a migration `0002_useful_fabian_cortez`. Mantém autenticação e configurações existentes.

## Funcionalidades

- Inbox: captura rápida de tarefa; título, descrição, status e data editáveis. Capturar na Home salva no Inbox; capturar no Daily já planeja para a data selecionada.
- Tarefas: filtros em aberto/concluídas/todas; conclusão, reabertura, reagendamento e arquivamento. Home, Daily e lista consultam a mesma tabela e o mesmo ID. Mudar data remove prioridades da data anterior.
- Daily: hoje, amanhã e outra data; uma prioridade principal e até três secundárias, sem tarefa repetida. Seleção restrita a tarefas do dia. Notas persistentes e detecção de edição concorrente.
- Hábitos: criação em área da vida, frequência diária ou dias específicos, meta/unidade, quantidade parcial/completa, correção de registro e arquivamento preservando histórico. Registros futuros são recusados. Histórico dos 30 dias terminando na data selecionada; ausência de registro fica em branco.
- Home: cinco valores, captura, tarefas e prioridade principal de hoje, hábitos do dia e áreas.

Datas são civis (`YYYY-MM-DD`) no fuso das preferências. Instantes continuam em UTC. Tabelas pessoais incluem proprietário; FKs compostas impedem relacionar entidades de usuários diferentes. Escritas validam sessão e entrada no servidor, usam transações quando há múltiplos registros e verificam versão nos formulários de edição. Eventos de tarefa preservam mudanças de status/data; nenhuma integração externa é acionada.

## Verificação

`npm run lint`, `npm run typecheck`, `npm test`, `npm run test:integration`, `npm run build`, `npm run test:daily`.

- 12 testes unitários: incluem datas, fuso, limites de quantidade, frequência e prioridades duplicadas.
- 2 testes MariaDB: fundação e percurso diário; isolamento por usuário, FKs, versão obsoleta, conclusão repetida, reagendamento, hábitos parciais/completos e registro futuro.
- 1 E2E autenticado local: sessão fictícia criada somente no banco de testes, sem rota ou bypass na aplicação. Captura → amanhã → prioridade → recarregar → concluir → conferir lista; hábito parcial → recarregar → completo. Sem login Google real neste teste.
- Novas telas sem overflow horizontal em 360/768/1280/1440 px. Capturas desktop e viewport mobile inspecionadas. Não equivale ao aceite pessoal de uso de Leo.

`test:daily` exige banco local `_test` migrado e build pronto. Não executar contra produção. Os dados fictícios são removidos ao término. O teste não lê o `.env.hostinger`.

## Atualização do banco

Nunca importar o bootstrap inicial sobre um banco existente. Para esta entrega, exportar somente após a migration de índice 1:

```sh
npm run db:upgrade:export -- 1 /tmp/personal-os-daily-upgrade.sql
```

O SQL exige o journal exato das duas migrations anteriores antes do primeiro DDL persistente. Fazer backup privado, selecionar o banco correto e configurar o importador para parar no primeiro erro. DDL MySQL não é atômico: em caso de falha parcial, inspecionar antes de tentar novamente. Testado restaurando o backup real em banco local isolado, aplicando a atualização e recusando reaplicação; nenhum job externo foi executado. Isso valida este backup pontual, sem prometer rotina automática ou RPO/RTO.

A migration foi aplicada pelo phpMyAdmin de produção: 24 consultas, importação concluída com sucesso. O backup permanece em `docs/local/backups/`, ignorado pelo Git. O código do commit `431b2a9` foi publicado após essa atualização, preservando as variáveis preenchidas no painel. O build da Hostinger concluiu em 1m35s; Home, Daily, Inbox, tarefas e hábitos foram abertos com a sessão real existente, sem inserir registros fictícios em produção. A CI do GitHub passou para esse commit. O percurso de escrita em produção fica para o primeiro uso real do proprietário.

## Próximos incrementos

Weekly, áreas editáveis, metas/projetos e vínculos; recorrências de tarefas; frequências de hábitos por semana/mês, pausas e mudanças de vigência; Inbox de ideias/compromissos; fechamento do dia/score configurável. Também faltam restauração de itens arquivados na interface, exportação pessoal, gestão de sessões e backup agendado. Arquivamento atual conserva os dados no banco. APIs REST do contrato completo serão introduzidas conforme consumidores; este incremento usa Server Actions autenticadas.
