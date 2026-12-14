# Análise focada dos alertas da Hostinger — 09/12/2026

Alvo: Pepu OS em pepuos.com. Revisão somente dos seis registros retornados por `hosting_nodejs_list-vulnerabilities`, cruzados com o lockfile e os caminhos relevantes de execução. Não é auditoria completa, prova de exploração, certificado de ausência de falhas ou evidência de invasão. Nenhum pacote, configuração de segurança ou estado de alerta foi alterado; não foram executados gerenciadores de pacotes, scripts do projeto ou provas de exploração.

## Evidência e alcance

Checkout e último deploy consultado: `192496a207241239e57eff218f304f69748157c3`. Manifest e lockfile correspondem ao commit, sem modificações na análise.

| Arquivo | SHA-256 |
|---|---|
| package.json | `5d36ebdf8a700fd37f75d3c155cbae594b3a937f7cd7f1cd331f1daf75b8edfe` |
| package-lock.json | `4cc00f4d11b4350d3ecce3949ee99bc6a52107c1c16da753faf6b448c812a6f3` |

O scanner é periódico e pode demorar a refletir um deploy. As versões reportadas batem com o checkout consultado; isso não equivale a inspecionar todos os arquivos do servidor. Os cinco IDs recentes abaixo retornaram 404 na consulta pública da API GitHub Advisories. Seus identificadores/severidades são registros da Hostinger/Patchstack; as mudanças corretivas foram corroboradas nos changelogs oficiais de mysql2 e js-yaml. O aviso esbuild foi confirmado como retirado no próprio GitHub.

## Registros analisados

| ID reportado | Pacote / gravidade do scanner | Condição e observação no Pepu OS | Encaminhamento |
|---|---|---|---|
| GHSA-v93x-5vhm-8mm2 | mysql2 3.26.1 / alta | Chaves de tabela manipuladas na desserialização com nestTables podem afetar funções globais. O app não configura nestTables; Drizzle usa linhas como arrays em seus caminhos de consulta. Não foi demonstrada exploração. | Corrigido em 3.26.2; incluído no alvo 3.26.4. |
| GHSA-g674-6p6p-289q | mysql2 3.26.1 / alta | Injeção por divergência de charset entre cliente e servidor em consultas formatadas. Drizzle utiliza query em caminhos reais, portanto placeholders não bastam para descartar o alerta. Não se encontrou mudança para charset GBK/semelhantes, reset ou mudança dinâmica de servidor no app. Scripts SQL de migração usam utf8mb4. | Corrigido em 3.26.2; incluído no alvo 3.26.4. |
| GHSA-c9h3-m48x-p3gh | mysql2 3.26.1 / moderada | Pacote de resposta malformado pode ultrapassar os limites do pacote lógico; depende de resposta maliciosa/corrompida do servidor/protocolo. Banco é configurado por ambiente, sem endpoint escolhido por usuários do app. Isso reduz a exposição observada e não elimina a necessidade do patch. | Corrigido em 3.26.3; incluído no alvo 3.26.4. |
| GHSA-c9xp-j7v3-465c | mysql2 3.26.1 / desconhecida | Bypass de autenticação em mysql2 operando como servidor. O Pepu OS usa createPool como cliente, sem createServer. Não se identificou esse caminho no código do produto. | Corrigido em 3.26.4; não pedir dispensa automática só por atualizar os outros três. |
| GHSA-2xrw-5p2q-h55j | js-yaml 4.3.2 / alta | Consumo excessivo de memória/CPU com YAML especialmente construído. A cópia está marcada dev e vem de @eslint/eslintrc; src não importa js-yaml nem oferece parser YAML a usuários. O caminho observado é de ferramentas/configuração, não uma entrada de notas ou upload do app. | Atualizar a cópia transitiva para 4.3.3, dentro de ^4.3.2; evitar salto desnecessário para 5.x. |
| GHSA-gv7w-rqvm-qjhr | esbuild 0.25.12 / alta no scanner | Aviso retirado em 17/06/2026 por identificação incorreta de pacote: dizia respeito à distribuição Deno. Este projeto usa npm/Node. Não tratar esse aviso específico como falha confirmada do binário npm nem atualizar ferramentas só para zerar o número visual. | Registrar como aviso retirado; somente responsável humano aprova qualquer dispensa no provedor. Reavaliar se o aviso for republicado ou o projeto adotar Deno. |

