import { ActionLink } from "@/components/ui/action-link";
export default function NotFoundPage() {
  return <main className="standalone-state"><h1>Esta página não foi encontrada.</h1><p>Volte ao início para continuar.</p><ActionLink indicator={false}  variant="primary" href="/">Ir para o início</ActionLink></main>;
}
