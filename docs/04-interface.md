# Interface e componentes — versão 0.1

Especificação de interface, ainda sem telas implementadas ou identidade visual aprovada. Produto desktop como uso principal; estrutura responsiva desde a fundação. Direção: clareza, tipografia legível, superfícies neutras, contraste forte e pouco ruído.

## 1. Navegação e rotas

| Rota | Uso principal |
|---|---|
| `/` | Home, valores e síntese acionável |
| `/daily?date=` | Prioridades, tarefas, hábitos e agenda do dia |
| `/weekly?week=` | Três prioridades, distribuição de tarefas e revisão |
| `/habits` | Lista, histórico e frequência |
| `/goals` / `/goals/[id]` | Horizontes, métricas e relações |
| `/areas` / `/areas/[id]` | Contexto da área e seus registros |
| `/projects` / `/projects/[id]` | Execução e recursos do projeto |
| `/tasks` / `/inbox` | Lista central e captura sem classificação obrigatória |
| `/calendar` | Dia, semana, mês e agenda; timeline em incremento posterior |
| `/finance` | Resumo, lançamentos, contas, orçamento e projeções |
| `/drive` | Atalhos e arquivos autorizados |
| `/skills` / `/skills/[id]` | Plano, recursos e sessões |
| `/journal` | Registros e busca privada |
| `/reviews` / `/reviews/[id]` | Histórico e formulário de revisão |
| `/settings` | Preferências, layouts, conexões, dados e sessões |

Sidebar agrupada em Hoje (Home, Daily, Inbox, agenda), Planejamento (Weekly, tarefas, projetos, metas, hábitos, áreas), Vida (finanças, habilidades, diário, revisões, arquivos). Usuário pode recolher grupos. Navegação completa não exige quinze itens simultaneamente abertos.

Mobile: acesso fixo a Hoje, tarefas, hábitos e agenda, botão de captura e menu para demais módulos. Links diretos e filtros refletem URL. Voltar preserva contexto; mudanças não salvas pedem decisão ao sair quando houver risco real de perda.

## 2. Home

Ordem padrão proposta:

1. Saudação, data, pesquisa e captura rápida; relógio opcional desligado inicialmente.
2. Cinco valores sempre presentes, em cinco colunas no desktop, sem carrossel. No mobile, grade com quebra e leitura completa, sem ocultar valores atrás de interação.
3. Daily Overview como bloco dominante: prioridade principal, tarefas e hábitos previstos; agenda ao lado no desktop.
4. Weekly Focus e projetos em destaque.
5. Metas por horizonte e áreas da vida.
6. Finanças e atalhos reais do Drive.

Resumo de finanças pode ocultar números por preferência. Frase inspiradora só aparece quando cadastrada com fonte; nunca citações inventadas. Áreas mostram itens vinculados e próximos passos, sem dar “nota de vida” arbitrária.

Não mostrar dezenas de gráficos por padrão. Resumo diário e cada widget oferecem uma ação clara: “Planejar amanhã”, “Capturar tarefa”, “Registrar hábito” ou “Revisar semana”. Widget sem dados explica a primeira ação.

## 3. Componentes reutilizáveis

| Componente | Contrato e responsabilidade |
|---|---|
| `AppShell` / `Sidebar` / `MobileNav` | Navegação, landmarks semânticos e preferência de expansão |
| `PageHeader` | Título real, contexto, filtros e ação principal |
| `QuickCapture` | Captura com título obrigatório; processamento posterior |
| `CommandMenu` | Busca global por tipo; atalho com alternativa visível |
| `TaskRow` / `TaskEditor` | Mesmo comportamento de conclusão e edição em qualquer módulo |
| `EntityPicker` | Seleção acessível de área, projeto, meta e arquivo, com busca paginada |
| `PrioritySlots` | Slots com limites de Daily/Weekly; selecionar tarefas existentes |
| `HabitCheck` / `HabitHistory` | Booleano ou quantidade com unidade; frequência e pausas respeitadas |
| `CalendarSurface` / `TimeBlockEditor` | Camadas local/remota; timezone e dia inteiro explícitos |
| `MetricInput` / `ProgressIndicator` | Unidade, base, alvo, estado sem dados e regra de cálculo |
| `MoneyInput` / `MoneyDisplay` | Conversão decimal exata e moeda explícita |
| `ReviewForm` | Template versionado, rascunho e conclusão explícita |
| `WidgetFrame` / `WidgetRegistry` | Título, ações, tamanhos permitidos, loader e configuração validada |
| `SyncStatus` / `ConflictDialog` | Última sincronização, pendência, erro e escolha entre versões |
| `EmptyState` / `ErrorState` | Ação útil, mensagem específica, retry quando seguro |
| `ConfirmDialog` | Consequência concreta, confirmação para exclusão definitiva ou efeito externo |

