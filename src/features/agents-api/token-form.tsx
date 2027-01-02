"use client";
import { useRef, useState, type FormEvent } from "react";
import { Copy, Eye, EyeOff, KeyRound } from "lucide-react";
import { Form, Field, Input, Select, Checkbox } from "@/components/ui/form-controls";
import { ActionButton } from "@/components/ui/action-button";
import { ActionGroup } from "@/components/ui/action-group";
import { FormMessage } from "@/components/ui/form-message";
import { ContextHelp } from "@/components/ui/context-help";
import { Dialog } from "@/components/ui/dialog";
import { createPersonalToken } from "./actions";
export function PersonalTokenForm({ accountId }: { accountId: string }) {
  const [pending, setPending] = useState(false), [error, setError] = useState(""), [token, setToken] = useState(""), [visible, setVisible] = useState(false), [copyState, setCopyState] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  function dismiss() { dialog.current?.close(); setToken(""); setVisible(false); setCopyState(""); }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setPending(true); setError(""); const form = event.currentTarget;
    try { const result = await createPersonalToken(new FormData(form)); if (result.error) { setError(result.error); return; } setToken(result.token); setVisible(false); setCopyState(""); dialog.current?.showModal(); form.reset(); }
    catch { setError("Não foi possível gerar o token. Tente novamente."); } finally { setPending(false); }
  }
  async function copy() { try { await navigator.clipboard.writeText(token); setCopyState("Copiado."); } catch { setCopyState("Não foi possível copiar. Use Mostrar e copie o campo."); } }
  return <><Form onSubmit={submit}><input type="hidden" name="account_id" value={accountId} /><Field>Nome da conexão<Input name="name" placeholder="Ex.: Muse" maxLength={80} required /></Field><Field>Validade<Select name="days" defaultValue="30"><option value="7">7 dias</option><option value="30">30 dias</option><option value="90">90 dias</option></Select></Field><Field layout="choice"><Checkbox name="write" value="yes" />Permitir alterar tarefas, guia e hábitos</Field><Field layout="choice"><Checkbox name="journal" value="yes" />Permitir acesso a reflexões e diário</Field><Field layout="choice"><Checkbox name="finance" value="yes" />Permitir acessar finanças</Field><div className="agent-permission-help"><span className="muted">Leitura de perfil, tarefas, hábitos previstos e planejamento.</span><ContextHelp label="Permissões do assistente">Sem a opção de escrita, o token só consulta. Escrita também permite concluir ou arquivar uma tarefa por pedido explícito. Reflexões exigem autorização adicional. O registro de hábitos exige confirmação explícita do usuário.</ContextHelp></div><ActionGroup><ActionButton variant="primary" type="submit" disabled={pending}><KeyRound size={16} aria-hidden="true" />{pending ? "Gerando…" : "Gerar token pessoal"}</ActionButton></ActionGroup>{error && <FormMessage tone="error" role="alert">{error}</FormMessage>}</Form><Dialog ref={dialog} size="compact" aria-labelledby="agent-secret-title" onCancel={dismiss} onClose={() => { setToken(""); setVisible(false); }}><h2 id="agent-secret-title">Guarde seu token</h2><p>Ele só aparece agora. Use o cofre de credenciais do assistente; não envie o token em conversas.</p><Field>Token pessoal<Input type={visible ? "text" : "password"} value={token} readOnly autoComplete="off" spellCheck={false} /></Field><ActionGroup><ActionButton onClick={copy}><Copy size={16} aria-hidden="true" />Copiar</ActionButton><ActionButton onClick={() => setVisible(!visible)} aria-pressed={visible}>{visible ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}{visible ? "Ocultar" : "Mostrar"}</ActionButton><ActionButton variant="primary" onClick={dismiss}>Já guardei</ActionButton></ActionGroup>{copyState && <FormMessage role="status" tone={copyState.startsWith("Não") ? "error" : "success"}>{copyState}</FormMessage>}</Dialog></>;
}
