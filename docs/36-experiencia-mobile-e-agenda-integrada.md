# Hábitos, agenda integrada e experiência mobile

Implementação preparada em 5 de dezembro de 2026. Publicação depende da confirmação da importação do SQL 0014 no banco de produção.

## Hábitos

Novos hábitos usam check por padrão. A opção Contagem permite metas em copos, minutos, páginas e outras unidades. Check diário representa 0 ou 1; check semanal/mensal representa dias cumpridos no período, com limite de 7/31. O servidor valida a regra, a propriedade do hábito e a versão do registro.

A coluna nullable `habit_schedules.recording_mode` preserva regras antigas. Sem modo explícito, meta 1 e unidade `vez` usam check; outras metas preservam contagem. Alterações de regra entram em vigor amanhã ou depois e não reescrevem registros anteriores. Uma escolha explícita de contagem permanece contagem mesmo com meta 1.

SQL incremental: `docs/local/releases/personal-os-habit-check-0014-20261205.sql`. Importar no banco `u278354893_personal_os` e confirmar antes do deploy. Foi executado no banco local isolado, com contagem de histórico preservada e reaplicação bloqueada pelo marcador.

## Agenda

A visualização padrão Todas combina os calendários selecionados no iCloud e no Google. Os filtros individuais continuam disponíveis e mantêm conexão, seleção e desconexão separadas. O serviço compartilhado reaproveita os adaptadores de leitura existentes, as credenciais privadas por usuário e os limites de consulta. As chaves incluem a origem; não há deduplicação arbitrária de eventos parecidos.

Uma falha em uma origem exibe aviso e mantém as demais. A Home consulta apenas o dia civil no fuso do usuário, com limite visual de cinco compromissos e acesso à agenda completa. A consulta fica em Suspense para não bloquear a renderização do restante do início. Nenhum evento é criado ou alterado nos provedores.

## Celular e iPhone

Até 800px, o menu lateral dá lugar a uma barra inferior com Início, Meu dia, Hábitos, Agenda e Mais. O menu completo usa dialog nativo, com Escape, retorno de foco, bloqueio de rolagem e fechamento ao navegar ou redimensionar para desktop. Os espaços superior e inferior respeitam safe-area.

Manifesto usa `display: standalone`; metadados incluem capacidade de web app, título, ícone e `viewport-fit=cover`. Esta versão do Next gera `mobile-web-app-capable`; a variante Apple também foi declarada explicitamente para compatibilidade. Nenhum service worker ou cache privado offline foi adicionado. Login Google mantém o fluxo existente.

Após publicação, remover apenas o atalho antigo da tela inicial e adicionar novamente pelo Safari, ativando Abrir como App da Web quando essa opção aparecer. O sistema continua mostrando hora, bateria e Dynamic Island. Testes locais de Chromium validam layout, metadados e autenticação; abertura real instalada e retorno do OAuth precisam de conferência no iPhone.

Referências: [Next.js PWA](https://nextjs.org/docs/app/guides/progressive-web-apps), [Apple: Configuring Web Applications](https://developer.apple.com/library/archive/documentation/AppleApplications/Reference/SafariWebContent/ConfiguringWebApplications/ConfiguringWebApplications.html).

## Validação local

Build e lint passaram. Suíte unitária: 55 testes; integração MariaDB: 20 testes; Playwright Chromium: 12 fluxos. O fluxo novo usa respostas sintéticas de Google e Apple pelos adaptadores reais, verifica a agenda combinada e a Home, falha parcial, isolamento entre duas contas, check persistente, seleção de contagem, menu mobile, Escape/retorno de foco, fechamento ao redimensionar e metadados de instalação. Screenshot mobile revisado em 390px, sem rolagem horizontal.
