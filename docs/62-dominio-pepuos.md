# Domínio próprio: pepuos.com

O usuário adquiriu o domínio na Hostinger em 09/12/2026 e confirmou os ajustes de Google e hospedagem. A consulta do conector confirmou que a aplicação Node.js existente passou a `pepuos.com`, mantendo a mesma criação da instalação, conta de hospedagem, repositório e deploy. Nenhum novo banco ou aplicação foi criado pelo agente.

## Endereço principal

A origem principal é `https://pepuos.com`. O endereço `www.pepuos.com` recebe redirect permanente 308 para a raiz sem www, preservando caminho e parâmetros de consulta. A regra tem correspondência apenas com esse hostname e não força o domínio público nos ambientes locais de teste. O HTTPS já responde com certificado válido; o HTTP é redirecionado pela hospedagem.

O app permanece privado e com indexação desativada. Não é necessário SQL. Contas e registros existentes permanecem na mesma instalação; cookies são próprios de cada domínio e o usuário precisa fazer login no novo endereço.

## Login e integrações

A origem configurada em BETTER_AUTH_URL gera o callback `https://pepuos.com/api/auth/callback/google`, conferido por uma tentativa anônima de início de login. A resposta apontou para accounts.google.com, sem entrar em uma conta ou armazenar tokens do provedor. Isso valida a URL emitida pelo servidor; não substitui completar o consentimento real no Google.

Os callbacks de Calendar e Sheets usam a mesma origem da configuração. O usuário confirmou os ajustes no Google; a validação com conta real, Picker e as integrações continua dependendo do aceite de uso. O nome e as URLs mostrados nas telas Google são configuração externa à aplicação.

## Preservação e evidências

Os registros MX nulo, SPF `-all` e DMARC `reject` encontrados antes da conexão foram preservados. A conexão feita no hPanel acrescentou os apontamentos CDN da Hostinger e um registro FTP. Não houve substituição de credenciais, cookies, IDs de conta, chave de criptografia ou formatos de exportação.

O estado inicial DNS, a confirmação do domínio na instalação, o deploy e as checagens HTTPS ficam em `docs/local/releases/pepu-os-dominio-20261209.json`. A configuração local da hospedagem passa a usar o domínio novo depois da validação pública.

O funcionamento permanente do antigo endereço temporário não é pressuposto. Usar o domínio principal nos novos links compartilhados e favoritos.
