# O que falta do escopo

Conferência em 06/12/2026 entre o anexo funcional, o código e os incrementos documentados até Habilidades preparado localmente (migration 0017 ainda aguarda importação pelo usuário). A existência de um módulo utilizável não significa atendimento integral de todos os seus itens.

## Módulos inteiros ainda não implementados

| Módulo | Falta entregar | Referência original |
|---|---|---|

| Drive | Seleção real de arquivos/pastas, pesquisa, recentes, favoritos, atalhos com grupos/ordem/cores/ícones e arquivos dos projetos | §14 e §10 |

A integração Sheets existente não substitui um módulo de arquivos do Drive. Os atalhos devem apontar aos itens efetivamente selecionados, sem links fictícios nem exclusão do original.

## Entrega preparada, ainda não publicada

Habilidades está implementado localmente: objetivo e níveis, plano, progresso informado, sessões com data/duração/anotações/aprendizados, materiais HTTPS e vínculos a metas/hábitos/projetos. Edição, arquivo, remoção e exportação acompanham o módulo. Publicação aguarda confirmação da importação do SQL 0017; o último retorno do usuário foi “Ainda vou importar”. Ver [Habilidades](45-habilidades.md).

## Complementos dos módulos existentes

| Área | Já existe | Ainda falta |
|---|---|---|
| Home | Saudação/apelido, valores, tarefas e hábitos, percurso das metas, Constância e agenda de hoje | Widgets adicionáveis/removíveis/reordenáveis/redimensionáveis, colunas e layouts salvos, cores/ícones de widgets; resumo financeiro, foco semanal e atalhos Drive; frase cadastrada e relógio opcional |
| Daily/Weekly/Tasks | Inbox, tarefa única, datas, prioridades diárias/semanais, vínculos, observações, recorrências e quadro de status | Horários, duração e blocos de tempo; agenda dentro do planejamento diário/semanal; encerramento/revisão diária; prioridades/categorias próprias das tarefas e pesquisa textual; visão semanal de compromissos e projetos prioritários |
| Habits | Check/contagem, frequências diária/dias específicos/semanal/mensal, pausas, regras futuras, arquivo e histórico; indicadores agregados de Constância | Calendário e tendências por hábito, taxas semanais/mensais individuais, frequência personalizada, horário sugerido, descrição/observações/categoria/cores/ícones; oferta de hábitos iniciais sem execuções fictícias |
| Goals | Horizontes configuráveis, prazo, percentual informado, status, área e vínculos; percurso com evidência de execução | Metas mensuráveis por valor/quantidade/frequência/marcos, hierarquia entre objetivos, prioridade/resultado esperado próprios e demais visualizações (lista, kanban, timeline) |
| Projects | Cadastro, datas, status, área, metas, tarefas compartilhadas e progresso; lista de projetos em cards e quadro das tarefas do projeto | Prioridade/recursos/arquivos, histórico próprio e visualizações dos projetos em lista, kanban, timeline e calendário. O quadro de tarefas não é um kanban de projetos |
| Areas | Cadastro, descrição, ordem, arquivo e contagens de vínculos; acesso ao Diário da área | Visão detalhada da área com registros, objetivos, indicadores, histórico e próximos passos |
| Calendar | Leitura combinada Google/iCloud, escolha de calendários, mês e lista semanal; eventos de hoje na Home | Criar/editar/reagendar/cancelar eventos Google, sincronização periódica com reconciliação/conflitos, tarefa com horário e duração no calendário, arrastar horários e demais visões (dia, semana em grade, timeline). Escrita no iCloud é evolução adicional ao escopo inicial Google |
| Finance/Sheets | Contas, categorias, lançamentos, transferências, reserva por conta, resumo mensal, orçamento, recorrências, grade/CSV, importação e leitura/cópia da planilha original | Metas financeiras ligadas aos objetivos, relatórios e séries históricas de reserva/patrimônio, percentual de economia configurável (a referência atual é fixa em 20%), expansão do mapeamento e sincronização bidirecional restrita com identidade estável/conflitos, somente por opção explícita |
| Review | Reflexões semanais/mensais/trimestrais/anuais, rascunho/conclusão/reabertura, pesquisa e histórico preservado | Consolidação mais ampla dos módulos nas revisões e encerramento diário simples previsto no Daily. As reflexões existentes não são relatórios automáticos de toda a vida |
| Journal | Registro/nota/reflexão/aprendizado/gratidão/observação, pesquisa, filtros, histórico, vínculos, arquivo e remoção | Integrar os resultados à pesquisa global quando ela existir |
| Settings | Tema, fuso, início da semana, apelido, favoritos mobile e conexões existentes | Widgets/layouts/densidade/cores/ícones gerais, formatos/idioma/moeda configuráveis, horários, categorias de notificação, frequência/histórico de sincronização e gestão de dados completa |

## Recursos transversais ainda pendentes

- **Pesquisa global (§19):** resultados privados por tipo, incluindo tarefas, projetos, metas, hábitos, áreas, Diário, revisões e arquivos. Buscas locais de Diário/revisões não a substituem.
- **Lembretes (§20):** tarefas, hábitos, planejamento, revisões, compromissos e sincronização, com categorias e horários configuráveis. Não duplicar alertas de calendário. Push com navegador fechado exige implementação e aceite próprios.
- **Dados e recuperação (§18/§23):** a exportação JSON/CSV foi implementada em [Exportação](42-exportacao-de-dados.md). Continuam pendentes backup automático do app com cópia independente, restauração demonstrada, retenção e processo de recuperação. Backups disponíveis na hospedagem não constituem evidência de recuperação testada do app.
- **Operação e aceite (§25/§26):** observação de jobs agendados, monitoramento sem conteúdo privado, desempenho com volumes definidos, revisão de acessibilidade e teste no iPhone/dispositivos reais. Build/testes locais não provam toda a experiência instalada nem as operações reais dos provedores.

## Distribuição comercial

O acesso gratuito por contas Google já existe. Planos, limites comerciais, cobrança, cancelamento, suporte e preparação operacional para venda permanecem uma etapa futura, conforme a decisão posterior de distribuir/vender o produto. Não são pré-requisito para manter o beta gratuito.

## Ordem sugerida

1. Concluir validação de Habilidades e publicar após confirmação do SQL 0017.
2. Backup/restauração adiado por decisão expressa do usuário em 06/12/2026; retomar quando solicitado.
3. Drive e arquivos/materiais vinculados.
4. Pesquisa global reunindo os módulos existentes.
5. Widgets e visões complementares de planejamento.
6. Agenda com escrita e sincronização, seguida de notificações.
7. Relatórios/metas financeiras, acabamentos e aceite operacional completo.

A ordem é uma recomendação de execução; não remove itens do escopo. Não usar contagem de módulos ou migrations como porcentagem de conclusão.
