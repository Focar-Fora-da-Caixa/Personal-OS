# Interface e ajuda contextual

Revisão de 05/12/2026: reduzir a explicação permanente nas telas e retirar linguagem promocional, notas de implementação e promessas de entregas futuras.

## Padrão para os módulos

- Visível: título da tela, nomes de campos e ações, valores, datas, progresso, estados, erros e instruções essenciais de confirmação.
- Ajuda `i`: regras complementares de cálculo, orientação de preenchimento, conexão e efeito de uma operação.
- Fora da interface: roadmap, estágio de desenvolvimento, detalhes internos de implementação e notas de entrega.
- Estados vazios: mensagem curta e ação disponível. Dados escritos pelo usuário permanecem integrais.
- Confirmações de exclusão, cancelamento e envio de dados continuam explicando o impacto antes da confirmação.

`src/components/ui/context-help.tsx` centraliza ícone, nome acessível, título, conteúdo e fechamento. Usa popover nativo com acionamento por clique, toque e teclado; fecha por botão, Escape ou clique fora. Botões têm `type="button"` e não enviam formulários. O conteúdo fica fora da leitura inicial, sem depender de hover. O tema acompanha os tokens existentes. Ajuda de campo fica fora do elemento `label`, preservando o nome e o controle associado.

## Revisão aplicada

Dashboard, valores, percurso das metas, tarefas e quadro, dia/semana, metas/projetos, hábitos, áreas, revisões, finanças, planejamento, orçamentos, séries, planilhas, agendas, configurações, remoção e login. A filosofia SUCESSO e suas regras ficam no `i` do percurso; placares e próximos passos continuam visíveis.

Foram retirados o bloco Próximas entregas da navegação, notas de primeira entrega do financeiro e avisos de funcionalidades futuras. Configurações passa a mostrar o estado real do Google Sheets e seu acesso, removendo o placeholder de Google Drive desconectado. Nenhuma permissão de integração, regra financeira, autenticação ou estrutura de banco foi alterada.

## Validação

Lint, TypeScript, build e testes unitários. Regressão dos fluxos existentes em Playwright e novo teste de ajuda: teclado, link de pular para conteúdo, Escape e retorno de foco, fechamento explícito, clique fora, toque em viewport pequena, tema escuro, links de ajuda e ausência de envio acidental de formulário. O link de acessibilidade continua aparecendo ao receber foco.

Capturas e resultados locais, com dados sintéticos, em `docs/local/qa/clean-ui-verified`. Não há SQL, variável de ambiente, dependência ou serviço novo.
