"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ActionButton } from "@/components/ui/action-button";
import { ActionGroup } from "@/components/ui/action-group";
import { Checkbox, Field, Form, Input } from "@/components/ui/form-controls";
import { FormMessage } from "@/components/ui/form-message";
import { useHydrated } from "@/hooks/use-hydrated";
import { applicationKey, currentReminderSubscription, reminderEndpointHash, supportsReminders } from "./browser";
import { defaults, type ReminderCategories } from "./domain";
type Device = ReminderCategories & { id: string; endpointHash: string; label: string; createdAt: string };
const labels = { guide: "Preparar semana, dia e encerramento", tasks: "Tarefas com horário planejado", habits: "Hábitos pendentes no encerramento" } as const;

export function ReminderDeviceForm({ accountId, publicKey, devices }: { accountId: string; publicKey: string | null; devices: Device[] }) {
  const router = useRouter(), hydrated = useHydrated();
  const [hash, setHash] = useState<string | null>(null), [known, setKnown] = useState(false);
  const [settings, setSettings] = useState<ReminderCategories>(defaults), [label, setLabel] = useState("Meu dispositivo");
  const [pending, setPending] = useState(false), [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [supported, setSupported] = useState(false);
  const [deviceList, setDeviceList] = useState(devices);
  const current = deviceList.find(device => device.endpointHash === hash);
  useEffect(() => {
    let active = true;
    async function inspect() {
      const available = supportsReminders();
      const subscription = available ? await currentReminderSubscription().catch(() => null) : null;
      const endpointHash = subscription ? await reminderEndpointHash(subscription.endpoint) : null;
      if (!active) return;
      const device = devices.find(item => item.endpointHash === endpointHash);
      setSupported(available); setHash(endpointHash); setKnown(true); setDeviceList(devices);
      if (device) { setSettings({ guide: device.guide, tasks: device.tasks, habits: device.habits }); setLabel(device.label); }
    }
    void inspect();
    return () => { active = false; };
  }, [devices]);
  async function activate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!publicKey || !supported) return;
    setPending(true); setMessage(null);
    let created: PushSubscription | null = null;
    try {
      if (Notification.permission !== "granted" && await Notification.requestPermission() !== "granted") throw new Error("Permissão não concedida. Confira as notificações nas configurações do dispositivo.");
      await navigator.serviceWorker.register("/reminders-sw.js", { scope: "/" });
      const registration = await navigator.serviceWorker.ready;
      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: applicationKey(publicKey) });
        created = subscription;
      }
      const data = subscription.toJSON();
      const result = await fetch("/api/reminders/subscriptions", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify({ accountId, label, categories: settings, subscription: { endpoint: data.endpoint, keys: data.keys } }) });
      const response = await result.json();
      if (!result.ok) throw new Error(response.error || "Não foi possível ativar os lembretes.");
      const endpointHash = await reminderEndpointHash(subscription.endpoint);
      setHash(endpointHash);
      setDeviceList(previous => [...previous.filter(item => item.id !== response.id), { id: response.id, endpointHash, label, ...settings, createdAt: current?.createdAt ?? new Date().toISOString() }]);
      setMessage({ text: "Lembretes salvos neste dispositivo.", error: false });
      router.refresh();
    } catch (error) {
      await created?.unsubscribe().catch(() => false);
      setMessage({ text: error instanceof Error ? error.message : "Não foi possível ativar os lembretes.", error: true });
    } finally { setPending(false); }
  }
  async function testCurrent() {
    if (!current) return;
    setPending(true); setMessage(null);
    try {
      const response = await fetch("/api/reminders/subscriptions", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify({ accountId, testDevice: current.id }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível enviar o teste.");
      setMessage({ text: "Teste enviado. Confira as notificações do dispositivo.", error: false });
    } catch (error) { setMessage({ text: error instanceof Error ? error.message : "Falha no teste.", error: true }); }
    finally { setPending(false); }
  }
  async function remove(device: Device) {
    setPending(true); setMessage(null);
    try {
      const response = await fetch("/api/reminders/subscriptions", { method: "DELETE", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify({ accountId, id: device.id }) });
      if (!response.ok) throw new Error("Não foi possível desativar o dispositivo.");
      if (device.endpointHash === hash) {
        const subscription = await currentReminderSubscription();
        await subscription?.unsubscribe().catch(() => false);
        setHash(null);
      }
      setDeviceList(previous => previous.filter(item => item.id !== device.id));
      setMessage({ text: "Dispositivo removido.", error: false }); router.refresh();
    } catch { setMessage({ text: "Não foi possível desativar o dispositivo. Tente novamente.", error: true }); }
    finally { setPending(false); }
  }
  return <div className="stack">
    <Form variant="preferences" onSubmit={activate}>
      <Field>Nome do dispositivo<Input value={label} maxLength={80} required onChange={event => setLabel(event.target.value)} /></Field>
      <fieldset className="reminder-choices"><legend>Receber lembretes de</legend>{Object.entries(labels).map(([key, text]) => <Field key={key} layout="choice"><Checkbox checked={settings[key as keyof ReminderCategories]} onChange={event => setSettings(old => ({ ...old, [key]: event.target.checked }))} />{text}</Field>)}</fieldset>
      {!publicKey ? <p className="muted">Notificações indisponíveis no momento.</p> : known && !supported ? <p className="muted">Neste dispositivo, abra o Pepu instalado na tela inicial ou use um navegador compatível.</p> : null}
      <ActionGroup><ActionButton type="submit" variant="primary" disabled={!hydrated || !known || !supported || !publicKey || pending || !Object.values(settings).some(Boolean)}>{pending ? "Aguarde…" : current ? "Salvar lembretes" : "Ativar lembretes"}</ActionButton>{current && <ActionButton type="button" disabled={pending || !publicKey} onClick={() => void testCurrent()}>Enviar teste</ActionButton>}</ActionGroup>
      {message && <FormMessage role="status" tone={message.error ? "error" : "success"}>{message.text}</FormMessage>}
    </Form>
    {deviceList.length > 0 && <ul className="connections-list">{deviceList.map(device => <li key={device.id}><div><strong>{device.label}</strong><p className="muted">{device.endpointHash === hash ? "Este dispositivo" : "Outro dispositivo"}</p></div><ActionButton type="button" variant="danger" disabled={pending} aria-label={`Desativar ${device.label}`} onClick={() => void remove(device)}>Desativar</ActionButton></li>)}</ul>}
  </div>;
}
