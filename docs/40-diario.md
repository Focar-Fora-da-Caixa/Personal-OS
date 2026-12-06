# Diário

Incremento do escopo original, seção 16: registro diário, notas, reflexões, aprendizados, gratidão e observações. Implementação exige a migration 0016, com quatro tabelas novas. A importação no banco de produção foi confirmada pelo usuário em 06/12/2026, liberando a publicação.

## Uso

`/journal` lista os registros com pesquisa no título/texto e filtros por tipo, data, estado e área. Resultados mostram somente título, tipo e data, sem trechos íntimos. Há paginação de 30 registros e vários registros podem ter a mesma data.

`/journal/new` cria um registro; `/journal/[id]` permite consultar e editar. Título é opcional; na ausência, usa tipo e data. Texto simples preserva parágrafos e aceita até 100 mil caracteres em MEDIUMTEXT. HTML permanece texto, sem renderização de marcação. O editor avisa ao sair com alterações; não grava o texto em localStorage ou sessionStorage.

É possível vincular uma área e até 20 metas, projetos e revisões de cada tipo. Todos os alvos são validados na conta da sessão, dentro da mesma transação do texto. A data liga o registro ao dia civil sem criar um planejamento vazio. Meu dia e os detalhes de metas, projetos e revisões mostram os registros relacionados e oferecem escrever no contexto. Áreas oferecem filtro do Diário.

O registro pode ser arquivado, restaurado ou removido definitivamente pela confirmação do sistema. Arquivo preserva texto e vínculos, com consulta pelo filtro Arquivados. Registros arquivados devem ser restaurados antes da edição. Remover o registro não remove seus destinos. Remover uma meta, projeto ou revisão desfaz somente a ligação correspondente; o texto permanece.

## Persistência e privacidade

`journal_entries` guarda data civil, tipo, título, texto, área, arquivo, versão e timestamps. `journal_goals`, `journal_projects` e `journal_reviews` usam chaves compostas por proprietário e FKs para destinos da mesma conta. Excluir uma entrada elimina seus vínculos por cascade; exclusões dos destinos seguem o serviço de remoção existente.

As consultas exigem usuário da sessão. O salvamento bloqueia o proprietário e a entrada, valida a versão e todos os vínculos, e atualiza texto e relações atomicamente. Os testes concorrentes usam pool de conexões, como em produção. Arquivar/restaurar também exige a versão atual. O token de confirmação de remoção inclui a linha atual, inclusive sua versão.

O limite de 100 mil caracteres é validado no servidor, independentemente do textarea. A busca usa termos literais parametrizados; `%` e `_` não viram curingas. Listagens, opções e metadados não incluem o corpo do texto. Não há compartilhamento público, análise por IA, envio para serviços externos ou upload de arquivos nesta entrega.

## Publicação

Arquivo incremental: `docs/local/releases/personal-os-journal-0016-20261206.sql`. Selecionar primeiro `u278354893_personal_os` no phpMyAdmin, importar e confirmar que terminou sem erros. O arquivo verifica o histórico anterior das migrations antes do DDL. Foi aplicado no banco local isolado, preservando contagens de tarefas e registros de hábitos existentes.

Habilidades, Drive, busca global e widgets continuam no plano do produto. A busca desta entrega é restrita ao Diário.

## Validação local

Build, lint e TypeScript passaram. Suíte unitária: 63 testes; integração MariaDB: 23 testes; interface: 15 fluxos validados, repetindo o fluxo novo após corrigir o rótulo acessível do editor. O teste do Diário cobre rascunho preservado ao cancelar navegação, persistência, ligações nos dois sentidos, busca sem trechos do corpo, conflito entre abas, arquivamento/restauração, confirmação de remoção e isolamento de uma segunda conta. Integração usa conexões separadas para validar a concorrência e cobre texto Unicode de 100 mil caracteres, paginação e vários registros na mesma data. Layout mobile revisado em captura Chromium de 390px. Os dados usados são sintéticos, em banco local isolado.

O editor agora aguarda a hidratação dos controles antes de permitir edição/submissão. Essa proteção evita que texto digitado antes da ligação dos eventos seja restaurado ao valor inicial após um conflito. O fluxo de duas abas e os downloads foram repetidos três vezes na validação da exportação/evolução pessoal.
