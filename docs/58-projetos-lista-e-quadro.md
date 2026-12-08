# Projetos em cards, lista e quadro

Entrega de 08/12/2026. As visualizações representam os próprios projetos, mantendo IDs, datas, área, metas e tarefas existentes. O quadro de tarefas dentro de um projeto continua independente.

## Uso

- Cards permanecem como visualização padrão, com o formulário de criação existente. Lista resume título, área, status, prazo e tarefas concluídas. Quadro agrupa projetos nos cinco status existentes: Não iniciado, Planejado, Em andamento, Pausado e Concluído.
- Busca por título/descrição, área e status; os filtros permanecem na URL ao trocar a visualização. Busca não distingue acentos/maiúsculas e trata caracteres como `%` literalmente.
- No quadro, escolher um status e usar Mover. É uma alternativa acessível ao arrastar; drag and drop não foi acrescentado.
- Mover altera somente status e versão do projeto. Concluir não conclui tarefas, não altera metas nem remove vínculos. A barra representa tarefas vinculadas não arquivadas/canceladas: concluídas divididas pelo total. Projeto sem tarefas mostra 0 de 0, sem fabricar 100%.
- Projeto sem início/prazo continua válido e mostra Sem prazo definido. Para responsabilidades contínuas, permanece a recomendação de usar Áreas; esta entrega não converte registros reais automaticamente.
- Arquivados ficam fora das três visualizações. Projetos de áreas arquivadas continuam consultáveis; a área aparece identificada no filtro. Novos cadastros usam somente áreas disponíveis.
- Novo projeto leva ao formulário em Cards, preservando o contexto. Uma área ativa filtrada vem pré-selecionada; a criação não atribui automaticamente o status selecionado no filtro. Um projeto recém-criado pode ficar fora de filtros incompatíveis.

## Persistência e concorrência

Mesma tabela, sem migration, SQL, variável ou serviço novo. Status/captions são compartilhados pelo editor completo, filtros e quadro.

A mudança parcial exige sessão, propriedade, projeto não arquivado e versão atual. Transação bloqueia a linha; UPDATE também verifica a versão. Duas abas não sobrescrevem silenciosamente. Em conflito, a opção escolhida fica no formulário e o erro orienta recarregar. Reutiliza `useVersionedForm` para evitar o reset nativo do formulário após erro.

Metas ativas e arquivadas já vinculadas permanecem intactas, assim como datas, descrição, área e tarefas. Salvar o status já atual não gera uma versão artificial. A exportação e a remoção existentes continuam usando os mesmos registros. Histórico próprio/auditoria dos projetos continua pendente; esta entrega não cria um log persistente de movimentos.

## Validação e limites

Unitários: filtros e URL, busca literal/acentos, progresso real/sem tarefas, campos permitidos e versões inválidas. Integração: propriedade, corrida entre versões, no-op, projeto arquivado, vínculos preservados e tarefas pendentes após concluir o projeto. Navegador local: três visões, filtros, criação sem prazo, mudança de coluna, erro entre abas com escolha preservada, privacidade, layout mobile e rolagem horizontal contida no quadro. O percurso diário existente verifica criação e relações compartilhadas.

Contas sintéticas em banco isolado. Aceite em conta real e iPhone físico permanece separado. A consulta mantém os registros ativos da própria conta, sem paginação nova; volume elevado continua como aceite de desempenho. Timeline, calendário de projetos, prioridades/recursos adicionais e histórico próprio permanecem pendentes.
