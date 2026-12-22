# Pepu OS — regras de interface

Estas regras valem para todos os módulos, telas novas e alterações em telas existentes. Consulte `docs/70-padroes-visuais-e-auditoria.md` e o catálogo/auditoria em `docs/71-fundacao-ui-e-catalogo.md`.

## Componentes obrigatórios

- Navegação apresentada como ação: `ActionLink`, com `variant="primary"` para a ação principal, `secondary` para atalhos e `item` para registros selecionáveis. `subtle` é reservado a ações contextuais dentro de uma estrutura que já deixa a interação clara; não é um substituto genérico para ações secundárias.
- Destinos externos, downloads e endpoints de API: `NativeActionLink`. Preserve `href`, `target`, `rel` e comportamento de download; não introduza prefetch nesses destinos.
- Referência dentro de uma frase: `InlineLink`; para referência externa nativa, `NativeInlineLink`. Nunca use o estilo de referência para uma ação isolada, como “Ver finanças”, “Gerenciar hábito” ou “Limpar filtros”.
- Comando local ou ação de formulário nova: `ActionButton`. Declare `type="submit"` quando enviar um formulário e `variant="danger"` para confirmar exclusões. Preserve estado desabilitado, carregamento e semântica de botão.
- Grupos de ações: `ActionGroup`. Não simule separação com espaços no JSX ou margens individuais. O grupo controla gap e quebra de linha.
- Cabeçalhos: `PageHeader` e `PanelHeader`. Espaçamentos vêm de `src/styles/tokens.css` e `src/styles/primitives.css`.
- Campos visíveis: `Input`, `Select`, `Textarea` e `Checkbox`. Labels usam `Field`; escolha de checkbox usa `layout="choice"`. Preserve `ref`, `autoFocus`, `name`, `required`, limites e atributos ARIA. Erros de campo usam `aria-invalid` e `aria-describedby` quando aplicável.
  `Input` não representa radio, slider ou seletor de cor: se uma família nova for necessária, crie seu padrão próprio antes de usá-la, em vez de forçar a aparência de campo de texto.
- Formulários com layout comum: `Form`, com `variant="preferences"` para preferências. Inputs ocultos de payload continuam `<input type="hidden">`; labels apenas para leitor de tela podem manter `<label className="sr-only">`. `fieldset`/`legend` continuam nativos para agrupar semanticamente os campos.
- Superfícies: `Panel`, preservando a tag com `as` quando necessário (`article`, `aside`, `div`, `li`). Cards compactos usam `density="compact"`. Não recrie a classe base em uma tela.
- Tela/card sem resultados: `EmptyState`, com título, descrição, ícone e ações. Mensagens vazias dentro de listas já encapsuladas permanecem no componente de domínio, sem acrescentar outro card.
- Erro/sucesso de formulário: `FormMessage`, preservando o `role` adequado. Mensagens não devem ser usadas como dicas permanentes; explicações usam `ContextHelp`.
- Moldura de modal: `Dialog`, com variantes `modal`/`drawer` e tamanho compacto quando necessário. A abertura, o cancelamento, o foco e a persistência da decisão continuam no componente de domínio; não crie outro mecanismo de modal por tela.

Menus, abas, navegação por datas e linhas de resultados usam seus componentes especializados existentes. Links de título ou de linha inteira podem manter o tratamento próprio da estrutura; não devem ganhar caixas de botão dentro de uma linha já clicável. Essa exceção não autoriza ações soltas sem o componente compartilhado.

Comandos comuns usam `ActionButton`, inclusive nos formulários existentes. Controles especializados (check de tarefa/hábito, dia/evento de calendário, menu e expansão de grupos financeiros) continuam em seus componentes de domínio. O registro em `eslint-rules/ui-foundation.mjs` permite somente o par arquivo proprietário + classe; copiar a classe para uma tela nova não libera o uso nativo.

## Implementação

1. Classifique a interação antes de criar a tela: navegação, comando, referência textual ou controle especializado.
2. Procure o componente existente e reutilize-o. Se precisar de uma variante legítima, acrescente-a ao componente compartilhado, com documentação e teste; não crie uma versão local.
   Se o padrão realmente não existir, crie a primitiva ou o componente de domínio reutilizável primeiro, registre-o no catálogo e acrescente as verificações pertinentes antes de utilizá-lo na tela. Não adicione uma exceção genérica ao lint para destravar uma implementação.
3. Não reintroduza `text-link`, âncoras estilizadas manualmente como `.button`, nem wrappers avulsos de cabeçalho/grupo de ações.
4. Não acrescente exceções de lint por tela. Somente os arquivos que implementam os componentes são donos dos estilos estruturais.
5. Preserve teclado, foco, estados desabilitados, semântica de link/botão e áreas de toque de pelo menos 44 px para ações comuns.
   Se a ação já contém uma seta ou ícone direcional, informe `indicator={false}` para não duplicar o indicador do componente.
6. Use a escala de espaçamento. Confirmação, checkbox/texto e avanço precisam de separação explícita, inclusive com textos longos e conteúdo preenchido.

## Verificação obrigatória

- `npm run lint` contém a regra `pepu-ui/shared-actions` e já roda no CI. Ela rejeita os padrões antigos, inclusive em classes condicionais e template strings.
- `pepu-foundation/primitives` também é obrigatória no CI: rejeita controles visíveis, labels, cards, feedback, diálogos e botões comuns montados fora da base compartilhada. As exceções são entradas explícitas de propriedade de controles especializados, não dispensas por tela.
- `npm test` testa também a regra de lint; `npm run typecheck` e `npm run build` validam os componentes.
- Para mudanças na base visual, confira os módulos afetados em desktop e mobile, temas claro/escuro e estados vazio/preenchido. Use `tests/daily-e2e/design-layout.spec.ts` e os fluxos E2E pertinentes; execute a suíte completa quando a mudança atravessar todo o sistema.
- Não declare padronização concluída com base apenas nos prints enviados ou no build. Confira todas as ocorrências do padrão alterado e registre a evidência.
