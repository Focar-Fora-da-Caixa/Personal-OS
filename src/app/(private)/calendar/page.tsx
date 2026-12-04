import { AgendaDays } from "@/features/calendar/components/agenda";
import Link from "next/link";
import type { Metadata } from "next";
import { dailyContext } from "@/features/daily/context";
import { civilDate, dayLabel, shiftDate } from "@/features/daily/domain";
import { connectionStatus, selectedCalendars } from "@/features/calendar/repository";
import { calendarWindow } from "@/features/calendar/domain";
import { listCalendars, listEvents } from "@/features/calendar/api";
import { googleRead } from "@/features/calendar/service";
import { ConnectionForm, CalendarSelectionForm } from "@/features/calendar/components/forms";
import { readConfig } from "@/lib/env";
import { DomainError } from "@/lib/domain-error";
export const metadata: Metadata = { title: "Agenda Google" };
export const dynamic = "force-dynamic";
const notices: Record<string, string> = { connected: "Google Calendar conectado. Escolha os calendários que deseja consultar.", denied: "A autorização foi cancelada. Você pode tentar novamente quando quiser.", failed: "Não foi possível concluir a autorização. Confira a configuração Google e tente conectar novamente.", selected: "Calendários selecionados." };
const message = (error: unknown) => error instanceof DomainError ? error.message : "Não foi possível consultar a agenda. Tente novamente em instantes.";
export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ date?: string; manage?: string; notice?: string }> }) {
  const { db, userId, today, timezone, weekStartsOn } = await dailyContext(), query = await searchParams;
  const status = await connectionStatus(db, userId), { config } = readConfig();
  const window = calendarWindow(civilDate.safeParse(query.date).data ?? today, timezone, weekStartsOn);
  const connected = status.state === "active";
  const selected = await selectedCalendars(db, userId);
  let selection: { data: Awaited<ReturnType<typeof listCalendars>>; generation: number; version: number } | undefined;
  let error = "";
  if (connected && config && query.manage === "1") {
    try { selection = await googleRead(db, config, userId, listCalendars); } catch (e) { error = message(e); }
  }
  const results = connected && config && query.manage !== "1" ? await Promise.all(selected.map(async source => {
    try { return { source, events: (await googleRead(db, config, userId, token => listEvents(token, source.calendarId, window))).data, error: "" }; }
    catch (e) { return { source, events: [], error: message(e) }; }
  })) : [];
  const failed = results.filter(r => r.error);
  return <><div className="page-heading"><div><p className="eyebrow">Google Calendar · somente leitura</p><h1>Sua agenda.</h1><p>Compromissos no fuso {timezone}. As alterações continuam no Google Calendar.</p></div></div>
    {query.notice && notices[query.notice] && <p className="calendar-notice" role="status">{notices[query.notice]}</p>}
    {!connected ? <section className="panel calendar-empty"><h2>{status.state === "needs_reauth" ? "Sua agenda precisa ser reconectada." : "Traga seus compromissos para cá."}</h2><p className="panel-copy">Autorize a leitura dos calendários e eventos da mesma conta usada no login. Depois, você escolhe quais calendários aparecem aqui.</p><ConnectionForm /><p className="field-help">O app não cria, edita ou exclui eventos. O acesso à agenda é separado do login.</p></section> : <>
      <nav className="day-navigation" aria-label="Selecionar semana da agenda"><div className="day-links"><Link prefetch={false} className="button quiet" href={`/calendar?date=${shiftDate(window.startsOn, -7)}`}>Anterior</Link><Link prefetch={false} className="button primary" href="/calendar">Esta semana</Link><Link prefetch={false} className="button quiet" href={`/calendar?date=${shiftDate(window.startsOn, 7)}`}>Próxima</Link></div><Link prefetch={false} className="text-link" href={query.manage === "1" ? "/calendar" : "/calendar?manage=1"}>{query.manage === "1" ? "Voltar à agenda" : "Escolher calendários"}</Link></nav>
      {error && <p role="alert" className="calendar-notice">{error}</p>}
      {selection && <section className="panel"><CalendarSelectionForm key={selection.version} calendars={selection.data} selected={selected.map(c => c.calendarId)} version={selection.version} /></section>}
      {query.manage !== "1" && <><p className="calendar-period">{dayLabel(window.startsOn)} a {dayLabel(window.endsOn)} · Consulta ao abrir a página</p>
        {!selected.length ? <section className="panel calendar-empty"><h2>Escolha seus calendários.</h2><p className="panel-copy">A conexão está pronta. Selecione ao menos um calendário para ver os compromissos.</p><Link prefetch={false} className="button primary" href="/calendar?manage=1">Escolher calendários</Link></section> : <>
          {failed.length > 0 && <section role="alert" className="calendar-notice"><strong>Agenda incompleta</strong>{failed.map(r => <p key={r.source.calendarId}>{r.source.title}: {r.error}</p>)}</section>}
          <AgendaDays days={window.days} today={today} results={results} />
        </>}
      </>}
      <section className="panel calendar-disconnect"><h2>Conexão da agenda</h2><p className="panel-copy">Desconectar remove os tokens e a seleção deste app. Para revogar a permissão também no Google, use as <a href="https://myaccount.google.com/connections" target="_blank" rel="noopener noreferrer">conexões da sua Conta Google</a>; isso pode afetar outras permissões do Personal OS.</p>{(error || failed.length > 0) && <ConnectionForm reconnect />}<ConnectionForm connected /><p className="field-help">Se a autorização Google estiver em modo de teste, poderá ser necessário reconectar após sete dias.</p></section>
    </>}
  </>;
}
