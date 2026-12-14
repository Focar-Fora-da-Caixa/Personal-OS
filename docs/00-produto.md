# Visão do produto

Pepu OS é uma aplicação web pessoal e independente que reúne planejamento, execução e revisão de objetivos. O princípio central é facilitar a vida sem transformar a organização em uma obrigação adicional.

O nome público **Pepu OS** foi aprovado em 08/12/2026, com referência a Personal Purpose OS. A estrutura técnica e os identificadores históricos permanecem compatíveis; ver [Nome Pepu OS](61-nome-pepu-os.md).

## Módulos do escopo completo

Home, Daily, Habits, Weekly, Goals, Areas, Projects, Tasks, Calendar, Finance, Review, Drive, Skills, Journal e Settings. Os módulos compartilham uma base relacional; uma tarefa não é copiada para cada visualização.

A configuração padrão da Home mostra cinco valores fundamentais: disciplina, constância, confiança, confiabilidade e temperança. O sistema deve apoiar evolução progressiva, equilíbrio e revisão, sem rankings entre pessoas ou mensagens de culpa.

As integrações previstas são Google Calendar, iCloud Calendar, Drive e Sheets, com autorização incremental e fonte oficial definida por tipo de dado. Arquivos permanecem no Drive. Eventos externos pertencem ao Calendar. Sincronização financeira exige mapeamento, identidade estável, validação e tratamento de conflitos.

O produto contempla planejamento diário/semanal, hábitos com frequência e histórico, metas em diferentes horizontes, projetos, tarefas, finanças, estudo de habilidades, diário e revisões. Desktop é o contexto principal; mobile prioriza captura, tarefas, hábitos e agenda. Layouts, busca e notificações serão configuráveis.

## Estado atual — 08/12/2026

O beta gratuito permite contas Google individuais e mantém os registros isolados por conta. Estão em uso: Home, Inbox/Tasks, Daily, Weekly, Habits, Goals, Areas, Projects, Calendar, Finance, Review e Settings. O planejamento compartilha a mesma tarefa; hábitos têm check ou contagem, regras por vigência, metas semanais/mensais e pausas. Revisões incluem semana, mês, trimestre e ano.

A agenda combina leitura dos calendários selecionados do Google e iCloud, com visão mensal/lista e compromissos de hoje no início. Finanças incluem contas, lançamentos, transferências, orçamentos, recorrências, grade mensal/CSV e visualização da planilha original do Google. A escrita opcional no Google Calendar está implementada, com autorização separada; o aceite com permissões reais permanece pendente. Sincronização com fila/conflitos e sincronização bidirecional arbitrária de planilhas continuam pendentes.

A experiência inclui remoção com confirmação, ajuda contextual, ícones de instalação, navegação mobile com favoritos, apelido/saudação, loading, movimentos reduzidos e cartão de Constância. A evolução pessoal e a exportação da conta são descritas nos documentos 42 e 43. O Diário acrescenta registros privados, busca e vínculos, conforme [Diário](40-diario.md); importação da migration 0016 confirmada pelo usuário.

Habilidades, Drive, pesquisa global e Home personalizável estão implementados, com a importação do pacote SQL 0017–0019 confirmada pelo usuário em 07/12/2026; ver [Habilidades](45-habilidades.md), [Drive](46-drive-e-arquivos.md), [Pesquisa global](47-pesquisa-global.md) e [Home personalizável](48-home-personalizavel.md). Backup foi adiado por decisão do usuário. A conferência detalhada está em [O que falta do escopo](41-pendencias-do-escopo.md). Busca global e personalização básica da Home já foram publicadas. Personalização completa de widgets/layouts, notificações, demais visualizações, backup independente/restauração e preparação comercial continuam pendentes. Publicação e testes locais não substituem aceite de uso em contas reais e dispositivos físicos.

A cobertura funcional publicada é estimada em cerca de 70% do escopo original; critérios e pendências principais em [Estado do escopo](59-estado-do-escopo.md). Metas mensuráveis por quantidade/valor e histórico estão implementadas; a importação do SQL 0021 foi confirmada em 08/12/2026, liberando a publicação, conforme [Metas mensuráveis](60-metas-mensuraveis.md).

O anexo funcional original permanece em `docs/reference/escopo-funcional-v1.md`, preservado localmente e fora do repositório público. O escopo completo permanece válido; etapas parciais não são tratadas como conclusão do produto.

## Distribuição futura

O produto deverá poder ser distribuído/vendido após o piloto privado. Acesso gratuito por conta Google individual foi priorizado; planos e cobrança continuam pendentes. Ver [evolução comercial](23-evolucao-comercial.md) e [conexão direta iCloud](22-icloud-calendar.md).

## Extensões posteriores do produto

Em 09/12/2026, foi solicitado [Início do navegador com favoritos](64-inicio-do-navegador.md), primeiro como página web e depois como extensão. O pedido de [Notas/iCloud](63-notas-e-icloud.md) foi descartado pelo usuário e não permanece no escopo ativo. Validação e limites estão nos documentos próprios; não fazem parte da cobertura publicada do escopo original.

Em 13/12/2026, foi aprovada a evolução [Identidade e Minha direção](66-identidade-e-minha-direcao.md): valores e qualidades ligados a metas e hábitos, com as perspectivas Meu dia e Minha direção dentro do Início. Trata-se de direção aprovada, ainda sem implementação; Meu dia permanece a abertura padrão inicialmente.

Identidade, a perspectiva Minha direção e o roteiro visual do dia foram implementados e validados. A importação do SQL 0022 foi confirmada pelo usuário em 14/12/2026, liberando esta entrega para publicação; ver [Identidade](66-identidade-e-minha-direcao.md) e [Roteiro visual](67-roteiro-visual-do-dia.md). A conferência da publicação é registrada no recibo local da entrega; essas extensões não alteram automaticamente o percentual do escopo original.
