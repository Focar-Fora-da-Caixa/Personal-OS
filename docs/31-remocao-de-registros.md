# Remoção de registros

Entrega de 05/12/2026. Configurações → Gerenciar e remover registros, com atalhos nos módulos e detalhes. Inclui tarefas, metas, projetos, hábitos, séries, revisões, áreas, planos diários/semanais, contas e categorias financeiras, lançamentos/transferências, orçamentos, itens do planejamento financeiro, execuções e pausas de hábitos. Itens arquivados também aparecem.

A ação exige confirmação explícita, explica o impacto e não pode ser desfeita. Arquivar, pausar e cancelar continuam disponíveis para preservar histórico. O usuário autenticado define o proprietário de todas as consultas. Não há exclusão em lote nem remoção de conteúdo de outro usuário.

## Regras

- Tarefa: remove seus eventos, vínculos e prioridades. A série continua gerando outras datas; o cursor já avançado impede recriar ocorrências anteriores.
- Meta: remove vínculos, preservando tarefas, projetos e hábitos.
- Projeto: desvincula tarefas e séries, preservando esses registros e incrementando suas versões.
- Hábito: exclui execuções, pausas, regras e vínculos. Execuções e pausas também podem ser excluídas individualmente.
- Série: remove o modelo, interrompe a geração e preserva ocorrências como registros independentes. A desvinculação financeira gera um evento na versão correspondente de cada lançamento.
- Revisão: remove a reflexão e seus eventos anteriores. Planos e tarefas permanecem.
- Planejamento diário/semanal: remove notas e prioridades, preservando tarefas; revisões da semana são desvinculadas e mantidas. Snapshots de revisões concluídas permanecem históricos.
- Área: exige resolver vínculos, inclusive arquivados, e manter outra área ativa.
- Conta/categoria: FKs impedem remoção com lançamentos, transferências, orçamentos ou séries vinculados. A transação faz rollback integral e a interface orienta resolver vínculos ou arquivar.
- Lançamento: exclui eventos e recalcula os saldos derivados. Transferência remove as duas pernas e a operação na mesma transação.
- Orçamento: remove só o limite; preserva lançamentos.
- Item financeiro: remove a linha e todos os seus meses, sem escrever na planilha Google. Uma nova importação explícita poderá trazer dados novamente.
- Google/iCloud: continuam com desconexão nas telas existentes. Calendários, eventos e arquivos externos são gerenciados nos serviços de origem. Exclusão da conta de acesso não faz parte desta ação de gerenciamento de registros.

## Consistência

Whitelist de tipos no servidor; confirmação identificada por hash do registro atual, com valores mensais e duas pernas de transferência incluídos quando aplicável. Mudança entre abertura da tela e exclusão exige recarregar. O hash não substitui autenticação: cada leitura e exclusão filtra pelo ID da sessão.

Locks de proprietário e de registro, transações e FKs protegem concorrência e impedem exclusões parciais. A ação invalida o layout para atualizar listas e indicadores. A tela abre com todos os tipos, agrupados, exibindo até 10 registros por grupo e um atalho para a lista completa. O filtro troca a lista imediatamente, sem botão de envio. A lista de um tipo é paginada em 50 registros; envia somente identificação, título, resumo e token de confirmação; não envia tokens OAuth nem snapshots financeiros para o cliente.

Áreas não são recriadas ao abrir sua página: usa-se a inicialização idempotente do workspace. Categorias financeiras padrão são criadas no primeiro bootstrap de um workspace novo; o uso posterior de finanças não recria categorias removidas. Workspaces antigos que ainda não tinham categorias podem criá-las pela tela existente. Nenhum SQL, variável de ambiente, dependência ou serviço adicional.

## Verificação

- 48 testes unitários e 18 testes de integração passaram; o teste de remoção cobre todos os tipos, isolamento, edição concorrente, rollback por dependência, preservação de ocorrências e remoção atômica de transferência.
- 7 testes E2E locais passaram, incluindo confirmação obrigatória, cancelamento sem exclusão, recusa de tela desatualizada, exclusão efetiva e dependência financeira. Capturas em 390 e 1280 px.
- Lint, TypeScript e build de produção. As suítes de banco executam em sequência para não disputar a aplicação de migrations em um banco vazio.

Os testes usam banco local com sufixo `_test`, sessões locais de teste e dados sintéticos. Nenhum registro real foi removido para validar a funcionalidade.
