import type { Metadata } from "next";
import { requireUserSession } from "@/lib/auth/server";
import { getDatabase } from "@/lib/db/client";
import { readPushConfig } from "@/features/reminders/config";
import { listReminderDevices } from "@/features/reminders/repository";
import { ReminderDeviceForm } from "@/features/reminders/device-form";
import { ActionLink } from "@/components/ui/action-link";
import { PageHeader, PanelHeader } from "@/components/ui/headings";
import { Panel } from "@/components/ui/panel";
import { ContextHelp } from "@/components/ui/context-help";

export const metadata: Metadata = { title: "Lembretes" };
export default async function RemindersPage() {
  const { user } = await requireUserSession();
  const devices = await listReminderDevices(getDatabase(), user.id);
  return <>
    <PageHeader><h1>Lembretes</h1><ActionLink href="/settings">Configurações</ActionLink></PageHeader>
    <Panel className="reminder-settings">
      <PanelHeader><h2>Notificações</h2><ContextHelp label="Como funcionam os lembretes">Os lembretes seguem o fuso da conta e os horários do guia. O Pepu verifica a cada 15 minutos. No iPhone, instale o Pepu na tela inicial para receber avisos. As mensagens não incluem títulos de tarefas ou informações financeiras.</ContextHelp></PanelHeader>
      <ReminderDeviceForm key={user.id} accountId={user.id} publicKey={readPushConfig()?.publicKey ?? null} devices={devices.map(device => ({ ...device, createdAt: device.createdAt.toISOString() }))} />
      <ActionLink href="/settings/guide">Meus horários</ActionLink>
    </Panel>
  </>;
}
