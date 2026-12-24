# Pepu OS — nova aba do Chrome

A versão 0.2.0 acrescenta **Meus atalhos**, com botões e pastas independentes do Chrome e sincronizados pela conta. O contrato e a evolução do consentimento estão em [Atalhos próprios](73-atalhos-pessoais-do-navegador.md); a descrição abaixo documenta a base da versão 0.1.0.

## Produto

A nova aba mantém favoritos e pastas no centro. Uma faixa mostra os quatro momentos do guia existente e abre o próximo passo no Pepu. Sem tarefas extras, notificações insistentes, rastreamento ou uma segunda rotina de preenchimento.

A conta Pepu é escolhida explicitamente; não é inferida da conta do Chrome. Apelido, tema e guia vêm do servidor. Favoritos pertencem ao perfil local do Chrome, com sincronização entre navegadores pelo Chrome Sync quando habilitado. Não são enviados ao banco do Pepu. Esta primeira versão não apresenta favoritos em Safari, iOS ou no site.

## Arquitetura

- `extensions/chrome/src`: React local, Manifest V3, nova aba e service worker.
- `src/features/browser-extension`: contratos, autorização, sessões restritas, bootstrap e gestão de dispositivos.
- `src/app/extension/connect`: aprovação na sessão Google já existente do Pepu.
- `src/app/api/v1/extension`: troca de código, leitura de perfil/guia, revogação.
- `src/components/ui/native-action-link.tsx`: primitiva independente de Next, reexportada pelo módulo existente.
- `scripts/build-extension.mjs`: empacotamento reproduzível; bloqueia inclusão do runtime Next ou dos clientes de banco/autenticação.

## Conexão e isolamento

1. A extensão cria pedido e verificador aleatórios. Apenas o desafio SHA-256 e o ID do pedido vão na URL da aprovação.
2. O login do site aceita continuação somente para `/extension/connect` com campos válidos.
3. A pessoa confirma a conta no site. Um código aleatório de uso único, válido por dois minutos, fica vinculado ao usuário e ao desafio. O banco guarda apenas seu hash.
4. A página envia o código ao ID fixo da extensão por `externally_connectable`. O worker exige origem `https://pepuos.com`, caminho exato, frame principal e pedido pendente com prazo.
5. O código só é trocado com o verificador correto. A transação consome o código uma única vez e emite acesso de leitura ao perfil/guia por 30 dias. O banco guarda apenas o hash do token. Não há token Google ou iCloud na extensão.
6. O token fica em `chrome.storage.local`, restrito a contextos confiáveis; nunca em `storage.sync`. O verificador fica em `storage.session`, com prazo de dez minutos. Não há content scripts.
7. Troca de conta remove o cache anterior. Respostas atrasadas só são aplicadas se ainda pertencerem à conexão atual. Cancelar/desconectar durante uma troca invalida o pedido.
8. Desconectar apaga os dados locais e tenta revogar o dispositivo. Se estiver offline, a revogação remota pode ser feita em Configurações → Extensão do Chrome. Códigos e sessões estão fora da exportação pessoal.

O backend nunca usa cookie como fallback nessas APIs. Cabeçalho Origin, quando presente, precisa ser o da extensão. Pedidos sem Origin continuam exigindo código+verificador ou Bearer; esse cabeçalho não é tratado como prova de identidade. Máximo de cinco aprovações pendentes e dez dispositivos por conta. Códigos vencidos são limpos em novas aprovações; sessões vencidas em novas conexões.

## Permissões e dados

- `storage`: conexão e preferências locais.
- `favicon`: ícones fornecidos pelo Chrome; resolução depende do site/cache. Não prometemos logos em alta resolução onde não existem.
- `bookmarks`, opcional: solicitado ao mostrar favoritos. Criação, edição e remoção alteram os favoritos reais. Exclusões precisam de confirmação; pastas protegidas pelo navegador não podem ser removidas.
- Acesso de rede somente a `https://pepuos.com/*`.
- Sem `identity`, `tabs`, histórico, scripts de conteúdo, `<all_urls>` ou código remoto. `tabs.create` abre a aprovação sem ler dados de outras abas.
- URLs de favoritos executáveis ou não HTTP(S) permanecem no Chrome, mas não são abertas pela nova aba. Não há busca de ícones feita pelo servidor nem serviço externo de favicon.

Favoritos continuam funcionando offline. O guia mostra o último resumo identificado como desatualizado quando uma consulta falha. Atualiza ao abrir/retomar a aba e a cada 90 segundos enquanto visível, com intervalo mínimo de 30 segundos entre consultas.

## UI e manutenção

Usa ActionButton, NativeActionLink, ActionGroup, Input, Field, Select, Form, Panel, Dialog e PageHeader da fundação do produto. Tiles e caminhos de pasta são componentes de domínio; não introduzem controles nativos avulsos. O mesmo lint da fundação cobre `extensions/chrome/src/**/*.tsx`. A única regra Next específica desabilitada nesse pacote é a de usar Next Image, indisponível em uma extensão local.

## Compilar e testar

- `npm run extension:build`: produz `extensions/chrome/dist`.
- `npm run test:extension`: compila e executa os fluxos com Chromium e perfil temporário, servidor e banco locais de teste. Instale o Chromium de testes com `npx playwright install chromium`.
- `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:integration`, `npm run build`.
- SQL incremental 0024 é necessário antes de publicar o backend. O arquivo para importação fica em `docs/local/releases/pepu-chrome-extension-0024-20261222.sql`.

## Instalação de teste

Em `chrome://extensions`, ative o modo de desenvolvedor, escolha **Carregar sem compactação** e selecione `extensions/chrome/dist`. Abra uma nova aba, confirme o uso da nova página, conecte sua conta e autorize a leitura dos favoritos se desejar.

Não há publicação na Chrome Web Store nesta etapa. O `key` público em `identity.json` mantém o ID estável para instalação de desenvolvimento. Antes de distribuir pela loja, será necessário obter o ID/chave atribuído ao item e ajustar o contrato do site e o manifesto em conjunto. Nenhuma chave privada de assinatura é guardada no repositório.

## Limites desta entrega

Sem favoritos no banco do Pepu, arraste para reordenar, sincronização com Safari, configurações avançadas de ícones ou distribuição automática pela loja. Reordenação e favoritos especiais podem ser administrados pelo gerenciador nativo do Chrome. A criação/edição de conteúdo do guia continua no site; a extensão apenas orienta e abre a etapa certa.

### Evidência local desta implementação

O teste automatizado da extensão usa perfil temporário e conecta apenas ao servidor/banco locais. Ele cobre abertura sem permissão, navegação/busca/edição/criação, cancelamento de exclusão, conexão externa com código+verificador reais, troca de conta sem cache anterior, revogação, funcionamento offline, temas claro/escuro e larguras de 390/1440 px. Outro fluxo verifica a aprovação real no site e a remoção do dispositivo. A confirmação visual foi feita nos screenshots dos dois temas.

O diálogo **nativo** de concessão de permissão do Chrome não pode ser aceito pelo Chromium headless: o teste funcional usa uma cópia temporária do manifesto com bookmarks previamente concedido. O manifesto distribuído mantém a permissão opcional, e sua primeira abertura sem ela é testada separadamente. A aceitação desse diálogo, o OAuth Google com uma conta real e a primeira conexão em produção ainda dependem de validação manual após publicação.
