import { NativeInlineLink } from "@/components/ui/inline-link";
import { ActionLink } from "@/components/ui/action-link";
import { PageHeader } from "@/components/ui/headings";
import { PRODUCT_NAME } from "@/lib/product";
import { readTaskAgenda } from "@/features/calendar/task-repository";
import { ContextHelp } from "@/components/ui/context-help";
import Link from "next/link";
import type { Metadata } from "next";
import { CalendarTimeGrid } from "@/features/calendar/components/time-grid";
import { CalendarMonth } from "@/features/calendar/components/month";
import { AgendaDays } from "@/features/calendar/components/agenda";
import { dailyContext } from "@/features/daily/context";
import { civilDate, dayLabel, shiftDate } from "@/features/daily/domain";
import { connectionStatus, selectedCalendars } from "@/features/calendar/repository";
import { calendarWindow, calendarMonthWindow, calendarDayWindow } from "@/features/calendar/domain";
import { listCalendars, type CalendarSource } from "@/features/calendar/api";
import { connectedAgenda } from "@/features/calendar/combined";
import { googleRead } from "@/features/calendar/service";
import { ConnectionForm, CalendarSelectionForm, ICloudConnectionForm, ICloudDisconnectForm } from "@/features/calendar/components/forms";
import { icloudStatus, icloudSelections, icloudRead } from "@/features/calendar/icloud/repository";
import { icloudProvider } from "@/features/calendar/icloud/provider";
import { readConfig } from "@/lib/env";
import { DomainError } from "@/lib/domain-error";
export const metadata: Metadata = { title: "Agenda" };
export const dynamic = "force-dynamic";
const notices: Record<string, string> = { connected: "Google Calendar conectado. Escolha os calendários que deseja consultar.", "icloud-connected": "iCloud conectado. Escolha os calendários que deseja consultar.", denied: "A autorização foi cancelada. Você pode tentar novamente quando quiser.", failed: "Não foi possível concluir a autorização Google. Confira a configuração e tente conectar novamente.", selected: "Calendários selecionados.", "event-deleted": "Evento excluído do Google Calendar." };
const message = (error: unknown) => error instanceof DomainError ? error.message : "Não foi possível consultar a agenda. Tente novamente em instantes.";
export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ date?: string; manage?: string; notice?: string; provider?: string; view?: string }> }) {
  const { db, userId, today, timezone, weekStartsOn } = await dailyContext(), query = await searchParams;
  const [google, apple] = await Promise.all([connectionStatus(db, userId), icloudStatus(db, userId)]), { config } = readConfig();
  const provider = query.provider === "tasks" ? "tasks" : query.provider === "icloud" ? "icloud" : query.provider === "google" ? "google" : "all";
  const all = provider === "all", isTasks = provider === "tasks", isApple = provider === "icloud", name = all ? "Todas as agendas" : isTasks ? "Tarefas" : isApple ? "iCloud" : "Google Calendar", status = isApple ? apple : google;
  const manage = !all && !isTasks && query.manage === "1";
  const date = civilDate.safeParse(query.date).data ?? today;
  const view = query.view === "list" || query.view === "week" || query.view === "day" ? query.view : "month";
  const monthly = calendarMonthWindow(date, timezone, weekStartsOn);
  const window = view === "month" ? monthly : view === "day" ? calendarDayWindow(date, timezone) : calendarWindow(date, timezone, weekStartsOn);
  const externalConnected = all ? google.state !== "disconnected" || apple.state !== "disconnected" : !isTasks && status.state === "active";
  const connected = all || isTasks || status.state === "active", base = `/calendar?provider=${provider}&view=${view}`;
  const selected = all || isTasks ? [] : await (isApple ? icloudSelections(db, userId) : selectedCalendars(db, userId));
  let selection: { data: CalendarSource[]; generation: number; version: number } | undefined;
  let error = "";
  if (connected && config && manage) {
    try { selection = isApple ? await icloudRead(db, config.BETTER_AUTH_SECRET, userId, c => icloudProvider.calendars(c)) : await googleRead(db, config, userId, listCalendars); }
    catch (e) { error = message(e); }
  }
  const results = externalConnected && config && !manage ? await connectedAgenda(db, config, userId, window, all ? ["icloud", "google"] : [provider as "icloud" | "google"]) : [];
  if ((all || isTasks) && !manage) results.push(await readTaskAgenda(db, userId, window));
  const failed = results.filter(r => r.error);
  return <><PageHeader><div><p className="eyebrow">{name}</p><h1>Agenda</h1></div>{(all || provider === "google") && google.state === "active" && <ActionLink indicator={false} prefetch={false}  variant="primary" href={`/calendar/events/new?date=${date}`}>Novo evento Google</ActionLink>}</PageHeader>
    <nav className="calendar-providers" aria-label="Conta da agenda"><Link prefetch={false} href={`/calendar?view=${view}&date=${date}`} aria-current={all ? "page" : undefined}>Todas</Link><Link prefetch={false} href={`/calendar?provider=tasks&view=${view}&date=${date}`} aria-current={isTasks ? "page" : undefined}>Tarefas</Link><Link prefetch={false} href={`/calendar?provider=icloud&view=${view}&date=${date}`} aria-current={isApple ? "page" : undefined}>iCloud</Link><Link prefetch={false} href={`/calendar?provider=google&view=${view}&date=${date}`} aria-current={provider === "google" ? "page" : undefined}>Google Calendar</Link></nav>
    {query.notice && notices[query.notice] && <p className="calendar-notice" role="status">{notices[query.notice]}</p>}
    {all && !externalConnected && <section className="panel calendar-empty"><h2>Conectar agendas</h2><div className="day-links"><ActionLink indicator={false}  href="/calendar?provider=icloud">Conectar iCloud</ActionLink><ActionLink indicator={false}  href="/calendar?provider=google">Conectar Google</ActionLink></div></section>}
    {!connected ? <section className="panel calendar-empty"><div className="heading-with-help"><h2>{status.state === "needs_reauth" ? "Reconectar agenda" : "Conectar agenda"}</h2><ContextHelp label="Como funciona">{isApple ? "Conecte sua conta iCloud para consultar os eventos criados no iPhone, iPad ou Mac. Depois, escolha quais calendários aparecem aqui." : "Autorize a leitura dos calendários e eventos da mesma conta usada no login. Depois, você escolhe quais calendários aparecem aqui."}</ContextHelp></div>
      {isApple ? <ICloudConnectionForm version={apple.version} email={apple.email} reconnect={apple.state === "needs_reauth"} /> : <ConnectionForm />}
      <ContextHelp label="Como funciona">{isApple ? "O acesso ao iCloud é somente leitura e separado do login." : "A leitura é separada do login. Para criar ou editar eventos, você pode autorizar a edição depois de conectar."}</ContextHelp>
    </section> : <>
      <div className="calendar-toolbar">
        <nav className="day-links" aria-label="Navegar na agenda">{civilDate.safeParse(view === "month" ? monthly.previous : shiftDate(window.startsOn, view === "day" ? -1 : -7)).success && <ActionLink indicator={false} prefetch={false}  href={`${base}&date=${view === "month" ? monthly.previous : shiftDate(window.startsOn, view === "day" ? -1 : -7)}`}>Anterior</ActionLink>}<ActionLink indicator={false} prefetch={false}  href={base}>Hoje</ActionLink>{civilDate.safeParse(view === "month" ? monthly.next : shiftDate(window.startsOn, view === "day" ? 1 : 7)).success && <ActionLink indicator={false} prefetch={false}  href={`${base}&date=${view === "month" ? monthly.next : shiftDate(window.startsOn, view === "day" ? 1 : 7)}`}>Próximo</ActionLink>}</nav>
        <h2 className="calendar-period-title">{view === "month" ? monthly.label : view === "day" ? dayLabel(date) : `${dayLabel(window.startsOn)} a ${dayLabel(window.endsOn)}`}</h2>
        <nav className="filter-tabs calendar-view-switch" aria-label="Visualização da agenda"><Link prefetch={false} href={`/calendar?provider=${provider}&view=month&date=${date}`} aria-current={view === "month" ? "page" : undefined}>Mês</Link><Link prefetch={false} href={`/calendar?provider=${provider}&view=week&date=${date}`} aria-current={view === "week" ? "page" : undefined}>Semana</Link><Link prefetch={false} href={`/calendar?provider=${provider}&view=day&date=${date}`} aria-current={view === "day" ? "page" : undefined}>Dia</Link><Link prefetch={false} href={`/calendar?provider=${provider}&view=list&date=${date}`} aria-current={view === "list" ? "page" : undefined}>Lista</Link></nav>
        {!isTasks && <ActionLink prefetch={false}  href={all ? "#calendar-connections" : manage ? `${base}&date=${date}` : `${base}&date=${date}&manage=1`}>{all ? "Gerenciar conexões" : manage ? "Voltar à agenda" : "Escolher calendários"}</ActionLink>}
      </div>
      {error && <p role="alert" className="calendar-notice">{error}</p>}
      {selection && <section className="panel"><CalendarSelectionForm key={`${provider}:${selection.version}`} provider={isApple ? "icloud" : "google"} calendars={selection.data} selected={selected.map(c => c.calendarId)} version={selection.version} /></section>}
      {!manage && <>
        {!results.length ? <section className="panel calendar-empty"><div className="heading-with-help"><h2>Escolha seus calendários.</h2><ContextHelp label="Escolha seus calendários">A conexão está pronta. Selecione ao menos um calendário para ver os compromissos.</ContextHelp></div>{all ? <div className="day-links">{apple.state === "active" && <ActionLink indicator={false}  href="/calendar?provider=icloud&manage=1">Escolher iCloud</ActionLink>}{google.state === "active" && <ActionLink indicator={false}  href="/calendar?provider=google&manage=1">Escolher Google</ActionLink>}</div> : <ActionLink indicator={false} prefetch={false}  variant="primary" href={`${base}&manage=1`}>Escolher calendários</ActionLink>}</section> : <>
          {failed.length > 0 && <section role="alert" className="calendar-notice"><strong>Agenda incompleta</strong>{failed.map(r => <p key={r.source.calendarId}>{r.source.title}: {r.error}</p>)}</section>}
          {view === "month" ? <CalendarMonth key={`${provider}:${monthly.month}:${date}`} days={monthly.days} month={monthly.month} date={date} today={today} results={results} /> : view === "week" || view === "day" ? <CalendarTimeGrid key={`${provider}:${view}:${window.startsOn}`} days={window.days} today={today} timezone={timezone} provider={provider} results={results} /> : <AgendaDays days={window.days} today={today} results={results} />}
        </>}
      </>}
      {!isTasks && (all ? <section id="calendar-connections" className="panel calendar-disconnect"><h2>Conexões</h2><div className="day-links"><ActionLink indicator={false}  href="/calendar?provider=icloud">iCloud · {apple.state === "active" ? "Conectado" : apple.state === "needs_reauth" ? "Reconectar" : "Conectar"}</ActionLink><ActionLink indicator={false}  href="/calendar?provider=google">Google · {google.state === "active" ? "Conectado" : google.state === "needs_reauth" ? "Reconectar" : "Conectar"}</ActionLink></div></section> : <section className="panel calendar-disconnect"><h2>Conexão {name}</h2>
        {isApple ? <><ContextHelp label="Como funciona">Desconectar mantém seus eventos no iCloud. Para revogar a senha do app, acesse as <NativeInlineLink href="https://account.apple.com/" target="_blank" rel="noopener noreferrer">configurações da Conta Apple</NativeInlineLink>. Alterar sua senha principal pode exigir uma nova conexão.</ContextHelp>
          <details><summary>Reconectar ou trocar a conta iCloud</summary><ICloudConnectionForm version={apple.version} email={apple.email} reconnect /></details><ICloudDisconnectForm /></> : <>
          <ContextHelp label="Como funciona">Desconectar mantém seus eventos no Google. Para revogar a permissão, acesse as <NativeInlineLink href="https://myaccount.google.com/connections" target="_blank" rel="noopener noreferrer">conexões da sua Conta Google</NativeInlineLink>; isso pode afetar outras permissões do {PRODUCT_NAME}.</ContextHelp>{(error || failed.length > 0) && <ConnectionForm reconnect />}<ConnectionForm connected />
        </>}
      </section>)}
    </>}
  </>;
}
