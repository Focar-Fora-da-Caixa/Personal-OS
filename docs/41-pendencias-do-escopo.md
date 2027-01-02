# O que falta do escopo

Conferência inicial em 06/12/2026, atualizada em 08/12/2026. Cobertura funcional estimada em **cerca de 70% (65–75%)**, com critério e limites em [Estado do escopo](59-estado-do-escopo.md). A existência de um módulo utilizável não significa atendimento integral de todos os seus itens.

## Entregas implementadas e aceite pendente

Habilidades, Drive, pesquisa global e blocos personalizáveis da Home estão implementados. O usuário confirmou a importação das migrations 0017, 0018 e 0019 em 07/12/2026. O pacote foi publicado em 07/12/2026, com CI aprovado e deploy Hostinger concluído (01a25060-ea7e-72e0-90b0-3fc774458b01). O aceite de uso em contas reais permanece pendente para as integrações. O pacote aplicado 0017–0019 parte da 0016; detalhes em [Habilidades](45-habilidades.md), [Drive](46-drive-e-arquivos.md) e [Pesquisa global](47-pesquisa-global.md). A busca não acrescenta SQL; a configuração da Home acrescenta 0019, conforme [Home personalizável](48-home-personalizavel.md). [Resumo financeiro e foco semanal](49-resumos-financeiro-e-semanal.md) usam a mesma estrutura, sem nova migration.

Habilidades inclui plano, sessões e materiais. Drive inclui seleção de arquivos/pastas reais no Picker, metadados verificados, atalhos, grupos, favoritos, busca e recentes locais, ícones/cores/ordem, Home e vínculos com projetos/habilidades. Busca de outros itens acontece no Picker; pastas abrem no Google. O aceite com as permissões reais ainda está pendente.

## Complementos dos módulos existentes

| Área | Já existe | Ainda falta |
|---|---|---|
| Home | Saudação/apelido, valores, tarefas e hábitos, percurso das metas, Constância, agenda de hoje e arquivos; blocos ocultáveis/reordenáveis, largura e colunas salvas por conta; resumo financeiro e foco semanal opcionais | Novos tipos de widgets, altura livre, arrastar e soltar, múltiplos layouts nomeados e cores/ícones por bloco; frase cadastrada e relógio opcional |
| Daily/Weekly/Tasks | Inbox, tarefa única, datas, prioridades diárias/semanais, vínculos, observações, recorrências e quadro de status; compromissos Google/iCloud e blocos locais de tarefas dentro do dia/semana; horário, duração estimada, resumo de estimativas, encerramento diário com rascunho/histórico e [filtros de tarefas](57-filtros-de-tarefas.md) por busca, área, projeto, status e data | Arrastar/reagendar blocos, padrões de horário nas séries; prioridades/categorias próprias das tarefas, ordenação e paginação adicionais; visão de projetos prioritários na semana |
| Habits | Check/contagem, frequências diária/dias específicos/semanal/mensal, pausas, regras futuras, arquivo e histórico; indicadores agregados de Constância e [calendário mensal por hábito](56-calendario-por-habito.md), com consulta/edição histórica | Tendências por hábito, taxas semanais/mensais individuais, frequência personalizada, horário sugerido, descrição/observações/categoria/cores/ícones; oferta de hábitos iniciais sem execuções fictícias |
| Goals | Horizontes configuráveis, prazo, percentual informado, status, área e vínculos; percurso com evidência de execução; [quantidade/valor e histórico](60-metas-mensuraveis.md), com SQL 0021 confirmado em 08/12/2026 e entrega liberada para publicação | frequência/marcos, hierarquia entre objetivos, prioridade/resultado esperado próprios e demais visualizações (lista, kanban, timeline) |
| Projects | Cadastro, datas, status, área, metas, tarefas compartilhadas e progresso; [projetos em cards, lista e quadro por status](58-projetos-lista-e-quadro.md), filtros de busca/área/status e quadro independente das tarefas do projeto | Prioridade/recursos além dos atalhos Drive, histórico próprio, timeline, calendário e drag and drop. O quadro de projetos já permite mover por formulário |
| Areas | Cadastro, descrição, ordem, arquivo e contagens; [visão por área](55-visao-por-area.md) com projetos, metas, tarefas diretas/pelos projetos, hábitos, paginação e Diário contextual | Indicadores de tendência, histórico unificado de alterações e próximos passos sugeridos |
| Calendar | Leitura combinada Google/iCloud, escolha de calendários, mês, dia e semana em grade e lista semanal; eventos de hoje na Home e compromissos no planejamento diário/semanal; escrita Google opcional em eventos comuns sem convidados e ocorrências individuais | Participantes/convites e séries inteiras; sincronização periódica com reconciliação/conflitos, arrastar horários e timeline. Os blocos locais de tarefas com horário/duração já são exibidos. Escrita no iCloud é evolução adicional ao escopo inicial Google |
| Finance/Sheets | Contas, categorias, lançamentos, transferências, reserva por conta, resumo mensal, orçamento, recorrências, grade/CSV, importação e leitura/cópia da planilha original | Metas financeiras ligadas aos objetivos, relatórios e séries históricas de reserva/patrimônio, percentual de economia configurável (a referência atual é fixa em 20%), expansão do mapeamento e sincronização bidirecional restrita com identidade estável/conflitos, somente por opção explícita |
| Review | Encerramento diário e reflexões semanais/mensais/trimestrais/anuais, rascunho/conclusão/reabertura, pesquisa e histórico preservado | Consolidação mais ampla dos módulos nas revisões. As reflexões existentes não são relatórios automáticos de toda a vida |
| Journal | Registro/nota/reflexão/aprendizado/gratidão/observação, pesquisa local e global, filtros, histórico, vínculos, arquivo e remoção | Aceite em conta real da pesquisa e dos vínculos |
| Settings | Tema, fuso, início da semana, apelido, favoritos mobile e conexões existentes | Múltiplos layouts/densidade/cores/ícones gerais, formatos/idioma/moeda configuráveis, horários, categorias de notificação, frequência/histórico de sincronização e gestão de dados completa |

