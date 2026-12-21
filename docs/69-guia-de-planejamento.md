# Guia de planejamento

Direção aprovada e implementação preparada em 19/12/2026. **Importação do SQL 0023 confirmada pelo usuário em 21/12/2026; entrega liberada para publicação. A extensão Chrome fica para depois desta entrega.**

## Experiência

Uma faixa compacta nas páginas privadas mostra Semana → Dia → Em andamento → Encerramento e uma próxima ação principal. Verde representa conclusão, amarelo atenção atual e neutro uma etapa futura, adiada ou pulada. O guia não usa vermelho para cobrar hábitos ou planejamento. Tarefas realmente atrasadas mantêm a sinalização existente.

O usuário pode navegar pelo app normalmente, abrir qualquer etapa, adiar ou pular conscientemente. Não há bloqueio de favoritos/funções nem popup obrigatório novo. Horários e ativação ficam em `/settings/guide`; `/guide` continua acessível para uso manual.

Os horários iniciais são 07:00 para preparar o dia, 20:00 para encerrar e 18:00 na véspera do início da semana. O dia e os horários podem ser ajustados no fuso já configurado no Pepu. O dia escolhido da semana prepara a semana que começa em seguida; se coincidir com o início dela, prepara a própria semana. Os limites desta primeira versão seguem datas civis, com preparação antes do encerramento no mesmo dia.

A orientação muda ao entrar no app, navegar/mutar registros e voltar à aba. Enquanto visível, a faixa consulta o estado privado a cada 90 segundos, evitando pedidos em abas ocultas e preservando a última orientação em falhas de rede. Não há push, email ou lembrete com o app fechado nesta entrega.

## Preparação explícita

O fluxo de dia/semana possui três passos: conferir compromissos (e objetivos na semana), escolher foco/prioridades e confirmar. Apenas possuir tarefas ou um planejamento legado não marca a etapa como concluída. Uma intenção escrita, uma prioridade válida ou descanso deliberado permite confirmar; não é necessário inventar tarefas.

O guia reutiliza o planejamento diário/semanal existente. Notas e prioridades são salvas junto com a confirmação em uma única transação, mantendo IDs e regras atuais. São preservados rascunhos em validação e conflito de versão, inclusive com duas abas. Enter durante os primeiros passos não confirma o planejamento por acidente.

Na preparação diária, é possível capturar uma tarefa para a data sem sair do fluxo, aplicar o modelo de roteiro existente e consultar pendências anteriores. Adicionar uma tarefa não apaga o foco que está sendo escrito. Metas, agenda e roteiro continuam sendo os registros originais do app.

## Próximo passo

A semana passa a mirar o período seguinte quando chega o momento semanal escolhido; não vira uma fila de semanas antigas pendentes. A preparação do dia usa hoje; preparar amanhã antecipadamente também é permitido. Períodos antigos não são reabertos automaticamente.

No horário de encerramento, revisar o dia recebe prioridade sobre uma preparação tardia. O encerramento só fica verde quando a revisão diária existente foi realmente concluída. Ao encerrar, o guia propõe preparar amanhã; se amanhã já estiver preparado, não repete a proposta.

A execução permite atualizar as mesmas tarefas, hábitos e blocos. Inclui tarefas anteriores ainda pendentes. Confirmar um plano ou encerrar um bloco não marca ações como realizadas e não concede XP adicional. Pular/adiar a preparação ainda permite seguir para a execução. A conclusão do período não apaga pendências nem as muda de data.

Adiamento e pulo pertencem à etapa e ao período escolhido. Retomar incrementa a versão sem apagar o registro, evitando que uma aba antiga sobrescreva a nova decisão. Novos períodos começam com suas próprias etapas. Reabrir uma revisão diária reativa o encerramento do guia, pois o estado é lido da revisão atual.

## Dados e arquitetura

Migration 0023 acrescenta somente `guide_preferences` (horários, ativação e versão por conta) e `guide_steps` (etapa/período, confirmação/adiamento/pulo, plano associado e versão). Não altera dados existentes nem transforma registros legados em confirmações automáticas.

A resolução do próximo passo é uma função de domínio com relógio e fuso explícitos. O repositório combina essa regra com dados privados existentes; a interface apresenta o resultado. `GET /api/v1/guide` exige a sessão do usuário e responde com cache privado/no-store. Não aceita selecionar outro usuário por parâmetro. É um contrato de leitura reutilizável; autenticação própria da futura extensão ainda não foi implementada.

Os serviços de gravação do planejamento foram separados em operações transacionais reutilizáveis. A confirmação guiada usa as mesmas validações de prioridade, proprietário, data e versão dos formulários já existentes. A tabela de confirmação não possui cópias de tarefas/hábitos/notas. Confirmações associadas a um plano removido são invalidadas na mesma transação de remoção; remover uma confirmação preserva o planejamento e as execuções.

As duas tabelas entram na exportação privada. Etapas do guia podem ser removidas pela gestão de registros. Preferências do guia são editáveis como as demais configurações da conta. Alterações de horários não apagam o histórico.

## Validação e publicação

Arquivo: `docs/local/releases/pepu-os-guided-planning-0023-20261219.sql`. Incremental após 0022; selecionar primeiro `u278354893_personal_os` no phpMyAdmin, interromper no primeiro erro e não repetir após falha parcial.

O arquivo exato foi testado contra baseline 0022 em MariaDB temporário: registros de usuário, área, meta, planejamento, identidade e roteiros preservados; duas tabelas novas vazias, diário com 24 migrations e repetição bloqueada antes de DDL persistente. O banco temporário foi removido ao terminar.

Testes de domínio cobrem horários/fusos/DST, início da semana, confirmação real, descanso, adiamento/pulo e transição para amanhã. Integração cobre gravação atômica, prioridades de outro usuário rejeitadas sem gravação parcial, concorrência, confirmação antiga, exportação e remoção. A conferência de interface usa contas sintéticas locais e larguras desktop/mobile; não substitui aceite em iPhone físico ou conta Google real.

Após confirmar a importação, publicar a branch nos dois `main`, conferir CI e recursos HTTPS. A confirmação foi recebida em 21/12/2026; as evidências de implantação são registradas no recibo local da entrega.

Conferência local concluída: lint e build aprovados; 111 testes unitários, 36 de integração e sete cenários de navegador verificados (guia, encerramento, uso diário, Home/layout, Home/resumos, identidade/roteiro e personalização). Prévias e logs em `docs/local/releases/guided-planning-20261219/`.
