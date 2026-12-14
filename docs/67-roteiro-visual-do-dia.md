# Roteiro visual do dia

Pedido e implementação preparados em 14/12/2026. **Importação do SQL 0022 confirmada pelo usuário em 14/12/2026; entrega liberada para publicação.** Não requer API externa nova nem serviço pago.

## Experiência

Em Meu dia, um roteiro organiza momentos em sequência: por exemplo, caminhar com Deus → devocional → guitarra → revisar o dia → Modo Digital → Focar → treino → preparar amanhã. Esses nomes são um exemplo pessoal, não dados obrigatórios nem padrões criados para todas as contas.

`/daily/routine` edita o modelo reutilizável. Cada momento tem nome, ordem, horário opcional, hábitos e um foco de projeto ou área. Atalhos opcionais levam ao Inbox ou ao dia seguinte. Reordenação usa botões acessíveis de subir/descer, inclusive no celular. Limite inicial: 16 momentos, com até 40 vínculos de cada tipo por momento.

`/daily` aplica explicitamente o modelo à data selecionada. O roteiro aparece antes da agenda, com momentos expansíveis e marcação visual do momento seguinte. A agenda integrada existente permanece disponível abaixo, acessível pelo atalho no cabeçalho. Horários de momentos são referências locais; não alteram eventos Google/iCloud.

`/daily/routine?date=AAAA-MM-DD` personaliza somente esse dia; permite também selecionar tarefas específicas já planejadas para a data. Encerrar ou pular um bloco sinaliza a passagem pelo momento. Tarefas e hábitos possuem seus próprios controles e continuam pendentes quando não realizados. Encerrar blocos não concede XP.

A Home preserva os widgets escolhidos e ganha um resumo compacto do roteiro quando há blocos na data. Meu dia continua a perspectiva inicial; Minha direção apresenta os três cartazes ligados por dados reais. A edição de valores preserva seus IDs e códigos, e cada qualidade pode ser removida preservando metas e hábitos.

## Modelo e invariantes

SQL 0022 acrescenta cinco tabelas, sem mudar campos ou registros existentes:

- `identity_traits`: qualidade, prática observável, valor opcional e versão.
- `identity_goals` e `identity_habits`: vínculos relacionais com chaves compostas por proprietário; remoções de metas/hábitos/qualidades eliminam somente os vínculos.
- `day_flow_templates`: um modelo por conta.
- `day_flows`: uma cópia independente por conta e data.

Os blocos usam JSON tipado e validado no servidor somente para metadados de apresentação e referências. Não armazenam cópias do conteúdo de tarefas/hábitos. As relações da identidade são tabelas relacionais porque representam o encadeamento do produto, não um layout.

Salvar e aplicar o roteiro bloqueiam o proprietário e conferem a versão. Duas abas não podem sobrescrever o mesmo estado silenciosamente. Rascunhos são preservados quando o servidor rejeita uma versão antiga. Dias futuros não aceitam encerramento/pulo de blocos.

Aplicar o modelo cria um dia novo, sem substituir roteiros já existentes. A cópia reinicia estados e não transporta IDs de tarefas concretas. Alterar ou remover o modelo preserva os dias já planejados. Referências arquivadas não são aplicadas a dias novos; o editor permite desvincular referências que ficaram indisponíveis.

Focos reúnem apenas tarefas da data. Tarefas específicas têm preferência sobre focos amplos. Tarefas e hábitos aparecem no máximo uma vez no roteiro; os itens não atribuídos ficam em Fora dos blocos. A frequência/pausa do hábito continua sendo resolvida pelo mecanismo existente. Nenhum foco remarca uma tarefa automaticamente.

Remover tarefa, hábito, projeto ou área limpa suas referências nos roteiros na mesma transação e avança a versão dos roteiros afetados. Remover um roteiro não remove nenhuma execução. Identidade e os cinco conjuntos novos entram na exportação privada da conta; qualidades também entram na pesquisa global. Favoritos mobile podem incluir Identidade.

## Validação e publicação

Arquivo incremental local: `docs/local/releases/pepu-os-identity-day-flow-0022-20261214.sql`, gerado após a migration 0021. Selecionar primeiro o banco `u278354893_personal_os` no phpMyAdmin e interromper a importação no primeiro erro. Não repetir após falha parcial. O arquivo inclui guarda do histórico exato 0000–0021 e bloqueia repetição.

O arquivo exato foi aplicado em banco temporário MariaDB 11.4 com baseline 0021 e registros sintéticos preexistentes: usuário, área, meta, hábito e planejamento preservados, cinco tabelas novas vazias, diário com 23 migrations; uma segunda importação foi bloqueada antes de DDL persistente. O banco temporário foi removido após o teste.

Testes de domínio cobrem atribuição sem duplicatas, prioridade de tarefas específicas, cópia independente e referências removidas. Testes de integração cobrem isolamento por conta, vínculos, valores preservados, concorrência, dias futuros, exportação, pesquisa e remoção. O fluxo visual usa conta Google sintética local, com telas desktop e 390 px, criação, marcação compartilhada, reordenação e preservação de rascunho conflitante. Isso não substitui aceite em um iPhone físico ou em contas Google reais.

Após confirmar a importação, integrar a branch nos dois repositórios e verificar CI/deploy antes de declarar disponibilidade. A reconciliação mysql2 3.26.4 inclui manifesto e lockfile; não representa encerramento de todos os alertas Hostinger.

## Fora desta entrega

Sem horários obrigatórios, calendário automático por blocos, arrastar/redimensionar intervalos, notificações, nova pontuação de identidade, escada de objetivos, extensão Chrome ou app iOS nativo. O roteiro funciona com os projetos contínuos e com prazo já existentes. A escolha da perspectiva inicial continua uma evolução posterior.

Conferência final local: lint e build aprovados, 103 testes unitários, 35 de integração e 4 fluxos de navegador aprovados (roteiro/identidade, pesquisa, layout da Home e resumos da Home). Evidências e prévias sintéticas estão em `docs/local/releases/identity-day-flow-20261214/`, fora do repositório público.
