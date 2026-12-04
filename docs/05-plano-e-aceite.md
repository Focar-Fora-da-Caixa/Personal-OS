# Plano de implementação e aceite — versão 0.1

Data: 03/12/2026. O escopo completo permanece válido. As etapas abaixo ordenam dependências e entregam uso real progressivamente, sem classificar uma primeira versão parcial como produto concluído.

## 1. Entregas e dependências

| Entrega | Resultado verificável | Depende de |
|---|---|---|
| E0 — Especificação | Escopo preservado, arquitetura, modelo, API, interface e aceite documentados | Documento original |
| E1 — Fundação | App executável, banco local, migrations, login privado, isolamento, shell responsivo, preferências e CI | E0; conta de teste/configuração OAuth para login real |
| E2 — Primeiro uso diário | Capturar tarefa, planejar hoje/amanhã, registrar hábito e ver Home com cinco valores; dados persistem após recarregar | E1 |
| E3 — Planejamento integrado | Áreas, projetos, metas, Weekly, recorrências e indicadores coerentes; lista/kanban onde aplicável | E2 |
| E4 — Google | Autorizações separadas, Drive real, Calendar leitura/escrita com fila e conflitos, Sheets com preview/importação | E3; projeto Google e arquivos/calendário de teste |
| E5 — Vida e finanças | Contas, lançamentos, transferências, orçamento, reserva, habilidades, diário e revisões; Sheets bidirecional só se cumprir gates | E3; integração de dados depende E4 |
| E6 — Experiência completa | Layouts persistentes, busca, notificações, visualizações restantes, mobile e refinamento | E4/E5; responsividade básica já existe desde E1 |
| E7 — Entrega operacional | Deploy, backup/restauração demonstrados, exportação, segurança e percurso completo | Todas anteriores; infraestrutura escolhida |

E0 documentada; E1 publicada com login Google e preferências. E2 tem o primeiro percurso implementado e testado: captura no Inbox, planejamento hoje/amanhã, prioridades, conclusão da mesma tarefa em todos os contextos e hábitos com quantidades e histórico. Ver [uso diário](10-uso-diario.md). A etapa E3 tem um primeiro incremento de Weekly, projetos/metas e vínculos, descrito em [planejamento](11-planejamento.md); recorrências, pausas e regras futuras de hábitos avançam em [rotinas](12-rotinas.md). O percurso visual das metas está descrito em [percurso](14-percurso-das-metas.md), e o quadro compartilhado de tarefas em [kanban](15-kanban.md). A gestão de áreas está descrita em [áreas](16-areas.md). Os vínculos entre hábitos e metas são descritos em [hábitos e metas](17-habitos-e-metas.md), com publicação condicionada à migration correspondente. Metas semanais/mensais de hábitos estão descritas em [hábitos por período](18-habitos-por-periodo.md), com publicação condicionada à migration. A edição dos modelos recorrentes está descrita em [modelos](19-modelos-recorrentes.md). A primeira revisão semanal está descrita em [revisão semanal](20-revisao-semanal.md), com publicação condicionada à migration. As demais pendências permanecem nas etapas correspondentes. Gestão completa de sessões, backups automáticos e exportação continuam pendentes nas respectivas etapas; publicação não significa conclusão do produto inteiro.

## 2. Backlog executável da fundação

1. Fixar versões compatíveis de Node, Next, React, TypeScript, UI, ORM e biblioteca de autenticação; gerar lockfile. Revisar docs atuais antes de configurar. Criar scripts `dev`, `build`, `start`, `lint`, `typecheck`, `test` e migrations.
2. Configurar ambiente local com MariaDB e `.env.example` sem segredos. Validar variáveis no startup. Documentar setup sem depender de serviço pago para desenvolvimento.
3. Criar migrations de users, identities, sessions, preferences, personal_values e areas; implementar isolamento e seed idempotente por usuário. Seed de produção só contém valores e áreas do escopo; hábitos iniciais são oferecidos como seleção, sem registros de execução fictícios.
4. Login Google via biblioteca mantida, sem cadastro público, bootstrap de proprietário seguro, logout e revogação. Teste de credencial real em ambiente de teste; mocks não contam como integração validada.
5. Implementar shell responsivo, navegação, tema e estados vazios; módulos ainda não entregues ficam identificados como indisponíveis sem CRUD falso.
6. Pipeline de lint/typecheck/build e testes de isolamento; adicionar detecção de segredos no fluxo de desenvolvimento conforme ferramenta escolhida.
7. Documentar comando de backup local e restauração em banco descartável. Não ativar sync externo em testes ou ambientes restaurados.

