# Grade financeira e importação por arquivo

Publicado após confirmação da importação da migration 0012. A Hostinger concluiu o deploy do commit `c160500d2b2997536849fe8831a24960e402c7e3` em `ethical-plum-toad-20.hostingersite.com`. Esta entrega é troca de arquivo CSV; não é conexão nem sincronização direta com Google Sheets.

## Uso

- `/finance/plan`: grade de seis meses a partir do mês escolhido, grupos recolhíveis, nomes e cabeçalho fixos na rolagem, receitas, despesas e restante previsto. Os totais somam folhas, sem duplicar grupos.
- Criar item, escolher grupo e receita/despesa; clicar na célula do mês para preencher valor, vencimento e indicação de pago. Nome/grupo podem ser corrigidos para todos os meses; o tipo permanece o escolhido na criação.
- Um valor vazio é distinto de zero. Para retirar um valor, limpar valor/vencimento e desmarcar pago. A linha permanece; itens totalmente vazios podem ser removidos mediante confirmação. Não existe exclusão de uma linha ainda preenchida.
- O indicador de pago fica verde e tem texto. É informação de planejamento, sem conta ou data efetiva de liquidação: não modifica lançamentos, orçamento nem saldos.
- Totais consideram somente valores preenchidos. A grade não afirma que um mês está completo; células faltantes continuam visíveis como “Preencher”.

## Importação e exportação

Formato exportado: CSV UTF-8, separador ponto e vírgula; o importador também aceita vírgula, identificada pelo cabeçalho canônico. Cabeçalho obrigatório na ordem:

`chave;grupo;descricao;tipo;mes;valor;vencimento;pago;versao`

`chave` identifica o item dentro de cada usuário (letras minúsculas ASCII, números, hífen e sublinhado, até 80 caracteres). `grupo` é opcional; `descricao` é obrigatória; `tipo` usa `receita`/`despesa`; `mes` é `AAAA-MM`; `valor` usa reais em formato brasileiro, sem R$; `vencimento` opcional é `AAAA-MM-DD` dentro do mês; `pago` usa `sim`/`nao`. Valor vazio exige vencimento vazio e pago `nao`. Para primeira importação, versão zero. Uma chave deve manter descrição/grupo/tipo em todos os meses.

O modelo baixável contém somente os cabeçalhos, sem linhas fictícias. A exportação inclui versões atuais e chaves estáveis, inclusive itens ainda vazios. É possível abrir o CSV no Google Sheets, editar os valores, baixar como CSV e importar de volta. Os dois separadores são reconhecidos apenas pelo cabeçalho exato; valores monetários continuam no formato brasileiro. Não há conversão silenciosa entre locales.

Limites iniciais: 100 itens e 1.000 valores mensais por pessoa; até 1.100 registros e 1,5 MB por arquivo para acomodar itens ainda vazios em uma exportação. Server Actions têm limite de corpo de 2 MB; o limite menor do arquivo é validado antes do parse. Não há parser XLSX nem novas dependências em produção.

### Prévia e confirmação

Enviar um arquivo só prepara a prévia privada, válida por 30 minutos. Mostra todos os registros, totais do arquivo por mês, adições, alterações, registros sem mudança e possíveis nomes repetidos com chaves diferentes. Totais da prévia são do arquivo selecionado, não uma simulação do planejamento completo já existente.

Erros de campos, chave/mês repetidos, metadados divergentes ou versões antigas bloqueiam a prévia/aplicação. Ao confirmar, revalidar contra o estado atual dentro de transação com lock do usuário. Se alguém editou um valor desde a prévia, a aplicação falha sem alterações parciais. Reenvio da confirmação aplicada não repete o efeito; reimportação de conteúdo idêntico não incrementa versões.

Linhas ausentes no arquivo não excluem itens ou valores. As chaves pertencem ao usuário autenticado; a mesma chave em contas diferentes não compartilha dados. Nome/grupo divergente para chave existente exige exportar novamente após a correção no app. Fórmulas não são executadas; descrições potencialmente interpretadas como fórmulas recebem escape reversível na exportação.

As prévias anteriores são substituídas quando outra válida é criada. A confirmação limpa o payload da prévia aplicada, preservando o ID para retry. Prévia expirada não pode ser aplicada; remoção física de registros expirados ocorre na próxima preparação do mesmo usuário, sem job automático nesta entrega.

## Planilha fornecida

O arquivo original permanece intacto. Uma conversão privada da aba escolhida foi preparada localmente, com IDs persistentes para essa captura inicial, leitura dos valores calculados e grupos conhecidos, sem histórico oculto. Cores/vencimento seguem as regras explicitamente informadas pelo usuário. Células vazias não viram pagamentos nem zero; uma linha inteiramente vazia é preservada como item sem valor.

Os totais foram reconciliados em centavos para os 14 meses antes da exportação; o CSV também passou pelo parser do app. Isso não é importação em produção, autorização Google ou garantia de recálculo nativo no Google Sheets. A conversão inicial não é um adapter genérico de XLSX: não deve ser reaplicada automaticamente após reordenar uma planilha sem IDs.

Dados pessoais, mapping, CSV e fonte ficam fora do Git. O usuário ainda confirma a importação na prévia do app. Não converter o CSV normalizado em substituição automática do painel original.

## Banco e evidências

`0012_real_lenny_balinger` cria `finance_plan_lines`, `finance_plan_values` e `finance_plan_imports`, com vínculos por proprietário, unicidade e checks. Arquivo local: `docs/local/releases/personal-os-monthly-plan-20261204.sql`, gerado com `db:upgrade:export -- 11`. Importar no banco `u278354893_personal_os`; interromper no primeiro erro e não repetir após erro parcial.

O SQL exato foi aplicado em MariaDB descartável sobre migrations 0000–0011, preservando um usuário anterior. Resultado: 41 tabelas incluindo journal. Reaplicação rejeitada antes de DDL persistente.

Validação aprovada: 43 testes unitários, 15 de integração e quatro percursos E2E locais; lint, typecheck e build; testes unitários de CSV/moeda/datas/escape; integração de preview/aplicação, concorrência real com pool, reimportação, edição de grupos, remoção somente de vazios e isolamento; percurso E2E de importação, edição, exportação e detalhes privados. A revisão de interface usa dados sintéticos locais. Verificação pública após o deploy: login 200 com texto do app, CSS da grade presente, planejamento/prévias redirecionam anônimos para login; exportação e `/api/v1/me` retornam 401 sem sessão. Evidências locais e verificações públicas não equivalem a validação autenticada em produção.

## Continua pendente

OAuth Sheets por arquivo e Picker, leitura direta, aba controlada com escrita, matriz Google alimentada pela base, conflitos remotos, atualização manual conectada, vínculos explícitos de planejamento com lançamentos e recorrência de itens do planejamento. O contrato de evolução está na [etapa 27](27-planilha-e-planejamento-financeiro.md). A indicação de pago ainda não substitui registro bancário.
