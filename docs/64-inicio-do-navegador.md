# Início do navegador e futura extensão

Solicitado em 09/12/2026. **Implementado localmente em 22/12/2026; SQL 0024 importado com sucesso e publicação da conexão autorizada em 24/12/2026.** Objetivo: página limpa e rápida com links favoritos, inspirada na simplicidade de uma nova aba, sem transformar a tela em outro painel carregado de indicadores.

A primeira entrega usa favoritos nativos do Chrome, ícones pelo próprio navegador e login vinculado ao Pepu, sem copiar favoritos para o servidor. Contrato final, instalação, evidências e limites em [Extensão do Chrome](72-extensao-chrome.md). O plano web abaixo permanece como histórico; não descreve funcionalidades já publicadas.

## Prioridade e direção revistas em 19/12/2026

Implementar primeiro o [guia de planejamento no Pepu](69-guia-de-planejamento.md), depois a extensão. A nova aba deverá priorizar favoritos e pastas, com ícones de boa qualidade, e ter uma faixa pequena com as mesmas etapas e próximo passo do app. Login na mesma conta Pepu e dados sincronizados são requisitos; não criar outra conta isolada.

A integração com os favoritos do próprio Chrome passa a orientar a implementação. Permissão, fonte de verdade, associação entre contas/perfis e reconciliação serão definidos na etapa da extensão; não presumir que a conta conectada no Chrome é a mesma do Pepu. O plano web abaixo é uma referência reaproveitável, não uma etapa obrigatória antes da extensão.

## Plano web inicial

Página própria, por exemplo `/start`, com grade de favoritos, nome curto e ícone; adicionar, editar, excluir e reordenar; busca simples quando necessária; atalhos de teclado e layout responsivo. Ajuda recolhida, sem explicações permanentes. Dados privados por conta, incluídos na exportação existente, com estados de carregamento, vazio e erro. A rota final será definida na implementação.

A página web poderá ser configurada pelo usuário como página de inicialização ou botão Página inicial do Chrome. Ela não consegue, sozinha, substituir toda nova aba do navegador.

## Ícones automáticos

Buscar o melhor ícone declarado pelo site: SVG/PNG em rel=icon, apple-touch-icon e ícones adequados de manifest, com fallback para favicon e depois iniciais. Sites que fornecem apenas 16×16 não permitem garantir imagem grande nítida; oferecer substituição manual. Não usar thumbnail como se fosse logotipo nem gerar identidades falsas.

CORS pode impedir descobrir os metadados diretamente no frontend. Se houver busca pelo servidor, exigir HTTPS, validação DNS/IP pública, bloqueio de redes locais e endereços de metadados, timeout, limite de bytes/tipo e revalidação de cada destino/redirect. Não encaminhar credenciais, fragmentos ou parâmetros privados a serviços de favicon. Usar cache e evitar serviço terceirizado que receba todos os favoritos por padrão.

## Extensão em etapa posterior

Manifest V3 com página HTML empacotada para substituir a nova aba por chrome_url_overrides.newtab. Reutilizar componentes e contratos de favoritos, com conteúdo local disponível de imediato e reconciliação de dados; não abrir a página remota dentro de um iframe. Planejar autenticação própria da extensão e permissões mínimas na implementação, sem supor que cookies web resolverão esse contexto automaticamente.

O Chrome oferece acesso a favicons via recurso _favicon e permissão favicon, mas a resolução continua dependendo das imagens disponíveis. Importar favoritos do navegador é opcional e requer autorização bookmarks; não solicitar acesso amplo a todos os sites apenas para mostrar atalhos. A instalação local de desenvolvimento e a distribuição na loja são etapas diferentes.

## Aceite

Ao informar uma URL pública, detectar o ícone quando existir; fallback consistente em falha/ícone pequeno; alterações dos favoritos preservadas por conta entre sessões; excluir não afeta outros registros. A extensão deverá abrir novas abas rapidamente e lidar com falta de rede sem perder favoritos; sincronização simultânea deverá detectar conflitos. Nenhum componente será considerado pronto apenas por existir uma grade visual.

Fontes: [Chrome — Override pages](https://developer.chrome.com/docs/extensions/develop/ui/override-chrome-pages), [Chrome — Fetching favicons](https://developer.chrome.com/docs/extensions/how-to/ui/favicons).
