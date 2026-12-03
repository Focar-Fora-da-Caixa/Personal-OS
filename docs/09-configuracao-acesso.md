# Configuração do primeiro acesso

## Banco exclusivo

Criar um MySQL exclusivo do Personal OS no ambiente Node já publicado. Não reutilizar bancos de outros sites nem abrir conexões externas sem necessidade. Credenciais ficam apenas nas variáveis seguras da hospedagem.

Para instalar a estrutura por importação, gerar um arquivo a partir das migrations versionadas:

```sh
npm run db:bootstrap -- /caminho/privado/personal-os-bootstrap.sql
```

O comando exige arquivo novo, inclui o histórico `__drizzle_migrations` e não insere usuários ou credenciais. Importar somente no banco novo e vazio selecionado no painel. Não existe `CREATE DATABASE` ou troca automática de banco no arquivo. Interromper em qualquer erro; DDL MySQL não é atômico. Reimportar o bootstrap deve falhar porque o histórico já existe; para evoluir o banco depois, usar migrations novas.

Validado localmente: instalação das sete tabelas da fundação e tabela de histórico; duas migrations registradas; o migrator Drizzle reconhece a instalação e não reaplica DDL; tentativa de reimportação é recusada.

## OAuth Google

Aplicação web com origem:

```text
https://ethical-plum-toad-20.hostingersite.com
```

Callback exato:

```text
https://ethical-plum-toad-20.hostingersite.com/api/auth/callback/google
```

Para desenvolvimento local, cadastrar separadamente `http://localhost:3000` e callback `http://localhost:3000/api/auth/callback/google`. Não usar wildcard, não trocar HTTPS de produção por HTTP e não compartilhar client secret no chat ou no Git.

Pedir apenas openid/email/profile para login. O provedor precisa confirmar email verificado; a aplicação também compara com OWNER_EMAIL e impede linking automático. Login por ID token enviado pelo cliente fica desativado, mantendo o fluxo de callback no servidor. Calendar, Drive e Sheets não fazem parte desta autorização inicial.

O projeto Google deve ser separado dos outros projetos pessoais/profissionais e não precisa ativar teste de crédito, cartão, VM ou banco Google para este fluxo. A criação de cliente e autorização devem usar a conta escolhida pelo proprietário. Caso apareça aceite de termos ou criação de credenciais, o usuário conclui essa etapa no navegador.

## Ativação e verificação

1. Banco e migrations aplicados, versão do servidor confirmada.
2. DATABASE_URL **ou** DB_HOST/DB_PORT/DB_NAME/DB_USER/DB_PASSWORD, mais BETTER_AUTH_URL, BETTER_AUTH_SECRET, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET e OWNER_EMAIL configurados no ambiente seguro. Com campos separados, a senha é literal e não precisa ser codificada para URL. Se DATABASE_URL estiver preenchida, ela tem precedência; não misturar os dois modos.
3. Reiniciar aplicação sem mostrar valores de variáveis em logs.
4. Confirmar retorno Google, persistência de sessão, login com conta permitida, recusa de outra conta e logout.
5. Fixar OWNER_GOOGLE_SUB após primeiro vínculo verificado, preservando a identidade original do provedor.

O login só deve ser marcado como validado após esse percurso real. Ter o cliente OAuth criado ou exibir o botão habilitado não prova funcionamento.
