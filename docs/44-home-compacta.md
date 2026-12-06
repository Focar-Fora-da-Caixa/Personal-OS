# Home compacta

A pedido do usuário, a gamificação do início passou a mostrar apenas patente, nível, XP e uma barra fina, com acesso à tela Minha evolução. Semana visual, taxa de hábitos, frequência e medalhas permanecem em `/progress`.

O componente de resumo tem variante compacta reutilizável. A Home consulta somente as duas fontes de dias ativos (hábitos e tarefas), compartilhadas com a leitura detalhada, sem buscar regras/pausas/logs do período apenas para exibir o nível. Não há mudança em XP, patentes, privacidade ou histórico.

Build, lint e TypeScript passaram. A suíte de banco passou com 24 testes; os fluxos afetados de interface validam um resumo com menos de 120px em 390px, acesso aos detalhes e indicadores atualizados após salvar ações. A comparação entre contas e demais regras da Constância permanece na suíte existente. Backup foi adiado expressamente pelo usuário em 06/12/2026; a próxima entrega de módulo é Habilidades.

Publicação da Home compacta confirmada na Hostinger no commit eb886f0, com CI concluída e checagem pública de login, proteção de rota e CSS. Com Habilidades, a consulta compartilhada de dias ativos acrescenta sessões de estudo como terceira fonte; regras e pausas continuam fora do resumo compacto.
