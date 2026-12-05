# Ícones do app

Entrega de 05/12/2026. Os arquivos usam o símbolo e o azul já existentes em `src/app/icon.svg`.

| Uso | Arquivo | Tamanho |
|---|---|---|
| iPhone/iPad, metadata Next | `src/app/apple-icon.png` | 180 × 180 |
| Fallback Apple público | `public/apple-touch-icon.png` | 180 × 180 |
| Navegadores | `src/app/favicon.ico` | 16, 32 e 48 px |
| Atalhos Android e outros navegadores | `public/icons/icon-192.png`, `icon-512.png` | 192 e 512 px |
| Perfil do atalho | `src/app/manifest.ts` | Nome, cores, início e ícones |

Os PNGs de tela inicial têm fundo azul opaco. O launcher aplica a própria máscara. O favicon SVG existente é preservado, e o ICO amplia a compatibilidade. O manifest usa caminhos relativos ao domínio. Nome Apple: Personal OS.

A entrega configura ícones e identificação dos atalhos; não anuncia modo offline nem acrescenta um service worker ou cache de páginas privadas. Mantém o modo de navegação existente, evitando alterar o contexto do OAuth apenas para corrigir uma imagem.

Para regenerar os arquivos a partir do vetor: `node scripts/generate-app-icons.mjs`. O script usa o Sharp já instalado pela árvore de dependências do Next; os binários resultantes são versionados e a geração não roda no servidor de produção.

## Conferência

Metadados públicos: `apple-touch-icon`, favicon e manifest. E2E abre a página de login, baixa os recursos sem sessão e usa o decodificador de imagens do navegador para conferir os tamanhos reais. PNGs também foram conferidos localmente como opacos.

O teste não instala um atalho em um iPhone físico. Se um atalho criado antes da atualização continuar sem ícone, abra o endereço atualizado no Safari e adicione novamente à tela inicial.

Referências: [Next: app icons](https://nextjs.org/docs/app/api-reference/file-conventions/metadata/app-icons), [Next: manifest](https://nextjs.org/docs/app/api-reference/file-conventions/metadata/manifest).
