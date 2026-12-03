# Planejamento: primeiro incremento

03/12/2026. A etapa E3 começa com Weekly, projetos e metas compartilhando tarefas existentes. A entrega também refina menus de seleção, caixas de marcação e adiciona o favicon SVG da identidade.

## Comportamento

- Selects: campo, indicador, foco e estados consistentes com os temas. Browsers com `appearance: base-select` também recebem opções estilizadas; os demais preservam o seletor nativo com campo estilizado. Sem biblioteca adicional.
- Checkboxes: marca mais nítida, dias da semana em opções com área clicável, estados de foco e seleção. Conclusão de tarefa mantém botão acessível com estado pressionado. Favicon em `app/icon.svg`, gerenciado pelos metadados do Next.
- Weekly: sete dias conforme preferência, notas e até três prioridades distintas. Usa os mesmos IDs do Daily/projeto. Reagendar dentro da semana conserva a prioridade; sair da semana ou arquivar/cancelar remove a seleção. Semana já salva preserva suas datas ao mudar o início da semana nas preferências. Tentativas de criar períodos sobrepostos são recusadas.
- Projetos: criação/edição, área, status, descrição, início/prazo e metas vinculadas. Tarefas criadas no projeto ficam no Inbox com projeto e área salvos explicitamente. Progresso corresponde às tarefas concluídas entre as ativas não canceladas. Status do projeto continua manual.
- Metas: área, resultado esperado, horizonte numérico de 6/24/60 meses ou customizado, prazo separado, status e percentual manual. Tarefas concluídas não alteram silenciosamente esse percentual.
- Tarefa: página de contexto para área, projeto e várias metas. Trocar projeto não troca a área. Projetos e metas consultam vínculos nos dois sentidos. Arquivar conserva dados; vínculos antigos com metas arquivadas são mantidos quando outro campo é editado. Ainda não há restauração na interface.

## Implementação

`features/planning` concentra regras, validação, transações, ações e formulários. `features/daily` mantém a tarefa única; `lib/domain-error` e `lib/server-action` são compartilhados. Migration `0003_lethal_talkback` adiciona projetos/metas/relações/Weekly e apenas duas colunas nullable em tarefas existentes. Todas as referências pessoais usam FKs compostas por proprietário; edição usa versão e servidor exige sessão.

## Evidências

- Lint, typecheck, build; 15 testes unitários e 3 testes reais MariaDB.
- E2E local autenticado: captura, Daily, hábitos, teclado nos controles, meta → projeto → tarefa → vínculos → Weekly → concluir → conferir no projeto e na meta; recarregar mantém notas. Sessão fictícia somente no banco `_test`, sem bypass na aplicação.
- Telas principais sem overflow horizontal em 360/768/1280/1440 px. Inspeção de capturas do menu aberto, marcações, Weekly e mobile. Saídas E2E usam disco temporário para evitar AppleDouble do SSD.
- Uma falha inicial de E2E estava no teste: ele selecionava o checkbox da página anterior antes de concluir a navegação. A espera pela tela correta foi adicionada; o teste confere também os vínculos no banco antes e depois da conclusão.

## Publicação

Exige backup privado e migração incremental após o índice 2:

```sh
npm run db:upgrade:export -- 2 /tmp/personal-os-planning-upgrade.sql
```

O arquivo recusa journal diferente; parar no primeiro erro, pois DDL MySQL não é atômico. Aplicar banco antes do código e preservar as variáveis do painel. Publicado o commit `d717bcc` no pacote `personal-os-planning_20261203_165441.zip`. Backup atual restaurado e migrado em banco local isolado antes da importação; produção confirmou 27 consultas concluídas com sucesso. Hostinger concluiu o deploy em 1m42s. Weekly, projetos, metas e hábitos abriram com a sessão real existente; CSS confirmou `base-select` nos selects e marcação customizada nos checkboxes. O ícone aparece como `/icon.svg` versionado nos metadados. CI passou. Nenhum registro fictício foi criado em produção; o percurso completo de escrita foi validado localmente.

## Próximos incrementos

E3 permanece parcial: faltam áreas editáveis, recorrências, hierarquias e marcos, metas por métricas, vistas kanban/timeline, revisão semanal, frequências/pausas de hábitos e indicadores restantes. Calendar/Drive/Sheets e finanças continuam nas etapas seguintes. Nenhum dado fictício é criado em produção.
