# Fundação de UI: auditoria e catálogo

## Diagnóstico

A padronização anterior de ações não significava que toda a base visual já estava componentizada. O inventário por AST encontrou 124 inputs visíveis (incluindo checkboxes e tipos dinâmicos), 69 selects, 19 textareas, mais de cem botões comuns e dezenas de cards e mensagens repetidos. O CSS compartilhado dava aparência semelhante, mas cada tela ainda podia remontar o mesmo padrão.

Essa auditoria migra os elementos comuns para componentes que preservam o HTML nativo, os eventos, a validação e os atributos. Não altera regras de negócio, banco ou integrações. Não busca transformar cada elemento HTML em componente React.

## Catálogo obrigatório

| Família | Componente/proprietário | Contrato |
| --- | --- | --- |
| Navegação por ação | `ActionLink`, `NativeActionLink` | Variante semântica, área de clique, foco, indicador único; APIs/downloads sem prefetch |
| Comandos | `ActionButton` | `type="submit"` explícito ao enviar; variante de perigo para exclusão |
| Referências em frases | `InlineLink`, `NativeInlineLink` | Sublinhado; referências internas e externas preservam a navegação adequada |
| Grupos/cabeçalhos | `ActionGroup`, `PageHeader`, `PanelHeader` | Espaçamento e quebra de linha compartilhados |
| Campo simples | `Input` | Texto, busca, data, hora, número, arquivo, URL e senha, sem trocar eventos ou validação nativa |
| Seleção/texto longo | `Select`, `Textarea` | Labels e ARIA preservados; estilo comum com estados disabled/foco/inválido |
| Checkbox | `Checkbox` | Aparência e dimensões compartilhadas, mantendo checked/defaultChecked e teclado |
| Label | `Field` | Layout empilhado ou `choice`; labels sr-only continuam nativos |
| Formulário comum | `Form` | Layout normal/preferências; ação, submit, reset e ref preservados |
| Cards/superfícies | `Panel` | Tag semântica via `as`; densidade comum ou compacta |
| Sem resultados | `EmptyState` | Título, descrição, ícone e ações; sem mensagens de domínio inventadas |
| Feedback | `FormMessage` | Erro/sucesso com role preservado e apresentação comum |
| Modal/drawer | `Dialog` | Moldura única; modalidade e foco nativos; intenção de abrir/fechar no domínio |
| Ajuda | `ContextHelp` | Popover acessível existente, sem substituir por outro modal genérico |
| Seleção de dias | `WeekdayChoices` | Reutiliza Field/Checkbox e mantém a seleção controlada/não controlada |
| Menus/abas | `Navigation`, `MobileNavigation`, `ViewSwitch` e componentes de domínio | Navegação especializada, sem botões aninhados dentro de links |

Os componentes ficam em `src/components/ui`. O React 19 permite encaminhar `ref` como prop; os controles e o Dialog encaminham os atributos diretamente ao elemento nativo, sem criar wrappers entre o controle e seu label/formulário. Testes de foco, senha, captura, arquivo, teclado e fechamento são necessários para verificar essa transparência.

## O que permanece nativo, de propósito

- Inputs ocultos são payload de formulário, não controles visuais.
- `fieldset`, `legend`, tabelas, listas e marcadores de semântica permanecem HTML.
- Formulários especializados de captura/busca mantêm o layout e a lógica de seu componente de domínio, usando os controles compartilhados dentro dele.
- Calendário mensal e grade de horários, botões de check de tarefa/hábito, expansão de grupos de planilha e menu têm interação própria. Estão registrados por arquivo e classe; não há liberação de uma tela inteira.
- Estados vazios de uma lista já encapsulada, como TaskList, continuam no domínio; não recebem um Panel dentro de outro Panel.
- Ajuda popover não se torna Dialog; os três diálogos de modalidade real passam a usar a moldura compartilhada.

## Como acrescentar um padrão

1. Identificar a família no catálogo e localizar o proprietário existente.
2. Se a diferença for apenas uma variação legítima, acrescentar uma prop tipada e seus tokens ao componente.
3. Se for uma interação de domínio nova, encapsular a interação em `src/features`, aproveitando as primitivas.
4. Registrar contrato, estados, acessibilidade e exceções necessárias. Uma exceção nativa exige arquivo proprietário, classe explícita e teste; não usar diretórios/telas liberados por inteiro.
5. Validar temas, mobile, conteúdo realista, teclado e estados vazio/erro/carregamento antes de declarar o padrão pronto.

## Proteção contra regressão

`AGENTS.md` torna o contrato uma instrução para qualquer trabalho novo. O lint `pepu-foundation/primitives`, junto de `pepu-ui/shared-actions`, bloqueia os padrões antigos. Os testes de tooling verificam tanto usos válidos quanto cópias indevidas em outra tela. O CI já executa lint, testes e build.

O catálogo não é uma promessa de que todo HTML virou componente ou de que todos os estados foram testados em aparelho físico. A evidência de cada publicação, incluindo capturas e resultados, fica em `docs/local/releases/`.

## Consumidor Chrome

A extensão (`extensions/chrome/src`) utiliza as mesmas primitivas e regras de lint. `NativeActionLink` também pode ser importado diretamente de `components/ui/native-action-link`, sem dependência de Next.js. Os tiles de favoritos e o editor pertencem ao domínio da extensão; reutilizam links, botões, campos e Dialog compartilhados. Contrato e verificação em `docs/72-extensao-chrome.md`.

A partir da extensão 0.2.0, `ShortcutTile` e `LinkEditor` compartilham o visual e o comportamento entre atalhos próprios e favoritos nativos. Seus adaptadores fornecem persistência, seleção de pasta e semântica de remoção. Não duplicar esses controles em uma nova fonte de atalhos.
