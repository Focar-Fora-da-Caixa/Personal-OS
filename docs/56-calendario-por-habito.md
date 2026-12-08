# Calendário por hábito

Entrega de 08/12/2026. O detalhe de cada hábito apresenta um calendário mensal navegável, seleção de data e consulta/edição dos registros originais. Substitui a lista fixa dos últimos 30 dias nessa página; a lista agregada de Hábitos permanece disponível.

## Comportamento

- Registros diários: verde para meta atingida, amarelo para quantidade positiva abaixo da meta.
- Regras semanais/mensais: verde significa contribuição registrada na data, sem afirmar conclusão diária. O detalhe mantém o acumulado do período até a data selecionada, com a meta correspondente.
- Pausas, dias não previstos, datas anteriores ao início e datas futuras têm rótulos distintos. Ausência de registro não vira execução nem falha inventada. Quantidade zero, inclusive após desmarcar, não conta como dia com registro positivo.
- O contador considera datas do mês com quantidade positiva, até hoje no fuso da conta. Não é taxa de sucesso nem quantidade de metas atingidas.
- A grade respeita o início de semana da conta; o cálculo da meta semanal respeita o início de semana salvo na regra histórica. A consulta usa datas civis, sem deslocar registros ao mudar o fuso.
- Alterar frequência/meta não recalcula registros antigos com a regra nova. Períodos são limitados pela vigência da regra; unidades distintas não são somadas.
- Edição reutiliza o formulário existente, com check ou contagem, controle de versão e validação no servidor. Datas futuras, pausas e hábitos arquivados não apresentam edição. Pausar após um registro existente mantém a evidência visível, sem permitir alteração durante a pausa.
- Hábito arquivado mantém o calendário para consulta. A remoção continua disponível no fluxo existente.

## Arquitetura e persistência

Modelo puro por data, repositório restrito por usuário/hábito e componente que reutiliza o registro original. A consulta busca regras/pausas desse hábito e registros limitados à grade mensal, ampliando o início somente quando o período selecionado atravessa o mês. Não busca o histórico de todos os hábitos. Meses/datas inválidos caem na data atual; a navegação respeita os limites civis 1900–2199.

Sem SQL novo, serviço pago, permissão externa ou migração de dados existentes. A página continua privada; ID de outra conta retorna página não encontrada.

## Validação e limites

Unitários: precisão decimal, parcial/concluído, contribuições por período, soma até a data, vigência, mudanças de regra, dias da semana, pausas, arquivo e fevereiro bissexto. Integração: propriedade, leitura histórica, arquivo e semana atravessando o mês. Navegador local: calendário, navegação, atualização real do registro original, pausa, futuro, isolamento e composição mobile/desktop.

As verificações de navegador usam dados sintéticos no banco isolado. Aceite em conta real e iPhone físico permanece separado. Tendências e taxas semanais/mensais individuais continuam pendentes; não são inferidas do contador de dias com registro.
