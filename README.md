# Personal OS

Sistema pessoal independente para planejamento, execução e desenvolvimento.

Repositório: [nsleo/Personal-OS](https://github.com/nsleo/Personal-OS). Branch principal: `main`.

**Estado em 03/12/2026:** especificação e fundação local implementadas. Há tela de entrada, proteção de rotas, estrutura de Home/áreas/preferências e migrations MariaDB testadas. OAuth Google real, módulos de execução, integrações e deploy permanecem pendentes. Nenhum serviço novo foi contratado.

## Documentação

1. [Visão do produto](docs/00-produto.md) — módulos e princípios. O anexo original é preservado localmente, fora do repositório público.
2. [Arquitetura e decisões](docs/01-arquitetura.md) — limites, stack, segurança e operação.
3. [Modelo relacional](docs/02-modelo-relacional.md) — entidades, relações, restrições e cálculos.
4. [Contratos e sincronização](docs/03-integracoes-e-api.md) — API interna, Google e conflitos.
5. [Interface e componentes](docs/04-interface.md) — rotas, componentes, estados e personalização.
6. [Plano de implementação e aceite](docs/05-plano-e-aceite.md) — entregas, testes e decisões pendentes.
7. [Custos e operação sem mensalidades adicionais](docs/06-custos.md) — restrição de orçamento e ajustes de infraestrutura em avaliação.
8. [Fundação local e validação da hospedagem](docs/07-fundacao.md) — setup, decisões atuais, evidências e pendências.

## Direção recomendada

Monólito modular em Next.js e TypeScript, MySQL/MariaDB como base central e executor agendado da fila usando os mesmos serviços de domínio. A sincronização será implementada posteriormente. Uma tarefa terá um único registro, apresentado no Daily, Weekly, projeto, meta e calendário.

**Orçamento:** meta de R$ 0/mês adicional. O painel existente confirmou Business Web Hosting com Next.js/Node, MySQL e cron. Nenhum deploy ou banco de produção foi criado; a operação real do app nesse plano e o backup independente ainda precisam ser demonstrados.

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
