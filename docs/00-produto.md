# Visão do produto

Personal OS é uma aplicação web pessoal e independente que reúne planejamento, execução e revisão de objetivos. O princípio central é facilitar a vida sem transformar a organização em uma obrigação adicional.

## Módulos do escopo completo

Home, Daily, Habits, Weekly, Goals, Areas, Projects, Tasks, Calendar, Finance, Review, Drive, Skills, Journal e Settings. Os módulos compartilham uma base relacional; uma tarefa não é copiada para cada visualização.

A Home mantém cinco valores fundamentais visíveis: disciplina, constância, confiança, confiabilidade e temperança. O sistema deve apoiar evolução progressiva, equilíbrio e revisão, sem rankings entre pessoas ou mensagens de culpa.

As integrações previstas são Google Calendar, iCloud Calendar, Drive e Sheets, com autorização incremental e fonte oficial definida por tipo de dado. Arquivos permanecem no Drive. Eventos externos pertencem ao Calendar. Sincronização financeira exige mapeamento, identidade estável, validação e tratamento de conflitos.

O produto contempla planejamento diário/semanal, hábitos com frequência e histórico, metas em diferentes horizontes, projetos, tarefas, finanças, estudo de habilidades, diário e revisões. Desktop é o contexto principal; mobile prioriza captura, tarefas, hábitos e agenda. Layouts, busca e notificações serão configuráveis.

## Estado atual

Fundação publicada; o piloto de login Google privado evolui para [beta gratuito com contas individuais](24-beta-gratuito.md). O primeiro incremento diário implementa Inbox de tarefas, planejamento por data com uma prioridade principal e três secundárias, lista central de tarefas, hábitos diários ou em dias específicos, registro de quantidade e histórico de 30 dias. A Home consulta os mesmos dados e preserva os cinco valores.

O primeiro incremento de planejamento acrescenta Weekly, projetos e metas com vínculos à tarefa única. Recorrências diárias/semanais/mensais de tarefas, pausas e edição de vigência dos hábitos foram acrescentadas. Hábitos semanais/mensais e edição dos modelos recorrentes também estão entregues. A primeira revisão semanal está preparada conforme [revisão semanal](20-revisao-semanal.md), condicionada à publicação após migration. Revisões dos outros períodos, demais recursos de planejamento e integrações Calendar/Drive/Sheets permanecem nas próximas etapas. O percurso de uso foi validado com sessão de teste local; isso não substitui o aceite de uso do proprietário. Nenhum dado fictício é apresentado como progresso pessoal real.

O anexo funcional original e os detalhes internos da infraestrutura são preservados localmente e não integram este repositório público. A arquitetura, o modelo de dados, os contratos e a matriz de aceite estão nos demais documentos técnicos.

## Distribuição futura

O produto deverá poder ser distribuído/vendido após o piloto privado. Acesso gratuito por conta Google individual foi priorizado; planos e cobrança continuam pendentes. Ver [evolução comercial](23-evolucao-comercial.md) e [conexão direta iCloud](22-icloud-calendar.md).

## Primeiro incremento financeiro

Contas, categorias, receitas/despesas, transferências atômicas e resumo mensal foram implementados em branch; dependem da migration 0010 e da publicação. Ver [finanças](25-financas.md). Orçamentos, recorrências financeiras e planilhas continuam pendentes.
