# Pepu OS

Sistema pessoal independente para planejamento, execução e desenvolvimento.

Nome público: **Pepu OS** (Personal Purpose OS). O repositório e os identificadores internos continuam `Personal-OS`/`personal-os` por compatibilidade. O domínio `pepuos.com` foi adquirido pelo usuário e conectado à instalação existente em 09/12/2026; ver [domínio próprio](docs/62-dominio-pepuos.md).

Repositório: [nsleo/Personal-OS](https://github.com/nsleo/Personal-OS). Branch principal: `main`.

**Estado em 07/12/2026:** beta gratuito com contas Google individuais, planejamento integrado, hábitos com check/contagem, revisões por período, agendas Google/iCloud, finanças e Google Sheets. A experiência inclui ajuda contextual, remoção com confirmação, ícones para instalação, favoritos mobile, apelido, carregamento, [Constância](docs/39-constancia.md) e [patentes pessoais](docs/43-evolucao-pessoal.md). A conta dispõe de [exportação JSON/CSV](docs/42-exportacao-de-dados.md). O [Diário privado](docs/40-diario.md) acrescenta registros, pesquisa e vínculos; o SQL 0016 foi confirmado. [Habilidades](docs/45-habilidades.md), [Drive](docs/46-drive-e-arquivos.md), [Pesquisa global](docs/47-pesquisa-global.md) e [Home personalizável](docs/48-home-personalizavel.md) com [resumos opcionais](docs/49-resumos-financeiro-e-semanal.md) estão implementados; a importação do pacote SQL 0017–0019 foi confirmada pelo usuário em 07/12/2026, liberando a publicação e o aceite em conta real. As pendências dos recursos parciais estão em [O que falta do escopo](docs/41-pendencias-do-escopo.md). Testes locais e deploy não substituem o aceite de uso em contas reais e dispositivos físicos.

Versão de teste: [Pepu OS](https://pepuos.com/login).

## Documentação

1. [Visão do produto](docs/00-produto.md) — módulos e princípios. O anexo original é preservado localmente, fora do repositório público.
2. [Arquitetura e decisões](docs/01-arquitetura.md) — limites, stack, segurança e operação.
3. [Modelo relacional](docs/02-modelo-relacional.md) — entidades, relações, restrições e cálculos.
4. [Contratos e sincronização](docs/03-integracoes-e-api.md) — API interna, Google e conflitos.
5. [Interface e componentes](docs/04-interface.md) — rotas, componentes, estados e personalização.
6. [Plano de implementação e aceite](docs/05-plano-e-aceite.md) — entregas, testes e decisões pendentes.
7. [Custos e operação sem mensalidades adicionais](docs/06-custos.md) — restrição de orçamento e ajustes de infraestrutura em avaliação.
8. [Fundação local e validação da hospedagem](docs/07-fundacao.md) — setup, decisões atuais, evidências e pendências.
9. [Primeira publicação](docs/08-publicacao.md) — versão publicada, compatibilidade e limites da entrega.
10. [Configuração do primeiro acesso](docs/09-configuracao-acesso.md) — bootstrap do banco e contrato OAuth.
11. [Google Calendar: primeira integração](docs/21-google-calendar.md) — autorização separada e leitura semanal.
12. [Agenda iCloud](docs/22-icloud-calendar.md) — leitura direta e configuração no app.
13. [Evolução comercial](docs/23-evolucao-comercial.md) — critérios para beta e venda.
14. [Beta gratuito](docs/24-beta-gratuito.md) — contas individuais, bootstrap automático e evidências de isolamento.
15. [Finanças](docs/25-financas.md) — contas, lançamentos, transferências e resumo mensal.
16. [Orçamentos e recorrências](docs/26-orcamentos-e-recorrencias.md) — limites por categoria, previsões e preparação para Google Sheets.
17. [Planilha e planejamento financeiro](docs/27-planilha-e-planejamento-financeiro.md) — matriz mensal, importação assistida e evolução da sincronização.
18. [Grade financeira e CSV](docs/28-grade-financeira-e-csv.md) — uso, prévia, limites e publicação da primeira etapa.
19. [Google Sheets](docs/29-google-sheets.md) — conexão por arquivo, cópias e importação com prévia.
20. [Planilha original](docs/30-planilha-original.md) — visualização direta, fórmulas calculadas, cores e atualização manual.

## Direção recomendada

Monólito modular em Next.js e TypeScript, MySQL/MariaDB como base central e executor agendado da fila usando os mesmos serviços de domínio. A sincronização será implementada posteriormente. Uma tarefa terá um único registro, apresentado no Daily, Weekly, projeto, meta e calendário.

**Orçamento:** meta de R$ 0/mês adicional. A fundação roda no Business Web Hosting existente, em domínio temporário gratuito, sem usar domínio da agência. Banco remoto em uso; cron e backup independente continuam pendentes. Domínio próprio será escolhido após consolidar o produto.

Construir primeiro uma fatia utilizável: login privado → captura de tarefa → planejamento diário → hábito → Home com os cinco valores. A entrega completa continua incluindo os quinze módulos do escopo.

## Executar localmente

Node 24 e Docker Desktop. Instruções completas em [fundação](docs/07-fundacao.md).

```sh
npm ci
cp .env.example .env.local
docker compose up -d
npm run db:migrate
npm run dev
```

Preencher variáveis privadas em `.env.local`. Sem OAuth configurado, a tela de entrada abre e o acesso privado permanece bloqueado. Não há conta fictícia, senha padrão de acesso ao app ou bypass de desenvolvimento.