Primeiro incremento E2 cria tasks, hábitos, planejamento e Home usando serviços compartilhados. O teste principal atravessa o produto: criar no Inbox → planejar amanhã → ver no Daily e lista de tarefas → concluir uma vez → refletir em todos os contextos sem duplicação.

## 3. Matriz de rastreabilidade do aceite original

| Nº do escopo | Critério operacional | Evidência exigida | Entrega |
|---|---|---|---|
| 1 | Login seguro e acesso privado | Sessão válida; logout; acesso anônimo e entre proprietários bloqueado | E1 |
| 2 | Cinco valores na Home | Inspeção desktop simultânea e mobile acessível | E2 |
| 3 | Personalizar widgets | Editar, salvar, recarregar, alternar layout e restaurar padrão | E6 |
| 4 | Planejar dia e semana | Persistir prioridades com limites; distribuir tarefa sem copiar | E2/E3 |
| 5 | Hábitos e histórico | Quantidade/parcial, pausas e frequência versionada com datas reais de teste | E2/E3 |
| 6 | Metas em horizontes distintos | Criar 6/24/60 meses e horizonte customizado; prazo explícito | E3 |
| 7 | Relações de metas | Área, projeto, tarefa e hábito consultáveis dos dois lados | E3 |
| 8 | Projeto/tarefa compartilham dados | Concluir em um contexto e observar mesma versão nos demais | E3 |
| 9 | Calendar integrado | Criar/editar/cancelar em calendário de teste; edição externa e conflito real | E4 |
| 10 | Atalhos reais do Drive | Selecionar arquivo/pasta; abrir alvo correto; excluir atalho sem apagar original | E4 |
| 11 | Sheets conforme contrato | Mapping, preview, importação idempotente, reorder e fonte oficial; escrita real se habilitada | E4/E5 |
| 12 | Indicadores financeiros corretos | Casos exatos com transferências, receita zero, recorrências e liquidação | E5 |
| 13 | Revisões semanais/mensais/anuais | Salvar, concluir, reabrir e pesquisar; incluir trimestral do escopo | E3/E5 |
| 14 | Pesquisa global | Tarefas, projetos, metas, hábitos, áreas, diário, revisões e arquivos com isolamento | E6 |
| 15 | Persistência e consistência | Reabrir sessão; falha de job; retry; concorrência de versão | E1–E7 |
| 16 | Desktop/mobile | Percurso em 360/768/1280/1440 px, teclado, zoom e dispositivo de referência | E1–E7 |
| 17 | Exportação | JSON versionado + CSV; IDs, relações, datas e valores conferidos; sem tokens | E7 |
| 18 | Backup | Job observado e dump restaurado em instância isolada; RPO/RTO medidos | E7 |
| 19 | Interface simples | Leo completa captura, planejamento, hábito e revisão; registrar dificuldades | E2/E6 |
| 20 | Base central compartilhada | Verificar mesma entidade/ID em módulos e integridade por FK | E1–E7 |

Além desses vinte itens: Skills deve registrar sessões e materiais; Journal deve permitir pesquisa e vínculos; Settings deve guardar preferências; notificações devem respeitar categorias/horários; visualizações de metas/projetos incluem lista, cards, kanban, timeline e calendário conforme domínio; agenda inclui dia, semana, mês, agenda e timeline. Não encerrar produto completo antes desses pontos do escopo.

## 4. Testes que protegem comportamento

