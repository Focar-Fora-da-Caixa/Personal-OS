import Link from "next/link";
export default function NotFoundPage() {
  return <main className="standalone-state"><h1>Esta página não foi encontrada.</h1><p>Volte ao início para continuar.</p><Link className="button primary" href="/">Ir para o início</Link></main>;
}
