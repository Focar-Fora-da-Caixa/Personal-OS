# Beta gratuito com contas individuais

Prioridade aprovada em 04/12/2026: disponibilizar os módulos existentes para outras pessoas, gratuitamente, com login Google e criação automática do espaço. Abertura por conta verificada substitui o bloqueio do antigo piloto de proprietário único. Não há convites, aprovação manual por conta ou cobrança nesta entrega.

## Percurso

1. Abrir `/login` e escolher Entrar com Google.
2. Uma conta nova recebe usuário próprio e entra no app. O primeiro acesso cria preferências, cinco valores e oito áreas na mesma transação, sem tarefas/hábitos fictícios.
3. A pessoa usa os módulos disponíveis. Agendas Google e iCloud são opcionais e têm credenciais e seleções por usuário.
4. Repetir o login retorna à mesma conta, com os registros já existentes.

Não há SQL nem variável nova. A publicação depende de lint, tipos, testes, build e verificação do deploy. As tabelas existentes já identificam o proprietário por `user_id`. `OWNER_EMAIL` e `OWNER_GOOGLE_SUB` do piloto deixaram de controlar a admissão; podem permanecer no painel por compatibilidade, mas não dão privilégios ou acesso aos dados de terceiros.

## Autenticação

`src/lib/auth/configuration.ts` é a fábrica comum de configuração Better Auth, usada em produção e nos testes de protocolo. Aceita somente Google, com email verificado e subject válido, via OAuth de código com PKCE. Login direto por ID token enviado pelo cliente permanece desabilitado. Senha local, vinculação automática de contas por email e endpoints de vincular/desvincular identidades não são habilitados para esta experiência.

O pedido de login é fixado em `openid email profile`; `includeGrantedScopes` fica desligado no login. O endpoint recusa escopos extras e parâmetros adicionais fornecidos pelo cliente. Não misturar Calendar/Drive com o login público. Callback e origens confiáveis continuam vinculados a `BETTER_AUTH_URL`.

Há limitação de requisições do Better Auth em memória por instância, incluindo 12 inícios de login por minuto por chave de IP. Na ausência de IP confiável, a biblioteca usa um limite compartilhado por rota. Esse mecanismo inicial não é uma quota persistente entre réplicas nem uma proteção completa de abuso do produto; evoluir conforme volume do beta. A configuração não confia em host/proto arbitrários enviados pelo cliente.

## Bootstrap e isolamento

`requireUserSession` valida a sessão e a identidade Google do próprio usuário e garante o bootstrap antes de consultar os módulos. O cache React é por renderização/requisição; não guarda uma sessão global do aplicativo. A inicialização idempotente preserva preferências e alterações de contas existentes. A área inicial de música mantém seu código histórico, com nome genérico Arte e criatividade para novas contas, sem renomear a área já editada do fundador.

Leituras e mutações existentes foram revisadas nos repositórios de Daily, Weekly, tarefas, projetos, metas, áreas, hábitos, recorrências, revisões e conexões. O ID de proprietário vem da sessão; IDs de registros e de vínculos são sempre verificados nesse proprietário. Relações usam FKs com proprietário quando aplicável. As páginas de detalhe retornam não encontrado para registros de outras pessoas. Pesquisas de revisões e métricas são filtradas pelo mesmo usuário.

A aplicação não possui compartilhamento entre pessoas, painel administrativo de conteúdo nem acesso de fundador aos registros alheios pela interface.

## Google: requisito externo

Leo confirmou tipo de público **Externo**. A documentação Google informa que login apenas com nome/email/perfil é exceção à lista de testadores e à expiração de autorização em sete dias, mesmo em Testing. Isso permite abrir o login sem cadastrar cada testador manualmente. Contas Workspace podem ter políticas próprias de administrador.

A autorização Calendar possui escopos adicionais. Seus limites de teste/verificação continuam próprios e não são removidos pelo lançamento do login básico. Não declarar a agenda Google validada para o público sem consentimento e leitura reais. O iCloud utiliza a senha específica da Conta Apple e independe do projeto Google.

Referência: [Google: Manage App Audience](https://support.google.com/cloud/answer/15549945?hl=en).

## Evidências

- Testes unitários: política de email verificado, provedores e escopos, ambiente sem proprietário fixo e falha fechada sem configuração.
- Teste do handler OAuth real do Better Auth com HTTP Google simulado e ID tokens assinados por chave de teste: dois novos usuários, retorno à mesma conta, rejeição de email não verificado, rejeição de subject diferente com email já associado, PKCE, state inválido sem troca de código, callback externo rejeitado e logout. Não há rota ou modo de login fictício em produção.
- Testes de banco dos módulos: isolamento, FKs e concorrência; testes específicos dos conectores continuam válidos por usuário.
- E2E com cookies locais assinados somente no banco `_test`: duas sessões independentes inicializadas sem seed manual; tentativa de abrir detalhes de tarefas/projetos/metas/hábitos/revisões de outra conta; formulário adulterado para modificar tarefa alheia; sessões sem email verificado ou sem identidade Google bloqueadas; logout de B preserva sessão de A.
- Evidência local e HTTP simulado não substituem um login Google real de pessoa externa após a publicação. O aceite real do primeiro novo usuário continua necessário.

## Limites claros do lançamento

É o beta dos módulos já implementados. Finanças, diário, habilidades, Drive/Sheets, escrita/sincronização completa de agendas, layouts, exportações e gestão completa de conta/sessões permanecem no escopo futuro. `/privacy` descreve o uso atual de dados e esses limites, sem prometer recursos ausentes. Exclusão de conta pelo próprio usuário e exportação ainda não estão implementadas.

Backups independentes com restauração testada, controle de abuso distribuído, monitoramento e canais formais de suporte/privacidade precisam evoluir junto com a utilização real. A abertura gratuita não equivale à prontidão comercial completa, capacidade ilimitada ou garantia de custo zero em qualquer volume. Não foi contratado serviço novo nesta entrega.
