# Evolução para distribuição e venda

Decisão de produto registrada em 04/12/2026: Personal OS deverá poder ser distribuído/vendido no futuro. O piloto começou privado. A prioridade seguinte passou a ser um beta gratuito aberto a contas Google verificadas, descrito em [beta gratuito](24-beta-gratuito.md). A presença de `user_id` e testes de isolamento é uma base, não um aceite para abrir cadastros.

## Caminho recomendado

Recomendação inicial: serviço hospedado com conta individual e beta por convite, seguido de assinatura quando uso e operação estiverem validados. A modalidade comercial, planos e preços ainda precisam ser decididos. Instalação por cliente exigiria outro modelo de atualização, suporte e gestão de segredos; não será presumida nesta fase.

O produto mantém contas e dados pessoais separados. Cada usuário autoriza suas próprias agendas e arquivos; a credencial de um usuário nunca é credencial da plataforma inteira. Os conectores retornam o mesmo formato de calendário/evento para a interface e usam a sessão como fonte da identidade.

## Etapas e critérios

1. **Piloto privado:** concluir os módulos essenciais, validar uso real com o fundador e medir lentidão, erros, armazenamento e chamadas externas. Nenhuma mensalidade nova foi contratada para o conector iCloud.
2. **Beta por convite:** substituir a autorização fixa por admissão explícita, criar onboarding idempotente por usuário, testar cadastro/logout/expiração e auditar todo acesso por ID, busca, relações, exportações e integrações com pelo menos duas contas. Testes atuais do conector não provam isolamento completo do produto.
3. **Operação para clientes:** preparar backup automatizado e restauração testada, recuperação de acesso, exclusão/exportação dos dados, gestão/rotação de segredos, limitação de abuso, monitoramento sem conteúdo privado e processo de suporte. Definir avisos de privacidade, termos e retenção compatíveis com o uso comercial.
4. **Venda:** definir planos e limites por usuário, cobrança em modo de teste, webhooks idempotentes, cancelamento e regras de acesso. Validar custos por cliente e margem antes de contratar infraestrutura ou publicar preços.
5. **Abertura pública:** só após os critérios anteriores e as configurações de consentimento dos provedores adequadas à distribuição. A configuração Google de teste e a conta exclusiva do piloto não bastam para público geral.

## Decisões de arquitetura agora

- Manter o monólito modular; não introduzir microserviços ou outra hospedagem antecipadamente.
- Dados pertencem ao usuário autenticado; não usar um proprietário global como identidade dos repositórios de domínio.
- Admissão no produto e autorização de agenda são decisões distintas. Entrar com Google não concede automaticamente acesso à agenda Google ou iCloud.
- Segredos somente no servidor; metadados públicos selecionados explicitamente. Configuração comercial futura deve prever recuperação e rotação da chave de integração sem misturá-la indefinidamente à chave de sessão.
- Custo zero adicional continua como meta do piloto na hospedagem existente. Distribuição comercial terá orçamento baseado em uso e capacidade; não há promessa de custo operacional zero em qualquer escala.

## Próxima decisão comercial

Antes do beta externo, escolher o modelo de distribuição, o primeiro público, o que entra no plano inicial e quantas pessoas participarão. A decisão posterior priorizou o acesso gratuito sem convite. Manter a cobrança desativada e avançar nos critérios operacionais enquanto o beta recebe os primeiros usuários.
