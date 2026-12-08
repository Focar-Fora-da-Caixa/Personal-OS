# Filtros de tarefas

Entrega de 08/12/2026. A lista e o quadro de tarefas compartilham busca e filtros de área, projeto, status e data planejada. O Inbox mantém seu funcionamento atual, sem formulário adicional.

## Uso

- Busca no título e nas observações, sem distinguir maiúsculas/acentos. Caracteres como `%` e `_` são literais, não curingas.
- Área: vínculo direto ou projeto não arquivado da área, com uma única ocorrência por tarefa. Sem área significa ausência dos dois vínculos. Projeto: vínculo exato; Sem projeto significa nenhum vínculo de projeto.
- Opções incluem áreas/projetos arquivados da própria conta, identificados, para localizar tarefas preservadas desses registros. Um projeto arquivado não transfere implicitamente sua área para as tarefas.
- Grupos Em aberto, Concluídas e Todas permanecem. Um status específico substitui o grupo; selecionar um grupo remove o status específico e preserva os demais filtros.
- Data planejada: qualquer data, atrasadas, hoje, próximos sete dias incluindo hoje, sem data ou intervalo inclusivo com início/fim opcional. Informe ao menos um limite no intervalo.
- Atrasadas considera datas anteriores a hoje e exclui concluídas/canceladas, mesmo no grupo Todas. Não calcula atraso por horário dentro do mesmo dia.
- A escolha fica na URL e é preservada ao trocar Lista/Quadro, recarregar ou mudar status. Após uma operação, uma tarefa pode sair do resultado se deixar de atender aos filtros. A captura rápida continua salvando no Inbox; filtros não são atribuições automáticas ao novo registro.
- Gerenciar tarefas no detalhe de uma área abre a lista com essa área selecionada. Limpar filtros mantém a visualização e o grupo atual.

## Arquitetura e persistência

Parsing/serialização e seleção em funções puras; formulário compacto com campos avançados recolhidos quando não há filtros adicionais; ações existentes preservadas. A alternância reutilizável de visualização aceita os parâmetros adicionais sem mudar os links dos projetos.

A consulta base continua restrita à conta, com materialização existente de recorrências e exclusão de tarefas arquivadas. Os metadados das opções também são restritos ao usuário. IDs inválidos/indisponíveis e intervalos inválidos mostram erro e nenhum resultado, sem ampliar silenciosamente a seleção. Nenhum dado é duplicado ou alterado ao filtrar.

Sem SQL, serviço, permissão externa ou preferência persistente novos. O filtro não é armazenado na conta nem sincronizado entre dispositivos; o link pode ser salvo. Não acrescenta paginação nem altera a ordenação existente das tarefas; grandes volumes seguem como aceite de desempenho pendente.

## Validação e limites

Unitários: parsing, IDs/datas inválidos, texto literal/acentos, status, URL preservada, vínculos diretos/por projeto/arquivados, intervalo e próximos sete dias. Navegador local: filtros combinados, Lista/Quadro, atualização do registro original, recarga, atrasadas/sem data/canceladas, erro de intervalo, isolamento entre contas e largura mobile. O fluxo diário existente também verifica as interações compartilhadas de planejamento e projetos.

Testes de navegador usam contas sintéticas no banco isolado. Aceite em conta real e no iPhone físico permanece separado. Prioridade/categoria própria das tarefas e ordenação/paginação adicionais continuam pendentes.
