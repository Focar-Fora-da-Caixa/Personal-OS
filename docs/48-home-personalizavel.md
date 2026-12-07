# Blocos da Home

> Atualização de 07/12/2026: o usuário confirmou a importação do SQL 0017–0019, liberando a publicação deste incremento. As referências a importação pendente abaixo registram a etapa de preparação. O aceite em conta real e dispositivos físicos ainda não foi confirmado.

Preparado localmente em 06/12/2026, ainda sem publicar. A migration 0019 acrescenta somente a coluna JSON nullable home_layout às preferências. O pacote pendente atualizado reúne 0017, 0018 e 0019 desde a versão 0016.

## Uso

O botão Personalizar na Home e o link Sua Home nas Configurações abrem /settings/home. A pessoa pode:

- mostrar ou ocultar cada bloco disponível (dez padrão e dois resumos opcionais);
- mudar sua ordem com setas acessíveis;
- escolher uma ou duas colunas no desktop;
- escolher largura Inteiro ou Metade em duas colunas;
- restaurar a configuração padrão e salvá-la.

No celular, os blocos ocupam uma coluna, na ordem escolhida. Ocultar não remove tarefas, hábitos, conexões, arquivos, metas, execuções ou XP. Ocultar tudo deixa a saudação e o acesso para escolher blocos; a navegação geral permanece disponível. Arquivos não ocupam um espaço vazio quando não há atalhos marcados para a Home.

As preferências de blocos são independentes dos favoritos do menu mobile. Contas anteriores usam o padrão até salvar uma personalização.

## Arquitetura e dados

O domínio versionado contém schemaVersion, columns e uma lista de id/visible/width. Uma allowlist impede widgets arbitrários, conteúdo HTML/CSS externo ou duplicados. A normalização trata NULL/dados inválidos com o padrão e acrescenta blocos ausentes sem perder as escolhas reconhecidas. O padrão é retornado como objeto independente, sem mutação de constantes compartilhadas.

A gravação usa a conta da sessão e a versão original de preferences. Atualiza somente home_layout e a versão; apelido, favoritos, tema e fuso são preservados. Edições concorrentes não sobrescrevem escolhas silenciosamente. O formulário preserva alterações em memória, avisa ao sair sem salvar e não usa armazenamento do navegador para rascunhos.

A Home usa uma grade plana: ordem visual, DOM e teclado acompanham a configuração. Larguras se adaptam ao conteúdo com container queries; em telas pequenas, sempre há uma coluna. Não há reordenação visual automática por preenchimento de buracos da grade.

A leitura condicional reaproveita tarefas entre os blocos Seu dia e Percurso das metas. Valores, áreas, hábitos, plano diário, arquivos e dias ativos só são consultados quando necessários. A agenda externa só monta seu componente quando o bloco está visível. Com todos ocultos, a leitura de conteúdo dos blocos não faz consultas.

A configuração acompanha a exportação existente das preferências. Não há novo serviço pago ou dependência externa.

## Publicação pendente

O pacote atual, para quem ainda está na 0016, é:

docs/local/releases/personal-os-pending-0017-0019-20261206.sql

Esse arquivo substitui o pacote anterior 0017+0018 para essa situação; não aplicar ambos nem repetir migrations individuais. Existe também o complemento individual 0019 para um banco que já recebeu 0018.

Selecionar primeiro u278354893_personal_os no phpMyAdmin, importar o pacote adequado e confirmar término sem erros antes da publicação. O pacote foi aplicado em banco temporário local desde a 0016, com tarefa, apelido, favoritos e preferências anteriores preservados; a guarda bloqueou a repetição. Backup automático permanece adiado por decisão do usuário.

## Alcance

Esta etapa configura visibilidade, ordem e largura dos blocos existentes. Não inclui widgets arbitrários, arrastar e soltar, altura por pixels, cores/ícones personalizados por bloco, múltiplos layouts nomeados, frase própria, relógio ou widgets arbitrários adicionais. Esses itens continuam na conferência do escopo.

Testes locais e revisão em viewport mobile não substituem aceite posterior no iPhone físico e em conta real.

## Validação local

Build/TypeScript e lint passaram, com 70 testes unitários e 28 de integração. Os fluxos de interface de Home personalizável, Constância/evolução, Drive na Home e personalização existente passaram. Foram conferidos ocultar tudo sem apagar tarefa, restauração, ordem, metades no desktop, coluna única em 390px, isolamento entre contas e preservação do rascunho em conflitos.

O editor composto usa submissão explícita para evitar que o reset nativo do formulário desmarque checkboxes após uma ação recusada, enquanto o estado em memória permanece marcado. O comportamento optativo foi acrescentado ao hook versionado; os demais formulários mantêm sua submissão atual. A revisão visual confirmou os checkboxes do sistema existente e ausência de overflow horizontal.

Incremento em 07/12/2026: a biblioteca recebeu Resumo financeiro e Foco da semana, ambos ocultos por padrão e compatíveis com layouts de dez blocos. Ver [Resumos da Home](49-resumos-financeiro-e-semanal.md). Não foi acrescentado SQL além da 0019.
