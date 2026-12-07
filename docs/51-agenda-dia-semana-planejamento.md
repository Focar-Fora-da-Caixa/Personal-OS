# Agenda: dia, semana e planejamento

Entrega de 07/12/2026. Acrescenta Dia e Semana em grade à Agenda e integra os compromissos de Google/iCloud ao planejamento diário e semanal. Sem migration, dependência, variável ou permissão nova.

## Comportamento

- Mês e Lista permanecem disponíveis. Dia consulta uma data; Semana consulta sete dias conforme a preferência de início de semana. Anterior/Hoje/Próximo respeitam a visão e o filtro Google/iCloud/Todas.
- A grade mostra 24 horas no fuso da conta, eventos de dia inteiro em faixa própria, eventos simultâneos em colunas e compromissos noturnos nos dias correspondentes. Não duplica registros persistentes.
- A semana desliza dentro da grade no celular, sem aumentar a largura da página. Dia oferece uma coluna. A região pode receber foco e os eventos são botões acessíveis por teclado.
- Selecionar um evento abre detalhes com título, origem, localização e horários com deslocamento UTC. Fechar devolve o foco ao evento. Links externos continuam restritos aos endereços validados pelo adaptador.
- A geometria usa o relógio local. Em transições de horário de verão, os detalhes preservam instantes e deslocamentos; uma hora repetida não cria duração negativa. Eventos menores que 30 minutos recebem altura mínima, considerada também na distribuição de colisões.
- Meu dia mostra compromissos da data selecionada. Minha semana consolida os eventos do período por dia. O link Ver calendário mantém o período.
- A leitura das integrações fica em Suspense: o planejamento pode aparecer enquanto os compromissos carregam. Sem conexão/seleção há convite para configurar; falha parcial é sinalizada, mantendo os eventos consultados com sucesso.

## Arquitetura e limites

Reutiliza connectedAgenda e as mesmas janelas civis/credenciais por usuário. PlanningAgenda serve Daily/Weekly; CalendarTimeGrid serve Dia/Semana. placeTimedEvents é puro e separa a disposição visual da consulta aos provedores.

Não há gravação em Google/iCloud, polling, cron, cache persistente, arrastar eventos, criação de tarefas com horário nem alteração dos dados do usuário. A consulta ocorre ao navegar ou atualizar a rota; a semana é consultada uma vez, sem uma leitura por cartão diário. Escrita e sincronização permanecem próximas entregas do escopo.

## Validação

- Testes unitários: colisões transitivas, reutilização de colunas, eventos curtos/instantâneos, meia-noite, fim exclusivo, provedores distintos e hora repetida no DST.
- E2E com contas isoladas e transportes de teste: leituras reais dos adaptadores Google/iCloud, período e filtro preservados, grades dia/semana, detalhes/foco, largura mobile, presença em Daily/Weekly, falha parcial e isolamento entre contas.
- Regressão do mês/lista e percurso diário. Capturas sintéticas não comprovam consulta real aos provedores nem uso físico no iPhone.