Primitivas: Button, Input, Select/Combobox, Checkbox, Dialog/Sheet, Tabs, Tooltip, Toast, Skeleton, DataTable e DatePicker. Introduzir apenas conforme uso. Estado de servidor é a fonte de dados; componentes não mantêm cópias independentes de listas de tarefas. Atualização otimista apenas em ações reversíveis, com rollback e erro visível; dinheiro, conflitos e exclusão remota aguardam confirmação do servidor.

## 4. Registro de widgets e layouts

Cada tipo registra `kind`, `configVersion`, schema de config, tamanhos mínimo/máximo, capacidades exigidas, loader autorizado e componente. Tipos iniciais: daily, habits, calendar, weekly, goals, areas, finance e drive-shortcuts. Não permitir scripts, HTML ou queries arbitrárias em configuração.

Desktop usa grade de 12 colunas; tablet 6; mobile uma coluna com ordem explícita. Layout guarda coordenadas por breakpoint. Redimensionamento tem limites por widget; ocultar widget não exclui dados. Colisões resolvidas deterministicamente pelo editor; servidor valida limites e integridade antes de salvar.

Editor tem modo explícito, salvar/cancelar e alternativa ao drag: mover acima/abaixo, coluna e tamanho por controles de teclado. Salvar usa expectedVersion, sem sobrescrever edição aberta em outra aba. Layouts têm nome; apenas um ativo. Restaurar padrão preserva o anterior até confirmação. Migração de config desconhecida aplica fallback seguro com aviso, sem perder o layout original.

## 5. Tokens e acessibilidade

Propor tokens semânticos de cor (background/surface/text/muted/border/accent/danger/success), espaçamento em escala curta, raios discretos e tipografia com fonte de sistema inicialmente. Temas claro, escuro e sistema; cores escolhidas pelo usuário são normalizadas para manter contraste. Ícones vêm de uma única biblioteca e sempre têm rótulo quando a função não é óbvia.

Alvo WCAG 2.2 AA: contraste 4,5:1 para texto comum, foco visível, navegação por teclado, labels e erros associados, diálogos com gestão de foco e retorno ao acionador. Não depender só de cor. Respeitar reduced-motion. Alvos de toque preferencialmente 44 px. Verificar pelo menos 360, 768, 1280 e 1440 px, zoom 200% e teclado sem mouse.

Calendário, gráfico e drag and drop têm alternativa em lista/formulário. Ícones decorativos ficam fora da leitura. Toasts não substituem erro persistente de formulário. Datas são anunciadas por inteiro para leitores de tela.

## 6. Estados de experiência obrigatórios

| Situação | Experiência |
|---|---|
| Primeiro acesso | Valores e áreas iniciais reais; sem métricas inventadas; criar primeira tarefa e hábito |
| Sem integração | Conectar é opcional, widget explica o benefício |
| Carregando | Skeleton localizado; não bloquear todo o shell |
| Sem dados | Texto específico e ação para começar |
| Falha de rede | Preservar formulário em memória e permitir retry seguro |
| Credencial revogada | “Reconectar Google”; restante do sistema continua disponível |
| Mudança pendente | “Salvo no Personal OS; aguardando Google” |
| Conflito | Base, sua alteração, alteração remota e consequências da resolução |
| Arquivo inacessível | Atalho preservado com aviso e opção de religar |
| Score sem planejamento | Sem percentual e sem mensagem de culpa |

## 7. Pesquisa e notificações

Busca começa por texto com filtros e agrupamento por tipo, incluindo diário e revisões com autorização idêntica às telas. Abrir resultado mantém contexto; título e tipo bastam, sem expor trecho íntimo desnecessariamente.

Notificações inicialmente dentro do app, com resumo e preferências por categoria. Web push é opt-in posterior, com permissão solicitada por ação do usuário, quiet hours e deduplicação. Não prometer alertas com navegador fechado antes de entregar infraestrutura correspondente. Não duplicar automaticamente lembrete já gerenciado no Google Calendar. Conteúdo financeiro e diário não aparece em push por padrão.

O layout final, paleta e densidade serão avaliados no primeiro protótipo navegável; não bloqueiam modelagem e regras de domínio.
