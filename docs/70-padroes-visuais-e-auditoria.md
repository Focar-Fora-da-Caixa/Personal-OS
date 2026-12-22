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
- `src/components/ui/action-link.tsx`: navegação com aparência de ação secundária (borda, superfície, hover, foco e indicador). A variante `item` apresenta registros selecionáveis, como objetivos no guia. Referências dentro de texto continuam links comuns.
- `src/styles/features/`: estilos existentes separados por grupos funcionais, formatados para manutenção. A sequência dos imports preserva a cascata anterior.
- `src/features/guide/guide.css`: layout próprio do guia, usando os tokens compartilhados.
- `src/app/globals.css`: apenas a ordem explícita de imports.

Não é necessário transformar cada `div` ou lista em um componente React. Componentes de domínio continuam em `src/features`; comportamentos e validações continuam nos serviços existentes. Superfícies podem usar HTML semântico com `.panel`; novos cabeçalhos devem usar os componentes compartilhados.

## Regras para novas telas

1. Usar `PageHeader` para título/contexto/ações e `PanelHeader` nos cards.
2. Usar `--layout-gap`, `--panel-padding`, `--field-gap` e `--label-gap`; usar a escala `--space-*` em detalhes internos.
3. Manter texto de campo e checkbox em layouts distintos. Não aplicar estilos de campo de texto a toda tag `input` indiscriminadamente.
4. Restringir seletores estruturais ao filho direto. Um cabeçalho de bloco não deve estilizar disclosures internos.
5. Usar `.status-tone[data-tone]` para badges; estruturas maiores definem sua própria apresentação de status.
6. Preservar hover, foco, estados desabilitados, movimento reduzido, safe areas e o gutter estável de scroll existentes.
7. Corrigir o proprietário do estilo, sem acrescentar outra sobrescrita genérica ao final do arquivo.
8. Ações de cabeçalho e atalhos de cards usam `ActionLink`. Não aplicar aparência de botão a todos os links indiscriminadamente. Grupos de ações usam gap explícito; confirmações do guia e avanço ficam em linhas separadas.

## Verificação

`tests/daily-e2e/design-layout.spec.ts` usa uma conta fictícia no banco local e cobre 18 rotas em desktop e celular, telas representativas no tema escuro e larguras intermediárias de 320, 768 e 1024 px. Inclui o guia semanal com quatro objetivos. Verifica overflow horizontal, separação entre checkbox/texto/botão, apresentação das ações, posicionamento do roteiro e altura da ação de edição aninhada. Captura screenshots para inspeção visual.

Os testes de captura, personalização, calendário, guia, roteiro e scrollbar existentes permanecem como regressões de comportamento. A revisão em Chromium com viewport mobile não substitui aceite visual em iPhone físico. O agrupamento do CSS preserva estilos específicos existentes; não representa uma reescrita de cada controle ou de cada estado de todos os módulos.
