import { shiftDate } from "./domain";
import { startOfWeek } from "@/features/planning/domain";

export type HabitFrequency = "daily" | "weekdays" | "weekly" | "monthly";
type Schedule = { frequency: HabitFrequency; effectiveFrom: string; effectiveUntil: string | null; weekStartsOn: number };
const SCALE = 1_000_000n;
export function quantityUnits(value: string) {
  const [whole, fraction = ""] = value.replace(",", ".").split(".");
  return BigInt(whole) * SCALE + BigInt(fraction.padEnd(6, "0"));
}
export function sumQuantities(values: string[]) {
  const units = values.reduce((sum, value) => sum + quantityUnits(value), 0n);
  const fraction = (units % SCALE).toString().padStart(6, "0").replace(/0+$/, "");
  return `${units / SCALE}${fraction ? `.${fraction}` : ""}`;
}
export function habitPeriod(schedule: Schedule, date: string) {
  let startsOn = date, endsOn = date;
  if (schedule.frequency === "weekly") {
    startsOn = startOfWeek(date, schedule.weekStartsOn);
    endsOn = shiftDate(date, 6 - ((new Date(`${date}T12:00:00Z`).getUTCDay() - schedule.weekStartsOn + 7) % 7));
  } else if (schedule.frequency === "monthly") {
    startsOn = `${date.slice(0, 7)}-01`;
    const [year, month] = date.split("-").map(Number);
    endsOn = `${date.slice(0, 7)}-${new Date(Date.UTC(year, month, 0)).getUTCDate()}`;
  }
  return { startsOn: [startsOn, schedule.effectiveFrom, "1900-01-01"].sort().at(-1)!, endsOn: [endsOn, schedule.effectiveUntil ?? "2199-12-31", "2199-12-31"].sort()[0] };
}
export function habitHistoryText({ quantity, target, unit, frequency, state }: { quantity: string; target: string; unit: string; frequency: HabitFrequency; state: string }) {
  return frequency === "weekly" || frequency === "monthly"
    ? `Registro: ${Number(quantity)} ${unit} · Meta ${frequency === "weekly" ? "semanal" : "mensal"}: ${Number(target)} ${unit}`
    : `${Number(quantity)} / ${Number(target)} ${unit} · ${state === "completed" ? "Concluído" : "Parcial"}`;
}
