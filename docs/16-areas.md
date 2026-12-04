# Gestão das áreas da vida

As áreas podem ser criadas, renomeadas, descritas, reordenadas, arquivadas e restauradas em `/areas`. Os cartões exibem contagens reais de metas, projetos, tarefas e hábitos não arquivados. Metas e tarefas canceladas ficam fora; registros concluídos continuam no total.

## Regras

- Nome com até 120 caracteres, descrição com até 20 mil e posição inteira na lista. Nomes repetidos, após normalização de caixa e Unicode, são recusados, incluindo áreas arquivadas; a interface oferece a restauração.
- Reordenar desloca as demais áreas em uma transação e mantém posições contíguas. A ordem aparece no Início e nos formulários. Posição maior que a lista enviada por cliente desatualizado é ajustada ao final.
- Arquivar preserva IDs e todos os vínculos. A área sai do Início e das novas escolhas de área. Metas, projetos, tarefas e hábitos existentes continuam disponíveis. É necessário manter ao menos uma área ativa.
- Um registro existente pode manter sua área arquivada ao ser editado. Escolher essa área em outro registro é recusado no servidor; o seletor só mostra áreas ativas e a área atual, quando arquivada. Capturas feitas dentro de um projeto ou meta existente continuam herdando o contexto desse registro.
- Restaurar coloca a área ao final da lista ativa. O seed de áreas padrão não apaga alterações nem restaura automaticamente uma área arquivada.
- Alterações usam proprietário da sessão, versão esperada e locks transacionais. Reordenar incrementa também as versões das áreas deslocadas; editores antigos devem recarregar antes de salvar.
- Os cinco valores fundamentais são independentes e não são alterados por esta entrega.

## Implementação

`features/areas` contém validação, consultas, serviços e formulários. O armazenamento usa os campos já existentes de `areas`; sem migration, serviço adicional ou dependência nova. As opções de planejamento passaram a conservar nomes de áreas arquivadas para registros existentes, com autorização conferida por operação.

## Validação

Integração MariaDB com conexões independentes cobre reordenação concorrente, isolamento, duplicidade, seed idempotente, arquivo/restauração, contadores, preservação de vínculos e bloqueio da última área ativa. O percurso autenticado local cobre criação, edição, ordem persistida, edição de meta/projeto com área arquivada, exclusão das novas opções, restauração e atualização da Home. Layouts avaliados em 360, 768, 1280 e 1440 px; lint, tipos e build complementam a verificação.

## Continuidade do escopo

E3 ainda tem frequências de hábitos por período, vínculos entre hábitos e metas, hierarquias, marcos, métricas e revisões pendentes. O cartão apresenta contagens; uma página detalhada com filtros por área e todos os vínculos continua como incremento posterior.
