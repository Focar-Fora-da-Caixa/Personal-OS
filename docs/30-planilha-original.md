# Visualização da planilha original

Publicado em 05/12/2026. A Hostinger concluiu o deploy do commit `3b78705240a58d37c0f24645e4819eb218c5009b`, após CI aprovado. Não requer nova migration, variável de ambiente ou escopo OAuth: usa o arquivo e a aba já escolhidos na conexão Sheets da etapa 29.

## Comportamento

A planilha é a fonte principal para quem controla as finanças no Google e usa o app para acompanhar. `/finance/sheets/view` lê a aba original diretamente, com resultados calculados pelo Google, textos formatados, cores RGB, negrito e grupos de linhas.

- Selecionar uma aba em Google Sheets abre a visualização. Quem já selecionou arquivo/aba pode usar “Visualizar planilha original”, sem refazer a conexão.
- Abertura da página e “Atualizar da planilha” fazem nova leitura sem cache. Não há polling, agendamento ou promessa de atualização em tempo real.
- O app não executa expressões de fórmula: lê `effectiveValue`/`formattedValue`. Erros de fórmula são mostrados como erros, sem substituição por zero.
- Entrada/saída/restante são destacados somente quando há uma linha visível e única para cada rótulo `ENTRADAS`, `SAÍDAS`, `RESTANTE` (normalização de espaços, caixa e acentos). Os números são copiados dessas células do mês selecionado, sem somar grupos/detalhes novamente. Estruturas sem esse trio continuam disponíveis na tabela, sem resumo inventado.
- Cabeçalho e nomes permanecem fixos na rolagem. Datas tipadas do cabeçalho exibem ano; mês atual é a seleção inicial quando reconhecido. Pode-se escolher outra coluna inicial, ver todas as colunas ou mostrar linhas ocultas. Grupos usam os limites recebidos do Google e podem ser abertos/fechados apenas na visualização.
- A hora exibida é da última leitura pelo app, no fuso das preferências. Não é o horário da última edição do arquivo.
- Valores vazios continuam vazios. A visualização não infere saldo bancário, liquidação ou significado universal para cores. Um verde da origem permanece verde, sem gerar pagamento local.

A página de conexão prioriza esse fluxo. Exportação de cópias e importação para o planejamento local continuam como opções avançadas independentes. A página principal de Finanças mostra um atalho para a planilha escolhida e esclarece que os indicadores locais vêm dos lançamentos do app.

## Limites e integridade

- Fluxo de visualização usa somente GET na API Sheets. Não cria aba, altera célula, importa registros ou altera saldos/planejamento. Nenhum novo snapshot financeiro é armazenado no banco.
- Reutiliza autenticação por usuário e arquivo do Picker, renovação de token e validação da geração/versão da conexão. Confere também se a seleção mudou durante a leitura. Outra pessoa não herda o vínculo do proprietário.
- Consulta limitada às primeiras 101 linhas (cabeçalho + 100) e 37 colunas (rótulo + 36), com uma linha/coluna sentinela adicional quando as dimensões permitem. A faixa exata fica visível. Conteúdo na sentinela gera aviso; dados distantes após lacunas podem estar fora da consulta, portanto isto não é exportação completa da aba.
- Nomes de abas são relidos por ID; intervalos usam títulos escapados e dimensões reais. Timeout, HTTPS, host fixo, ausência de redirects e limite de resposta de 2 MB seguem o adapter existente.
- Não solicita fórmulas brutas, notas ou hyperlinks das células. Textos são renderizados como texto; cores são validadas e convertidas em hexadecimal, sem CSS arbitrário de origem.
- Células mescladas, gráficos, imagens, validações e todas as regras de formatação do editor Google não são reproduzidos. A tabela mostra valores e os estilos suportados; link de edição abre o arquivo original.
- Falha de leitura exibe um erro e a ação de conferir conexão; não mantém números antigos apresentados como leitura nova.

## Validação

Aprovados: lint, typecheck, build, 48 testes unitários, 17 de integração e seis percursos E2E locais.

- Unitários: resultados de fórmulas/valores formatados, datas, cores, zeros/vazios, erros visíveis, grupos e resumo sem dupla contagem; rótulos ambíguos não geram cards.
- MariaDB: isolamento do vínculo e desconexão durante uma leitura; ausência de registros em lançamentos e planejamento local.
- E2E: tela da origem, resumo calculado do Google simulado, cores, expansão de grupo, atualização com valor novo, desktop/celular sem transbordamento da página. Os demais fluxos existentes são revalidados.
- O processo local do Playwright usa um preload exclusivo de testes para simular a API Google no servidor. Há guarda que exige origem localhost e banco `_test`; não existe endpoint de fixture nem login alternativo em produção. O startup de produção não carrega o preload.

Verificação pública após deploy: login 200 com texto do app, CSS da tabela original presente, visualização/conexão redirecionam anônimos para login; exportação e `/api/v1/me` retornam 401.

Validação local não substitui a conferência autenticada da planilha real depois do deploy. Dados usados nos testes são sintéticos; nenhum arquivo financeiro pessoal foi publicado no repositório.

Referências oficiais: [valores calculados e formatos efetivos](https://developers.google.com/workspace/sheets/api/reference/rest/v4/spreadsheets/cells#CellData), [grupos e dados da aba](https://developers.google.com/workspace/sheets/api/reference/rest/v4/spreadsheets/sheets#DimensionGroup).
