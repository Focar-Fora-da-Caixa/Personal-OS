"use client";
import { ActionButton } from "@/components/ui/action-button";


export default function ErrorPage({ reset }: { reset: () => void }) {
  return <main className="standalone-state"><h1>Não foi possível abrir este espaço.</h1><p>Tente novamente em instantes. Seus registros permanecem salvos.</p><ActionButton variant="primary" type="submit" onClick={reset}>Tentar novamente</ActionButton></main>;
}
