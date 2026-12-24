# Pepu OS — nova aba

Nova aba local, com seus favoritos e pastas do Chrome e o próximo passo do seu guia Pepu.

## Desenvolvimento

Na raiz do projeto:

```sh
npm ci
npm run extension:build
```

Em `chrome://extensions`, ative **Modo do desenvolvedor**, clique **Carregar sem compactação** e selecione a pasta `extensions/chrome/dist`. Abra uma nova aba e confirme a troca da página inicial, se o Chrome perguntar.

A conexão da conta depende do backend com SQL 0024 publicado. Clique **Conectar minha conta Pepu**, confira a conta na página do Pepu e confirme. Não há mudança na configuração do OAuth Google. Favoritos são opcionais: clique **Mostrar favoritos do Chrome** e autorize quando quiser.

Os favoritos ficam no perfil do Chrome; edições e exclusões são reais. O Chrome Sync segue a configuração do navegador. O Pepu não recebe sua lista de sites. O ícone disponível depende do cache/site; uma instalação nova do Chrome pode mostrar um ícone genérico.

Para atualizar a versão de teste, compile novamente e clique **Recarregar** em `chrome://extensions`. Remover a extensão restaura a nova aba normal e preserva os favoritos.

Esta é uma instalação de desenvolvimento, sem publicação na Chrome Web Store. O contrato, os limites e os testes estão em [docs/72-extensao-chrome.md](../../docs/72-extensao-chrome.md).
