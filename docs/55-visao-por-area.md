# Visão por área

Entrega de 08/12/2026. Áreas representam responsabilidades contínuas, como Modo Digital, Focar e Marca pessoal. Projetos representam entregas; metas representam resultados. Não há migração automática de registros reais nem exigência de prazo final para áreas.

## Navegação

Abrir pelo nome da área ou por Abrir área na lista; o bloco de áreas da Home também aponta para o detalhe. A página apresenta descrição, abas com totais de projetos/metas/tarefas/hábitos e Diário relacionado. Gerenciar área leva ao cadastro existente, com edição, arquivo/restauração e remoção já disponíveis.

Cada aba apresenta até 20 registros por página. A paginação é limitada ao intervalo existente, inclusive para parâmetros inválidos. Tarefas em aberto aparecem antes das concluídas, com as datadas em ordem de planejamento. A lista de tarefas reutiliza as ações originais; editar ou concluir atua no mesmo registro.

## Vínculos e métricas

Projetos, metas e hábitos pertencem à área indicada no cadastro. Tarefas aparecem pelo vínculo direto ou pelo projeto não arquivado da área. O JOIN por projeto não multiplica registros: uma tarefa ligada diretamente à área e ao projeto é contada uma única vez nela. Se os dois vínculos apontarem para áreas distintas, a tarefa aparece em ambas; somar contadores entre áreas não representa total único de tarefas.

Arquivados ficam fora das listas; tarefas e metas canceladas também. Concluídos continuam acessíveis e identificados. Projetos sem prazo final permanecem válidos. O percentual de metas é informado pelo usuário, sem cálculo fictício; o número de tarefas em aberto representa status atual, sem pontuação agregada inventada. Hábitos cadastrados não são apresentados como execuções.

Arquivar a área não remove os vínculos nem bloqueia consultas aos registros. Restrições de novas escolhas, restauração e remoção continuam no sistema existente. Diário mostra registros diretamente vinculados à área, sem agregar automaticamente os registros dos projetos.

## Persistência e validação

Sem SQL novo, serviço adicional ou alteração de permissões externas. Consultas sempre restringem por usuário, inclusive o vínculo com projetos. O detalhe de uma área inexistente ou de outra conta retorna página não encontrada.

Integração cobre propriedade, vínculos diretos e indiretos, duplicação, áreas distintas, arquivamento, cancelamento, pendências e paginação. Navegador local verifica abertura, abas, projetos, tarefas, hábitos, paginação, contexto do Diário, privacidade e composição mobile/desktop, usando dados sintéticos em banco isolado.

Aceite em conta real e iPhone físico permanece separado. Indicadores de tendência e histórico unificado das mudanças da área continuam pendentes.
