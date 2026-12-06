# Personalização e fluidez

## Preferências privadas

A atualização 0015 acrescenta `nickname` e `mobile_favorites`, ambos opcionais, à tabela de preferências. A ausência de favoritos mantém a navegação anterior. Os campos são gravados por ações autenticadas que obtêm o usuário da sessão, validam o conteúdo e usam a versão das preferências para impedir sobrescrita de uma edição concorrente. A edição de um campo preserva os outros e as preferências anteriores.

A barra mobile permite de um a quatro atalhos, com ordem definida em Configurações. Mais permanece disponível para acessar todas as telas. O menu completo inclui acesso direto à personalização. URLs externas, rotas desconhecidas e duplicações são recusadas pelo servidor.

Contas novas ou antigas sem apelido recebem um diálogo no primeiro acesso. É possível salvar ou escolher Agora não; o adiamento vale por conta naquela aba, enquanto a sessão de navegação existir. Escape também adia. Bloqueio de armazenamento não impede o uso nem o salvamento. Apelido pode ser alterado em Configurações e não muda nome Google nem identidade de login.

A saudação usa manhã (05h–11h59), tarde (12h–17h59) e noite, no fuso configurado pela pessoa. Atualiza ao voltar à aba e a cada minuto, sem requisição externa e sem aleatoriedade durante a hidratação.

## Movimento e carregamento

Entrada curta das páginas, abertura de menus e feedback de toque usam CSS, sem nova biblioteca. A preferência Reduzir movimento desativa as animações. O carregamento inicial usa marca e indicador; transições internas usam esqueletos. Não há atraso mínimo artificial, nem cache offline de dados privados.

O SQL incremental foi testado no banco local isolado sem alterar a contagem de preferências. Importação em produção confirmada pelo usuário em 5 de dezembro de 2026, após selecionar o banco correto no phpMyAdmin. A tentativa anterior falhou com erro 1046 antes do DDL.

## Validação

Build, lint e TypeScript passaram. Os 57 testes unitários e 21 de integração passaram. Os 13 fluxos de interface foram validados; quatro afetados pelo novo diálogo foram corrigidos e repetidos, incluindo teclado/skip link e revisão concorrente. O fluxo de personalização cobre conta antiga sem apelido, conta nova, salvamento e edição do apelido, saudação no fuso escolhido, persistência/ordem dos atalhos, adiamento do convite por conta, redução de movimento e componentes de carregamento. Capturas da Home e loading foram revisadas em 390px. Validação local em Chromium; fluidez e instalação nativas no iPhone ainda requerem conferência no aparelho.
