# Resumo financeiro e foco semanal na Home

> Atualização de 07/12/2026: o usuário confirmou a importação do SQL 0017–0019, liberando a publicação deste incremento. As referências a importação pendente abaixo registram a etapa de preparação. O aceite em conta real e dispositivos físicos ainda não foi confirmado.

Preparados localmente em 07/12/2026. São dois blocos opcionais, ativados em Personalizar. Não acrescentam migration: usam o layout JSON da 0019 e os dados financeiros/semanais existentes. O pacote pendente continua 0017–0019, sem publicação.

## Compatibilidade com a Home

Finance e weekly são IDs permitidos do registro de blocos. Começam ocultos, inclusive para contas sem layout salvo e ao restaurar o padrão. Layouts anteriores com dez blocos mantêm ordem, colunas, visibilidade e larguras; a normalização acrescenta os dois novos desligados ao final.

O início continua com os dez blocos padrão. A biblioteca passa a ter doze opções. Ativar um novo bloco não altera o menu mobile nem os registros de outros módulos.

## Resumo financeiro

Mostra o mês atual no fuso da conta e identifica a fonte como “Lançamentos do app”. Reutiliza financeSummary, com valores em centavos inteiros:

- recebido e pago seguem a data de liquidação até hoje;
- resultado é recebido menos pago, sem se apresentar como saldo bancário;
- previstos aparecem separados como a receber/a pagar;
- transferências e lançamentos anulados não entram nesses totais.

Não há novo cálculo de metas, referência de economia ou recomendação financeira no bloco. Uma conta sem lançamentos no período mostra essa ausência, sem sugerir que os valores da planilha sejam zero.

Quando há aba Google vinculada, aparece um atalho separado para a visualização original. A consulta da Home verifica somente a existência do vínculo, sem ler células, copiar conteúdo remoto ou somar planilha com lançamentos. Uma aba com identificador zero também é reconhecida.

## Foco da semana

Usa o planejamento já salvo em Minha semana e o início da semana configurado na conta. Mostra as notas com limite visual de três linhas, as prioridades na ordem escolhida e quantas estão concluídas. Os textos completos permanecem na tela semanal.

Prioridades concluídas continuam reconhecidas. Tarefas arquivadas, canceladas ou movidas para fora do período não aparecem como foco atual. Uma tarefa pode ser aberta, concluída no módulo normal e refletir no resumo após atualizar a Home; não há cópia ou segundo registro de conclusão.

Sem notas ou prioridades, o bloco oferece Planejar semana. Consultar a Home não cria um plano automaticamente. O plano existente que cobre o dia é o mesmo usado pela tela semanal; na ausência dele, o período respeita a preferência de início da semana.

## Consultas e privacidade

Os blocos só consultam dados quando ativados. Foco semanal compartilha a leitura de tarefas com Seu dia/Percurso, sem uma nova cópia da lista. Ambos filtram o proprietário da sessão e não dependem de um userId enviado pelo cliente.

A configuração continua incluída na exportação das preferências. Não há nova conexão, permissão Google, pacote npm ou serviço de infraestrutura.

## Publicação e aceite

Sem SQL 0020. O arquivo atual permanece docs/local/releases/personal-os-pending-0017-0019-20261206.sql para quem ainda está na 0016. A publicação depende da confirmação de importação desse pacote sem erros. Dados e planilhas reais ainda precisam de aceite posterior à publicação.

## Verificação local

Build/TypeScript e lint passaram, com 70 testes unitários e 29 de integração. Os testes de banco cobrem valores exatos, lançamentos futuros/anulados, propriedade por conta, vínculo de aba zero, prioridades fora do período/arquivadas/canceladas e nenhuma consulta quando os blocos estão ocultos.

Os fluxos de interface de resumos da Home, configuração da Home e finanças passaram. Foram conferidos ativação explícita em um layout antigo de dez blocos, origem dos valores, atalho separado da planilha, conclusão real da prioridade, leitura de semana, conta sem dados e ausência de vazamento entre contas. Layout revisado em 390px, sem overflow horizontal. O Picker e a planilha real não são consultados por esses resumos.
