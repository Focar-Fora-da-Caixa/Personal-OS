# Hábitos com metas semanais e mensais

Além de diário e dias específicos, os hábitos aceitam metas por semana ou por mês. Exemplos: 3 treinos por semana ou 120 minutos de estudo por mês. O usuário registra a quantidade de cada data; o app soma as contribuições do período até a data selecionada, sem criar registros ou falhas para dias em branco.

## Comportamento compartilhado

Home, lista de hábitos e meta vinculada usam o mesmo cálculo. O cartão mostra acumulado/meta, barra de progresso, limites do período e campo “Quantidade nesta data”. Atingir a meta não impede novos registros. Editar a quantidade de uma data substitui o registro existente, sem acrescentar uma cópia.

O histórico de hábitos por período descreve a contribuição de cada data e a meta da regra correspondente. Não chama uma contribuição isolada de falha ou conclusão semanal. O histórico diário mantém o formato anterior. Metas vinculadas não têm seu percentual manual ou placar de tarefas alterado automaticamente.

## Regras de período e histórico

- Semana começa conforme a preferência salva ao criar a regra. Alterar a preferência depois não reinterpreta as semanas dessa regra; uma nova regra adota a preferência atual.
- Mês segue o calendário, incluindo fevereiro bissexto. As datas continuam civis e os registros existentes não mudam de dia ao trocar preferências.
- Primeiro e último períodos podem ser parciais pela vigência da regra. A meta não é reduzida automaticamente. A interface informa essa regra na criação e na mudança de frequência.
- Pausas bloqueiam registros nas datas correspondentes; não reduzem a meta do período. Os totais fora da pausa continuam preservados.
- Uma mudança agendada cria uma versão de regra a partir de amanhã ou depois, preservando a anterior. Quantidades de regras distintas não são misturadas, mesmo no mesmo mês. O usuário pode cancelar uma mudança ainda futura.
- A visualização de uma data passada não inclui registros posteriores. Na visualização futura, os registros continuam bloqueados.
- Soma e comparação usam inteiros com escala de seis casas decimais. Valores como 0,1 + 0,2 acumulam exatamente 0,3. Números negativos ou formatos inválidos continuam recusados na entrada.

## Modelo e publicação

Migration `0006_wild_psynapse` amplia o enum de frequência em `habit_schedules` e adiciona `week_starts_on` com padrão segunda-feira e constraint de 0 a 6. Regras e logs existentes são mantidos; não há transformação das quantidades ou frequências anteriores.

Aplicar o banco antes do código. O incremento fica em `codex/habit-period-targets` até a confirmação da importação. Exportação incremental após o índice 5:

```sh
npm run db:upgrade:export -- 5 /tmp/personal-os-habit-periods-upgrade.sql
```

O arquivo verifica o journal exato das seis migrations anteriores. Interromper no primeiro erro e não repetir após falha parcial. Fazer backup caso já existam dados que o usuário queira preservar. Nenhum segredo ou dado pessoal é incluído no SQL.

## Verificação

Testes unitários: limites de semana, virada do ano, fevereiro bissexto, vigências parciais, precisão decimal e texto do histórico. Integração MariaDB: soma por data, separação de regras, preservação do início de semana, reinício mensal, pausas e ausência de cópias. E2E: criar e registrar metas semanais/mensais, recarregar, atingir meta mensal, consultar Home/meta vinculada e agendar mudança futura sem liberar registro antecipado. Inspeção desktop/mobile, lint, tipos e build complementam os testes.

A entrega também retira áreas arquivadas das opções de novas séries recorrentes, conforme a autorização já aplicada no servidor.

A edição dos modelos recorrentes avança em [modelos](19-modelos-recorrentes.md). Continuam pendentes regras totalmente customizadas de hábitos, alterações de ocorrências em lote, hierarquias, marcos, métricas e revisões. As integrações Google permanecem em E4.
