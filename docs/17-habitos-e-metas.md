# Hábitos ligados às metas

Um hábito pode apoiar várias metas e uma meta pode reunir vários hábitos. O vínculo é feito em “Metas vinculadas”, nos detalhes do hábito. Os dois lados consultam os mesmos IDs: nenhuma rotina, registro ou quantidade é copiada.

## Uso

- No hábito, escolha metas não arquivadas e salve. As metas já vinculadas aparecem como links, incluindo metas arquivadas.
- Na meta, a seção “Hábitos que apoiam esta meta” mostra os hábitos ligados e permite registrar a quantidade de hoje quando houver execução prevista.
- Hábitos pausados hoje, sem execução prevista ou arquivados aparecem com estado explícito. O histórico continua acessível pelo link de gerenciamento.
- Remover um vínculo não apaga registros do hábito. Metas arquivadas preservam vínculos antigos e não podem ser acrescentadas por este formulário.
- O progresso informado da meta não muda automaticamente. O placar de quatro pilares continua baseado em tarefas; a tela informa que os hábitos são acompanhados separadamente.

## Modelo e autorização

Migration `0005_serious_newton_destine`: tabela `habit_goals`, chave primária composta por proprietário/hábito/meta e duas FKs compostas que impedem relações entre proprietários. Não altera tabelas ou dados existentes.

O serviço exige hábito não arquivado, metas do mesmo proprietário e versão atual do hábito. Salvar incrementa sua versão, compartilhada com alterações de regras/pausas, e preserva vínculos com metas arquivadas. Ações autenticam no servidor e revalidam as telas compartilhadas.

## Publicação

Aplicar a migration após backup e antes de publicar código que consulta a nova tabela. A branch de trabalho permanece isolada de `main` até a confirmação dessa etapa. O conector Hostinger fornece acesso ao phpMyAdmin, mas não executa SQL. O arquivo incremental é gerado por:

```sh
npm run db:upgrade:export -- 4 /tmp/personal-os-habit-goals-upgrade.sql
```

O script exige o journal exato das cinco migrations anteriores. Interromper no primeiro erro e não repetir após falha parcial. Não alterar variáveis de produção ou credenciais. O arquivo não contém dados pessoais ou segredos.

## Validação

Integração MariaDB cobre isolamento na aplicação e nas FKs, vínculo múltiplo, versões desatualizadas, desvinculação sem perda de logs, arquivo e preservação do progresso manual. E2E autenticado local cobre seleção persistente, navegação nos dois sentidos, registro pela meta refletido na tela de hábitos, ausência de duplicação e remoção do vínculo. Lint, tipos, build e layouts desktop/mobile complementam a verificação.

Metas semanais/mensais avançam em [hábitos por período](18-habitos-por-periodo.md). Continuam pendentes regras customizadas, edição dos modelos recorrentes, hierarquias, marcos, métricas e revisões. Calendar, Drive e Sheets permanecem em E4; finanças e revisões completas, em E5.
