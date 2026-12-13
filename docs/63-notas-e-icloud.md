# Notas e integração com Apple Notes

Solicitado em 09/12/2026: visualizar, criar e editar no Pepu OS as notas mantidas no iCloud, sincronizando alterações. Estado: **descartado pelo usuário; fora do escopo ativo**. Decisão consolidada em 13/12/2026. O restante deste documento preserva a análise de viabilidade anterior.

## Validação de viabilidade

A Apple não oferece API pública CRUD para Apple Notes, conforme resposta do suporte técnico de desenvolvedores. CloudKit para os dados de um app próprio não equivale a acesso às notas do aplicativo Apple Notes. A integração existente de calendário iCloud não dá acesso às notas.

Uma ponte por AppleScript dependeria de um Mac e de permissões locais; não atende ao requisito de um SaaS web independente nem à futura interface iOS. App Intents pode integrar ações do nosso app a atalhos criados pelo usuário, mas não elimina a falta de API de acesso às notas da Apple. Não usar APIs privadas do iCloud, cookies de sessão Apple ou senha principal como base do produto.

Fonte: [Apple Developer Technical Support — Apple Notes API](https://developer.apple.com/forums/thread/813810).

## Pedido original, retirado do escopo

Leitura, criação, edição, remoção explícita e pastas; origem de cada nota visível; identidade estável para não duplicar; atualizações versionadas com detecção de conflitos; preservação de conteúdo rico e anexos conforme capacidades documentadas. Notas bloqueadas/compartilhadas exigem suporte oficial específico. Excluir no Pepu OS não pode excluir a origem silenciosamente.

Critério para liberar implementação: interface oficial documentada, autorização apropriada para cada conta e prova de leitura/escrita/conflito em dados de teste. Reavaliar quando a Apple oferecer esse suporte, sem promessa de data.

## Alternativa não aprovada

Notas próprias do Pepu OS, com leitura, criação, edição, busca, pastas, remoção e exportação, sincronizadas entre interfaces do próprio app. Importação/exportação manual não seria apresentada como sincronização Apple Notes. Formatos e preservação de anexos precisam de mapeamento antes de prometer importação fiel. Diferenciar Notas (conteúdo livre reutilizável) de Diário (registro por data e revisão), sem duplicar a mesma base por tela.

O usuário optou por descartar Notas do iCloud. Notas próprias também não foram aprovadas e não entram no escopo ativo; não há decisão pendente sobre essa alternativa.
