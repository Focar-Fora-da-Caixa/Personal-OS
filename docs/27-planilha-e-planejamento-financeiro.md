# Planilha e planejamento financeiro

## Decisão de produto

Recomendação após análise autorizada de uma planilha de uso real: preservar a visualização de meses em colunas, compromissos em linhas e grupos expansíveis. Essa matriz é uma forma de planejamento financeiro, distinta da lista de lançamentos e dos limites de orçamento.

A integração deve usar o mesmo arquivo Google Sheets escolhido pelo usuário. A primeira entrega é importação assistida com preview; a evolução permite edição nos dois lugares em uma aba de dados dedicada, com IDs estáveis e sincronização manual explícita. Importar/exportar arquivos continua sendo alternativa de portabilidade, sem ser anunciado como sincronização.

Esta especificação antecedeu a implementação. A primeira grade e troca de arquivos estão descritas na [etapa 28](28-grade-financeira-e-csv.md), com publicação condicionada à migration correspondente. A fonte original permanece preservada e nenhum dado financeiro pessoal foi importado no app nesta etapa. A análise do Excel não valida autorização OAuth nem funcionamento de sincronização real. Detalhes privados do mapeamento ficam apenas em `docs/local/`.

## Separar três conceitos

- Planejamento: compromissos e entradas esperadas por mês, mesmo sem uma conta bancária escolhida. Preserva valor, vencimento e indicação de pago quando explicitamente informada na origem.
- Lançamentos: previsões, receitas/despesas liquidadas e transferências vinculadas a contas. Pagamento exige conta e data efetiva; vencimento não equivale a liquidação.
- Orçamento: limite desejado de gasto por categoria. Uma parcela ou fatura prevista não se torna automaticamente um limite de orçamento.

Uma indicação de pago por cor exige uma regra de mapeamento confirmada por cada usuário; não existe significado universal para verde. O adapter registra a evidência de status de origem, sem criar data de pagamento a partir da cor. Campos ausentes ficam pendentes. Célula vazia não deve se tornar zero confirmado ou cancelamento.

## Modelo recomendado

1. `finance_plan_lines`: proprietário, ID estável, descrição, grupo pai opcional, tipo receita/despesa, ordenação e arquivo. Grupos agregam os filhos; valores só pertencem às folhas. Impedir ciclos e relações entre proprietários.
2. `finance_plan_values`: proprietário, linha, mês civil, valor previsto em centavos ou ausência, vencimento, indicação de pagamento da origem e versão. Unicidade por proprietário/linha/mês. Valor previsto não movimenta saldo.
3. Vínculo explícito entre um valor planejado e um lançamento, criado apenas ao confirmar conta, categoria e datas. Um vínculo não duplica lançamento ao sincronizar. Correções e cancelamentos do lançamento preservam a origem e os conflitos.
4. Binding Sheets por usuário, recurso e geração da autorização, com versão do mapping e permissão de escrita desativada inicialmente. Uma tabela de bases de sincronização guarda identidade externa, projeção local e hash da última leitura/aplicação, sem usar posição de linha como identidade.

Reutilizar parse de dinheiro, datas civis, isolamento por proprietário, controle de versão, serviços de liquidação e transações do módulo financeiro. Não criar um segundo sistema de saldos. A definição final das migrations fica para a implementação, depois do mapping validado.

## Fluxo da planilha existente

- Selecionar o documento com autorização por arquivo (`drive.file` + Picker), separada do login básico e da agenda. Não ampliar o acesso a todo o Drive por conveniência.
- Ler metadados, locale, abas e um intervalo limitado. A pessoa escolhe abas e períodos; históricos ocultos não são incluídos por padrão.
- Identificar folhas, grupos, subtotais, entradas e resultado. Conciliar soma das folhas com o total original antes de permitir importação. Não somar grupo e filhos juntos.
- Fórmulas são lidas com valor efetivo e expressão separadas. Uma fórmula pode ser um subtotal ou cálculo de uma única despesa; não excluir todas as fórmulas indiscriminadamente. Fórmula sem resultado válido bloqueia a linha afetada. Não executar texto de fórmula no servidor como código.
- Mostrar preview do planejamento: períodos, grupos, valores, status de origem, vencimentos, campos pendentes e possíveis duplicações. Importar é uma confirmação própria; analisar uma planilha não autoriza sua importação financeira.
- Primeira captura de matriz sem IDs é um snapshot assistido. Reimportação deve reconhecer o snapshot anterior e mostrar diferenças; não criar uma nova cópia de cada obrigação. Sincronização recorrente só após IDs estáveis introduzidos explicitamente.

## Edição nos dois lugares

A aba controlada `Personal OS — Dados` é o recurso sincronizado: ID da linha, ID do registro, mês, descrição, grupo, tipo, valor previsto, vencimento, status informado e versão. Mantém campos técnicos persistentes e separa campos editáveis dos calculados.

A matriz original continua preservada na primeira etapa. Sua conversão em uma visão alimentada pela aba de dados é uma mudança posterior, autorizada e testada em cópia, com comparação de totais e comportamento. A sincronização da aba de dados, sozinha, não faz edições na matriz antiga chegarem ao app; essa transição precisa ficar explícita na interface e no onboarding.

Ao habilitar edição nos dois lugares, oferecer uma visão mensal conectada equivalente à original e documentar em qual aba editar. Evitar que a pessoa mantenha manualmente duas grades concorrentes. Não sobrescrever silenciosamente fórmulas ou transformar o painel antigo em uma cópia congelada sem explicar.

`Sincronizar agora` relê a origem e compara base anterior/local/remoto. Mudança em apenas um lado é candidata à aplicação segundo a autoridade dos campos; ambos mudaram gera conflito. ID repetido, período inválido e duplicidade bloqueiam a aplicação afetada. Ausência de linha não apaga dado local. Após timeout de escrita, reconciliar por ID e releitura antes de repetir.

Sheets não oferece compare-and-swap de célula contra edição humana. Mesmo em aba dedicada, preview e releitura não eliminam toda corrida; indicar o período de aplicação e orientar a evitar edição simultânea nesse momento. Não prometer sincronização em tempo real ou atomicidade entre Sheets e MariaDB.

## Aceite da próxima fatia

- Preview fiel da matriz, incluindo grupos recolhidos, valores calculados de folha, vazios e meses com virada de ano.
- Totais conciliados por centavos, sem duplicação de subtotais; orçamento e caixa permanecem inalterados durante preview/importação de planejamento.
- Mapeamento explícito de vencimento/status e pendências de conta/data de pagamento.
- Importação confirmada, atômica e idempotente, com isolamento entre duas pessoas e proteção contra edição concorrente.
- Reordenação, duplicidade de ID, edição dos dois lados, linha removida e fórmula alterada produzem o comportamento descrito.
- Autorização real por usuário, leitura do arquivo escolhido e sincronização controlada verificadas antes de declarar a integração pronta.

Detalhes gerais de OAuth e reconciliação continuam em [integrações](03-integracoes-e-api.md). Orçamentos/recorrências já implementados são descritos na [etapa anterior](26-orcamentos-e-recorrencias.md).
