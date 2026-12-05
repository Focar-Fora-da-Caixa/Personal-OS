# Finanças — primeiro incremento

Publicado após confirmação da importação da migration 0010. A etapa seguinte está descrita em [orçamentos e recorrências](26-orcamentos-e-recorrencias.md), com publicação própria condicionada à migration 0011.

## Entrega

- `/finance`: resumo mensal, saldos por conta e lista paginada de lançamentos.
- `/finance/accounts`: criar, editar, arquivar e restaurar contas correntes, dinheiro, poupança e investimento. Marcação explícita das contas que pertencem à reserva.
- `/finance/categories`: categorias separadas de receita/despesa; criação, edição, arquivo e restauração. Sete categorias iniciais são oferecidas como estrutura, sem lançamentos fictícios.
- `/finance/entries/new` e `/finance/entries/[id]`: receitas/despesas previstas ou liquidadas, com conta, categoria, valor, datas, notas, correção com versão e cancelamento preservando histórico.
- `/finance/transfers`: registrar movimentação já feita entre duas contas próprias. As duas partes são salvas e canceladas juntas. Não há movimentação bancária, Open Finance ou conexão de banco.

O primeiro incremento é exclusivamente em BRL, com entrada em formato brasileiro (`1.250,50`). Uma conta com lançamentos preserva saldo e data iniciais; o usuário corrige os lançamentos sem reescrever a referência inicial. Valores iniciais podem ser negativos. Contas arquivadas preservam saldos e histórico, mas não recebem novos lançamentos ou novas transferências. Correções de lançamentos existentes podem manter conta/categoria já arquivada.

## Cálculos

Dinheiro é persistido como centavos inteiros em `DECIMAL(18,0)`, com retorno em string pelo driver. Essa escolha preserva a precisão e evita coerção de BIGINT em Number. Aritmética no domínio usa BigInt; os valores serializados continuam strings. Limite de entrada por valor: 99.999.999.999.999 centavos. Receitas, despesas e transferências têm valor positivo; o tipo determina o sinal. Saldo inicial admite sinal.

- Receitas recebidas e despesas pagas são agregadas por `settled_on` no mês. Uma referência de novembro recebida em dezembro entra no caixa de dezembro.
- Previsões usam `occurred_on` e aparecem separadas; não alteram os saldos liquidados.
- Resultado mensal = receitas recebidas − despesas pagas. Transferências não entram nessa conta.
- Saldo de conta = saldo inicial + receitas e transferências recebidas − despesas e transferências enviadas, apenas liquidadas até a data consultada.
- Saldos são mostrados até o menor entre hoje e o último dia do mês selecionado. A data é exibida na tela, inclusive ao consultar mês futuro.
- Reserva = soma dos saldos das contas marcadas, incluindo contas arquivadas. Não existe saldo paralelo de reserva e valores negativos não são ocultados.
- Taxa de economia = resultado / receita. Sem receita, mostra texto em vez de percentual fictício.
- Referência de economia de 20% = receita recebida × 0,20, arredondada para centavos. Está identificada como referência fixa nesta entrega, sem afirmar que esse valor foi poupado nem substituir o saldo real da reserva. Políticas configuráveis por vigência ficam para outro incremento.

O resumo usa uma transação de leitura com isolamento repeatable read, para que receitas, despesas, contas e movimentos pertençam ao mesmo snapshot. A lista é paginada em 50 registros; os totais agregam todos os registros do mês, não apenas a página visível.

## Integridade e histórico

Todos os serviços recebem o proprietário da sessão autenticada. IDs de contas, categorias e lançamentos são consultados dentro desse proprietário. FKs compostas impedem vínculos entre usuários; categorias precisam corresponder a receita/despesa. A moeda é fixada em BRL tanto na conta quanto no lançamento.

Mutações são serializadas por lock do usuário e transacionadas no MariaDB. Formulários de criação de lançamentos e transferências carregam UUID estável: reenvio do mesmo ID/payload não gera outro efeito; conteúdo divergente ou versão obsoleta é rejeitado. Os formulários mantêm os campos em caso de erro. As duas partes de uma transferência têm chave única e não podem ser editadas individualmente.

Cancelamento remove o efeito financeiro, preservando registros e eventos. Transferências cancelam ambas as partes na mesma transação. Uma transferência cancelada não é recriada por retry antigo. Correções e cancelamentos guardam versões com tipo, vínculo da transferência, conta, categoria, valor, descrição, datas, status e notas. Nomes de contas/categorias são metadados atuais; o histórico preserva os IDs selecionados.

Não são permitidos pagamento/recebimento ou transferência com data futura, nem lançamentos anteriores ao saldo inicial da conta. A data de referência pode ser diferente da data da liquidação, permitindo registrar previsão e pagamento em meses distintos. Registros cancelados não são reabertos; uma nova correção é feita com outro lançamento explícito.

## Migration e publicação

`0010_careful_sharon_carter` cria `finance_accounts`, `finance_categories`, `finance_transfers`, `finance_transactions` e `finance_events`. Nenhum dado financeiro de demonstração é importado. Contas e lançamentos são preenchidos pela pessoa no app.

Exportação incremental: `npm run db:upgrade:export -- 9 /private/tmp/novo-arquivo.sql`. Requer o journal exato 0000–0009. A exportação foi aplicada no banco local sobre esse baseline; a repetição foi rejeitada antes de novas alterações persistentes. DDL MariaDB não é atômico: interromper no primeiro erro e não repetir após uma falha parcial.

Importar no banco `u278354893_personal_os` pelo phpMyAdmin. Publicar main somente depois da confirmação da importação. Não há variável de ambiente nova, dependência nova ou serviço pago adicional.

## Validação

- Valores brasileiros, limites, entradas inválidas, centavos exatos, arredondamento e receita zero.
- Caso de referência: R$ 1.000 recebidos, R$ 600 pagos, R$ 200 transferidos para reserva → resultado de R$ 400, referência de R$ 200 e reserva de R$ 200. A transferência não aumenta a receita nem a despesa.
- MariaDB: criação/reenvio concorrente, edição concorrente com uma única vencedora, histórico preservado, previstas separadas, mês pelo recebimento, arquivo sem sumir com saldo, cancelamento conjunto, IDs de outra conta e FKs rejeitados.
- Totais mensais incluem lançamentos além da página visível.
- E2E local: criar duas contas, receita/despesa, corrigir valor e consultar histórico, registrar/cancelar transferência, conferir resumo e bloquear detalhe de outro usuário.
- Revisão visual de desktop e celular com dados identificados como teste, somente no banco local isolado. A validação local não é um aceite de uso com dados pessoais reais.

## Continua no escopo financeiro

Orçamentos e recorrências estão implementados em branch conforme a etapa 26. Continuam pendentes projeções ampliadas, políticas de economia configuráveis por vigência, vínculo entre metas financeiras e contas, categoria hierárquica, filtros avançados e importação/integração Sheets com preview. Não há suporte a cartão/fatura, múltiplas moedas, conversão cambial ou sincronização bancária nesta entrega.
