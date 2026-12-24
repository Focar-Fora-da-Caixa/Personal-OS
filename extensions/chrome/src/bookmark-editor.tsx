import { useEffect, useRef, useState } from "react";
import { Dialog } from "../../../src/components/ui/dialog";
import { Form, Field, Input, Select } from "../../../src/components/ui/form-controls";
import { ActionButton } from "../../../src/components/ui/action-button";
import { ActionGroup } from "../../../src/components/ui/action-group";
import { FormMessage } from "../../../src/components/ui/form-message";
import { safeBookmarkUrl } from "../../../src/features/browser-extension/contracts";
import { flattenBookmarks, type Bookmark } from "./bookmarks";
export type EditorState = { node?: Bookmark; folder: boolean; parentId: string };
export function BookmarkEditor({ state, tree, close }: { state: EditorState; tree: Bookmark[]; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null), [error, setError] = useState(""), [pending, setPending] = useState(false), [confirmDelete, setConfirmDelete] = useState(false);
  useEffect(() => { dialog.current?.showModal(); }, []);
  const folders = flattenBookmarks(tree).filter(node => !node.url && node.id !== "0" && !node.unmodifiable);
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setPending(true); setError("");
    const form = new FormData(event.currentTarget), title = String(form.get("title") ?? "").trim(), raw = String(form.get("url") ?? ""), url = state.folder ? undefined : safeBookmarkUrl(raw);
    if (!title || (!state.folder && !url)) { setError("Informe um nome e um endereço http ou https válido."); setPending(false); return; }
    try { if (state.node) await chrome.bookmarks.update(state.node.id, { title, ...(url ? { url } : {}) }); else await chrome.bookmarks.create({ parentId: String(form.get("parentId")), title, ...(url ? { url } : {}) }); close(); }
    catch { setError("Não foi possível salvar. Confira se a pasta ainda existe."); } finally { setPending(false); }
  }
  async function remove() {
    if (!state.node) return;
    setPending(true); setError("");
    try { if (state.folder) await chrome.bookmarks.removeTree(state.node.id); else await chrome.bookmarks.remove(state.node.id); close(); }
    catch { setError("Não foi possível remover este item."); } finally { setPending(false); }
  }
  return <Dialog ref={dialog} size="compact" aria-labelledby="bookmark-editor-title" onCancel={event => { if (pending) event.preventDefault(); else close(); }}><h2 id="bookmark-editor-title">{confirmDelete ? "Remover do Chrome?" : `${state.node ? "Editar" : "Novo"} ${state.folder ? "pasta" : "favorito"}`}</h2>{confirmDelete ? <><p>{state.folder ? "A pasta e todos os favoritos dentro dela serão removidos, inclusive nos dispositivos sincronizados pelo Chrome." : "Este favorito será removido do Chrome e dos dispositivos sincronizados."}</p><ActionGroup><ActionButton onClick={() => setConfirmDelete(false)} disabled={pending}>Voltar</ActionButton><ActionButton variant="danger" onClick={remove} disabled={pending}>Remover</ActionButton></ActionGroup></> : <Form onSubmit={save}><Field>Nome<Input name="title" defaultValue={state.node?.title ?? ""} required maxLength={200} autoFocus /></Field>{!state.folder && <Field>Endereço<Input type="url" name="url" defaultValue={state.node?.url ?? "https://"} required maxLength={2048} /></Field>}{!state.node && <Field>Pasta<Select name="parentId" defaultValue={state.parentId}>{folders.map(node => <option key={node.id} value={node.id}>{node.title || "Favoritos"}</option>)}</Select></Field>}<ActionGroup><ActionButton variant="primary" type="submit" disabled={pending}>Salvar</ActionButton><ActionButton onClick={close} disabled={pending}>Cancelar</ActionButton>{state.node && <ActionButton variant="danger" onClick={() => setConfirmDelete(true)} disabled={pending}>Remover</ActionButton>}</ActionGroup></Form>}{error && <FormMessage tone="error" role="alert">{error}</FormMessage>}</Dialog>;
}
