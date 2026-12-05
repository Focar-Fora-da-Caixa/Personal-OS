# Calendário mensal

Entrega de 05/12/2026: Agenda abre em visão de mês, com opção Lista para a agenda semanal existente. Google Calendar e iCloud usam os calendários já selecionados pelo próprio usuário.

## Uso

- Grade com semanas completas, de acordo com o início de semana nas preferências. Hoje e o dia selecionado recebem destaques diferentes.
- Anterior, Hoje e Próximo; mês e ano visíveis. Navegação mantém provedor e modo. Troca de conta preserva o período consultado.
- Cores identificam os calendários. Desktop mostra até três compromissos por dia e o número de outros; selecionar uma data mostra todos os eventos carregados desse dia.
- No celular, cada data mostra uma indicação de quantidade; os detalhes ficam abaixo da grade. Sem arrastar ou editar eventos.
- Setas navegam entre datas por teclado; Home/End navegam na semana. Ativar uma data atualiza os detalhes. A ajuda está no `i`.
- A opção Lista consulta sete dias e mantém a navegação semanal anterior.

## Consulta e consistência

`calendarMonthWindow` constrói intervalos de 28, 35 ou 42 dias civis. O limite final é exclusivo, convertido para UTC no fuso do usuário, preservando transições de horário de verão. Dias anteriores e posteriores ao mês completam a grade e também entram na consulta. Datas adjacentes fora do intervalo civil permitido não podem ser selecionadas.

O mesmo adaptador normaliza Google Calendar e os eventos expandidos pelo iCloud: eventos de dia inteiro respeitam término exclusivo; compromissos atravessando a meia-noite aparecem nas datas correspondentes. Permissões, credenciais, vínculo por usuário, limites de resposta e barreiras de desconexão permanecem nos serviços existentes. Calendários com falha continuam identificados no aviso de agenda incompleta.

O servidor lê o intervalo uma vez por navegação; selecionar dias usa os dados já carregados. A grade não faz polling nem novas leituras por clique, e links de navegação não usam prefetch. Nenhum token de integração é enviado ao componente da grade. Não há nova dependência, SQL, variável de ambiente ou permissão de integração.

## Projetos contínuos

Os campos de início e prazo dos projetos continuam opcionais e passam a identificar isso nos rótulos. Frentes permanentes podem ser organizadas como áreas; projetos podem representar entregas dessas frentes. Não foram criadas nem alteradas áreas ou projetos reais para o usuário.

## Validação

- Testes de mês: quatro/seis semanas, fevereiro e ano bissexto, virada de ano, início de semana configurável, fuso inválido, horário de verão, eventos de dia inteiro/múltiplos dias e leitura mensal nos adaptadores Google/iCloud.
- E2E da rota real com transporte Google simulado somente no servidor de teste: grade, seleção de dia, horários, eventos além da primeira semana, navegação por teclado, excesso de eventos, troca de mês/ano, Lista/Mês e ausência de escrita.
- Regressão do percurso diário e agendas existentes.
- Capturas em 1280 e 390 px em `docs/local/qa/calendar-month-final`. Testes e capturas usam contas e eventos sintéticos; não comprovam leitura ao vivo de uma conta Google ou iCloud.
