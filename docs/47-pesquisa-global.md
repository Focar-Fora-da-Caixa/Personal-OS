# Pesquisa global

> Atualização de 07/12/2026: o usuário confirmou a importação do SQL 0017–0019, liberando a publicação deste incremento. As referências a importação pendente abaixo registram a etapa de preparação. O aceite em conta real e dispositivos físicos ainda não foi confirmado.

Preparada localmente em 06/12/2026. Sem nova migration ou configuração externa. A publicação acompanha Habilidades e Drive, pois a pesquisa usa suas tabelas; continua pendente somente o pacote SQL 0017+0018.

## Experiência

A rota /search fica acessível pelo menu, cabeçalho e lupa no topo mobile. Pode ser escolhida como favorito da navegação inferior. ⌘K ou Ctrl+K abre a busca; na própria tela, foca e seleciona o termo. O atalho não interfere em diálogos abertos e usa a mesma navegação por link que respeita os avisos de rascunhos não salvos.

Resultados agrupados por tipo: tarefas, projetos, metas, hábitos, áreas, habilidades, diário/notas, revisões, arquivos do Drive e materiais de estudo. Há filtro de tipo e registros ativos/arquivados/todos. Materiais acompanham o estado de arquivamento da habilidade: arquivar a habilidade também os retira da busca ativa. Atalhos do Drive e revisões não têm opção de arquivamento e não entram no filtro Arquivados.

A visão geral mostra até cinco resultados de cada tipo e indica se há mais; abrir um tipo traz até vinte por página. Ordenação prioriza título exato, início do título, título contendo o termo e, depois, correspondência no conteúdo, com desempate por atualização e identificador. O resultado limitado não é apresentado como contagem total da conta.

O texto pode ter de 2 a 160 caracteres. A pesquisa é literal, sem interpretar % e _ como curingas. Cada módulo consulta seus campos de texto existentes. Diário e revisões podem ser encontrados pelo conteúdo; revisões incluem reflexões históricas preservadas. Habilidades consultam nome, objetivo, plano e níveis. Drive e materiais consultam nomes; conteúdo remoto de arquivos e planilhas, calendários e credenciais não é pesquisado.

## Privacidade e arquitetura

Um registro de fontes tipadas centraliza consultas e mapeamento de links. Todas as fontes filtram o proprietário da sessão antes de retornar resultados. Não se aceita um userId enviado pelo formulário.

A busca usa server action autenticada via POST. Termo, filtros e páginas ficam em memória da tela, fora de parâmetros de URL. O app não grava histórico de pesquisa, rascunhos de pesquisa em localStorage/sessionStorage, telemetria de termos ou índices duplicados.

As consultas selecionam somente identificação, título e data necessários ao resultado. Textos do diário, descrições e reflexões são usados no filtro SQL, mas não voltam como trechos ou resumos. As credenciais e as tabelas de autenticação não participam das fontes.

Não há chamada ao Google para pesquisar e nenhum serviço de busca adicional. As consultas são limitadas por tipo e usam o pool existente. Uma conta pessoal com volume elevado ainda exige medição própria antes de definir índices ou um mecanismo especializado; os testes locais não demonstram uma meta de latência em qualquer volume.

O formulário espera hidratação antes de aceitar interação; resultados anteriores deixam de aparecer ao alterar os filtros até a próxima pesquisa. Mensagens de busca e contagem da tela são anunciadas para leitores de tela. Campos e controles usam os tokens e a preferência de movimento existentes.

## Destinos dos resultados

Áreas e materiais ganharam âncoras estáveis para abrir diretamente o item encontrado. Tarefas arquivadas, antes sem leitura pela rota individual, agora têm uma tela somente de leitura, com título, descrição e data preservados; continuam removíveis pelo fluxo de confirmação. As operações existentes seguem impedindo edição de tarefas arquivadas.

Links de arquivos abrem o registro local do atalho; a abertura do original continua sujeita à conferência de permissão do módulo Drive. Nenhum arquivo externo é aberto automaticamente ao pesquisar.

## Verificação

Build com TypeScript e lint passaram. Foram aprovados 69 testes unitários e 27 de integração no MariaDB local. O teste específico cobre os dez tipos, propriedade por conta, reflexões históricas, busca literal, precedência por título, datas civis, arquivo do pai dos materiais e paginação com desempate estável em dados sem alterações entre páginas. Alterações concorrentes nos registros podem mudar sua posição; a pessoa pode repetir a busca para atualizar os resultados.

Os fluxos de interface de pesquisa global, personalização e uso diário passaram. A busca valida POST sem termo na URL, ausência de textos privados nos resultados, ausência de armazenamento local da consulta, acesso por teclado, aviso de rascunho preservado, âncoras, arquivo e isolamento após trocar de conta. Revisão visual em 390px, sem overflow horizontal.

A mudança está salva localmente, ainda sem publicação. Aceite em contas reais e no iPhone físico continua sendo uma etapa após importar o banco e publicar.
