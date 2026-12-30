# Atalhos próprios do Pepu

Solicitado em 24/12/2026: criar botões sem adicionar favoritos ao Chrome. A versão 0.2.0 da extensão passa a abrir em **Meus atalhos**; **Do Chrome** continua disponível separadamente. A escolha de visualização é lembrada neste perfil.

## Experiência

- Criar, editar, remover e pesquisar botões próprios com nome, URL e ícone do site.
- Pastas próprias de um nível; mover um atalho para outra pasta pelo editor.
- Remover uma pasta preserva os atalhos, devolvendo-os à lista principal.
- Os atalhos ficam na conta Pepu e aparecem nas outras instalações conectadas à mesma conta. Não são adicionados, alterados ou removidos nos favoritos do Chrome.
- A visualização Chrome usa os favoritos nativos e sua permissão opcional. Nenhuma importação ou cópia automática entre as fontes.
- A última lista fica disponível offline; alterações exigem conexão. Ícones continuam vindo do navegador, com fallback quando indisponíveis.

## Contrato e armazenamento

`browser_shortcut_folders` guarda id, dono, nome, versão e timestamps. `browser_shortcuts` guarda id, dono, pasta opcional, nome, URL, versão e timestamps. A chave estrangeira composta impede pasta de outra conta. Limites de 50 pastas e 500 atalhos por conta, verificados sob lock do dono para serializar criações e mudanças.

O cliente gera UUID para cada criação e mantém esse ID ao repetir um envio. Repetição de criação com conteúdo idêntico é idempotente. Atualizações e remoções exigem a versão atual; conflito preserva o rascunho. Exclusão de pasta e devolução de links são atômicas. A exportação de dados inclui as duas tabelas, mantendo credenciais de extensão fora.

O bootstrap retorna a coleção apenas para sessões que autorizaram atalhos. A leitura usa snapshot consistente. `POST /api/v1/extension/shortcuts` aceita comandos validados `save-link`, `save-folder`, `remove-link`, `remove-folder`. Ele usa exclusivamente o dono da sessão Bearer, sem parâmetro `userId`. URLs permitem apenas HTTP(S), sem credenciais e com até 2048 caracteres após normalização. A API limita o corpo a 4096 bytes.

## Consentimento e concorrência

O escopo `shortcuts` é solicitado na conexão e confirmado na página do Pepu. O grant transitório e a sessão guardam `manage_shortcuts`. Sessões anteriores permanecem com `false` e não recebem permissão de escrita automaticamente; a UI oferece **Conectar atalhos**. A migração preserva essas conexões.

A sessão é validada novamente dentro da transação de escrita e fica bloqueada até o commit, evitando gravar após revogação durante a leitura do corpo. O cache é verificado pelo token antes de aplicar uma resposta; uma resposta de guia iniciada antes de uma alteração local preserva a coleção mais nova. Troca de conta limpa a tela e o editor por identidade.

## Componentes

`ShortcutTile` é a apresentação comum para botões Pepu e favoritos Chrome. `LinkEditor` compartilha campos, foco, validação, carregamento e confirmação de remoção. Os adaptadores `BookmarkEditor` e `PepuShortcuts` fornecem persistência e textos de cada origem, sem misturar APIs. Todos usam as primitivas e regras de lint do produto.

## Entrega

Requer **SQL 0025**, em `docs/local/releases/pepu-browser-shortcuts-0025-20261224.sql`, antes de publicar o backend. O arquivo incremental foi testado em banco isolado: usuário e dispositivo anteriores preservados, dispositivo antigo sem escrita, repetição bloqueada.

Após publicar, usuários da 0.1.0 recarregam a extensão em `chrome://extensions` e conectam os atalhos uma vez. Não há alteração de OAuth Google ou novas permissões obrigatórias de Chrome. Ainda é instalação de desenvolvimento, fora da loja.

## Publicação

SQL 0025 confirmado sem erros pelo usuário em 30/12/2026. Commit 0619c304 publicado nos dois espelhos e verificado por leitura em HTTPS. O pacote 0.2.0 está disponível na pasta local de instalação. Recarregar a extensão e usar **Conectar atalhos** autoriza o novo escopo; o primeiro uso da conta real permanece sujeito a aceite do usuário.
