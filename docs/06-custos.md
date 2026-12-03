# Custos e operação sem mensalidades adicionais

Verificação pública em 03/12/2026. Preferência de Leo: manter o projeto sem custos além da hospedagem já contratada. Meta de projeto: **R$ 0/mês adicional**, condicionada à capacidade e aos recursos reais do plano. Nenhum serviço foi contratado, ativado ou migrado nesta verificação.

## 1. O que poderia acrescentar custo na proposta inicial

PostgreSQL gerenciado, processo de worker em outro provedor e serviço de backup independente eram recomendações técnicas sem fornecedor definido. Não estavam garantidos como itens incluídos na hospedagem. Bibliotecas da aplicação não exigem contratar esses serviços; a arquitetura pode ser adaptada.

A documentação atual da Hostinger informa que Web/Cloud usam MySQL/MariaDB e que PostgreSQL não é um banco nativo desses planos. Também informa que workers contínuos não são suportados no ambiente Node gerenciado e orienta usar cron. Portanto, para aproveitar hospedagem compartilhada/Cloud, a direção preferencial passa a ser **Next.js + MySQL/MariaDB + fila persistente consumida por cron**, se o plano real disponibilizar esses recursos e capacidade.

Isso exige revisar tipos, índices de busca, constraints de vigência, ORM/migrations, SQL de leasing e testes do modelo originalmente desenhado para PostgreSQL. Não tratar como mera troca de string de conexão. As entidades e contratos de domínio podem permanecer; as garantias de integridade precisam ser revalidadas no dialeto escolhido. Cron processa lotes limitados com lease e retomada, sem depender de servidor Node permanentemente executando loop.

Fontes: [bancos Hostinger](https://www.hostinger.com/support/which-databases-and-data-tools-are-supported-at-hostinger/), [banco utilizado](https://www.hostinger.com/support/1583226-which-database-management-system-is-used-at-hostinger/), [limites Node e workers](https://www.hostinger.com/support/hostinger-node-js-limits-for-web-and-cloud-plans/).

## 2. Integrações Google

- Calendar e Drive: manter Standard Tier, com quotas e throttling. A documentação afirma que esse tier não produz cobrança Google Cloud. Há mudanças anunciadas para 01/04/2027 envolvendo Scaled Tier; não aderir a tier pago para este projeto sem nova decisão de orçamento.
- Sheets API: a documentação informa uso sem custo adicional, sujeito a quotas.
- Google Drive continua sujeito ao armazenamento disponível na conta. Atalhos não exigem copiar arquivos. Backups, se enviados para Drive, consomem armazenamento e precisam de autorização própria; limitar retenção e tamanho.
- Não há necessidade funcional de contratar Google Workspace só para integrar uma conta pessoal. Políticas de conta, OAuth e escopos ainda precisam ser verificadas no projeto Google real.

Fontes: [Calendar](https://developers.google.com/workspace/calendar/api/guides/quotas), [Drive](https://developers.google.com/workspace/drive/api/guides/quotas), [Sheets](https://developers.google.com/workspace/sheets/api/limits).

## 3. Estratégia preferencial de custo zero adicional

| Item | Direção | Condição |
|---|---|---|
| Aplicação | Hospedagem atual | Node compatível, slot e recursos disponíveis; alternativa de backend só se necessário |
| Banco | MySQL/MariaDB já incluído | Base dedicada ao app, quota e acesso compatíveis |
| Sincronização | Fila no banco + cron | Confirmar execução, intervalo mínimo, limites e comandos permitidos |
| Endereço | Subdomínio de domínio existente | Controle de DNS, SSL e slot; sem novo registro de domínio |
| Login | Google por biblioteca mantida | Configuração OAuth correta; sem serviço de auth pago obrigatório |
| Notificações | Dentro do app inicialmente | Sem SMS, WhatsApp ou serviço pago de envio |
| Backup | Dump criptografado + cópia em armazenamento existente | Automatização, capacidade, separação de falha e restauração demonstradas |
| IA | Não é dependência do produto | APIs pagas de IA não fazem parte do escopo atual |

Backup apenas na mesma hospedagem não satisfaz cópia independente. Cópia no Mac é complementar e só automatiza quando ele está disponível; não prometer RPO/RTO antes de testar o destino e o agendamento reais.

## 4. Free tiers externos

Se houver incompatibilidade, serviços gratuitos externos podem ser avaliados antes de qualquer upgrade. Não são a primeira opção quando já existe hospedagem suficiente. Por exemplo, Supabase Free anuncia 500 MB de banco, pausa por inatividade e ausência de backup automático incluído. Logo, não substitui sem ajustes todos os requisitos operacionais da proposta inicial.

Fonte: [Supabase pricing](https://supabase.com/pricing). Preços, limites e políticas são temporais; revalidar antes de selecionar fornecedor.

## 5. Verificações pendentes antes da implementação de infraestrutura

1. Identificar o plano existente e seu consumo: slots de sites/apps, CPU, memória, disco, banco e backups.
2. Confirmar Node/Next, variáveis seguras, banco, conexões, cron e limites de execução no painel real.
3. Escolher destino existente de backup e testar restauração em ambiente isolado.
4. Fechar stack e revisar modelo relacional para o banco escolhido.
5. Estabelecer quotas e monitoramento que interrompam/adiem integração antes de exigir plano pago.

O painel autenticado confirmou recursos compatíveis no plano já contratado: Next.js/Node, MySQL, cron e backups. Detalhes da conta e consumo ficam na documentação operacional local. Nenhuma configuração existente foi alterada nessa consulta. Operação real, limites de cron e recuperação ainda precisam ser demonstrados.

## 6. Hostinger ou Vercel

Recomendação em 03/12/2026: Hostinger para a primeira publicação, aproveitando o plano e MySQL existentes e mantendo a meta de custo incremental zero. Aplicação e banco juntos evitam introduzir conectividade remota de banco ou outro fornecedor nesta fase. Deploy, cron e recuperação continuam sujeitos a teste real.

Vercel é alternativa tecnicamente viável, mas não representa economia automática frente ao plano já pago: seria necessário definir como acessar o banco e operar dentro das quotas da hospedagem e dos serviços adicionais. A documentação atual distingue Cron Jobs clássicos (Hobby: uma execução diária por job) de Schedules em beta (Hobby: intervalo mínimo de 15 minutos, janela de 15 minutos e limite de execuções por período). Não afirmar genericamente que toda execução agendada da Vercel gratuita só ocorre uma vez ao dia. O alvo inicial de sync de cinco minutos exigiria revisão da estratégia ou plano.

Fontes: [Cron Jobs](https://vercel.com/docs/schedules/cron-jobs/usage-and-pricing), [Schedules](https://vercel.com/docs/schedules/limits), [bancos e storage](https://vercel.com/docs/storage).
