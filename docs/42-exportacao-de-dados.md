# Exportação da conta

Em Configurações → Seus dados, o usuário pode baixar JSON completo ou um ZIP com CSVs por conjunto de registros, `account.json` e um manifesto. Não exige migration, integração externa ou armazenamento de arquivos no servidor.

## Conteúdo e identidade

A exportação inclui perfil, preferências, valores, áreas, metas, projetos, tarefas, prioridades, recorrências, hábitos/regras/pausas/logs, revisões e seu histórico, Diário, finanças e grade financeira. IDs, vínculos, versões e arquivos/estados históricos são preservados. As integrações entram somente com metadados de conexão, calendários selecionados e planilha vinculada.

Contas de autenticação, sessões, senhas, tokens, credenciais iCloud, estados OAuth, leases e prévias/intenções temporárias ficam fora por uma lista explícita de tabelas e campos. Conteúdo externo de agendas/arquivos/planilha consultado diretamente não é copiado indiscriminadamente. Registros arquivados continuam incluídos; registros já excluídos não podem ser recuperados por exportação.

## Consistência e limites

Todas as consultas usam a conta autenticada; não existe parâmetro para exportar outro proprietário. As seleções de calendários são consultadas pela conexão do mesmo dono. O snapshot usa uma transação somente leitura em REPEATABLE READ, estabelecida no primeiro SELECT; alterações concorrentes não misturam versões entre tabelas.

A leitura é feita em lotes de 50 registros, ordenados pelas chaves primárias. O limite inicial é 100 mil linhas e 20 MiB de conteúdo serializado lido; a resposta final tem limite adicional de 40 MiB. Exceder o limite gera erro, nunca sucesso parcial. Há uma geração por processo Node de cada vez, com resposta 429 e Retry-After se ocupado. Uma futura entrega deverá oferecer exportação assíncrona para contas maiores.

A API exige sessão, rejeita chamadas marcadas pelo navegador como cross-site e envia private/no-store, download e nosniff. Geração ocorre em memória; arquivos não ficam disponíveis em URL pública e não são gravados em pasta do servidor. O link Blob usado no navegador é revogado após o início do download.

## Formatos

Formato JSON `personal-os-account`, versão 1, com data de geração, perfil, datasets, contagens e exclusões. Instantes são ISO 8601 UTC; datas civis continuam YYYY-MM-DD. Valores monetários Minor são inteiros em centavos representados como strings, sem conversão para ponto flutuante.

CSV usa UTF-8 com BOM e separador ponto e vírgula. Objetos/arrays ficam como JSON dentro da célula. Conteúdo semelhante a fórmula recebe apóstrofo; o JSON é a cópia autoritativa para tipos e valores exatos. O ZIP inclui manifesto com contagens, hashes SHA-256 e tamanhos de cada arquivo, além de checksums CRC padrão do ZIP. A resposta também informa SHA-256.

## Limite da entrega

Exportação é portabilidade da conta, não backup operacional do banco. Não inclui credenciais e não existe importação/restauração automática desse formato nesta etapa. Backup automático, destino independente, retenção e teste de restauração continuam pendentes; precisam de um destino e operação definidos.

## Validação

Build, lint e TypeScript aprovados; 66 testes unitários e 24 de integração. A integração altera tarefas e Diário durante a leitura e comprova que o snapshot preserva as versões anteriores de ambas as tabelas; também verifica isolamento, dados arquivados, valores financeiros extensos e marcadores de credenciais ausentes. Um leitor ZIP independente em Python valida CRC, manifesto, hashes e CSV. Os downloads JSON/ZIP, bloqueios de acesso e segunda conta foram validados no navegador local, dentro dos 16 fluxos do produto. Os fluxos de exportação/evolução e do Diário foram repetidos três vezes após corrigir o bloqueio de edição antes da hidratação do editor.

O incremento Habilidades acrescenta habilidades, sessões, materiais e os três tipos de vínculo ao JSON e aos CSVs. Essa extensão depende do SQL 0017 antes da publicação.
