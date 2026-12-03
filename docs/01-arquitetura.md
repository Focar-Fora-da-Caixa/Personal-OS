# Arquitetura técnica — versão 0.1

Data: 03/12/2026. Base: [visão do produto](00-produto.md), derivada do escopo funcional original preservado localmente. Estado: proposta técnica para orientar implementação; pendências comerciais e pessoais estão no [plano](05-plano-e-aceite.md).

**Decisão atualizada:** preferência por custo adicional zero e painel real consultado. Adotados MySQL/MariaDB e executor da fila por cron. O desenho inicial PostgreSQL + worker contínuo foi substituído; as regras de domínio permanecem. Ver [fundação](07-fundacao.md).

## 1. Decisão principal

Usar um **monólito modular**, uma base MySQL/MariaDB e duas formas de execução: servidor web e executor agendado. Ambos usam os mesmos serviços de domínio. O web atende interface e API; o executor consome lotes finitos de sincronizações, recorrências, notificações e exportações com lease e retomada após falhas. Não depende de worker contínuo na hospedagem.

Isso reduz operação e duplicação, mantém transações entre módulos e permite extrair módulos no futuro se houver demanda real. Não haverá microserviços, event sourcing, broker externo ou editor genérico de páginas nesta primeira versão.

```mermaid
flowchart LR
  Browser[Browser desktop e mobile] --> Web[Next.js: UI e API privada]
  Web --> Domain[Serviços de domínio]
  Worker[Executor agendado da fila] --> Domain
  Domain --> DB[(MySQL / MariaDB)]
  Worker --> Google[Calendar / Drive / Sheets]
  Web --> OAuth[Login / autorização Google]
  DB --> Backup[Backup criptografado independente]
```

## 2. Stack recomendada e limites

| Camada | Recomendação | Motivo / condição |
|---|---|---|
| Web | Next.js App Router, React, TypeScript estrito | Interface e API em um projeto; renderização no servidor por padrão |
| UI | Tailwind CSS + primitivas acessíveis Radix | Componentes pequenos e tokens próprios; instalar apenas o necessário |
| Persistência | MySQL/MariaDB do plano existente | Relacionamentos, transações e índices; evitar serviço adicional |
| Acesso a dados | Drizzle com migrations SQL revisáveis | Recomendação inicial; validar compatibilidade de versões na fundação |
| Validação | Schemas de entrada compartilhados, por exemplo Zod | Mesmas regras nos limites do servidor e formulários |
| Autenticação | Better Auth, sessões no banco e Google OIDC | Biblioteca instalada; login real depende de credenciais OAuth |
| Jobs | Fila MySQL/MariaDB com leasing e tentativas | Execução por cron; validar versão/locks antes de implementar |
| Testes | Runner unitário e integração MariaDB; E2E com Playwright | Validar regras e percursos críticos, sem perseguir cobertura artificial |
| Deploy | Next.js/Node no Business Web Hosting existente + cron | Recursos listados no painel; deploy e execução real ainda pendentes |

Versões exatas, lockfile e runtime serão fixados juntos na fundação, após verificar suporte e compatibilidade. Não assumir plano gratuito, preço, capacidade de hospedagem existente ou região sem validação. A seleção de provedor deverá comparar web, worker, banco, backup, armazenamento e custo mensal total. O projeto permanece portável entre provedores compatíveis.

## 3. Organização proposta

```text
src/
  app/                  # rotas, layouts e Route Handlers finos
  components/ui/        # primitivas e composição visual compartilhada
  components/layout/    # shell, navegação e busca
  features/
    tasks/ projects/ goals/ areas/ habits/ planning/
    calendar/ finance/ drive/ skills/ journal/ reviews/
    dashboard/ settings/ search/ notifications/
      components/       # UI específica da feature
      schemas.ts        # entradas e DTOs públicos da feature
      service.ts        # regras e casos de uso no servidor
      repository.ts     # queries e persistência no servidor
  integrations/google/  # OAuth, clientes e mapeadores externos
  jobs/                 # fila, runners e schedules
  lib/                  # db, auth, crypto, dates, money e observabilidade
  types/                # apenas contratos realmente transversais
db/migrations/
tests/{unit,integration,e2e}/
docs/
```

Criar pastas quando houver código que as justifique. Uma feature acessa outra por serviço/export público, nunca por componente ou query interna. Compartilhar lógica de domínio; não criar repository genérico que esconda regras e autorização.

