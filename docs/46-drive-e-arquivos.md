# Drive e arquivos vinculados

> Atualização de 07/12/2026: o usuário confirmou a importação do SQL 0017–0019, liberando a publicação deste incremento. As referências a importação pendente abaixo registram a etapa de preparação. O aceite em conta real e dispositivos físicos ainda não foi confirmado.

Preparado localmente em 06/12/2026, ainda sem publicação. Depende da migration 0018 e da 0017 de Habilidades. O usuário autorizou continuar o desenvolvimento e importar os SQLs depois.

## Uso e alcance

O módulo /drive usa o Google Picker para escolher arquivos e pastas reais. O servidor confere os metadados e a disponibilidade antes de criar o atalho; o título enviado pelo navegador não é tratado como evidência. Selecionar novamente o mesmo arquivo atualiza seus metadados e preserva a organização local, sem duplicá-lo.

Os atalhos têm nome local, ícone, cor, favorito, grupo, ordem e opção de aparecer na Home. Até seis atalhos marcados aparecem no início, sem cartão vazio quando não há nenhum. Dinheiro, Guitar Rig e Modo Digital são sugestões de nomes, não arquivos criados ou presumidos.

A busca consulta nome local e original dos atalhos adicionados. Recentes mostra as últimas aberturas pelo Personal OS. Para pesquisar outros itens no Google, usa-se o próprio Picker. Pastas são abertas no Google Drive; adicionar uma pasta não importa seus filhos nem concede acesso automático ao conteúdo inteiro.

Os arquivos podem ser vinculados a projetos e habilidades. Os mesmos atalhos aparecem nos respectivos registros. Grupos e atalhos podem ser editados e removidos. Excluir o grupo deixa seus atalhos sem grupo. Excluir um projeto/habilidade remove o vínculo, preservando o atalho e o arquivo.

## Conexão e privacidade

Reutiliza o escopo drive.file e a conexão de arquivos que já atende Sheets, com o callback existente. Não há novo client secret ou URL OAuth a cadastrar. A volta ao módulo de origem fica na intenção OAuth criptografada, limitada a /drive e /finance/sheets. A API anterior continua devolvendo o status para os consumidores existentes.

Drive e Sheets compartilham conexão. Desconectar em qualquer um interrompe os dois no app e remove o vínculo operacional da planilha, preservando atalhos, arquivos originais e valores locais.

O app não solicita acesso irrestrito ao Drive, não busca conteúdo binário nem miniaturas e não altera permissões, nomes ou conteúdo no Google. Apenas metadados são armazenados. A abertura confere o acesso atual com o provedor e redireciona para uma URL construída no domínio do Google; uma URL arbitrária do Picker ou da resposta da API não é usada.

Resource keys são enviadas no cabeçalho indicado pelo Google para itens compartilhados por link e preservadas na URL de abertura. Requisições usam host fixo, HTTPS, timeout, sem redirecionamentos e resposta limitada a 32 KiB. Uma desconexão ou troca de geração durante a consulta impede persistir o resultado. Refresh tokens não chegam ao navegador; o Picker recebe apenas o access token da conexão atual.

Mudanças de metadados não sobrescrevem a personalização nem avançam sua versão de edição. A versão protege alterações locais concorrentes; a confirmação de remoção considera os metadados e os vínculos atuais.

A exportação da conta inclui os quatro conjuntos locais de Drive, sem adicionar grants OAuth. Não há cópia de conteúdo de arquivos nem sistema de restauração.

## Banco e publicação pendente

Tabelas: drive_groups, drive_shortcuts, drive_projects e drive_skills. Propriedade por conta, unicidade de arquivo por conta e chaves compostas impedem vínculos entre usuários.

Para a situação informada pelo usuário, ainda sem importar 0017, o pacote único é:

docs/local/releases/personal-os-pending-0017-0018-20261206.sql

Ele aplica Habilidades e Drive em ordem, partindo da 0016. Foi validado em banco temporário local com uma tarefa anterior preservada e rejeição da repetição. O SQL individual 0018 é apenas uma alternativa para quem já aplicou 0017; não aplicar ambos.

Antes do aceite real, conferir se a **Google Drive API** está ativada no mesmo projeto Google que já tem Sheets/Picker. O código não consegue ativar APIs do projeto por conta própria. Chave, origens e callback existentes são reaproveitados.

Publicar somente após a confirmação da importação sem erros. Nenhuma dessas mudanças foi enviada à branch de produção.

## Referências do provedor

- [Escopo por arquivo e Google Picker](https://developers.google.com/workspace/drive/api/guides/api-specific-auth).
- [Seleção de pastas](https://developers.google.com/workspace/drive/picker/reference/picker.docsview.setselectfolderenabled).
- [Metadados de arquivos](https://developers.google.com/workspace/drive/api/reference/rest/v3/files).
- [Resource keys](https://developers.google.com/workspace/drive/api/guides/resource-keys).

## Limites da validação

Testes de integração usam transportes simulados e MariaDB real local; testes do navegador simulam a biblioteca do Picker e as respostas do Google. São evidência do contrato e das regras do app. O consentimento, as permissões reais da conta, a ativação da API e a experiência no iPhone ainda precisam de aceite após publicar.

## Resultado das verificações locais

Build/TypeScript e lint passaram; 68 testes unitários e 26 de integração passaram. Os fluxos de interface de Drive, Sheets e Habilidades passaram, incluindo seleção de pasta, título conferido no servidor, personalização preservada ao atualizar metadados, favoritos/Home, vínculos e remoção local. Layout conferido em 390px, sem overflow horizontal. O pacote unificado foi aplicado desde a 0016 em banco local temporário e preservou a tarefa de amostra; a repetição foi bloqueada pela guarda.
