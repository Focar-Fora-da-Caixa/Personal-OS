# Identidade e Minha direção

Direção de produto aprovada pelo usuário em 13/12/2026. Estado em 14/12/2026: **implementado e liberado para publicação; importação do SQL 0022 confirmada pelo usuário em 14/12/2026**. Ver [roteiro visual do dia](67-roteiro-visual-do-dia.md) para arquitetura, aceite e pacote.

## Propósito da evolução

Dar contexto à execução por meio de uma cadeia visível: o que quero alcançar → quem quero ser → o que pratico. O percurso atual de prazo, plano, ação e constância continua existindo. A identidade deve oferecer um critério de decisão e conectar os registros já existentes.

## Identidade

Reunir nesta seção:

- **Meus valores:** o que importa e orienta as decisões. Preservar os cinco valores já existentes e seus IDs; movê-los visualmente não significa apagar ou recadastrar dados.
- **Quem quero ser:** qualidades pessoais escolhidas pelo usuário, como confiável, disciplinado ou líder.
- **Como demonstro isso:** descrição concreta e observável da qualidade, ligada aos hábitos correspondentes.

Valores e qualidades aparecem juntos na mesma seção, mantendo seus significados. Os valores atuais podem sugerir qualidades; não converter todos automaticamente nem obrigar o usuário a adotar os padrões. Prever personalização e gestão dos registros próprios, incluindo remoção com impacto claro nos vínculos, preservando metas e hábitos relacionados.

## Encadeamento

Uma meta pode se relacionar a várias qualidades; uma qualidade pode apoiar várias metas e ser praticada por vários hábitos. Os vínculos atuais entre hábito e meta continuam válidos e opcionais. Não criar cópias do mesmo hábito para cada meta, qualidade ou tela, nem exigir que todos os registros tenham uma identidade associada.

Na implementação, detalhar um catálogo reutilizável de qualidades e relações por proprietário com metas e hábitos, preservando as entidades atuais. Leitura, escrita, exportação e remoção precisam manter o isolamento por conta. Esta documentação não fixa ainda uma migration ou contrato de API.

## Início com duas perspectivas

**Meu dia:** tarefas, hábitos previstos e agenda, com captura rápida. Continua como padrão inicial. Mostrar no topo um resumo compacto da direção, com acesso à visão completa, sem empilhar novos painéis extensos na Home.

**Minha direção:** visão visual e resumida simulando três cartazes conectados:

1. **O que quero alcançar:** meta em foco, resultado esperado, medida/progresso e prazo quando houver.
2. **Quem quero ser:** qualidades selecionadas para essa meta, com valores relevantes e significado prático.
3. **O que pratico:** hábitos relacionados e suas execuções previstas, reutilizando os controles e registros atuais.

No desktop, explorar três colunas com conexão visual, hierarquia clara e pouca borda; no mobile, sequência vertical legível. Evitar um grande card com vários cards aninhados e textos explicativos permanentes. Detalhes e ajuda ficam disponíveis sob demanda. Permitir trocar a meta em foco sem mostrar todas as cadeias de uma vez.

As duas perspectivas pertencem ao Início. A escolha de qual abrir primeiro é uma evolução posterior ao primeiro aceite; não descartar a configuração atual da Home, seus favoritos mobile ou seus fluxos de captura.

## Uso diário e limites

A visão utiliza dados reais do mesmo app. Cumprir um hábito atualiza a mesma execução apresentada em outras telas. Não criar outro sistema de pontuação nem representar qualidades como uma nota do valor da pessoa. O percentual de uma meta mensurável continua baseado na medida escolhida, não no número de checkboxes marcados. Nenhuma rotina promete um resultado financeiro.

A futura página/extensão do navegador pode oferecer essa visão como opção, mantendo a proposta inicial de favoritos limpos. Uma versão imprimível dos cartazes é uma possibilidade posterior, sem compromisso de implementação nesta primeira etapa.

## Etapas e aceite

Primeiro implementar Identidade, vínculos e as duas perspectivas de forma aditiva. Depois avaliar escada de objetivos, histórico de conquistas e revisão contextual, sem tratar esses complementos como já entregues.

Aceitar quando for possível escolher uma meta, enxergar suas qualidades e hábitos conectados, registrar a execução pelo mesmo mecanismo existente e alternar as perspectivas sem perder contexto. Meu dia deve continuar rápido, e Minha direção deve funcionar com pouco conteúdo, sem inventar relações quando o usuário ainda não as criou.

Antes da próxima publicação de código, consolidar o lockfile e o espelho dos dois repositórios após o PR de dependências da Hostinger. O manifesto da organização foi incorporado e o lockfile alinhado para mysql2 3.26.4 na branch desta entrega, validada com os testes de banco. A integração nos dois branches principais ocorrerá na publicação; esta etapa não afirma que todos os alertas do scanner foram encerrados.
