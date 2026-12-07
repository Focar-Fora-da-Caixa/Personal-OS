# Habilidades e estudo

> Atualização de 07/12/2026: o usuário confirmou a importação do SQL 0017–0019, liberando a publicação deste incremento. As referências a importação pendente abaixo registram a etapa de preparação. O aceite em conta real e dispositivos físicos ainda não foi confirmado.

Implementação local preparada em 06/12/2026. **Não publicada:** o SQL 0017 ainda depende de importação pelo usuário. Nenhum novo SQL além do 0017 foi necessário neste incremento. Backup continua adiado a pedido do usuário.

## Uso

A rota /skills lista e pesquisa habilidades ativas/arquivadas. Cada habilidade pertence a uma área e pode ter objetivo, nível atual/desejado, plano, progresso informado e vínculos a metas, hábitos e projetos. Os vínculos também aparecem nos registros de destino.

A tela individual mantém separados:

- progresso informado de 0 a 100%, sem inferir domínio por horas;
- tempo total e no mês, com histórico paginado;
- sessões com data, duração em minutos, anotações e aprendizado;
- materiais por link HTTPS, com as permissões originais do serviço.

Habilidade, sessão e material podem ser editados e removidos. Arquivar preserva histórico e impede novas gravações até restaurar. Remover a habilidade exclui suas sessões, materiais e vínculos; os registros vinculados continuam existindo. Remover meta/hábito/projeto apenas retira seu vínculo.

## Dados e decisões

As tabelas skills, study_sessions, skill_resources, skill_goals, skill_habits e skill_projects têm propriedade por conta e chaves compostas para impedir vínculos cruzados. Atualizações conferem a versão original. Gravações do mesmo usuário compartilham o bloqueio de propriedade usado na remoção.

Sessões usam data civil, não horário inventado: preservam o dia de estudo informado sem converter meia-noite entre fusos. Datas futuras são rejeitadas; duração entre 1 e 1.440 minutos. Reenvio idêntico do mesmo identificador de sessão/material não duplica o registro.

Links aceitam HTTPS sem credenciais embutidas, abrem com isolamento de janela e não são buscados pelo servidor. Isso é um cadastro de materiais, não a integração completa de seleção/pesquisa de arquivos do Drive.

Os formulários preservam o texto em memória em erros de validação/conflito, alertam ao sair sem salvar e aguardam hidratação antes de permitir digitação. Não gravam rascunhos no armazenamento do navegador. Exportação JSON/CSV inclui as seis tabelas, sem credenciais.

A confirmação de remoção da habilidade inclui sessões, materiais e vínculos: uma confirmação anterior não remove estudos adicionados depois. Indicadores e XP são derivados do histórico. Sessões realizadas contam no máximo um dia ativo por data, junto de hábitos e tarefas; várias sessões não multiplicam XP.

## Publicação

1. No phpMyAdmin, selecionar u278354893_personal_os.
2. Importar docs/local/releases/personal-os-skills-0017-20261206.sql.
3. Confirmar que terminou sem erros.
4. Só então publicar este incremento e verificar deploy/rotas.

O exportador inclui uma guarda de versão anterior. Não repetir uma importação parcialmente aplicada sem conferir o estado do banco. O SQL é aditivo e não redefine registros existentes; foi aplicado no banco local de teste com preservação dos dados.

## Limites

Sem uploads, sincronização Drive ou verificação automática de domínio. Não há ranking entre contas. Testes locais não substituem aceite com a conta real após a publicação.

## Validação local

Build com TypeScript e lint passaram. Suítes: 67 testes unitários e 25 de integração no MariaDB. Os fluxos de interface de Habilidades, Home/Constância e evolução/exportação passaram; Habilidades inclui criação, edição de sessão/material, conflito entre abas, arquivo/restauração, vínculo inverso, isolamento de conta e remoção. A revisão visual em 390px confirmou plano e histórico antes do editor recolhido, sem overflow horizontal.

A importação do SQL 0017 foi exercitada localmente com preservação dos registros anteriores. O deploy de Habilidades permanece pendente da confirmação da importação em produção.

Atualização da sequência de publicação: com Drive preparado em seguida, o pacote único 0017+0018 substitui a importação isolada de 0017 para quem ainda está na 0016. Ver [Drive e arquivos](46-drive-e-arquivos.md). Não aplicar pacote e arquivos individuais juntos.