## Recursos transversais ainda pendentes

- **Pesquisa global (§19):** publicada, com resultados privados por tipo, filtros, paginação e acesso por teclado. Aceite de uso em conta real ainda pendente, conforme [Pesquisa global](47-pesquisa-global.md).
- **Lembretes (§20):** tarefas, hábitos, planejamento, revisões, compromissos e sincronização, com categorias e horários configuráveis. Não duplicar alertas de calendário. Push com navegador fechado exige implementação e aceite próprios.
- **Dados e recuperação (§18/§23):** a exportação JSON/CSV foi implementada em [Exportação](42-exportacao-de-dados.md). Backup/restauração adiado por decisão expressa do usuário; continuam pendentes backup automático do app com cópia independente, restauração demonstrada, retenção e processo de recuperação. Backups disponíveis na hospedagem não constituem evidência de recuperação testada do app.
- **Operação e aceite (§25/§26):** observação de jobs agendados, monitoramento sem conteúdo privado, desempenho com volumes definidos, revisão de acessibilidade e teste no iPhone/dispositivos reais. Build/testes locais não provam toda a experiência instalada nem as operações reais dos provedores.

## Distribuição comercial

O acesso gratuito por contas Google já existe. Planos, limites comerciais, cobrança, cancelamento, suporte e preparação operacional para venda permanecem uma etapa futura, conforme a decisão posterior de distribuir/vender o produto. Não são pré-requisito para manter o beta gratuito.

## Ordem sugerida

1. Refinar a interface com os relatos de uso e fazer aceite de Habilidades, Drive, pesquisa e Home com Google real. O pacote SQL 0017–0019 já foi importado e publicado.
2. Backup/restauração adiado por decisão expressa do usuário em 06/12/2026; retomar quando solicitado.
3. Refinar arquivos conforme o aceite real; seleção de pastas não importa automaticamente seu conteúdo.
4. Validar dia/semana em grade e compromissos dentro do planejamento ([entrega](51-agenda-dia-semana-planejamento.md)); complementar horários/duração das tarefas e demais visões.
5. Consolidar personalização e demais visões de planejamento.
6. Validar a [escrita Google opcional](52-google-calendar-escrita.md) com consentimento real; validar [horários/duração das tarefas](53-horarios-e-duracao-das-tarefas.md) com a 0020 confirmada; validar o [encerramento diário](54-encerramento-diario.md) sem SQL novo; seguir com sincronização e notificações.
7. Relatórios/metas financeiras, acabamentos e aceite operacional completo.

