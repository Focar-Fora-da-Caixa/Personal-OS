# Pepu OS — nova aba

Nova aba local, com seus próprios botões e pastas sincronizados com a conta Pepu e o próximo passo do seu guia. Os favoritos do Chrome ficam separados, em **Do Chrome**.

## Desenvolvimento

Na raiz do projeto:

```sh
npm ci
npm run extension:build
```

Em `chrome://extensions`, ative **Modo do desenvolvedor**, clique **Carregar sem compactação** e selecione a pasta `extensions/chrome/dist`. Abra uma nova aba e confirme a troca da página inicial, se o Chrome perguntar.

A conexão da conta depende do backend com SQL 0025 publicado. Clique **Conectar minha conta Pepu**, confira a conta na página do Pepu e confirme. Não há mudança na configuração do OAuth Google. Em **Meus atalhos**, crie botões sem favoritar no navegador. Favoritos nativos são opcionais: abra **Do Chrome**, clique **Mostrar favoritos do Chrome** e autorize quando quiser.

Os favoritos ficam no perfil do Chrome; edições e exclusões são reais. O Chrome Sync segue a configuração do navegador. O Pepu não recebe sua lista de favoritos do Chrome; somente os botões próprios que você salvar no Pepu. O ícone disponível depende do cache/site; uma instalação nova do Chrome pode mostrar um ícone genérico.

Para atualizar a versão de teste, compile novamente e clique **Recarregar** em `chrome://extensions`. Remover a extensão restaura a nova aba normal e preserva os favoritos.

Esta é uma instalação de desenvolvimento, sem publicação na Chrome Web Store. O contrato, os limites e os testes estão em [docs/72-extensao-chrome.md](../../docs/72-extensao-chrome.md).

Na atualização da 0.1.0 para 0.2.0, recarregue a extensão e use **Conectar atalhos** uma vez para autorizar sua gravação. Sessões antigas não ganham permissão de escrita automaticamente.
