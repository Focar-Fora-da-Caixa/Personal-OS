# Fundação local e infraestrutura validada

Data: 03/12/2026. Esta entrega inicia E1; não conclui o Personal OS nem a operação em produção.

Atualização: o código foi enviado ao GitHub, o CI passou e a fundação foi publicada. Ver [primeira publicação](08-publicacao.md). As verificações locais e pendências de dados/OAuth abaixo continuam aplicáveis.

## 1. Hospedagem existente

A infraestrutura existente foi consultada e oferece Next.js/Node, MySQL, cron e backups. Os detalhes da conta, consumo e renovação são mantidos somente na documentação operacional local, fora do repositório público. O deploy e o teste real do cron/backup permanecem sujeitos à validação.

O Personal OS é um projeto pessoal independente. Usará um domínio temporário gratuito durante a consolidação, com domínio próprio a definir depois.

## 2. Decisões implementadas

- Next.js 16.5.0, React 19.3.1, TypeScript estrito e runtime Node 24; versões exatas no package-lock.
- Drizzle ORM + mysql2, schema MySQL e validação local em MariaDB 11.4.
- Better Auth com Google como único provedor, sem senha ou cadastro público livre. Hook de cadastro exige email Google verificado igual ao proprietário configurado. Linking automático de contas desligado. Identidade persistida por provider + subject; subject pode ser fixado também na configuração após o primeiro login verificado.
- A conta autorizada é definida em OWNER_EMAIL no ambiente privado; `.env.example` não fixa conta pessoal.
- Tokens OAuth do login criptografados pela biblioteca; permissões de integração Google não são solicitadas no login. Não há modo demo, bypass de autenticação ou usuário de produção sem Google.
- Falha fechada: configuração incompleta mantém login desabilitado e endpoints protegidos. `.env.local` contém segredo local aleatório, não exibido nem versionado; client ID/secret Google ainda ausentes.
- Sete tabelas implementadas: users, auth_accounts, sessions, auth_verifications, preferences, personal_values e areas. Duas migrations SQL, incluindo CHECKs de versão e início de semana nas preferências.
- Seed idempotente por usuário, sem sobrescrever valores/áreas personalizadas. Sem tarefas, progresso ou registros de hábito fictícios.
- Interface inicial: login responsivo; Home/áreas/preferências atrás da sessão; cinco valores simultâneos no desktop; preferências com versão para impedir sobrescrita concorrente. Funcionalidades futuras identificadas como tal.
- CSS com tokens e componentes pequenos; Tailwind/Radix não foram adicionados sem uso. A arquitetura continua permitindo introduzi-los quando houver necessidade real.

## 3. Setup local

Requisitos: Node 24, npm e Docker Desktop com engine iniciada. Docker é somente recurso de desenvolvimento, não requisito para o deploy Hostinger.

```sh
npm ci
cp .env.example .env.local
docker compose up -d
npm run db:migrate
npm run dev
```

Se `.env.local` já existir, preservar seus valores. As credenciais presentes em compose/.env.example são somente do banco local, exposto em 127.0.0.1:3307. Não reutilizar em produção. Volumes do Docker preservam dados entre reinícios; não remover volume para resolver erro de login sem antes entender o estado.

Preencher `.env.local` com OWNER_EMAIL e um BETTER_AUTH_SECRET aleatório de pelo menos 32 caracteres. Google OAuth requer client ID e client secret de uma aplicação web configurada para a origem escolhida. Para o endereço local padrão, o callback é `http://localhost:3000/api/auth/callback/google`. Usar `localhost` no browser para login Google; 127.0.0.1 é usado nos testes sem OAuth. O callback definitivo deve corresponder exatamente a BETTER_AUTH_URL + `/api/auth/callback/google`.

Não pedir senha Google ou colar client secret em chat. Guardar segredos no ambiente privado local e, no futuro, nas variáveis seguras da hospedagem. Login usa escopos básicos; conexões com agenda/Drive/Sheets virão separadamente. Após primeiro acesso real verificado, consultar subject no banco por canal local e fixar OWNER_GOOGLE_SUB. A biblioteca já mantém o vínculo original por provider/subject e não faz linking automático por email.

Sem credenciais Google, abrir [entrada local](http://localhost:3000/login) permite revisar o visual, mas não acessar registros privados. `npm run db:seed` só funciona após existir usuário com email verificado. As páginas privadas também preparam os padrões de forma idempotente.

## 4. Comandos de validação

```sh
npm run lint
npm run typecheck
npm test
npm run db:generate
npm run build
```

Migrations são geradas em disco temporário interno e copiadas para o projeto. Isso evita que arquivos AppleDouble `._*` do SSD externo sejam interpretados como JSON pelo Drizzle. O comando detecta erros mesmo quando a CLI retorna exit code zero. Playwright e ESLint também ignoram esses metadados.

Testes de integração exigem banco **local com nome terminado em `_test`**. A suíte recusa outro destino. Preparar esse banco separado e conceder acesso ao usuário de desenvolvimento antes de executar:

```sh
cp .env.test.example .env.test
npm run test:integration
```

O banco de teste foi criado localmente. CI provisiona seu próprio MariaDB descartável, conforme `.github/workflows/ci.yml`; o workflow também passou no GitHub após o primeiro envio.

Para verificar entrada e bloqueio anônimo no Chrome instalado, executar `npm start` após build em um terminal e `npm run test:e2e` em outro. A suíte atual espera OAuth não configurado. Screenshots ficam em test-results (ignorado pelo Git). Não usar essa suíte específica contra ambiente com credenciais Google ativas sem ajustar o caso de configuração incompleta.

## 5. Evidências e limites

- Lint, TypeScript e build de produção passaram localmente.
- Quatro testes unitários: conta autorizada/verificada, subject fixado, falha fechada da configuração, origem HTTPS e validação das preferências.
- Um teste de integração real MariaDB: migrations, seeds repetidos sem perder personalização, isolamento de consulta entre dois usuários, FK de proprietário e concorrência por versão. Dados sintéticos identificados são criados exclusivamente no banco `_test` e removidos ao final.
- Dois testes de navegador passaram: rotas privadas e API bloqueiam acesso anônimo; login sem credenciais desabilitado; sem overflow em 360/768/1280/1440 px; cinco valores presentes. Screenshots desktop e mobile foram inspecionados visualmente.
- Dependência transitiva de esbuild da ferramenta Drizzle recebeu override exato 0.25.12; geração incremental deve ser validada com esse lockfile. A auditoria do lockfile limpo reportou zero vulnerabilidades conhecidas na instalação.
- **Não validado:** OAuth Google real, criação/renovação/revogação real de sessão via Google, percurso autenticado no navegador, preferências pela UI autenticada, contraste/teclado completo, banco remoto, cron, backup/restauração e carga/performance. A página de entrada e o bloqueio anônimo também foram verificados na Hostinger, conforme documento de publicação. Isso não substitui teste de sessão válida/inválida com OAuth configurado.

## 6. Próximo incremento

Configurar e validar o OAuth gratuito da conta autorizada; revisar o percurso autenticado e gestão de sessões. Em paralelo, E2 introduz tarefas/Inbox, Daily e hábitos com migrations e serviços próprios. Antes de dados reais em produção, demonstrar backup/restauração, segredos, cron e ambiente de deploy. Nenhum custo adicional ou alteração de produção está embutido nesta entrega local.
