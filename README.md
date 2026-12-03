# Personal OS

Sistema pessoal independente para planejamento, execução e desenvolvimento.

Repositório: [nsleo/Personal-OS](https://github.com/nsleo/Personal-OS). Branch principal: `main`.

**Estado em 03/12/2026:** especificação e fundação implementadas; tela de entrada publicada na hospedagem existente, sem contratação adicional. Há proteção de rotas, estrutura de Home/áreas/preferências e migrations MariaDB testadas localmente. OAuth Google real, banco remoto, módulos de execução e integrações permanecem pendentes.

Versão de teste: [Personal OS](https://ethical-plum-toad-20.hostingersite.com/login). O login permanece desabilitado até concluir a configuração OAuth e do banco remoto.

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

## Direção recomendada

Monólito modular em Next.js e TypeScript, MySQL/MariaDB como base central e executor agendado da fila usando os mesmos serviços de domínio. A sincronização será implementada posteriormente. Uma tarefa terá um único registro, apresentado no Daily, Weekly, projeto, meta e calendário.

**Orçamento:** meta de R$ 0/mês adicional. A fundação roda no Business Web Hosting existente, em domínio temporário gratuito, sem usar domínio da agência. Banco remoto, cron e backup independente ainda precisam ser demonstrados. Domínio próprio será escolhido após consolidar o produto.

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
