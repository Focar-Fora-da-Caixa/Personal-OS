import { useState } from "react";
import { Plus, FolderPlus, Search, RefreshCw } from "lucide-react";
import { ActionButton } from "../../../src/components/ui/action-button";
import { ActionGroup } from "../../../src/components/ui/action-group";
import { Input } from "../../../src/components/ui/form-controls";
import { FormMessage } from "../../../src/components/ui/form-message";
import type { BrowserShortcut, BrowserShortcutFolder, ShortcutCollection } from "../../../src/features/browser-extension/contracts";
import { ShortcutTile } from "./shortcut-tile";
import { LinkEditor, type LinkEditorValues } from "./link-editor";
import { extensionFetch, getConnection, startConnection, type StoredConnection } from "./connection";
type Editor = { id: string; kind: "folder"; row?: BrowserShortcutFolder } | { id: string; kind: "link"; row?: BrowserShortcut };
export function PepuShortcuts({ connection, refresh }: { connection?: StoredConnection; refresh: () => void }) {
  const [folderId, setFolderId] = useState<string | null>(null), [query, setQuery] = useState(""), [editor, setEditor] = useState<Editor>(), [error, setError] = useState("");
  const allowed = connection?.data?.capabilities?.shortcuts, collection = connection?.data?.shortcuts;
  if (!connection) return <section className="bookmark-permission" aria-label="Meus atalhos"><p>Conecte sua conta para criar seus próprios botões.</p></section>;
  if (!allowed || !collection) return <section className="bookmark-permission" aria-label="Meus atalhos"><p>Conecte seus atalhos à conta Pepu.</p><ActionButton variant="primary" onClick={() => { void startConnection().catch(() => setError("Não foi possível abrir a conexão.")); }}>Conectar atalhos</ActionButton>{error && <FormMessage tone="error" role="alert">{error}</FormMessage>}</section>;
  const activeFolder = collection.folders.find(row => row.id === folderId), selectedId = activeFolder?.id ?? null;
  const text = query.trim().normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase();
  const matches = (value: string) => value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase().includes(text);
  const folders = collection.folders.filter(row => text ? matches(row.name) : selectedId === null), links = collection.links.filter(row => text ? matches(`${row.title} ${row.url}`) : row.folderId === selectedId);
  async function mutate(payload: unknown) {
    if (!navigator.onLine) throw new Error("Você está sem internet. Seus atalhos salvos continuam disponíveis.");
    const token = connection!.token;
    let response: Response;
    try { response = await extensionFetch("shortcuts", token, payload); } catch { throw new Error("Não foi possível conectar ao Pepu. Tente novamente."); }
    const result = await response.json().catch(() => null);
    if (!response.ok || !result) throw new Error(result?.message ?? "Não foi possível salvar. Reconecte ou atualize a lista.");
    const current = await getConnection();
    if (!current || current.token !== token || !current.data) throw new Error("A conta conectada mudou. Reabra a edição na conta certa.");
    await chrome.storage.local.set({ connection: { ...current, shortcutsRevision: crypto.randomUUID(), data: { ...current.data, shortcuts: result as ShortcutCollection } } });
  }
  async function save(values: LinkEditorValues) {
    if (!editor) return;
    await mutate(editor.kind === "folder" ? { operation: "save-folder", id: editor.id, expectedVersion: editor.row?.version ?? 0, name: values.title } : { operation: "save-link", id: editor.id, expectedVersion: editor.row?.version ?? 0, title: values.title, url: values.url, folderId: values.folderId || null });
  }
  return <section className="new-tab-bookmarks" aria-label="Meus atalhos"><div className="bookmark-toolbar">{activeFolder && <nav className="bookmark-trail" aria-label="Pastas do Pepu"><ActionButton variant="subtle" onClick={() => { setFolderId(null); setQuery(""); }}>Meus atalhos</ActionButton><strong aria-current="page">{activeFolder.name}</strong></nav>}<div className="bookmark-search"><Search size={17} aria-hidden="true" /><Input type="search" aria-label="Buscar nos atalhos" placeholder="Buscar atalhos" value={query} onChange={event => setQuery(event.target.value)} /></div></div>
    <ul className="bookmark-grid">{folders.map(row => <ShortcutTile key={row.id} title={row.name} openFolder={() => { setFolderId(row.id); setQuery(""); }} edit={() => setEditor({ kind: "folder", id: row.id, row })} />)}{links.map(row => <ShortcutTile key={`${row.id}:${row.url}`} title={row.title} url={row.url} edit={() => setEditor({ kind: "link", id: row.id, row })} />)}</ul>
    {!folders.length && !links.length && <p className="muted bookmark-empty">{text ? "Nenhum atalho encontrado." : "Seus sites, sem precisar favoritar no Chrome."}</p>}
    <ActionGroup className="bookmark-create"><ActionButton variant="primary" onClick={() => setEditor({ id: crypto.randomUUID(), kind: "link" })}><Plus size={17} aria-hidden="true" />Adicionar atalho</ActionButton><ActionButton onClick={() => setEditor({ id: crypto.randomUUID(), kind: "folder" })}><FolderPlus size={17} aria-hidden="true" />Nova pasta</ActionButton>{activeFolder && <ActionButton variant="subtle" onClick={() => setEditor({ id: activeFolder.id, kind: "folder", row: activeFolder })}>Editar pasta</ActionButton>}<ActionButton variant="subtle" aria-label="Atualizar atalhos" onClick={refresh}><RefreshCw size={16} aria-hidden="true" /></ActionButton></ActionGroup>
    {editor && <LinkEditor key={editor.id} title={`${editor.row ? "Editar" : editor.kind === "folder" ? "Nova" : "Novo"} ${editor.kind === "folder" ? "pasta do Pepu" : "atalho"}`} folder={editor.kind === "folder"} initial={{ title: editor.row ? (editor.kind === "folder" ? editor.row.name : editor.row.title) : "", url: editor.kind === "link" ? editor.row?.url : undefined, folderId: editor.kind === "link" && editor.row ? editor.row.folderId ?? "" : selectedId ?? "" }} folders={editor.kind === "link" ? [{ id: "", name: "Meus atalhos" }, ...collection.folders.map(row => ({ id: row.id, name: row.name }))] : undefined} save={save} close={() => setEditor(undefined)} removal={editor.row ? { title: "Remover do Pepu?", description: editor.kind === "folder" ? "A pasta será removida. Seus atalhos voltarão para a tela principal. Seus favoritos do Chrome não serão alterados." : "O atalho será removido da sua conta Pepu. Seus favoritos do Chrome não serão alterados.", run: async () => { await mutate({ operation: editor.kind === "folder" ? "remove-folder" : "remove-link", id: editor.id, expectedVersion: editor.row!.version }); } } : undefined} />}
  </section>;
}
