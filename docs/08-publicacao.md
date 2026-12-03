# Primeira publicação — 03/12/2026

Ambiente de teste: [ethical-plum-toad-20.hostingersite.com](https://ethical-plum-toad-20.hostingersite.com/login). Domínio temporário gratuito, separado do domínio da agência. Nenhum domínio novo ou serviço adicional foi comprado.

## Código e deploy

- Repositório: [nsleo/Personal-OS](https://github.com/nsleo/Personal-OS), branch main, público.
- Código publicado: commit `b93b407c08231b7f1eea6cc207d14f4a468f17c5`.
- GitHub Actions aprovou lint, geração de tipos/typecheck, testes unitários, integração MariaDB e build desse commit.
- Deploy por arquivo ZIP gerado do commit. O acesso administrativo delegado do hPanel desabilita importação Git; publicação automática por push não foi configurada.
- Arquivo exclui `.env*`, dependências, saída de build, CI, testes e compose de desenvolvimento. Credenciais, anexo original e dados da conta de hospedagem ficam fora do repositório público.
- Ambiente Next.js / Node 24 na hospedagem já existente. O build remoto foi concluído e o servidor reiniciado.

## Compatibilidade do compilador

O primeiro build falhou porque o binário nativo SWC do Next.js exige GLIBC_2.29, ausente nesse servidor. O código usa `next.config.mjs` para evitar transpilar a configuração e `next build --webpack`, permitindo o fallback oficial para WebAssembly. O pacote oficial `@next/swc-wasm-nodejs` está fixado na mesma versão do Next.

O caminho WebAssembly foi testado localmente e o build completo passou na Hostinger. Não foi feito downgrade de framework nem contratado VPS para resolver a incompatibilidade. Os avisos de carga do binário nativo podem continuar aparecendo antes do fallback, sem significar falha de publicação.

Referência: [plataformas suportadas e fallback WebAssembly](https://nextjs.org/docs/app/api-reference/turbopack#supported-platforms).

## O que está disponível

Tela de entrada responsiva por HTTPS, conteúdo do produto e cinco valores. Raiz e páginas privadas redirecionam para login; API privada recusa acesso anônimo. A página foi inspecionada no navegador após a publicação. Os fluxos autenticados não estão liberados.

OAuth e banco remoto ainda não foram configurados. A ausência dessas variáveis mantém o login desabilitado e não expõe dados locais. Não houve cópia de banco pessoal para o servidor. As áreas, Home e preferências autenticadas existem no código, mas não são consideradas validadas remotamente.

## Próxima etapa

Provisionar banco exclusivo do Personal OS, aplicar migrations, configurar segredo de sessão e OAuth Google no ambiente seguro, depois validar o primeiro login da conta autorizada. Antes de uso com dados reais, demonstrar backup/restauração. Calendar, Drive e Sheets serão autorizações separadas e continuam em entregas futuras.
