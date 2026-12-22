# Pepu OS — regras de interface

Estas regras valem para todos os módulos, telas novas e alterações em telas existentes. Consulte também `docs/70-padroes-visuais-e-auditoria.md`.

## Componentes obrigatórios

- Navegação apresentada como ação: `ActionLink`, com `variant="primary"` para a ação principal, `secondary` para atalhos e `item` para registros selecionáveis. `subtle` é reservado a ações contextuais dentro de uma estrutura que já deixa a interação clara; não é um substituto genérico para ações secundárias.
- Destinos externos, downloads e endpoints de API: `NativeActionLink`. Preserve `href`, `target`, `rel` e comportamento de download; não introduza prefetch nesses destinos.
- Referência dentro de uma frase: `InlineLink`; para referência externa nativa, `NativeInlineLink`. Nunca use o estilo de referência para uma ação isolada, como “Ver finanças”, “Gerenciar hábito” ou “Limpar filtros”.
- Comando local ou ação de formulário nova: `ActionButton`. Declare `type="submit"` quando enviar um formulário e `variant="danger"` para confirmar exclusões. Preserve estado desabilitado, carregamento e semântica de botão.
- Grupos de ações: `ActionGroup`. Não simule separação com espaços no JSX ou margens individuais. O grupo controla gap e quebra de linha.
- Cabeçalhos: `PageHeader` e `PanelHeader`. Espaçamentos vêm de `src/styles/tokens.css` e `src/styles/primitives.css`.

Menus, abas, navegação por datas e linhas de resultados usam seus componentes especializados existentes. Links de título ou de linha inteira podem manter o tratamento próprio da estrutura; não devem ganhar caixas de botão dentro de uma linha já clicável. Essa exceção não autoriza ações soltas sem o componente compartilhado.

Botões nativos já existentes com `.button` usam a base visual compartilhada. Controles especializados (check de tarefa, hábito, dia de calendário, fechar modal) continuam em seus componentes de domínio. Novos comandos comuns devem usar `ActionButton`.

## Implementação

1. Classifique a interação antes de criar a tela: navegação, comando, referência textual ou controle especializado.
2. Procure o componente existente e reutilize-o. Se precisar de uma variante legítima, acrescente-a ao componente compartilhado, com documentação e teste; não crie uma versão local.
3. Não reintroduza `text-link`, âncoras estilizadas manualmente como `.button`, nem wrappers avulsos de cabeçalho/grupo de ações.
4. Não acrescente exceções de lint por tela. Somente os arquivos que implementam os componentes são donos dos estilos estruturais.
5. Preserve teclado, foco, estados desabilitados, semântica de link/botão e áreas de toque de pelo menos 44 px para ações comuns.
   Se a ação já contém uma seta ou ícone direcional, informe `indicator={false}` para não duplicar o indicador do componente.
6. Use a escala de espaçamento. Confirmação, checkbox/texto e avanço precisam de separação explícita, inclusive com textos longos e conteúdo preenchido.

## Verificação obrigatória

- `npm run lint` contém a regra `pepu-ui/shared-actions` e já roda no CI. Ela rejeita os padrões antigos, inclusive em classes condicionais e template strings.
- `npm test` testa também a regra de lint; `npm run typecheck` e `npm run build` validam os componentes.
- Para mudanças na base visual, confira os módulos afetados em desktop e mobile, temas claro/escuro e estados vazio/preenchido. Use `tests/daily-e2e/design-layout.spec.ts` e os fluxos E2E pertinentes; execute a suíte completa quando a mudança atravessar todo o sistema.
- Não declare padronização concluída com base apenas nos prints enviados ou no build. Confira todas as ocorrências do padrão alterado e registre a evidência.
