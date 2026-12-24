import { createRoot } from "react-dom/client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Clock3, Circle, Plus, FolderPlus, RefreshCw, Settings2, LogOut, Search } from "lucide-react";
import { ActionButton } from "../../../src/components/ui/action-button";
import { NativeActionLink } from "../../../src/components/ui/native-action-link";
import { ActionGroup } from "../../../src/components/ui/action-group";
import { Input } from "../../../src/components/ui/form-controls";
import { PageHeader } from "../../../src/components/ui/headings";
import { FormMessage } from "../../../src/components/ui/form-message";
import { Panel } from "../../../src/components/ui/panel";
import { pepuOrigin, pepuPath } from "../../../src/features/browser-extension/contracts";
import { getConnection, startConnection, disconnect, extensionFetch, type StoredConnection } from "./connection";
import { findBookmark, bookmarkTrail, searchBookmarks, type Bookmark } from "./bookmarks";
import { PepuShortcuts } from "./pepu-shortcuts";
import { BookmarkCard } from "./bookmark-card";
import { BookmarkEditor, type EditorState } from "./bookmark-editor";
import "../../../src/app/globals.css";
import "./newtab.css";
function NewTab() {
  const [connection, setConnection] = useState<StoredConnection>(), [ready, setReady] = useState(false), [stale, setStale] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const [tree, setTree] = useState<Bookmark[]>([]), [allowed, setAllowed] = useState(false), [folder, setFolder] = useState(""), [query, setQuery] = useState(""), [editor, setEditor] = useState<EditorState>(), [settings, setSettings] = useState(false);
  const [source, setSource] = useState<"pepu" | "chrome">("pepu");
  const refreshing = useRef(false);
  const refresh = useCallback(async (force = false) => {
    if (refreshing.current) return;
    refreshing.current = true;
    try {
      const current = await getConnection(); setConnection(current); setReady(true);
      if (!current) { setStale(false); return; }
      if (!navigator.onLine) { setStale(true); return; }
      if (!force && current.refreshedAt && Date.now() - current.refreshedAt < 30000) { setStale(Date.now() - current.refreshedAt > 120000); return; }
      const response = await extensionFetch("bootstrap", current.token);
      if (response.status === 401) { if ((await getConnection())?.token === current.token) { await chrome.storage.local.remove("connection"); setConnection(undefined); } return; }
      if (!response.ok) throw new Error();
      const data = await response.json();
      // A late response from a previous account must never replace the new account.
      const latest = await getConnection();
      if (latest?.token !== current.token) return;
      if (latest.shortcutsRevision !== current.shortcutsRevision && latest.data?.shortcuts) data.shortcuts = latest.data.shortcuts;
      const next = { ...latest, data, refreshedAt: Date.now() }; await chrome.storage.local.set({ connection: next }); setConnection(next); setStale(false);
    } catch { setStale(true); } finally { refreshing.current = false; }
  }, []);
  const loadBookmarks = useCallback(async () => {
    const permitted = await chrome.permissions.contains({ permissions: ["bookmarks"] }); setAllowed(permitted);
    if (!permitted) { setTree([]); return; }
    try { const nodes = await chrome.bookmarks.getTree(), saved = (await chrome.storage.local.get("bookmarkFolder")).bookmarkFolder as string | undefined; setTree(nodes); setFolder(previous => findBookmark(nodes, previous) ? previous : saved && findBookmark(nodes, saved) ? saved : nodes[0]?.children?.find(node => node.folderType === "bookmarks-bar")?.id ?? nodes[0]?.children?.[0]?.id ?? "0"); }
    catch { setError("Não foi possível ler os favoritos. Tente novamente."); }
  }, []);
  useEffect(() => {
    const initial = setTimeout(() => { void refresh(); void loadBookmarks(); void chrome.storage.local.get("shortcutSource").then(saved => { if (saved.shortcutSource === "chrome") setSource("chrome"); }); }, 0);
    const visible = () => { if (!document.hidden) { void refresh(); void loadBookmarks(); } };
    const storage = (changes: Record<string, chrome.storage.StorageChange>, area: string) => { if (area === "local" && changes.connection) { setConnection(changes.connection.newValue as StoredConnection | undefined); void refresh(); } };
    const bookmarks = () => { void loadBookmarks(); };
    const interval = setInterval(visible, 90000);
    window.addEventListener("focus", visible); window.addEventListener("offline", visible); window.addEventListener("online", visible); document.addEventListener("visibilitychange", visible); chrome.storage.onChanged.addListener(storage);
    chrome.permissions.onRemoved.addListener(bookmarks); chrome.permissions.onAdded.addListener(bookmarks);
    return () => { clearTimeout(initial); clearInterval(interval); window.removeEventListener("focus", visible); window.removeEventListener("offline", visible); window.removeEventListener("online", visible); document.removeEventListener("visibilitychange", visible); chrome.storage.onChanged.removeListener(storage); chrome.permissions.onRemoved.removeListener(bookmarks); chrome.permissions.onAdded.removeListener(bookmarks); };
  }, [refresh, loadBookmarks]);
  useEffect(() => {
    if (!allowed) return;
    const api = chrome.bookmarks, changed = () => { void loadBookmarks(); };
    const events = [api.onCreated, api.onChanged, api.onRemoved, api.onMoved, api.onChildrenReordered];
    for (const event of events) event.addListener(changed);
    return () => { for (const event of events) event.removeListener(changed); };
  }, [allowed, loadBookmarks]);
  useEffect(() => { if (folder) void chrome.storage.local.set({ bookmarkFolder: folder }); }, [folder]);
  useEffect(() => { document.documentElement.dataset.theme = connection?.data?.profile.theme ?? "system"; }, [connection?.data?.profile.theme]);
  function chooseSource(value: "pepu" | "chrome") { setSource(value); void chrome.storage.local.set({ shortcutSource: value }); }
  async function command(action: () => Promise<unknown>) { setBusy(true); setError(""); try { await action(); } catch { setError("Não foi possível concluir. Tente novamente."); } finally { setBusy(false); } }
  const nodes = query.trim() ? searchBookmarks(tree, query.trim()) : findBookmark(tree, folder)?.children ?? [], trail = bookmarkTrail(tree, folder).filter(node => node.id !== "0");
  const guide = connection?.data?.guide, profile = connection?.data?.profile;
  const hour = new Date().getHours(), greeting = hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite";
  return <main className="new-tab"><header className="new-tab-top"><NativeActionLink href={pepuOrigin} className="new-tab-brand" indicator={false} variant="subtle"><img src="icons/icon-192.png" width={30} height={30} alt="" />Pepu OS</NativeActionLink><ActionGroup>{connection && <span className="new-tab-account" title={profile?.email}>{profile?.name ?? "Conectado"}</span>}<ActionButton variant="subtle" aria-label="Configurações da nova aba" aria-expanded={settings} onClick={() => setSettings(!settings)}><Settings2 size={19} aria-hidden="true" /></ActionButton></ActionGroup></header>
    {settings && <Panel density="compact" className="new-tab-settings"><h2>Sua nova aba</h2>{profile && <p>{profile.email}</p>}<ActionGroup>{connection ? <><ActionButton disabled={busy} onClick={() => void command(async () => { await disconnect(); setConnection(undefined); setStale(false); })}><LogOut size={16} aria-hidden="true" />Desconectar</ActionButton><ActionButton disabled={busy} onClick={() => void command(startConnection)}>Trocar conta</ActionButton></> : <ActionButton variant="primary" disabled={busy} onClick={() => void command(startConnection)}>Conectar ao Pepu</ActionButton>}<NativeActionLink href={`${pepuOrigin}/settings/extension`}>Conexões no Pepu</NativeActionLink>{allowed && <NativeActionLink href="chrome://bookmarks/" indicator={false}>Gerenciador do Chrome</NativeActionLink>}</ActionGroup><p className="muted">Os favoritos ficam neste perfil do Chrome. O Chrome Sync, quando ativado, mantém suas pastas nos seus outros dispositivos.</p></Panel>}
    {!ready ? <p role="status" className="muted">Abrindo seu espaço…</p> : !connection ? <section className="new-tab-welcome"><h1>Seu dia começa aqui.</h1><p className="muted">Seus atalhos por perto. Seu próximo passo no Pepu.</p><ActionButton variant="primary" disabled={busy} onClick={() => void command(startConnection)}>Conectar minha conta Pepu</ActionButton></section> : <section className="new-tab-guidance" aria-label="Seu guia"><PageHeader><h1>{greeting}{profile ? `, ${profile.name}` : ""}.</h1><NativeActionLink href={guide?.next ? pepuPath(guide.next.href) : `${pepuOrigin}/guide`} variant="primary">{guide?.next?.title ?? "Abrir meu Pepu"}</NativeActionLink></PageHeader>{guide?.enabled && <nav className="new-tab-stages" aria-label="Etapas do guia">{guide.stages.map(stage => { const Icon = stage.state === "success" ? Check : stage.state === "warning" ? Clock3 : Circle; return <NativeActionLink key={stage.key} href={pepuPath(stage.href)} indicator={false} variant="subtle" data-tone={stage.state}><Icon size={17} aria-hidden="true" /><span>{stage.label}<small>{stage.detail}</small></span></NativeActionLink>; })}</nav>}{stale && <ActionGroup className="new-tab-stale"><span className="muted">Guia sem atualização{connection.refreshedAt ? ` · ${new Date(connection.refreshedAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}` : ""}</span><ActionButton variant="subtle" onClick={() => void refresh(true)}><RefreshCw size={14} aria-hidden="true" />Atualizar</ActionButton></ActionGroup>}</section>}
    <nav className="shortcut-sources" aria-label="Origem dos atalhos"><ActionButton variant={source === "pepu" ? "secondary" : "subtle"} aria-pressed={source === "pepu"} onClick={() => chooseSource("pepu")}>Meus atalhos</ActionButton><ActionButton variant={source === "chrome" ? "secondary" : "subtle"} aria-pressed={source === "chrome"} onClick={() => chooseSource("chrome")}>Do Chrome</ActionButton></nav>
    {source === "pepu" ? <PepuShortcuts key={profile?.id ?? "guest"} connection={connection} refresh={() => void refresh(true)} /> : <section className="new-tab-bookmarks" aria-label="Favoritos do Chrome"><div className="bookmark-toolbar">{allowed && <nav className="bookmark-trail" aria-label="Pastas de favoritos"><ActionButton variant="subtle" onClick={() => { setFolder("0"); setQuery(""); }}>Favoritos</ActionButton>{trail.map(node => <ActionButton variant="subtle" key={node.id} aria-current={node.id === folder ? "page" : undefined} onClick={() => { setFolder(node.id); setQuery(""); }}>{node.title}</ActionButton>)}</nav>}<div className="bookmark-search"><Search size={17} aria-hidden="true" /><Input type="search" aria-label="Buscar nos favoritos" placeholder="Buscar favoritos" value={query} onChange={event => setQuery(event.target.value)} disabled={!allowed} /></div></div>
    {!allowed ? <div className="bookmark-permission"><p>Seus sites e pastas, do jeito que você já organiza.</p><ActionButton onClick={() => void command(async () => { const granted = await chrome.permissions.request({ permissions: ["bookmarks"] }); if (granted) await loadBookmarks(); })} disabled={busy}>Mostrar favoritos do Chrome</ActionButton></div> : <><ul className="bookmark-grid">{nodes.map(node => <BookmarkCard key={node.id} node={node} openFolder={id => { setFolder(id); setQuery(""); }} edit={node => setEditor({ node, folder: !node.url, parentId: node.parentId! })} />)}</ul>{!nodes.length && <p className="muted bookmark-empty">{query ? "Nenhum favorito encontrado." : "Uma pasta pronta para seus sites."}</p>}{folder !== "0" && !findBookmark(tree, folder)?.unmodifiable && <ActionGroup className="bookmark-create"><ActionButton variant="subtle" onClick={() => setEditor({ folder: false, parentId: folder })}><Plus size={17} aria-hidden="true" />Favorito</ActionButton><ActionButton variant="subtle" onClick={() => setEditor({ folder: true, parentId: folder })}><FolderPlus size={17} aria-hidden="true" />Pasta</ActionButton></ActionGroup>}</>}
    </section>}{error && <FormMessage tone="error" role="alert">{error}</FormMessage>}{editor && <BookmarkEditor key={editor.node?.id ?? `new-${editor.folder}`} state={editor} tree={tree} close={() => { setEditor(undefined); void loadBookmarks(); }} />}
  </main>;
}
createRoot(document.getElementById("root")!).render(<NewTab />);
