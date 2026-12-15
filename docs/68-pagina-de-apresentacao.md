# Página de apresentação

Entrega de 15/12/2026: página pública `/conheca`, com link **Conheça o Pepu OS** na tela de login.

A página apresenta planejamento pessoal por meio de uma rotina ilustrativa, três benefícios e uma referência às agendas Google/iCloud e às finanças com dados do Google Sheets. O beta é identificado como gratuito nesta fase; não há promessa de gratuidade permanente, sincronização bidirecional de planilhas ou aplicativo nativo disponível.

A prévia é estática e identificada como exemplo. Não consulta contas, banco ou calendários, nem mostra registros reais. Os botões de entrada levam ao login existente. A raiz autenticada e a política de privacidade são preservadas.

Implementação em Server Component com CSS Module, reutilizando marca e ícones existentes. Sem novas dependências, scripts de marketing ou SQL. Movimento respeita a preferência de redução de animações. A aparência clara é intencional, independente do tema do app.

Metadados incluem canonical, Open Graph, cartão de compartilhamento com ícone oficial e WebApplication em JSON-LD. Somente esta página passa a permitir indexação; a tela de login continua com noindex.

Conferência local: build e lint aprovados; navegação apresentação → login → apresentação → privacidade, metadados e ausência de rolagem horizontal em 360, 390, 768 e 1440 px verificados no Chrome local. Prévias e recibo de publicação ficam em `docs/local/releases/public-introduction-20261215/`. Não representa teste em iPhone físico.
