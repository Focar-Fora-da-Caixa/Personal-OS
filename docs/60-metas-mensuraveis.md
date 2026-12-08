# Metas mensuráveis

Estado: implementação concluída, com importação do SQL 0021 confirmada pelo usuário em 08/12/2026. Entrega liberada para publicação; o resultado operacional é registrado no manifesto local de release. Esta entrega cobre quantidade e valor, com histórico; frequência, marcos e hierarquia continuam pendentes.

## Uso

Em “Como acompanhar”, escolha percentual manual, quantidade ou valor em R$. Quantidade pede unidade, como livros, kg ou clientes. Os modos calculados pedem valor inicial, meta e valor atual. Um formulário curto nos detalhes registra as próximas atualizações; cards e áreas distinguem percentual informado de calculado. A Home não ganha outro bloco.

O cálculo acompanha o caminho entre início e meta. Ler 3 de 12 livros a partir de zero corresponde a 25%; reduzir uma dívida de R$ 1.000 para R$ 250, com destino zero, corresponde a 75%. O percentual fica entre 0 e 100; o valor atual permanece integral, inclusive quando ultrapassa a meta. Início e destino precisam ser diferentes. Quantidades aceitam até seis casas decimais e unidade de até 40 caracteres; valores em reais aceitam centavos. Valores negativos não são aceitos nesta entrega.

O status permanece uma decisão explícita: alcançar 100% não conclui automaticamente a meta. Tarefas, hábitos, lançamentos financeiros e planilhas não alteram esses valores automaticamente. Explicações ficam na ajuda contextual.

## Dados e compatibilidade

A migration 0021 acrescenta cinco campos em `goals` e a tabela `goal_progress_events`, com chaves por proprietário e versão. Metas existentes ficam no modo manual com o percentual original e campos de medida vazios, sem eventos retroativos inventados. O percentual calculado ocupa o campo percentual existente para manter compatibilidade com as leituras atuais.

Os cálculos usam inteiros com escala decimal, sem acúmulo de erro de ponto flutuante. O servidor valida e calcula; não confia no percentual enviado pelo navegador. Atualizações antigas que omitem o tipo preservam a configuração e os valores de uma meta calculada. Escolher manual explicitamente remove a configuração atual, preservando a anterior no histórico.

Registro de progresso, alteração de configuração e versão da meta acontecem na mesma transação, com bloqueio e conferência da versão. Atualizações concorrentes não sobrescrevem o registro mais recente; o formulário mantém o rascunho em caso de erro. Atualizar o progresso também preserva rascunhos ainda não salvos no editor de detalhes da mesma página; um editor desatualizado precisa ser recarregado antes de salvar. Mudanças apenas de título, prazo ou status não criam eventos de progresso. Reenviar o mesmo valor incrementa a versão, sem evento duplicado.

O histórico recolhido mostra até 20 eventos por página, com valores anteriores e configuração de cada momento. Reconfigurar unidade ou destino não reinterpreta os eventos antigos. Histórico e medidas entram na exportação da conta. Remover uma meta remove seus eventos e vínculos, preservando tarefas, projetos e hábitos; confirmação antiga de remoção é invalidada por uma atualização de progresso.

## Publicação

Arquivo incremental local: `docs/local/releases/personal-os-measurable-goals-0021-20261208.sql`. Parte exatamente do journal 0000–0020 e verifica esse ponto antes do DDL. Selecionar o banco `u278354893_personal_os` no phpMyAdmin e interromper no primeiro erro. Não repetir depois de falha parcial. A confirmação explícita da importação foi recebida em 08/12/2026, liberando a integração em main e o deploy automático. A comprovação do deploy fica no manifesto operacional local, junto do pacote SQL.

## Validação

Testes unitários cobrem direção, arredondamento, limites, casas decimais, legado e mudanças de configuração. Integração verifica propriedade, concorrência em conexões independentes, histórico, exportação, restrições SQL, arquivo/cancelamento e remoção preservando registros relacionados. O pacote SQL exato foi aplicado a um banco temporário na versão 0020: campos antigos preservados, novos padrões manuais, nenhum histórico fictício, centavos validados e repetição bloqueada antes de novo DDL.

Os 100 testes unitários, 34 testes de integração, lint, tipos e build passaram. A interface de metas passou no Chrome local em desktop e 390 px, incluindo duas criações consecutivas, valores em reais e conflito entre abas; capturas locais foram inspecionadas. O teste diário existente verifica o modo manual e as rotas em 360/768/1280/1440 px. Uma aba de filtro de Revisões ultrapassava 360 px; o componente compartilhado passou a quebrar linha. A conferência final conjunta passou (dois testes de navegador), incluindo preservação de rascunhos na mesma página e no conflito entre abas. Isso não constitui aceite no iPhone físico ou em produção.
