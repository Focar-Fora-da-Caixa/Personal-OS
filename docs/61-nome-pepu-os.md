# Nome público: Pepu OS

Aprovado pelo usuário em 08/12/2026. A leitura é “Pepu OS”, em duas partes, com referência a Personal Purpose OS. “Personal OS” passa a ser o nome histórico do projeto.

## Aplicação

O nome fica centralizado em `src/lib/product.ts` e aparece na marca desktop/mobile, login, loading, títulos de páginas, nome de instalação, manifest, orientações de integração, mensagens e página de privacidade. Novos downloads usam o prefixo `pepu-os`; novas abas exportadas ao Sheets usam Pepu OS. Exportações antigas e dados existentes continuam válidos. O símbolo gráfico atual foi preservado; não se trata de uma nova identidade visual completa.

A página de privacidade também foi atualizada para refletir funcionalidades já existentes: exportação da conta disponível nas configurações e escrita opcional no Google Calendar com autorização separada. iCloud permanece de leitura; exclusão autônoma de conta e backup independente seguem pendentes.

## Compatibilidade

Não exige SQL. Permanecem os nomes dos repositórios e pacotes, caminhos locais, tabelas, IDs, `format: personal-os-account`, versões de arquivo, nomes de cookies, armazenamento local e parâmetros de derivação das chaves de criptografia. O ID, escopo e início da instalação continuam `/`, evitando criar outra identidade de instalação apenas pela troca do nome.

## Endereço e serviços externos

Na entrega de 08/12/2026, o endereço ativo era `ethical-plum-toad-20.hostingersite.com`. Em 09/12/2026, o usuário adquiriu `pepuos.com` e conectou a instalação existente; ver [domínio próprio](62-dominio-pepuos.md). `pepuos.com` e `pepuos.app` foram consultados como candidatos disponíveis, sem compra ou reserva; isso não garante disponibilidade futura nem registro de marca. Não se configuram novos domínios, redirects ou URLs OAuth nesta entrega.

O nome apresentado pelo Google em suas telas de consentimento é gerenciado no Google Auth Platform e não é alterado automaticamente pelo nome na aplicação. Essa configuração externa permanece como está; a revisão pode acompanhar a futura adoção do domínio próprio.

## Verificação

Reutilizar a checagem de ícones/manifest para conferir Pepu OS no título, marca, login e instalação, preservando os IDs e decodificando os ícones existentes. Conferir o download autenticado e a estrutura interna da exportação. Os resultados operacionais e o deploy são registrados em `docs/local/releases`, fora do repositório público. A atualização do nome de um atalho já instalado depende do comportamento de atualização do dispositivo; instalações novas recebem o nome do manifest atual.

Validação local: lint, tipos, build, 100 testes unitários, 34 de integração e os dois testes de navegador (instalação/ícones e evolução/exportação autenticada) passaram.
