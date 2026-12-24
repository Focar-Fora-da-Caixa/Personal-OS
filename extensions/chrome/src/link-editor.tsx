import { useEffect, useRef, useState, type FormEvent } from "react";
import { Dialog } from "../../../src/components/ui/dialog";
import { Form, Field, Input, Select } from "../../../src/components/ui/form-controls";
import { ActionButton } from "../../../src/components/ui/action-button";
import { ActionGroup } from "../../../src/components/ui/action-group";
import { FormMessage } from "../../../src/components/ui/form-message";
import { safeBookmarkUrl } from "../../../src/features/browser-extension/contracts";
export type LinkEditorValues = { title: string; url?: string; folderId: string };
/** Form behavior is shared; each source owns persistence and deletion semantics. */
export function LinkEditor({ title, folder, initial, folders, removal, save, close, nameLimit = 120 }: {
  title: string; nameLimit?: number; folder: boolean; initial: LinkEditorValues; folders?: { id: string; name: string }[];
  removal?: { title: string; description: string; run: () => Promise<void> };
  save: (values: LinkEditorValues) => Promise<void>; close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null), [error, setError] = useState(""), [pending, setPending] = useState(false), [confirmDelete, setConfirmDelete] = useState(false);
  useEffect(() => { dialog.current?.showModal(); }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = new FormData(event.currentTarget), name = String(form.get("title") ?? "").trim(), raw = String(form.get("url") ?? ""), url = folder ? undefined : safeBookmarkUrl(raw);
    if (!name || (!folder && !url) || (url && url.length > 2048)) { setError("Informe um nome e um endereço http ou https válido."); return; }
    setPending(true); setError("");
    try { await save({ title: name, ...(url ? { url } : {}), folderId: String(form.get("folderId") ?? initial.folderId) }); close(); }
    catch (error) { setError(error instanceof Error ? error.message : "Não foi possível salvar. Tente novamente."); } finally { setPending(false); }
  }
  async function remove() { if (!removal) return; setPending(true); setError(""); try { await removal.run(); close(); } catch (error) { setError(error instanceof Error ? error.message : "Não foi possível remover."); } finally { setPending(false); } }
  return <Dialog ref={dialog} size="compact" aria-labelledby="link-editor-title" onCancel={event => { if (pending) event.preventDefault(); else close(); }}><h2 id="link-editor-title">{confirmDelete ? removal?.title : title}</h2>{confirmDelete ? <><p>{removal?.description}</p><ActionGroup><ActionButton onClick={() => setConfirmDelete(false)} disabled={pending}>Voltar</ActionButton><ActionButton variant="danger" onClick={remove} disabled={pending}>Remover</ActionButton></ActionGroup></> : <Form onSubmit={submit}><Field>Nome<Input name="title" defaultValue={initial.title} required maxLength={nameLimit} autoFocus /></Field>{!folder && <Field>Endereço<Input type="url" name="url" defaultValue={initial.url ?? "https://"} required maxLength={2048} /></Field>}{folders && <Field>Pasta<Select name="folderId" defaultValue={initial.folderId}>{folders.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}</Select></Field>}<ActionGroup><ActionButton variant="primary" type="submit" disabled={pending}>Salvar</ActionButton><ActionButton onClick={close} disabled={pending}>Cancelar</ActionButton>{removal && <ActionButton variant="danger" onClick={() => setConfirmDelete(true)} disabled={pending}>Remover</ActionButton>}</ActionGroup></Form>}{error && <FormMessage tone="error" role="alert">{error}</FormMessage>}</Dialog>;
}
