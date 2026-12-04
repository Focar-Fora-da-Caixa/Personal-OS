# Edição dos modelos recorrentes

Em Tarefas → Tarefas recorrentes, cada série oferece “Editar modelo”. É possível alterar título, descrição, área, projeto, frequência, intervalo, dias da semana/dia do mês e data final. O mesmo formulário atende criação e edição, com serviços compartilhados de validação do contexto.

## Efeito das alterações

O modelo vale para ocorrências ainda não geradas. Tarefas existentes, inclusive futuras, concluídas, arquivadas ou editadas individualmente, mantêm todos os seus campos e IDs. A edição não apaga nem recria tarefas, não remove prioridades e não redefine o cursor de geração.

Como a geração prepara até 30 dias, uma mudança pode começar a aparecer apenas depois dessa janela já criada. A tela informa a data inicial das próximas gerações e mostra até cinco datas projetadas na janela seguinte de até 30 dias. Prévia não é geração efetiva: pausas e vínculos arquivados continuam bloqueando novas ocorrências.

A primeira data, o fuso e o início da semana originais permanecem fixos. Intervalos continuam ancorados nessa primeira data; esses campos não são aceitos na entrada de edição nem escritos pelo serviço. Alterar o modelo não retoma uma geração pausada. Encurtar a data final interrompe gerações futuras, mas preserva as tarefas já criadas além dessa data. Estender uma série encerrada permite novas gerações a partir do cursor atual, sem preencher lacunas retroativamente.

Áreas/projetos arquivados já vinculados podem ser preservados ao editar outros campos e aparecem identificados no seletor. Novos vínculos exigem registros ativos do mesmo proprietário. Para retomar a geração bloqueada por arquivo, escolha um contexto ativo.

## Persistência e autorização

Sem migration, dependência ou variável nova. O serviço usa sessão, proprietário, lock da regra e versão esperada. Uma aba desatualizada recebe conflito e conserva o formulário. Reativar por extensão uma série encerrada respeita a verificação do limite de séries ativas já usada no produto.

Atualizar ocorrências futuras já existentes em lote e alterar a primeira data de uma série não fazem parte desta entrega. Para corrigir uma tarefa já criada, use seus detalhes; para uma nova âncora de calendário, crie outra série e pause a anterior.

## Validação

Testes unitários cobrem entrada de edição, proteção dos campos de controle, prévia após a janela gerada e limites de datas. Integração MariaDB cobre preservação integral das ocorrências, cursor, fuso e âncora; geração com novo conteúdo/contexto; ausência de duplicação; pausa; isolamento e versões desatualizadas. E2E autenticado cobre edição/recarregamento, conflito entre abas, prévia, novas tarefas e comparação dos registros antigos no banco. Build, tipos, lint e inspeção desktop/mobile complementam a verificação.

E3 segue parcial: faltam hierarquias, marcos, métricas e revisões, além das frequências totalmente customizadas de hábitos. Integrações Google permanecem em E4 e finanças em E5.
