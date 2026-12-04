import Link from "next/link";
import type { Metadata } from "next";
import { AgendaDays } from "@/features/calendar/components/agenda";
import { dailyContext } from "@/features/daily/context";
import { civilDate, dayLabel, shiftDate } from "@/features/daily/domain";
import { connectionStatus, selectedCalendars } from "@/features/calendar/repository";
import { calendarWindow } from "@/features/calendar/domain";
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
export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ date?: string; manage?: string; notice?: string; provider?: string }> }) {
  const { db, userId, today, timezone, weekStartsOn } = await dailyContext(), query = await searchParams;
  const [google, apple] = await Promise.all([connectionStatus(db, userId), icloudStatus(db, userId)]), { config } = readConfig();
  const provider = query.provider === "icloud" ? "icloud" : query.provider === "google" ? "google" : apple.state !== "disconnected" ? "icloud" : "google";
  const isApple = provider === "icloud", name = isApple ? "iCloud" : "Google Calendar", status = isApple ? apple : google;
  const window = calendarWindow(civilDate.safeParse(query.date).data ?? today, timezone, weekStartsOn);
  const connected = status.state === "active", base = `/calendar?provider=${provider}`;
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
  return <><div className="page-heading"><div><p className="eyebrow">{name} · somente leitura</p><h1>Sua agenda.</h1><p>Compromissos no fuso {timezone}. As alterações continuam {isApple ? "na sua agenda da Apple" : "no Google Calendar"}.</p></div></div>
    <nav className="calendar-providers" aria-label="Conta da agenda"><Link prefetch={false} href="/calendar?provider=icloud" aria-current={isApple ? "page" : undefined}>iCloud</Link><Link prefetch={false} href="/calendar?provider=google" aria-current={!isApple ? "page" : undefined}>Google Calendar</Link></nav>
    {query.notice && notices[query.notice] && <p className="calendar-notice" role="status">{notices[query.notice]}</p>}
    {!connected ? <section className="panel calendar-empty"><h2>{status.state === "needs_reauth" ? "Sua agenda precisa ser reconectada." : "Traga seus compromissos para cá."}</h2>
      <p className="panel-copy">{isApple ? "Conecte sua conta iCloud para consultar os eventos criados no iPhone, iPad ou Mac. Depois, escolha quais calendários aparecem aqui." : "Autorize a leitura dos calendários e eventos da mesma conta usada no login. Depois, você escolhe quais calendários aparecem aqui."}</p>
      {isApple ? <ICloudConnectionForm version={apple.version} email={apple.email} reconnect={apple.state === "needs_reauth"} /> : <ConnectionForm />}
      <p className="field-help">O app não cria, edita ou exclui eventos. O acesso à agenda é separado do login.</p>
    </section> : <>
      <nav className="day-navigation" aria-label="Selecionar semana da agenda"><div className="day-links"><Link prefetch={false} className="button quiet" href={`${base}&date=${shiftDate(window.startsOn, -7)}`}>Anterior</Link><Link prefetch={false} className="button primary" href={base}>Esta semana</Link><Link prefetch={false} className="button quiet" href={`${base}&date=${shiftDate(window.startsOn, 7)}`}>Próxima</Link></div><Link prefetch={false} className="text-link" href={query.manage === "1" ? base : `${base}&manage=1`}>{query.manage === "1" ? "Voltar à agenda" : "Escolher calendários"}</Link></nav>
      {error && <p role="alert" className="calendar-notice">{error}</p>}
      {selection && <section className="panel"><CalendarSelectionForm key={`${provider}:${selection.version}`} provider={provider} calendars={selection.data} selected={selected.map(c => c.calendarId)} version={selection.version} /></section>}
      {query.manage !== "1" && <><p className="calendar-period">{dayLabel(window.startsOn)} a {dayLabel(window.endsOn)} · Consulta ao abrir a página</p>
        {!selected.length ? <section className="panel calendar-empty"><h2>Escolha seus calendários.</h2><p className="panel-copy">A conexão está pronta. Selecione ao menos um calendário para ver os compromissos.</p><Link prefetch={false} className="button primary" href={`${base}&manage=1`}>Escolher calendários</Link></section> : <>
          {failed.length > 0 && <section role="alert" className="calendar-notice"><strong>Agenda incompleta</strong>{failed.map(r => <p key={r.source.calendarId}>{r.source.title}: {r.error}</p>)}</section>}
          <AgendaDays days={window.days} today={today} results={results} />
        </>}
      </>}
      <section className="panel calendar-disconnect"><h2>Conexão {name}</h2>
        {isApple ? <><p className="panel-copy">Desconectar remove a senha cifrada e a seleção deste app. Você também pode revogar a senha nas <a href="https://account.apple.com/" target="_blank" rel="noopener noreferrer">configurações da Conta Apple</a>. Alterar sua senha principal pode exigir uma nova conexão.</p>
          <details><summary>Reconectar ou trocar a conta iCloud</summary><ICloudConnectionForm version={apple.version} email={apple.email} reconnect /></details><ICloudDisconnectForm /></> : <>
          <p className="panel-copy">Desconectar remove os tokens e a seleção deste app. Para revogar a permissão também no Google, use as <a href="https://myaccount.google.com/connections" target="_blank" rel="noopener noreferrer">conexões da sua Conta Google</a>; isso pode afetar outras permissões do Personal OS.</p>{(error || failed.length > 0) && <ConnectionForm reconnect />}<ConnectionForm connected /><p className="field-help">Se a autorização Google estiver em modo de teste, poderá ser necessário reconectar após sete dias.</p>
        </>}
      </section>
    </>}
  </>;
}