Route Handlers e eventuais Server Actions autenticam cada chamada e invocam o mesmo serviço. Middleware e proteção de página não substituem autorização de cada operação. Restringir módulos de credenciais, banco e integração ao servidor. Essa abordagem segue a orientação de [segurança de dados do Next.js](https://nextjs.org/docs/app/guides/data-security).

## 4. Limites de domínio

| Domínio | Responsabilidade | Fonte oficial |
|---|---|---|
| Identidade | Usuário, sessão, preferências e conexões | Personal OS / identidade Google pelo `sub` |
| Execução | Tarefas, projetos, áreas, metas | Personal OS |
| Planejamento | Seleção de prioridades e blocos de tempo | Personal OS; sem cópia das tarefas |
| Hábitos | Regras de frequência versionadas e execuções | Personal OS |
| Agenda | Cache de eventos externos + publicação explícita de blocos | Google para evento remoto; Personal OS para tarefa e bloco local |
| Financeiro | Lançamentos, contas, orçamento e indicadores | Definida por conexão; local por padrão proposto |
| Arquivos | Metadados e atalhos, nunca cópia indiscriminada | Google Drive para arquivo; Personal OS para atalho |
| Reflexão | Diário, revisões, aprendizado | Personal OS |
| Experiência | Layout, busca e notificações | Personal OS |

## 5. Autenticação e autorização

- Uso individual inicial, sem cadastro público. Primeiro usuário provisionado por configuração de instalação, com Google `sub` fixado após bootstrap seguro. Email sozinho não é identificador de identidade.
- Login usa `openid email profile`. Conectar Calendar/Drive/Sheets é uma autorização separada e incremental. Recusar integração não impede usar tarefas, hábitos ou diário.
- Sessão via cookie `HttpOnly`, `Secure` em produção e `SameSite=Lax`; validade e renovação controladas pela biblioteca. Revogar sessões em Configurações. Mutação valida origem/CSRF conforme transporte; CORS fechado por padrão.
- Toda consulta usa `user_id` da sessão, nunca do payload. Toda FK entre dados pessoais preserva o proprietário. Respostas de recurso de outro usuário não revelam sua existência.
- Preparar isolamento por usuário, sem implementar organizações, equipes, billing ou permissões colaborativas.
- Refresh tokens criptografados com cifra autenticada e versão de chave; chave fora do banco e do repositório. Segredos nunca em variáveis públicas, URLs, logs ou exportações.
- Nenhum refresh token chega ao navegador. Se Picker exigir access token, emitir token curto com escopos estritos apenas para esse componente, sem persistência no browser.
- Diário, finanças e busca são privados; páginas autenticadas sem indexação, cache público ou Open Graph com conteúdo pessoal. Exportações usam acesso temporário autenticado e expiração.

## 6. Persistência e consistência

Cada ação de domínio realiza validação, autorização, mutação, incremento de versão e criação de job/auditoria na mesma transação. Nenhuma transação SQL fica aberta aguardando Google.

O worker usa entrega pelo menos uma vez, com consumidores idempotentes. Falha externa não desfaz silenciosamente uma tarefa salva: mostra pendência de sincronização. Escritas concorrentes usam versão esperada; conflito devolve `409`.

Datas de planejamento são `date`; instantes são `timestamptz`; horários sugeridos são `time` acompanhados de timezone IANA. Padrão proposto: `America/Sao_Paulo`, pt-BR, BRL e semana começando na segunda. Mudar timezone não reinterpreta silenciosamente dias históricos ou eventos de dia inteiro.

Aplicação inicialmente online. Persistência local offline, edição colaborativa e sincronização de múltiplos dispositivos offline ficam fora da primeira implementação. Estados de falha preservam o texto digitado na sessão, sem armazenar diário em localStorage.

## 7. Operação e recuperação

- Logs estruturados com request/job ID, tipo de operação, duração e erro sanitizado. Não registrar corpo do diário, tokens, células financeiras ou descrições pessoais.
- Medir atraso da fila, última sincronização por recurso, tentativas, falhas definitivas e duração de queries. Separar health check de processo e prontidão de banco; proteger detalhes operacionais.
- Objetivos iniciais de produto: CRUD local p95 abaixo de 500 ms e Home útil em até 2,5 s no ambiente de referência a definir. Medir com volume e rede registrados; não são resultados já obtidos.
- Backup diário criptografado, retenção proposta de 30 dias, cópia fora da instância principal. Alvos iniciais: RPO até 24 h e RTO até 4 h, condicionados ao plano contratado e teste real de restauração.
- Backup inclui banco, versão das migrations e instruções de recuperação das chaves por canal seguro separado. Não incluir chaves no dump. Cópia remota de tokens restaurada fica desconectada até validação/reautorização; jobs externos restaurados começam suspensos.
- Testar restauração antes de uso real e periodicamente. Exportação JSON versionada + CSV por entidade não substitui backup.
- Migrations aplicadas por identidade própria; web/worker com menor privilégio. Alterações destrutivas exigem backup e caminho de reversão. Não executar jobs reais em staging.

## 8. Riscos que alteram o plano

| Risco | Tratamento |
|---|---|
| Quinze módulos antes de obter utilidade | Entregas verticais; primeiro percurso diário completo |
| Google OAuth em modo de teste | Validar publicação, público e escopos antes de depender de sincronização contínua |
| Sheets editado livremente | Importação validada primeiro; escrita de volta apenas com contrato restrito |
| Dois sistemas editando evento/dado financeiro | Versão base, fonte oficial explícita e resolução visível |
| Layout altamente configurável | Registro fechado de widgets e configurações versionadas |
| Host sem worker/backup adequado | Validar infraestrutura antes de contratar ou publicar |
| Dados íntimos usados para diagnóstico | Fixtures sintéticas identificadas nos testes e logs sem conteúdo pessoal |

## 9. Decisões técnicas registradas

ADR-001: monólito modular. ADR-002: MySQL/MariaDB central e isolamento por proprietário. ADR-003: executor agendado com fila persistente. ADR-004: Google por adapters e autorização incremental. ADR-005: componentes e widgets tipados, sem editor de blocos genérico. ADR-006: entrega por fatias, preservando escopo completo.

São recomendações prontas para orientar o primeiro incremento. Mudanças futuras devem registrar motivo, impacto nos dados e migração; não reinventar essas decisões por módulo.