A ordem é uma recomendação de execução; não remove itens do escopo. Não usar contagem de módulos ou migrations como porcentagem de conclusão.

## Extensões solicitadas em 09/12/2026

- [Notas e iCloud](63-notas-e-icloud.md): descartado pelo usuário, fora do escopo ativo. Notas próprias também não foram aprovadas.
- [Início do navegador](64-inicio-do-navegador.md): primeira extensão de nova aba implementada e testada localmente em 22/12. Favoritos/pastas nativos do Chrome e guia sincronizado por conta; SQL 0024 importado com sucesso em 24/12; publicação autorizada. Instalação de desenvolvimento, sem Chrome Web Store. Contrato e limites em [72](72-extensao-chrome.md).

Essas adições não alteram retroativamente o denominador nem a estimativa de 70% do documento original. Elas entram como evolução adicional; não significam que novas telas já estejam entregues.

## Identidade e Minha direção — aprovado em 13/12/2026

[Identidade e os três cartazes](66-identidade-e-minha-direcao.md) entram como evolução adicional, ainda não implementada. Identidade reúne valores, qualidades desejadas e sua expressão em comportamentos. Metas e hábitos recebem vínculos com essas qualidades, sem duplicar os registros atuais.

O Início terá as perspectivas Meu dia e Minha direção: execução diária como padrão inicial, com resumo compacto da direção no topo, e visão visual Objetivo → Identidade → Rotina. A escolha de qual visão abrir primeiro entra depois. Não substituir a Home atual antes de validar a nova experiência.

## Atalhos próprios — 24/12/2026

[Botões e pastas do Pepu](73-atalhos-pessoais-do-navegador.md) implementados e testados localmente na extensão 0.2.0, separados dos favoritos do Chrome. SQL 0025 confirmado sem erros e versão 0.2.0 publicada em 30/12/2026.

## Assistentes externos — 30/12/2026

[Integração por usuário com a Muse](74-assistentes-externos-e-muse.md) adicionada ao escopo. Começar com leitura autorizada e revogável, depois escrita limitada; conector ainda não implementado. [Documento completo para análise externa](75-pepu-visao-completa-para-analise-externa.md) preparado sem dados pessoais ou credenciais.

## API de assistentes — Fase 1, 30/12/2026

Implementação da [API BYO-AI](76-api-de-assistentes-fase-1.md) preparada a partir da especificação enviada pela Muse: PAT por usuário, digest, consulta de tarefas e escrita protegida de tarefas/Inbox. SQL 0026 importado pelo usuário; publicação autorizada. [Guia de conexão](77-conectar-muse-api-fase-1.md). Fases 2 e 3, webhooks e MCP ainda pendentes.

## Sincronização periódica — 31/12/2026

[Primeira entrega](78-sincronizacao-periodica.md): recorrências agendadas, verificação de acesso a calendários e Sheets, atualização gradual dos metadados Drive e avisos centralizados. SQL 0027–0028 preparado e testado. Publicação depende da confirmação de importação, e execução periódica depende da configuração do Cron Jobs. Reconciliação completa de eventos e conteúdo continua pendente. A análise da Muse foi aprovada pelo usuário e a sequência de trabalho segue sincronização, lembretes, gestão da conta, API, onboarding, simplificação do dia e fechamento do ciclo.

## Lembretes — 01/01/2027

[Web Push e integração de horários com a Muse](79-lembretes-e-notificacoes.md): categorias por dispositivo, consentimento explícito, deduplicação, teste e revogação, implementados localmente. SQL 0029 e chaves VAPID necessários para publicação/ativação. Aceite real no navegador e no iPhone permanece pendente; eventos externos continuam com seus próprios alertas. Gestão da conta é o próximo bloco.
