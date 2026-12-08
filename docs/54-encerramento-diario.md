# Encerramento diário

Entrega de 07/12/2026. Meu dia oferece um único bloco compacto para registrar uma reflexão e o foco do próximo dia. A Home permanece com a configuração atual.

## Uso e regras

- Duas perguntas principais e duas reflexões opcionais, recolhidas inicialmente.
- Salvar rascunho, retomar, encerrar e reabrir. Uma revisão por conta/data, acessível também no filtro Diária em Revisões.
- Encerrar é possível no próprio dia ou em uma data passada. Datas futuras não aceitam reflexão nem conclusão.
- Pendências continuam na data escolhida. O encerramento não conclui, move nem bloqueia tarefas, hábitos ou planejamento; o próximo passo escrito não cria tarefas automaticamente.
- O resumo registra tarefas planejadas, concluídas do plano, pendentes e registros de hábitos. Estes registros podem ser parciais; não equivalem a hábitos concluídos. As métricas são preservadas na conclusão e não mudam após edições posteriores nas tarefas.
- Reabrir mantém respostas opcionais e versões concluídas no histórico. Reencerrar calcula novo resumo, preservando os anteriores.
- Pesquisa, vínculos com Diário, remoção e exportação da conta reutilizam o sistema existente de revisões. Remover a revisão preserva tarefas e planejamentos.

## Persistência

A coluna de tipo já admitia `daily`. Não há migration, SQL a importar, variável ou serviço novo. Datas seguem o fuso atual da conta; revisões usam as datas civis gravadas. Salvamento aplica isolamento por conta, período canônico de um dia, controle de versão e proteção contra duplicação concorrente do sistema existente.

## Organização contínua

Modo Digital e Focar são melhor representados como Áreas: responsabilidades contínuas sem prazo final. Projetos representam entregas que podem terminar, ligados à área; metas representam resultados com prazo; rotinas e tarefas podem pertencer diretamente à área. Projetos existentes aceitam datas opcionais e continuam válidos. Esta entrega não migra nem altera registros reais automaticamente.

## Validação e limites

Testes cobrem períodos de um dia, virada de ano e ano bissexto, criação concorrente, isolamento, datas futuras/inválidas, rascunho, conclusão com pendências, resumo preservado, reabertura e histórico. Fluxos locais de navegador verificam formulário compacto, respostas opcionais, filtros, privacidade e largura mobile, com dados sintéticos no banco isolado. Aceite no iPhone físico e em conta real permanece separado.

Consolidação financeira e dos demais módulos nas revisões, notificações e reagendamento automático não fazem parte desta etapa. Backup segue adiado por solicitação do usuário.
