import Link from "next/link";
import type { Metadata } from "next";
import { Brand } from "@/components/layout/brand";
export const metadata: Metadata = { title: "Seus dados no beta" };
export default function PrivacyPage() {
  return <div className="privacy-page"><header><Brand /><Link className="text-link" href="/login">Voltar ao acesso</Link></header><main id="main"><p className="eyebrow">Personal OS · Beta gratuito</p><h1>Seu espaço é individual.</h1><p className="privacy-intro">O Personal OS guarda seus registros para ajudar no planejamento, na execução e na revisão da sua rotina.</p>
    <section><h2>O que usamos para entrar</h2><p>O Google fornece seu nome, email verificado e identificador de conta. Usamos essas informações para criar sua conta e reconhecer você nos próximos acessos. Não pedimos a senha da sua conta Google.</p></section>
    <section><h2>O que fica no seu espaço</h2><p>Tarefas, hábitos, metas, projetos, áreas, revisões, contas, registros financeiros e preferências ficam associados à sua conta. O app não oferece compartilhamento desses registros com outros usuários. Os dados são armazenados na infraestrutura de hospedagem da Hostinger.</p></section>
    <section><h2>Agendas são opcionais</h2><p>Entrar com Google não conecta sua agenda. Se você conectar Google Calendar ou iCloud, consultamos os calendários selecionados para exibir seus eventos. Nesta versão, o app apenas lê os eventos; as alterações continuam na agenda de origem.</p><p>Tokens Google e a senha específica do iCloud ficam cifrados no servidor. Você pode desconectar pelo app e revogar as permissões no provedor. A senha específica da Apple pode permitir outros serviços iCloud; o conector do Personal OS utiliza somente a leitura de calendários.</p></section>
    <section><h2>Como funciona este beta</h2><p>O acesso é gratuito nesta fase e o produto continua recebendo melhorias. Não há publicidade ou ferramenta de rastreamento de marketing instalada. O app usa cookies de sessão para manter o acesso e proteger o login.</p><p>Os registros financeiros são inseridos manualmente; o app não tem conexão com contas bancárias. Exportação dos registros, exclusão da conta pelo próprio usuário e backups independentes automatizados ainda estão em desenvolvimento. Para dúvidas ou solicitações sobre os seus dados, entre em contato com a pessoa que disponibilizou o beta a você.</p></section>
    <Link className="button primary" href="/login">Continuar com Google</Link>
  </main></div>;
}
