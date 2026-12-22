import { Panel } from "@/components/ui/panel";
import { PRODUCT_NAME } from "@/lib/product";
import { Brand } from "./brand";

export function AppLoading({ fullScreen = false }: { fullScreen?: boolean }) {
  if (fullScreen) return <div className="app-loading-screen" role="status" aria-label={`Carregando ${PRODUCT_NAME}`}><Brand /><span className="loading-indicator" aria-hidden="true" /><span className="sr-only">Carregando…</span></div>;
  return <div className="route-loading" role="status" aria-label="Carregando página"><span className="sr-only">Carregando…</span><div className="skeleton skeleton-heading" aria-hidden="true" /><div className="loading-panels" aria-hidden="true">{[0, 1, 2].map(index => <Panel as="div" className="skeleton-panel" key={index}><div className="skeleton skeleton-line" /><div className="skeleton skeleton-line short" /><div className="skeleton skeleton-block" /></Panel>)}</div></div>;
}
