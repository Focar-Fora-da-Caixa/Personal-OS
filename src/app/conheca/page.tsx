import { ActionLink, NativeActionLink } from "@/components/ui/action-link";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDown, ArrowRight, ArrowUpRight, CalendarDays, Check, FileSpreadsheet, Square } from "lucide-react";
import { Brand } from "@/components/layout/brand";
import { PRODUCT_NAME } from "@/lib/product";
import styles from "./page.module.css";

const title = `${PRODUCT_NAME} — Seu dia, com direção`;
const description = "Organize tarefas, hábitos e projetos em uma rotina sua. Conecte suas metas ao que faz no dia a dia, com agendas e finanças no mesmo espaço.";
const url = "https://pepuos.com/conheca";
export const metadata: Metadata = {
  title: { absolute: title }, description,
  alternates: { canonical: url }, robots: { index: true, follow: true },
  openGraph: { title, description, url, siteName: PRODUCT_NAME, locale: "pt_BR", type: "website", images: [{ url: "https://pepuos.com/icons/icon-512.png", width: 512, height: 512, alt: PRODUCT_NAME }] },
  twitter: { card: "summary", title, description, images: ["https://pepuos.com/icons/icon-512.png"] },
};

function StartLink({ className = "" }: { className?: string }) {
  return <ActionLink variant="primary" size="large" indicator={false} className={`${styles.start} ${className}`} href="/login">Começar agora<ArrowUpRight size={19} aria-hidden="true" /></ActionLink>;
}

function RoutinePreview() {
  return <figure className={styles.preview} aria-labelledby="routine-caption">
    <div className={styles.previewHeader}><span>Meu dia</span><span className={styles.example}>Exemplo de rotina</span></div>
    <ol className={styles.moments}>
      <li><span className={`${styles.step} ${styles.stepDone}`} aria-hidden="true"><Check size={15} /></span><div className={styles.moment}><strong>Começar o dia</strong><span>Uma caminhada, um momento para você.</span></div><span className={styles.doneLabel}>Feito</span></li>
      <li className={styles.focus}><span className={styles.step} aria-hidden="true">02</span><div className={styles.moment}><strong>Foco no projeto</strong><span>Dar atenção ao que você está construindo.</span><div className={styles.sampleTasks}><span><Square size={15} aria-hidden="true" />Revisar a proposta</span><span><Square size={15} aria-hidden="true" />Preparar a próxima entrega</span></div></div></li>
      <li><span className={styles.step} aria-hidden="true">03</span><div className={styles.moment}><strong>Cuidar de mim</strong><span>Treino e hábitos que fazem parte da vida.</span></div></li>
      <li><span className={styles.step} aria-hidden="true">04</span><div className={styles.moment}><strong>Preparar amanhã</strong><span>Encerrar o dia e escolher o próximo passo.</span></div></li>
    </ol>
    <figcaption id="routine-caption">Seus momentos, na ordem que funciona para você.</figcaption>
  </figure>;
}

const benefits = [
  { number: "01", title: "Tenha uma direção.", body: "Ligue suas metas aos seus valores, a quem quer ser e aos hábitos que coloca em prática." },
  { number: "02", title: "Dê forma ao seu dia.", body: "Organize tarefas e hábitos em blocos. Reserve momentos para seus projetos e para você." },
  { number: "03", title: "Veja seu progresso.", body: "Acompanhe metas, registre sua constância e revise o que precisa de um ajuste." },
];

export default function IntroductionPage() {
  return <div className={styles.page}>
    <a className={styles.skip} href="#main">Pular para o conteúdo</a>
    <div className={styles.container}>
      <header className={styles.header}><Link href="/conheca" aria-label={`${PRODUCT_NAME}, apresentação`}><Brand /></Link><ActionLink indicator={false} className={styles.signIn} href="/login">Entrar<ArrowUpRight size={16} aria-hidden="true" /></ActionLink></header>
      <main id="main">
        <section className={styles.hero} aria-labelledby="presentation-title">
          <div className={styles.intro}><span className={styles.beta}>Planejamento pessoal · Beta gratuito</span><h1 id="presentation-title">Seu dia,<br /><span>com direção.</span></h1><p>Reúna tarefas, hábitos e projetos em uma rotina sua. E mantenha por perto o que você quer para a vida.</p><div className={styles.heroActions}><StartLink /><NativeActionLink indicator={false} variant="subtle" className={styles.explore} href="#como-funciona">Conheça o app<ArrowDown size={15} aria-hidden="true" /></NativeActionLink></div><div className={styles.path} aria-label="Objetivo, identidade e rotina"><span>Objetivo</span><ArrowRight size={15} aria-hidden="true" /><span>Identidade</span><ArrowRight size={15} aria-hidden="true" /><span>Rotina</span></div></div>
          <RoutinePreview />
        </section>
        <section className={styles.benefits} id="como-funciona" aria-label="Como o Pepu OS ajuda no seu dia">{benefits.map(benefit => <article key={benefit.number}><span className={styles.number} aria-hidden="true">{benefit.number}</span><h2>{benefit.title}</h2><p>{benefit.body}</p></article>)}</section>
        <section className={styles.connections} aria-labelledby="connections-title"><div className={styles.connectionIcons} aria-hidden="true"><CalendarDays size={23} /><FileSpreadsheet size={23} /></div><div><h2 id="connections-title">Sua agenda e suas finanças, por perto.</h2><p>Consulte suas agendas Google e iCloud e acompanhe suas finanças, inclusive com dados do Google Sheets. As conexões são opcionais.</p></div></section>
        <section className={styles.closing} aria-labelledby="start-title"><div><h2 id="start-title">Comece pelo seu próximo dia.</h2><p>O beta é gratuito. Entre com sua conta Google.</p></div><StartLink /></section>
      </main>
      <footer className={styles.footer}><span>{PRODUCT_NAME} · Seu espaço é individual.</span><ActionLink variant="subtle" href="/privacy">Privacidade</ActionLink></footer>
    </div>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", "@type": "WebApplication", name: PRODUCT_NAME, url, description, applicationCategory: "ProductivityApplication", operatingSystem: "Web", inLanguage: "pt-BR", isAccessibleForFree: true }) }} />
  </div>;
}
