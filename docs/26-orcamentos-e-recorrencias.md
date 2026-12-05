# Orçamentos e recorrências financeiras

Publicado em 04/12/2026 após confirmação explícita da importação da migration 0011 sem erros. O deploy concluído corresponde ao commit `345c2adb537666301a9672fc3b83d17175b0efcf`.

## Comportamento

- `/finance/budgets`: limite mensal por categoria de despesa, barra de uso, pagamentos, previsões e margem projetada. Valor zero é permitido. Um orçamento retirado preserva histórico e pode ser reativado.
- Pagamentos usam o mês de liquidação, até hoje; previsões usam a data de referência. Transferências e cancelamentos não consomem o orçamento. Os totais do cabeçalho incluem apenas categorias com orçamento ativo.
- `/finance/recurring`: modelos de receita/despesa diária, mensal ou em dias da semana, com intervalo e data final opcionais. Para cobranças anuais, usar intervalo de 12 meses. Datas inexistentes são puladas.
- Ao abrir o financeiro, são geradas previsões em uma janela de 30 dias. Não existe pagamento automático, execução bancária ou job em segundo plano nesta entrega. A série começa hoje ou no futuro e não gera atrasados quando retomada.
- Uma ocorrência mantém a identidade pela série e data original, mesmo depois de reagendamento ou cancelamento. Abrir a página novamente ou duas requisições simultâneas não duplicam lançamentos.
- Edição da série vale após o cursor já gerado. Previsões existentes são corrigidas/canceladas individualmente; pausar não as remove. A data inicial original permanece como âncora. Conta/categoria arquivada suspende a geração.
- Limite inicial de 50 séries ativas não encerradas por pessoa. Todos os vínculos são privados por usuário, com versão em edições e lock compartilhado com os lançamentos financeiros.

## Banco e publicação

`0011_perfect_yellow_claw` cria orçamentos e modelos e acrescenta a identidade da recorrência aos lançamentos. O histórico anterior permanece válido, com campos novos nulos.

Arquivo incremental local: `docs/local/releases/personal-os-finance-planning-20261204.sql` (fora do Git). Exportado com `npm run db:upgrade:export -- 10 <destino.sql>` e exige exatamente o journal 0000–0010. Importar no banco `u278354893_personal_os`, interrompendo no primeiro erro. Não repetir após erro parcial de DDL. Publicar somente após confirmação.

Não há nova variável de ambiente, pacote ou mensalidade.

## Evidências

- 41 testes unitários e 14 de integração aprovados; lint, typecheck e build aprovados.
- MariaDB: geração concorrente, identidade permanente após cancelamento/reagendamento, edição sem reescrita, pausa/retomada, orçamento único por mês/categoria, versão concorrente e isolamento entre pessoas.
- Três percursos E2E locais aprovados: uso diário, financeiro e múltiplos usuários. Financeiro verifica barra em 75%, previsão sem pagamento automático e pausa da série. Layout inspecionado em desktop e celular, sem transbordamento horizontal no orçamento móvel.
- Arquivo incremental aplicado sobre baseline 0000–0010 em banco local descartável: usuário anterior preservado, 38 tabelas finais (incluindo journal); nova execução rejeitada pela proteção de baseline antes de DDL persistente.
- Hostinger confirmou o deploy concluído do commit esperado. Verificação HTTP pública: login 200 com texto do app, CSS de orçamento presente, rotas novas redirecionam anônimos para login e `/api/v1/me` retorna 401.
- Esses testes não equivalem à validação autenticada em produção.

## Google Sheets: próxima entrega prioritária

A integração faz parte do escopo central do financeiro. Ainda não há planilha conectada no produto. Leo forneceu o arquivo existente, seu link Google Sheets e as regras de vencimento/pagamento. A recomendação de evolução está na [etapa 27](27-planilha-e-planejamento-financeiro.md); sua implementação e validação real continuam pendentes.

A autorização será opcional e separada do login Google e da agenda. O contrato em `03-integracoes-e-api.md` continua valendo: aba dedicada, IDs estáveis, preview, confirmação de importação, reconciliação de conflitos e nenhuma exclusão automática por desaparecimento de linha. A ordem da linha não é identidade. A sincronização não pode sobrescrever silenciosamente uma edição feita na planilha.

Permissão recomendada: `drive.file` para arquivo criado pelo app ou escolhido explicitamente. A conexão Google do Codex serve para analisar uma planilha autorizada durante o desenvolvimento; ela não conecta as contas de todos os usuários do Personal OS. Conectar por usuário é funcionalidade do produto e ainda precisa ser implementada e validada com uma planilha real.