### Domínio e banco

- Isolamento: usuário B não lê, relaciona, altera ou pesquisa registros de A, incluindo junções, jobs, exports e arquivos.
- Tarefa única: Daily/Weekly/projeto/meta referenciam mesmo ID; adiar não cria cópia; completar duas vezes é seguro; edição concorrente retorna conflito.
- Hábitos: diário, dias específicos, N/semana, mensal, customizado; mudança de frequência não reescreve passado; pausas, fim de mês e timezone.
- Calendário: dia inteiro com fim exclusivo, série recorrente e exceção cancelada; reagendamento em timezone com horário de verão mesmo que o usuário padrão use São Paulo.
- Financeiro: receita de R$ 1.000,00 e despesa de R$ 600,00 dão saldo mensal de R$ 400,00 e meta de R$ 200,00 a 20%; transferência de R$ 200,00 para reserva não muda receitas/despesas; reserva depende de saldo real. Valores negativos, conta/moeda divergente e importação duplicada são rejeitados.
- Fila: worker morre depois de chamada externa e antes do commit local; retomada não duplica evento/lançamento. Lease expirado não permite dois efeitos concorrentes sem reconciliação.

### Contratos externos

Testar com adapters controlados para falhas, além de sandbox real Google: paginação, token 410, refresh revogado, 403 de ACL, 429, timeout ambíguo, 412 e alteração externa. Sheets: mover linha, repetir ID, mudar cabeçalho, fórmula, formato decimal, linha removida e edição nos dois lados. Confirmar que permissão limitada realmente impede o que a UI promete limitar.

### Interface e operação

E2E dos percursos centrais; inspeção visual e teclado; build e typecheck. Medir desempenho com ambiente/volume definidos. Exportar e comparar contagens/relacionamentos; restaurar backup isolado, mantendo jobs externos suspensos. Distinguir validação automatizada de avaliação de uso feita por Leo.

## 5. Decisões pessoais e comerciais pendentes

| Tema | Recomendação para começar | Quando precisa ser decidido |
|---|---|---|
| Nome | Manter Personal OS provisório | Antes de domínio/identidade pública |
| Identidade visual | Tema neutro, claro/escuro, fonte de sistema | Antes de refino visual E6 |
| Proprietário | Login Google privado de Leo | Credencial/conta necessária para E1 real |
| Hospedagem e orçamento | Business Web Hosting existente, Next.js + MariaDB + cron; custo adicional zero como meta | Antes do deploy, confirmar limites específicos de execução e backup |
| Financeiro atual | Local para novos dados; Sheets importável | Antes de mapear/importar planilha real |
| Bidirecional Sheets | Desligado até aba, IDs e autoridade definidos | Antes de qualquer escrita na planilha |
| Início da semana / moeda | Segunda-feira, pt-BR, BRL, São Paulo | Configurável no onboarding |
| Notificações | In-app primeiro; push opcional e discreto | Antes de solicitar permissão externa |
| Backup | Diário/30 dias, cópia independente | Validar custo, provedor e restauração antes de E7 |
| Retenção / exclusão | Arquivar por padrão; expurgo confirmado | Definir prazos antes de armazenar dados reais em produção |

Essas pendências não impedem preparar código e ambiente local. Conta Google, orçamento e regras sobre a planilha exigem informação de Leo no momento em que a entrega depender delas; não adivinhar ou contratar serviços.

## 6. Definition of Done de cada entrega

Comportamento utilizável e persistente; entrada validada; autorização por operação; erros e estados vazios claros; responsividade/teclado; migration e seed quando aplicável; testes pertinentes aprovados; documentação atualizada; nenhuma credencial ou dado fictício apresentado como real. Integração só é marcada como validada após operação real controlada. Backup só é marcado como recuperável após restauração demonstrada.

Ao encerrar uma entrega, registrar: funcionalidades implementadas, evidências de teste, limitações conhecidas e próxima fatia. Não usar o avanço da documentação como evidência de funcionamento da aplicação.
