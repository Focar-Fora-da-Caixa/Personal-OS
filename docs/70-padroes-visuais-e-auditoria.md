# Padrões visuais e revisão de UI

## Diagnóstico

A aplicação já reutilizava componentes de domínio, formulários e classes visuais, mas não tinha uma base de espaçamento única. O CSS global havia crescido para 124 KB, misturando fundação, estilos de módulos e correções posteriores. Não era correto descrever toda a interface como atomizada.

Problemas corrigidos nesta revisão:

- Margens de cabeçalhos, formulários, cards e colunas usavam valores diferentes e se acumulavam.
- O seletor de `summary` do roteiro atingia os editores de tarefas aninhados, aplicando padding e altura de um bloco inteiro a uma ação secundária.
- Seletores genéricos de `data-tone` preenchiam estruturas inteiras com cores de status, inclusive as etapas do guia.
- O formulário do dia aparecia antes do roteiro no celular, afastando o conteúdo de execução.
- A captura rápida dentro de uma pilha somava sua margem ao espaçamento do grid.
- Links de ação de áreas ficavam colados; grupos de seleção de Identidade usavam a borda nativa e seu estado vazio herdava a altura de uma tela inteira.
- Checks de tarefas, hábitos e formulários tinham tamanhos e raios diferentes. Agora usam os mesmos tokens visuais, preservando áreas de toque maiores nos botões.

## Organização

- `src/styles/tokens.css`: escala de 4 px, espaçamento semântico e medidas de componentes. Os gutters e paddings se adaptam ao viewport.
- `src/styles/primitives.css`: espaçamento canônico de página, superfície, cabeçalhos, pilhas, campos, ações e registros. Os seletores antigos desses padrões foram removidos, incluindo suas variantes duplicadas.
- `src/components/ui/headings.tsx`: `PageHeader` e `PanelHeader`, compartilhados entre páginas e módulos. Mantêm a semântica de cabeçalho e não adicionam containers visuais.
- `src/components/ui/action-link.tsx`: navegação com variantes `primary`, `secondary`, `item` e `subtle`. `NativeActionLink` preserva navegação nativa para links externos, downloads e APIs, sem prefetch do Next.
- `src/components/ui/action-button.tsx`: comandos locais e de formulário com a mesma base visual de ações. O tipo padrão é `button`; envios precisam declarar `type="submit"`. A variante `danger` é usada nas confirmações de exclusão.
- `src/components/ui/inline-link.tsx`: `InlineLink` e `NativeInlineLink` para referências dentro de frases, com sublinhado; não são usados para ações isoladas.
- `src/components/ui/action-group.tsx`: grupos de ações com espaçamento e quebra de linha comuns, incluindo as ações dos formulários.
- `src/components/ui/action-appearance.ts`: classificação e classes compartilhadas entre links e botões; contraste da ação principal acompanha o tema.
- `src/styles/features/`: estilos existentes separados por grupos funcionais, formatados para manutenção. A sequência dos imports preserva a cascata anterior.
- `src/features/guide/guide.css`: layout próprio do guia, usando os tokens compartilhados.
- `src/app/globals.css`: apenas a ordem explícita de imports.

Não é necessário transformar cada `div` ou lista em um componente React. Componentes de domínio continuam em `src/features`; comportamentos e validações continuam nos serviços existentes. Superfícies usam `Panel`, preservando o HTML semântico com `as`; cabeçalhos usam os componentes compartilhados. A auditoria e o catálogo completo estão em `71-fundacao-ui-e-catalogo.md`.

## Regras para novas telas

1. Usar `PageHeader` para título/contexto/ações e `PanelHeader` nos cards.
2. Usar `--layout-gap`, `--panel-padding`, `--field-gap` e `--label-gap`; usar a escala `--space-*` em detalhes internos.
3. Manter texto de campo e checkbox em layouts distintos. Não aplicar estilos de campo de texto a toda tag `input` indiscriminadamente.
4. Restringir seletores estruturais ao filho direto. Um cabeçalho de bloco não deve estilizar disclosures internos.
5. Usar `.status-tone[data-tone]` para badges; estruturas maiores definem sua própria apresentação de status.
6. Preservar hover, foco, estados desabilitados, movimento reduzido, safe areas e o gutter estável de scroll existentes.
7. Corrigir o proprietário do estilo, sem acrescentar outra sobrescrita genérica ao final do arquivo.
8. Toda ação isolada de navegação usa `ActionLink` ou `NativeActionLink`, não apenas ações nos cabeçalhos. Grupos usam `ActionGroup`; referências dentro de texto usam `InlineLink`. Confirmações do guia e avanço ficam em linhas separadas.

## Regra para novas telas e proteção automática

O contrato está em `AGENTS.md`. A migração percorreu toda a base, incluindo finanças/planilhas, hábitos, metas, projetos, diário, revisões, habilidades, calendário, arquivos, busca, configurações e telas públicas de acesso/privacidade.

`eslint-rules/ui-actions.mjs`, registrado como `pepu-ui/shared-actions`, rejeita `text-link`, âncoras estilizadas manualmente como botão, referências em prosa sem `InlineLink`/`NativeInlineLink` e wrappers avulsos de cabeçalho/grupo. A regra lê também classes condicionais, concatenações e template strings. Os únicos arquivos dispensados são os donos dos componentes compartilhados. `npm run lint` já roda no CI; os testes da regra fazem parte de `npm test`.

Menus, abas, controles de calendário e links de título/linha inteira preservam os componentes e estilos especializados. Não são ações soltas e não recebem botões dentro de outra região já clicável. Comandos comuns, inclusive os de formulários existentes, usam `ActionButton`. Controles nativos especializados têm proprietário e classe registrados no lint; as regras completas estão no catálogo e no `AGENTS.md`.

## Verificação

`tests/daily-e2e/design-layout.spec.ts` usa uma conta fictícia no banco local e cobre 18 rotas em desktop e celular, telas representativas no tema escuro e larguras intermediárias de 320, 768 e 1024 px. Inclui o guia semanal com quatro objetivos. Verifica overflow horizontal, separação entre checkbox/texto/botão, apresentação das ações, posicionamento do roteiro e altura da ação de edição aninhada. Captura screenshots para inspeção visual.

Os testes de captura, personalização, calendário, guia, roteiro e scrollbar existentes permanecem como regressões de comportamento. A revisão em Chromium com viewport mobile não substitui aceite visual em iPhone físico. O agrupamento do CSS preserva estilos específicos existentes; não representa uma reescrita de cada controle ou de cada estado de todos os módulos.
