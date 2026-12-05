import { ContextHelp } from "@/components/ui/context-help";
import Link from "next/link";
import type { Metadata } from "next";
import { CalendarMonth } from "@/features/calendar/components/month";
import { AgendaDays } from "@/features/calendar/components/agenda";
import { dailyContext } from "@/features/daily/context";
import { civilDate, dayLabel, shiftDate } from "@/features/daily/domain";
import { connectionStatus, selectedCalendars } from "@/features/calendar/repository";
import { calendarWindow, calendarMonthWindow } from "@/features/calendar/domain";
import { listCalendars, listEvents, type CalendarSource } from "@/features/calendar/api";
import { googleRead } from "@/features/calendar/service";
import { ConnectionForm, CalendarSelectionForm, ICloudConnectionForm, ICloudDisconnectForm } from "@/features/calendar/components/forms";
import { icloudStatus, icloudSelections, icloudRead } from "@/features/calendar/icloud/repository";
import { icloudProvider } from "@/features/calendar/icloud/provider";
import { readConfig } from "@/lib/env";
import { DomainError } from "@/lib/domain-error";
export const metadata: Metadata = { title: "Agenda" };
export const dynamic = "force-dynamic";
const notices: Record<string, string> = { connected: "Google Calendar conectado. Escolha os calendários que deseja consultar.", "icloud-connected": "iCloud conectado. Escolha os calendários que deseja consultar.", denied: "A autorização foi cancelada. Você pode tentar novamente quando quiser.", failed: "Não foi possível concluir a autorização Google. Confira a configuração e tente conectar novamente.", selected: "Calendários selecionados." };
const message = (error: unknown) => error instanceof DomainError ? error.message : "Não foi possível consultar a agenda. Tente novamente em instantes.";
export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ date?: string; manage?: string; notice?: string; provider?: string; view?: string }> }) {
  const { db, userId, today, timezone, weekStartsOn } = await dailyContext(), query = await searchParams;
  const [google, apple] = await Promise.all([connectionStatus(db, userId), icloudStatus(db, userId)]), { config } = readConfig();
  const provider = query.provider === "icloud" ? "icloud" : query.provider === "google" ? "google" : apple.state !== "disconnected" ? "icloud" : "google";
  const isApple = provider === "icloud", name = isApple ? "iCloud" : "Google Calendar", status = isApple ? apple : google;
  const date = civilDate.safeParse(query.date).data ?? today;
  const view = query.view === "list" ? "list" : "month";
  const monthly = calendarMonthWindow(date, timezone, weekStartsOn);
  const window = view === "month" ? monthly : calendarWindow(date, timezone, weekStartsOn);
  const connected = status.state === "active", base = `/calendar?provider=${provider}&view=${view}`;
  const selected = await (isApple ? icloudSelections(db, userId) : selectedCalendars(db, userId));
  let selection: { data: CalendarSource[]; generation: number; version: number } | undefined;
  let error = "";
  if (connected && config && query.manage === "1") {
    try { selection = isApple ? await icloudRead(db, config.BETTER_AUTH_SECRET, userId, c => icloudProvider.calendars(c)) : await googleRead(db, config, userId, listCalendars); }
    catch (e) { error = message(e); }
  }
  const results = connected && config && query.manage !== "1" ? await Promise.all(selected.map(async source => {
    try {
      const read = isApple ? await icloudRead(db, config.BETTER_AUTH_SECRET, userId, c => icloudProvider.events(c, source.calendarId, window)) : await googleRead(db, config, userId, token => listEvents(token, source.calendarId, window));
      return { source, events: read.data, error: "" };
    } catch (e) { return { source, events: [], error: message(e) }; }
  })) : [];
  const failed = results.filter(r => r.error);
  return <><div className="page-heading"><div><p className="eyebrow">{name} · somente leitura</p><h1>Agenda</h1></div></div>
    <nav className="calendar-providers" aria-label="Conta da agenda"><Link prefetch={false} href={`/calendar?provider=icloud&view=${view}&date=${date}`} aria-current={isApple ? "page" : undefined}>iCloud</Link><Link prefetch={false} href={`/calendar?provider=google&view=${view}&date=${date}`} aria-current={!isApple ? "page" : undefined}>Google Calendar</Link></nav>
    {query.notice && notices[query.notice] && <p className="calendar-notice" role="status">{notices[query.notice]}</p>}
    {!connected ? <section className="panel calendar-empty"><div className="heading-with-help"><h2>{status.state === "needs_reauth" ? "Reconectar agenda" : "Conectar agenda"}</h2><ContextHelp label="Como funciona">{isApple ? "Conecte sua conta iCloud para consultar os eventos criados no iPhone, iPad ou Mac. Depois, escolha quais calendários aparecem aqui." : "Autorize a leitura dos calendários e eventos da mesma conta usada no login. Depois, você escolhe quais calendários aparecem aqui."}</ContextHelp></div>
      {isApple ? <ICloudConnectionForm version={apple.version} email={apple.email} reconnect={apple.state === "needs_reauth"} /> : <ConnectionForm />}
      <ContextHelp label="Como funciona">O app não cria, edita ou exclui eventos. O acesso à agenda é separado do login.</ContextHelp>
    </section> : <>
      <div className="calendar-toolbar">
        <nav className="day-links" aria-label="Navegar na agenda">{civilDate.safeParse(view === "month" ? monthly.previous : shiftDate(window.startsOn, -7)).success && <Link prefetch={false} className="button quiet" href={`${base}&date=${view === "month" ? monthly.previous : shiftDate(window.startsOn, -7)}`}>Anterior</Link>}<Link prefetch={false} className="button quiet" href={base}>Hoje</Link>{civilDate.safeParse(view === "month" ? monthly.next : shiftDate(window.startsOn, 7)).success && <Link prefetch={false} className="button quiet" href={`${base}&date=${view === "month" ? monthly.next : shiftDate(window.startsOn, 7)}`}>Próximo</Link>}</nav>
        <h2 className="calendar-period-title">{view === "month" ? monthly.label : `${dayLabel(window.startsOn)} a ${dayLabel(window.endsOn)}`}</h2>
        <nav className="filter-tabs calendar-view-switch" aria-label="Visualização da agenda"><Link prefetch={false} href={`/calendar?provider=${provider}&view=month&date=${date}`} aria-current={view === "month" ? "page" : undefined}>Mês</Link><Link prefetch={false} href={`/calendar?provider=${provider}&view=list&date=${date}`} aria-current={view === "list" ? "page" : undefined}>Lista</Link></nav>
        <Link prefetch={false} className="text-link" href={query.manage === "1" ? `${base}&date=${date}` : `${base}&date=${date}&manage=1`}>{query.manage === "1" ? "Voltar à agenda" : "Escolher calendários"}</Link>
      </div>
      {error && <p role="alert" className="calendar-notice">{error}</p>}
      {selection && <section className="panel"><CalendarSelectionForm key={`${provider}:${selection.version}`} provider={provider} calendars={selection.data} selected={selected.map(c => c.calendarId)} version={selection.version} /></section>}
      {query.manage !== "1" && <>
        {!selected.length ? <section className="panel calendar-empty"><div className="heading-with-help"><h2>Escolha seus calendários.</h2><ContextHelp label="Escolha seus calendários">A conexão está pronta. Selecione ao menos um calendário para ver os compromissos.</ContextHelp></div><Link prefetch={false} className="button primary" href={`${base}&manage=1`}>Escolher calendários</Link></section> : <>
          {failed.length > 0 && <section role="alert" className="calendar-notice"><strong>Agenda incompleta</strong>{failed.map(r => <p key={r.source.calendarId}>{r.source.title}: {r.error}</p>)}</section>}
          {view === "month" ? <CalendarMonth key={`${provider}:${monthly.month}:${date}`} days={monthly.days} month={monthly.month} date={date} today={today} results={results} /> : <AgendaDays days={window.days} today={today} results={results} />}
        </>}
      </>}
      <section className="panel calendar-disconnect"><h2>Conexão {name}</h2>
        {isApple ? <><ContextHelp label="Como funciona">Desconectar mantém seus eventos no iCloud. Para revogar a senha do app, acesse as <a href="https://account.apple.com/" target="_blank" rel="noopener noreferrer">configurações da Conta Apple</a>. Alterar sua senha principal pode exigir uma nova conexão.</ContextHelp>
          <details><summary>Reconectar ou trocar a conta iCloud</summary><ICloudConnectionForm version={apple.version} email={apple.email} reconnect /></details><ICloudDisconnectForm /></> : <>
          <ContextHelp label="Como funciona">Desconectar mantém seus eventos no Google. Para revogar a permissão, acesse as <a href="https://myaccount.google.com/connections" target="_blank" rel="noopener noreferrer">conexões da sua Conta Google</a>; isso pode afetar outras permissões do Personal OS.</ContextHelp>{(error || failed.length > 0) && <ConnectionForm reconnect />}<ConnectionForm connected />
        </>}
      </section>
    </>}
  </>;
}
