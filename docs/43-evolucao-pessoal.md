# Gamificação: evolução pessoal

Decisão do usuário em 06/12/2026: começar por patente pessoal. Nenhum ranking entre contas foi implementado. A tela Minha evolução (`/progress`) e o resumo compacto na Home mostram níveis, XP, próximos marcos e conquistas visuais.

## Regra inicial

Cada dia ativo vale 10 XP, uma única vez, usando exatamente o histórico de Constância. Um hábito registrado com quantidade positiva ou uma tarefa planejada concluída reconhece o dia. Mais tarefas no mesmo dia, reabrir/concluir repetidamente, abrir telas e criar itens não multiplicam XP. As conquistas antigas são reconhecidas imediatamente.

| Nível | Patente | Dias ativos acumulados |
|---|---|---|
| 1 | Primeiros passos | 0 |
| 2 | Em movimento | 3 |
| 3 | Criando ritmo | 7 |
| 4 | Construindo constância | 14 |
| 5 | Caminho firme | 30 |
| 6 | Jornada contínua | 60 |
| 7 | Longa caminhada | 100 |
| 8 | Novos horizontes | 180 |

O primeiro nível é o ponto de partida, com zero XP. Os dias são acumulados, sem exigir sequência; uma pausa ou intervalo não apaga progresso. Corrigir, reabrir ou excluir as únicas execuções de um dia recalcula a evidência, evitando ganhos duplicados. XP representa atividade, não cumprimento de todas as metas nem uma nota sobre a pessoa. As recompensas desta entrega são visuais, sem valor financeiro ou bloqueio de funcionalidades básicas.

A barra usa o intervalo entre a patente atual e a seguinte, com os dias restantes explícitos. Minha evolução pode ser adicionada aos favoritos mobile. O visual mantém o sistema existente e a preferência por movimento reduzido. Não há novo banco, notificação de cobrança ou permissão externa.

## Fundamentação e limites

Escolher progresso visível, critérios compreensíveis e escolha pessoal é uma decisão de produto. Não se presume que pontos causem motivação duradoura. No experimento de Mekler e colegas, pontos/níveis/rankings aumentaram quantidade de produção em uma tarefa de anotação, sem efeito significativo sobre motivação intrínseca ou competência percebida naquele contexto. Não extrapolar esse resultado como comprovação de benefício para toda rotina pessoal.

Referências primárias consultadas: [Mekler et al. (2017), repositório da Universidade de Basileia](https://edoc.unibas.ch/entities/publication/ccec8ccc-aa54-417d-b205-334b518d6eed), [Sailer et al. (2017), DOI](https://doi.org/10.1016/j.chb.2016.12.033). Os marcos e o valor de 10 XP são regras iniciais do produto, não uma fórmula psicológica validada. Devem ser avaliados com uso real e ajustados conforme a experiência.

## Validação

Regras unitárias verificam zero XP, limites de patentes, dias restantes e nível máximo atual. No navegador, seis dias históricos produzem 60 XP; concluir uma atividade em outro dia leva a 70 XP e nível 3; reabrir/concluir não multiplica o total. Outra conta começa com seu próprio histórico. A interface mobile de 390px foi revisada em captura de Chromium, incluindo ajuda de regras e ausência de rolagem horizontal. Comportamento físico no iPhone ainda exige conferência no aparelho.

Com Habilidades (SQL 0017), sessões de estudo realizadas também entram nos dias ativos, na data civil informada, sempre uma vez por dia mesmo com várias sessões, tarefas e hábitos. Alterar ou remover sessões recalcula a evolução; duração e progresso informado não multiplicam XP. Essa extensão ainda aguarda publicação.
