# Estado do escopo — 08/12/2026

**Estimativa de cobertura funcional publicada: cerca de 70% do escopo original, com faixa de 65–75%.** Não é uma medição de horas, esforço restante ou aceite integral. A base é o documento funcional v1 preservado localmente, confrontado com [as pendências por módulo](41-pendencias-do-escopo.md) e as entregas documentadas até 58.

Um módulo ter tela e cadastro não significa que seus itens estejam concluídos. Funcionalidades adicionais, como iCloud e evolução pessoal, não compensam automaticamente lacunas do documento original. Branding, planos e cobrança são extensões posteriores e ficam fora desta conta; backup e restauração pertencem ao escopo, embora tenham sido adiados pelo usuário.

## Como estimamos

Os pesos e percentuais abaixo são julgamentos de cobertura, não uma contagem certificada de requisitos. Servem para tornar explícito o critério e evitar que o número seja interpretado como precisão de cronograma.

| Bloco | Peso no total | Cobertura estimada |
|---|---:|---:|
| Fundação, autenticação e dados compartilhados | 15% | 90% |
| Planejamento e execução: tarefas, metas, hábitos, projetos, áreas, dia e semana | 30% | 75% |
| Integrações Calendar, Drive e Sheets | 20% | 65% |
| Finanças, habilidades, diário e revisões | 15% | 75% |
| Interface, personalização, busca e notificações | 10% | 60% |
| Operação, privacidade, recuperação e aceite | 10% | 35% |

O resultado ponderado arredonda para 70%. A faixa expressa a incerteza de requisitos com alcance amplo, integrações que precisam de aceite real e personalizações ainda não detalhadas. Não implica que os 30% restantes exijam apenas 30% do tempo.

## Maiores pendências

- Metas por quantidade/valor, frequência e marcos, hierarquia e visualizações adicionais. Quantidade/valor e histórico estão implementados na entrega 60; a importação do SQL 0021 foi confirmada em 08/12/2026 e liberou a publicação. Esta estimativa de 70% é o retrato anterior à publicação dessa entrega.
- Notificações e preferências de lembretes.
- Sincronização periódica, filas, conflitos e regras completas entre fontes externas.
- Relatórios financeiros, objetivos financeiros e integração mais ampla com as metas.
- Personalização avançada de layouts, widgets e aparência, além de refinamentos de hábitos/projetos.
- Backup independente e recuperação testada, adiados; aceite com contas reais, provedores e iPhone.

O detalhamento e a distinção entre implementado, publicado e aceito ficam em [O que falta do escopo](41-pendencias-do-escopo.md). O próximo avanço é [Metas mensuráveis](60-metas-mensuraveis.md).
