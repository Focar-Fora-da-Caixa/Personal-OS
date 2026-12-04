# Publicação pelo Git

O repositório original permanece em [nsleo/Personal-OS](https://github.com/nsleo/Personal-OS). A Hostinger está conectada ao fork [Focar-Fora-da-Caixa/Personal-OS](https://github.com/Focar-Fora-da-Caixa/Personal-OS), branch `main`, com publicação automática habilitada.

O domínio temporário continua sendo [ethical-plum-toad-20.hostingersite.com](https://ethical-plum-toad-20.hostingersite.com). O ambiente usa Node 24, npm, script `build`, saída `.next` e runtime Node. As variáveis de produção permanecem no painel seguro da hospedagem.

## Envio do workspace

O remote `origin` deste workspace mantém a leitura do repositório pessoal e possui dois endereços de push: pessoal e Focar. Assim, `git push origin main` atualiza ambos; o envio à Focar aciona o deploy. Confira os dois resultados do comando: uma falha parcial exige corrigir o destino que não recebeu o commit.

Essa configuração é local e não acompanha um novo clone. Alterações feitas diretamente no GitHub ou em outro computador não sincronizam automaticamente os dois repositórios. Antes de publicar por esses caminhos, sincronize o fork e confirme os hashes de `main`.

## Alterações de banco

Antes de enviar para `main` código que depende de uma migration, faça backup privado e aplique a migration compatível em produção. O push aciona a publicação imediatamente. Mudanças incompatíveis exigem uma implantação em etapas. Nunca publique credenciais, arquivos `.env` ou backups.

## Verificação

A ativação inicial usou o commit `cbbac5694c076bd2671e4f71e813a52b179df375`, idêntico nos dois repositórios. O conector confirmou `gitAutoDeployment.is_enabled = true` para o fork. Após cada publicação, aguarde o build terminar e confira o site; aceitar o push não comprova sucesso do deploy.

Este documento substitui a limitação de publicação por ZIP registrada na primeira publicação em `08-publicacao.md`.
