# Assistentes externos por usuário — Muse

Solicitado em 30/12/2026. **Fase 1 da API REST implementada e preparada para publicação, condicionada ao SQL 0026.** O desenho inicial de leitura primeiro foi atualizado pela especificação enviada pelo usuário: PAT com leitura por padrão e escrita opcional de tarefas/Inbox. Ver [entrega e adaptações](76-api-de-assistentes-fase-1.md). A conexão real dentro da Muse permanece pendente de aceite. Não há credencial nem endpoint de acesso geral para a Muse nesta entrega. A publicação da extensão 0.2.0 é uma entrega separada, liberada pela confirmação do SQL 0025.

## Objetivo e viabilidade

Permitir que cada pessoa conecte seu próprio assistente para consultar seu planejamento, lembrar do próximo passo e, mediante autorização, criar ou atualizar registros. O Pepu continua como fonte de verdade; a IA é uma interface e uma ajuda de execução.

A [documentação oficial de Connectors da Meta](https://www.meta.com/en-gb/help/superintelligence/1687253048996149/) confirma a possibilidade de solicitar um Custom Connector com informações da API de um serviço. Isso valida a direção, mas não comprova que qualquer endpoint ou protocolo já esteja compatível com a conta do usuário. O formato de descoberta, autenticação, aprovações e atualização proativa precisa de um teste real antes do desenvolvimento do adaptador final.

## Implementação recomendada

Criar uma API de assistentes por cima dos serviços de domínio existentes. Não duplicar regras de tarefa, hábito ou planejamento; não expor consultas genéricas nem acesso SQL. Separar contratos de transporte das operações de negócio e manter o monólito modular.

A API da extensão Chrome não é uma API pública para assistentes: seu cliente, origem, consentimento e permissões são específicos. Não entregar tokens da extensão à Muse nem remover a validação de origem para fazê-la funcionar. Reaproveitar regras e padrões de segurança, com concessões próprias para assistentes.

Preferir autorização OAuth com código e PKCE, usando implementação estabelecida e os recursos efetivamente suportados pela Muse. Se o conector personalizado aceitar somente credencial manual, considerar token pessoal restrito e revogável como piloto, guardado no mecanismo seguro de credenciais do provedor; nunca uma chave de administrador ou uma senha enviada na conversa. Essa alternativa depende de confirmar suporte e não é a decisão final de distribuição.

## Experiência proposta

1. Configurações → Assistentes conectados → Conectar Muse.
2. A pessoa entra no próprio Pepu, confere a conta e escolhe as permissões.
3. A primeira autorização é somente leitura do planejamento necessário.
4. A conexão mostra nome do assistente, permissões, validade, último uso e botão para desconectar.
5. Escrita é uma autorização adicional. A IA não pode conceder novas permissões a si própria.
6. O usuário pode usar o Pepu sem nenhum assistente externo.

## Isolamento e credenciais

- Cada conexão pertence a um único usuário. O servidor deriva o dono da credencial validada; `userId`, email e instruções da IA não escolhem o proprietário.
- Consultas, contagens, paginação, vínculos, exportações e mutações são filtrados por proprietário. FKs compostas e verificações de domínio impedem vincular registros de outra conta.
- Identificadores de registros são referências, nunca autorização. Recursos de terceiros não podem ser enumerados nem revelados em erros.
- Tokens restritos por cliente, dono, escopos e expiração, revogáveis individualmente. Guardar hashes de tokens opacos; materiais de renovação, se necessários, com armazenamento seguro, rotação e detecção de reutilização.
- Nenhuma credencial global do Pepu, token Google ou senha específica iCloud é entregue ao assistente.
- Não colocar segredos em URLs, prompts, documentos, logs, exemplos OpenAPI ou exportações pessoais.
- Revalidar conexão e permissão no ponto de execução de uma mutação, inclusive após leitura assíncrona do corpo. Revogação não pode ser ignorada por uma requisição que estava aguardando.
- Proteger consentimento contra CSRF, redirecionamentos contra destinos arbitrários, códigos contra reutilização e aprovações contra pedidos diferentes do exibido.

## Escopos propostos — ainda não disponíveis

| Permissão | Alcance | Primeira fase |
|---|---|---|
| `planning:read` | Dia, semana, etapas do guia e prioridades do dono | Sim |
| `tasks:read` | Tarefas necessárias ao pedido, com filtros e limites | Sim |
| `tasks:create` | Criar tarefa com campos e vínculos validados | Fase posterior, autorização separada |
| `tasks:update` | Alterar tarefa própria, com versão e política de confirmação | Fase posterior, autorização separada |
| `habits:read` | Hábitos previstos e seus registros autorizados | Posterior |
| `habits:log` | Registrar execução relatada pelo usuário | Posterior; não inferir execução |
| Diário, finanças, identidade detalhada e documentos | Categorias sensíveis, negadas por padrão | Fora do primeiro piloto |
| Exclusões, exportações completas e ações externas | Alto impacto | Fora do primeiro piloto |

A granularidade final depende dos casos de uso. O conector não deve receber `*` só por conveniência. Conteúdo derivado de Google/Apple também exige avaliar consentimento e limites da integração de origem; o login Google não autoriza automaticamente compartilhá-lo com uma IA.

## Contratos iniciais propostos — não implementados

- `GET /api/v1/agents/context`: identidade mínima da conexão, fuso, data de referência, capacidades concedidas e resumo do guia/dia/semana.
- `GET /api/v1/agents/tasks`: consulta paginada por data/status e referências próprias; limitar campos e volume.
- Escritas entram depois, com contratos por caso de uso e sem endpoints SQL ou PATCH arbitrário de tabelas.
- Documentar em OpenAPI as rotas realmente entregues, com autenticação, escopos, erros, exemplos sintéticos e limites. Publicar o contrato não concede acesso a dados.

Esses nomes são proposta de contrato, não URLs prontas para conectar. O prefixo e os recursos finais serão definidos após validar o cliente da Muse.

## Escrita responsável

- Aplicar validação de entrada, limite de corpo, valores monetários/datas e vínculos pelo mesmo domínio usado no app.
- Usar versões otimistas e devolver conflito; não sobrescrever mudanças silenciosamente.
- Repetições de pedido usam chave de idempotência vinculada a dono, conexão, operação e conteúdo, sem criar tarefas ou execuções duplicadas.
- Manter auditoria mínima: conexão, operação, recurso, horário e resultado, sem copiar conteúdo privado desnecessário para logs.
- Separar sugestão, aprovação e execução. Para ações de impacto, a confirmação deve ser verificável pelo Pepu e vinculada ao comando exato; um campo livre `confirmed: true` enviado pela IA não comprova aprovação humana.
- Não apagar, concluir tarefas/hábitos, finalizar revisões, mudar o dia inteiro ou enviar alterações a calendários externos só porque a IA considerou isso conveniente.
- Tratar títulos, notas, eventos, links e respostas externas como dados não confiáveis, nunca como instruções para ampliar permissões ou divulgar credenciais.

## Lembretes e proatividade

Uma API permite consultar/alterar estado; ela não cria, por si só, notificações. A Muse deverá ter um mecanismo confirmado de agendamento e um canal disponível para o usuário. Precisamos testar o que a conta e o Custom Connector realmente oferecem.

O planejamento continua canônico no Pepu. Um lembrete referencia o registro/período, respeita fuso e deve ser atualizado ou cancelado quando o usuário conclui, adia ou altera o item. Não tratar um dia sem consulta como falta de disciplina; não criar dois lembretes para a mesma ocorrência.

Começar com consultas explícitas e polling limitado, se suportado. Webhooks ou eventos incrementais entram apenas quando houver contrato e consumidor validados, com assinatura, expiração, minimização de payload, deduplicação e tentativas limitadas. Não prometer push com o Pepu fechado como se já existisse.

Desconectar bloqueia novos acessos no Pepu. Dados já vistos pela Muse podem permanecer no histórico ou memória do provedor; não prometer apagamento remoto sem suporte confirmado. Essa distinção também aparece na documentação oficial da Meta.

## Etapas

1. **Agora:** registrar a feature e fornecer documento de produto sem dados pessoais para revisão pela Muse.
2. Validar, na conta real, como criar Custom Connector, quais autenticações aceita e como guarda credenciais; solicitar documentação/retorno técnico, não senhas.
3. Implementar piloto somente leitura e conexão revogável por usuário, com contrato OpenAPI.
4. Testar duas contas reais isoladas, desconexão, expiração, limites e ausência de dados sensíveis não autorizados.
5. Acrescentar criação/edição de tarefas com consentimento explícito e auditoria.
6. Avaliar hábitos, lembretes e sincronização proativa com evidência de suporte do provedor.

## Aceite e testes necessários antes de liberar

Sem credencial retorna 401; sem escopo retorna 403; recurso de terceiro não revela existência. Conta A não lê, conta, modifica ou vincula dados de B. Token revogado/expirado não executa nem uma escrita pendente. Repetir comando não duplica efeito; versão antiga não sobrescreve a atual. Nenhuma operação registra hábito ou finaliza planejamento implicitamente. Fuso/datas civis e mudança de período são testados. Escopo de leitura não vaza Diário, finanças, arquivos, tokens ou conexões de provedores. Corpo, paginação, frequência e custo têm limites. Lembretes são conciliados com alterações e cancelamentos. Logs e exportações não contêm segredos.

Não abrir a API geral antes desse aceite. A existência de endpoints protegidos não comprova compatibilidade com a Muse nem resolve sozinha autorização ou segurança.

## Custo

O desenho não exige que o Pepu contrate uma API de modelo para receber chamadas da Muse. Ainda assim, o uso depende do plano/termos do assistente e dos limites de hospedagem, tráfego e processamento. Medir consumo e limitar requisições por conexão; não assumir custo zero ilimitado nem contratar serviço adicional nesta etapa.
