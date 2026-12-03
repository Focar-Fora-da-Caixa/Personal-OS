"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return <main className="standalone-state"><h1>Não foi possível abrir este espaço.</h1><p>Tente novamente em instantes. Seus registros permanecem salvos.</p><button className="button primary" onClick={reset}>Tentar novamente</button></main>;
}
