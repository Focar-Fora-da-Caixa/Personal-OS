# Google Sheets — conexão por arquivo e ações manuais

Publicado após confirmação explícita da importação da migration 0013 sem erros e cadastro das duas variáveis Picker na Hostinger. Deploy concluído do commit `2ee8ac6288c6cb9881a4cb13e1f25fe4d8c0129f`. A presença das variáveis foi verificada pela API sem ler seus valores. Ainda não foi validado com uma autorização/planilha Google real. Esta entrega não é sincronização automática nem escrita de volta sobre a grade antiga. A preferência posterior do proprietário é usar o app como visualizador da origem; essa evolução está na [etapa 30](30-planilha-original.md).

## O que a entrega faz

`/finance/sheets` reúne três ações:

1. Conectar a mesma conta Google do login, com autorização separada da agenda, e escolher um arquivo pelo Google Picker.
2. Enviar o planejamento atual do app para uma **nova aba** dentro desse arquivo. A pessoa confirma o destino; a tela explica que quem acessa o arquivo poderá ver a nova aba. Abas existentes não recebem escrita ou exclusão.
3. Selecionar uma aba no modelo de dados do Personal OS, ler alterações e abrir a mesma prévia usada pelo CSV. A confirmação relê a origem e importa apenas o planejamento. Não cria lançamentos bancários.

A grade original pode continuar no mesmo arquivo, mas não é convertida nem atualizada por esta entrega. Para usá-la como fonte inicial, segue disponível a conversão CSV já preparada. O cabeçalho, chaves e versões da aba de dados são preservados; editam-se valores, vencimentos e indicação de pago. Fórmulas ficam na grade original e são rejeitadas na aba de dados controlada.

Depois de importar uma alteração, a versão local avança. Uma nova cópia exportada leva essas versões atualizadas ao Google. A aba anterior não recebe atualização automática: outra edição nela pode apresentar conflito de versão. Essa limitação aparece na interface; não anunciar a entrega como sincronização bidirecional contínua. A evolução ainda precisa manter uma aba controlada e reconciliar escritas com uma base comum.

## Proteções e reutilização

- Serviço compartilhado de conexão OAuth com a agenda, preservando o formato anterior de criptografia/estados do Calendar para compatibilidade. Calendar e Sheets têm tabelas, states, tokens, escopos e desconexão independentes.
- Sheets solicita `openid email https://www.googleapis.com/auth/drive.file`, sem ampliar o login básico. PKCE S256, state de uso único, nonce, subject e e-mail verificado vinculados à identidade e à sessão atual. Não aceita conectar outra conta Google ao mesmo login.
- Tokens persistidos com AES-GCM, contextos separados por serviço/proprietário/geração/finalidade e refresh serializado por lease. Só o access token temporário necessário ao Picker chega ao navegador; refresh token e client secret permanecem no servidor.
- `drive.file` vale para arquivos escolhidos/criados com o app; não limita OAuth a uma aba. A restrição de escrever somente em nova aba é comportamento do produto, não uma permissão por aba concedida pelo Google.
- APIs somente em `sheets.googleapis.com`, IDs validados, sem redirects, timeout, resposta limitada a 2 MB e consulta de até nove colunas mais uma sentinela e 1.101 linhas mais uma sentinela. Intervalo é limitado também às dimensões existentes; aba identificada por ID, com título relido antes da consulta.
- Valores escritos como texto (`stringValue`), nunca como fórmula. Leitura aceita valores monetários numéricos com até dois decimais, converte datas tipadas e rejeita erros/fórmulas ou cabeçalho fora do modelo. Não deduz contas ou datas de pagamento.
- Prévia Google carrega proveniência (arquivo, aba, geração, versão e hash). Confirmação exige releitura correspondente, validação da conexão dentro da transação e as mesmas verificações de versão local do CSV. O caminho CSV não pode aplicar uma prévia Google sem essa verificação.
- Não há transação distribuída ou compare-and-swap entre Google e MariaDB. Uma edição humana depois da última leitura pode tornar o snapshot local imediatamente antigo; a importação não altera a planilha. Não prometer ausência de qualquer corrida externa.

### Exportação incerta

A intenção de exportação é persistida antes da chamada externa: ID do comando, arquivo, ID numérico da nova aba, conteúdo esperado/hash e geração/versão da conexão. `addSheet` e preenchimento são enviados juntos em uma única chamada `batchUpdate`, sem retry de mutação.

Se a resposta for perdida depois da criação, **Retomar exportação** procura a mesma aba pelo ID e confere o conteúdo antes de concluir no banco. Não faz append nem cria outro ID durante o retry. Conteúdo divergente nunca é sobrescrito. Com uma nova autorização da mesma conta, a retomada só adota a nova geração após comando com versão atual da conexão.

Desconectar elimina tokens e vínculo locais e bloqueia efeitos locais de trabalho em andamento. Não revoga o projeto OAuth inteiro nem apaga abas remotas; uma chamada já aceita pelo Google pode terminar após a desconexão. Os dados locais do planejamento permanecem.

## Configuração única do administrador