Não foram inspecionados servidores/proxies de banco fora da configuração acessível nem enviados dados maliciosos ao serviço. As observações de alcance são estáticas e limitadas aos caminhos lidos, não uma garantia universal de inexplotabilidade.

## Cópias, origem e compatibilidade

- `node_modules/mysql2`: 3.26.1, dependência direta de execução, origem registry.npmjs.org/mysql2. Better Auth declara peer ^3.0.0 e Drizzle ORM >=2; 3.26.4 satisfaz ambas. O manifesto atual fixa exatamente 3.26.1, portanto só regenerar o lockfile não atualiza esse pacote. O alvo recomendado é atualizar o manifesto e o lockfile para 3.26.4, após revisão do diff.
- `node_modules/js-yaml`: 4.3.2, dev=true, origem registry.npmjs.org/js-yaml. Cadeia observada: ferramentas ESLint → @eslint/eslintrc → js-yaml ^4.3.2. Uma atualização controlada do lockfile pode resolver 4.3.3 dentro da faixa; sem necessidade inicial de override global ou major 5.
- `node_modules/esbuild`: 0.25.12 e `node_modules/tsx/node_modules/esbuild`: 0.28.2, ambas dev=false no lockfile. As referências observadas são Drizzle Kit, @esbuild-kit/core-utils e tsx; o projeto tem override específico de esbuild 0.25.12 para @esbuild-kit/core-utils. Não classificar todas as cópias como exclusivamente dev só por serem ferramentas. O aviso retirado não valida exposição da cópia npm nem justifica ampliar o override.

Registro npm consultado sem instalação: mysql2 3.26.2 publicado em 09/12 às 02:03:10 UTC, 3.26.3 às 04:33:51 UTC e 3.26.4 às 07:32:04 UTC. 3.26.4 era latest na consulta e declara Node >=8, compatível com o Node 24 configurado. js-yaml 4.3.3 foi publicado em 06/12 às 17:38:35 UTC. Nenhuma política de cooldown foi encontrada nos arquivos de governança/dependências consultados; a data recente reforça revisar o diff, não autoriza merge sem testes.

## Botão “Criar pull request”

É válido como gerador de proposta. A Hostinger marca somente os quatro alertas mysql2 como corrigíveis automaticamente; js-yaml e esbuild não entram nessa ação. O texto do endpoint promete atualizar package.json e abrir um PR, portanto conferir explicitamente também o lockfile, a versão final 3.26.4 e a ausência de mudanças fora do necessário.

Não mesclar automaticamente nem usar `audit fix --force`. Revisar o PR, instalar/testar apenas quando a correção for solicitada, executar CI e testes pertinentes de banco/autenticação/exportação e então integrar nos dois repositórios espelhados. O PR da Hostinger normalmente mira o repositório da organização conectado ao deploy; uma fusão nele precisa ser refletida no repositório pessoal para evitar divergência. Mesclar dispara o deploy automático. Depois, confirmar a versão publicada e o resultado de nova leitura do scanner, respeitando seu atraso periódico.

Estado final desta análise: propostas de correção identificadas; pacotes e produção continuam nas versões anteriores. Nenhum PR de correção foi criado por esta análise, nenhuma dispensa executada, e nenhum alerta foi encerrado.

## Fontes

- Scanner Hostinger: seis registros dos IDs listados, domínio pepuos.com, consulta em 09/12/2026; snapshot resumido em docs/local/releases.
- [mysql2 — changelog 3.26.4, com correções 3.26.2–3.26.4](https://github.com/sidorares/node-mysql2/blob/v3.26.4/Changelog.md).
- [js-yaml — changelog 4.3.3](https://github.com/nodeca/js-yaml/blob/4.3.3/CHANGELOG.md).
- [GitHub — aviso esbuild retirado](https://github.com/advisories/GHSA-gv7w-rqvm-qjhr).
- Metadados de versões consultados em registry.npmjs.org/mysql2 e registry.npmjs.org/js-yaml; sem download ou execução de scripts dos pacotes.

## Acompanhamento em 14/12/2026

O PR 1 da organização foi mesclado pelo usuário e alterou somente o manifesto para mysql2 3.26.4. Na branch `codex/identity-day-flow`, incorporamos esse commit e atualizamos o lockfile com uma instalação sem scripts. A única dependência alterada na instalação foi mysql2; testes de banco, autenticação sintética e build foram executados nesta versão. Os branches principais serão reconciliados na publicação após o SQL 0022. Não houve nova leitura do scanner nem correção de js-yaml nesta etapa.
