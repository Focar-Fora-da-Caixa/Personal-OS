# Lembretes do Pepu — Web Push

01/01/2027. A entrega utiliza o cron já ativo a cada 15 minutos e Web Push padronizado. Cada dispositivo exige consentimento e tem suas próprias categorias. O usuário pode escolher avisos do guia, tarefas com horário e hábitos pendentes no encerramento, enviar uma notificação de teste e remover dispositivos pela conta. Horários do guia continuam em Configurações → Meus momentos de planejamento.

## Comportamento

- O cron verifica o horário no fuso da conta. Os avisos do guia usam o horário configurado ou o término do adiamento. Etapas puladas, decididas ou concluídas são ignoradas. O período de envio é de 30 minutos após o momento previsto. A rotina normalmente executa a cada 15 minutos; não acumula avisos vencidos.
- Tarefas em aberto com horário são agrupadas por intervalos locais de 15 minutos. Hábitos pendentes podem ser lembrados no encerramento, quando esse momento estiver ativo. Se aviso de encerramento e hábitos coincidirem, somente o de encerramento é enviado ao dispositivo.
- Mensagens são genéricas e conduzem ao Pepu; não incluem títulos, notas, valores ou nomes de terceiros na tela bloqueada. Alertas de eventos externos continuam nos calendários de origem.
- Cada entrega é reservada por chave única por dispositivo antes de chamar o provedor. Retries concorrentes não duplicam mensagens. Em resultado ambíguo de rede a entrega não é repetida. Inscrições expiradas (404/410) são removidas. A tabela de deduplicação retém até oito dias de tentativas, com limpeza na execução seguinte do dispositivo.
- A API de assistentes mantém os sete endpoints existentes. `GET /today` agora entrega `guide.schedule` e `guide.stages[].remindAt`, além de estado, período, `actionable` e `deferred`. O assistente pode agendar consultas e usar essas informações com o fuso da pessoa. O Pepu não cria agendamentos na Muse automaticamente; ajustar o conector para atualizar seu contrato OpenAPI se necessário. O usuário pode escolher um canal de alerta para evitar avisos duplicados.

## Segurança e implantação

Web Push usa duas chaves VAPID próprias do Pepu. A chave pública é enviada ao navegador, a privada fica no servidor. Inscrições são cifradas no banco com contexto de conta/dispositivo; o hash único do endpoint impede vincular a mesma inscrição a contas diferentes. Endpoints aceitos ficam restritos aos serviços conhecidos dos navegadores; não há redirecionamento nem requisições a destinos arbitrários. As rotas exigem origem exata e sessão, com corpo limitado e vínculo de conta. Nenhum token/endpoint de inscrição entra no export de dados; somente metadados e categorias. Sair tenta revogar e cancelar a inscrição local.

1. Importar SQL 0029 no banco `u278354893_personal_os`; confirmação necessária antes de publicar. O arquivo contém o banco explícito e a proteção de journal.
2. Adicionar `PEPU_PUSH_PUBLIC_KEY` e `PEPU_PUSH_PRIVATE_KEY` no ambiente existente da Hostinger. O arquivo local privado de configuração guarda ambas; não versionar, não substituir as outras variáveis. Manter as chaves estáveis para dispositivos cadastrados.
3. Publicar a versão e abrir Configurações → Lembretes. No iPhone/iPad, abrir o Pepu instalado na tela inicial. A autorização deve ocorrer após o toque do usuário em Ativar lembretes. Clique em Enviar teste para validar o recebimento no dispositivo real.
4. O cron não muda; o job passa a verificar contas que tenham dispositivos de lembretes, mesmo sem integrações ativas. Confirmar uma execução posterior e conferir o recebimento de um lembrete previsto.

Fonte de compatibilidade iOS: [WebKit — Web Push para apps da tela inicial](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/). O Web Push não exige inscrição paga no programa Apple Developer. O transporte usa `web-push` com VAPID e prazo de entrega limitado.

## Validação

Teste local da migration incremental preserva usuário e tarefa existentes e bloqueia repetição. Testes de domínio verificam destino permitido, horários, adiamento e deduplicação; testes de integração exercitam inscrição cifrada, isolamento e concorrência com envio simulado. E2E usa sessão sintética, inscrição fictícia, service worker real, ativação e remoção, sem enviar notificação a um serviço externo. A entrega a um dispositivo físico ainda precisa de aceite após configuração das chaves.