Usar o **mesmo projeto Google Cloud** que contém o OAuth do Personal OS. Preservar callbacks, origens, credenciais e escopos das integrações existentes.

1. Em APIs e serviços → Biblioteca, habilitar **Google Sheets API**, **Google Drive API** e **Google Picker API**.
2. No cliente OAuth de aplicativo web já utilizado pelo app:
   - adicionar a origem JavaScript `https://ethical-plum-toad-20.hostingersite.com`;
   - adicionar a URI de redirecionamento `https://ethical-plum-toad-20.hostingersite.com/api/integrations/google/sheets/callback`;
   - manter as URIs de login e Calendar anteriores.
3. Na tela de consentimento, incluir `https://www.googleapis.com/auth/drive.file`. Conferir público Externo e publicação em produção para não depender de adicionar usuários de teste individualmente. Seguir os avisos de verificação mostrados pelo próprio Google para o projeto existente, que também possui outras capacidades.
4. Criar uma chave de API de navegador no mesmo projeto:
   - restrição de aplicativo: Websites;
   - referrers: `https://ethical-plum-toad-20.hostingersite.com/*` e `https://docs.google.com/*` (o Picker usa iframe neste domínio);
   - restrição de APIs: Google Picker API e Google Drive API.
5. Em IAM e administração → Configurações, copiar o **número do projeto**, não o nome nem o ID textual.
6. Na Hostinger, acrescentar estas duas variáveis ao conjunto existente, preservando todas as demais:

   ```text
   GOOGLE_PICKER_API_KEY=<chave de navegador restrita>
   GOOGLE_PROJECT_NUMBER=<número do mesmo projeto>
   ```

   A chave é destinada ao navegador e restrita por origem/API. O número é público. Não criar outro client secret, não colar credenciais no chat e não substituir o ambiente inteiro com um arquivo contendo só estas duas variáveis. O `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` já usados pelo app permanecem.

Ausência dessas variáveis desabilita apenas os controles Sheets. Login, agenda, finanças e CSV continuam disponíveis. Após configurar o ambiente e publicar, cada pessoa conecta sua própria conta e escolhe seu próprio arquivo; não se compartilha a planilha do proprietário com os demais usuários.

## Custo

A implementação não contrata serviços pagos nem altera tiers de faturamento. A [Sheets API não cobra pelo uso](https://developers.google.com/workspace/sheets/api/limits#pricing). Para o Drive/Picker, manter o projeto no [Standard Tier gratuito](https://developers.google.com/workspace/drive/api/guides/quotas#usage-tiers), sem adesão ao Scaled Tier. Limites de quota continuam valendo e podem bloquear temporariamente requisições; não habilitar cobrança para contorná-los como parte desta configuração.

## Banco e publicação

`0013_dazzling_talos` cria `google_sheets_connections`, `google_sheets_oauth_states` e `google_sheet_bindings` e adiciona `source` JSON nullable às prévias de planejamento existentes. A migration não altera tokens Calendar nem dados financeiros prévios.

SQL local: `docs/local/releases/personal-os-google-sheets-20261204.sql`, exportado com `db:upgrade:export -- 12`. Requer exatamente migrations 0000–0012 no banco `u278354893_personal_os`. Interromper no primeiro erro; não repetir após erro parcial. Publicar somente após confirmação da importação. Não há novas dependências do app; o script oficial do Picker é carregado sob demanda.

O arquivo exato foi aplicado em MariaDB descartável sobre o baseline esperado: usuário anterior preservado, 44 tabelas incluindo journal e reaplicação rejeitada pela proteção de baseline.

## Evidências e pendências

Validação aprovada: 46 testes unitários, 16 de integração e cinco percursos E2E locais; lint, typecheck e build.

Testes locais cobrem: regressão da agenda após extração do OAuth; PKCE/escopos/callback Sheets; state/sessão/proprietário e criptografia separada; refresh concorrente; erro de API e limites; valores/fórmulas e escrita como texto; exportação com resposta perdida após commit Google simulado; retomada sem nova cópia; releitura remota, conflito local, isolamento e desconexão antes de aplicar. E2E cobre conexão separada, Picker carregado sob demanda com API simulada no navegador, cancelamento, desconexão e callback inválido. A revisão visual usa apenas dados locais de teste.

Verificação pública após o deploy: login 200 com texto do app, `/finance/sheets` e callback Sheets redirecionam anônimos para login; exportação e `/api/v1/me` retornam 401.

Essas evidências **não** confirmam OAuth/Picker/API em produção, acesso à planilha real nem permissões reais do Google. O aceite externo requer conectar pelo app publicado, escolher um arquivo autorizado, exportar uma cópia confirmada e importar uma edição de teste preservando a grade original.

Referências oficiais: [Picker e configuração](https://developers.google.com/workspace/drive/picker/guides/web-picker-sample), [escopo por arquivo](https://developers.google.com/workspace/drive/api/guides/api-specific-auth), [leitura limitada](https://developers.google.com/workspace/sheets/api/reference/rest/v4/spreadsheets/get), [batchUpdate](https://developers.google.com/workspace/sheets/api/reference/rest/v4/spreadsheets/batchUpdate).
