import { isHabitDay, shiftDate } from "@/features/daily/domain";
import { habitPeriod, quantityUnits, type HabitFrequency } from "@/features/daily/habit-period";
import { startOfWeek } from "@/features/planning/domain";

export const CONSISTENCY_DAYS = 28;
export type ConsistencySchedule = { id: string; habitId: string; effectiveFrom: string; effectiveUntil: string | null; frequency: HabitFrequency; weekdays: number[]; weekStartsOn: number; target: string; archivedOn: string | null };
export type ConsistencyPause = { habitId: string; startsOn: string; endsOn: string | null };
export type ConsistencyLog = { scheduleId: string; date: string; quantity: string; state: string };
export function consistencyWindow(today: string, weekStartsOn: number) {
  const week = startOfWeek(today, weekStartsOn), since = shiftDate(today, -CONSISTENCY_DAYS);
  return { since, until: shiftDate(today, -1), week, days: Array.from({ length: 7 }, (_, index) => shiftDate(week, index)), readSince: shiftDate(since, -31) };
}
export function buildConsistency({ today, weekStartsOn, activeDates, plannedTaskDates, schedules, pauses, logs }: { today: string; weekStartsOn: number; activeDates: string[]; plannedTaskDates: string[]; schedules: ConsistencySchedule[]; pauses: ConsistencyPause[]; logs: ConsistencyLog[] }) {
  const window = consistencyWindow(today, weekStartsOn);
  const active = new Set(activeDates.filter(date => date <= today));
  const paused = (habitId: string, date: string) => pauses.some(p => p.habitId === habitId && p.startsOn <= date && (!p.endsOn || p.endsOn >= date));
  const available = (rule: ConsistencySchedule, date: string) => isHabitDay(rule, date) && (!rule.archivedOn || date < rule.archivedOn) && !paused(rule.habitId, date);
  const quantities = new Map<string, bigint>();
  for (const log of logs) if (log.date <= today && log.state !== "skipped") quantities.set(`${log.scheduleId}:${log.date}`, quantityUnits(log.quantity));
  const days = window.days.map(date => ({ date, active: active.has(date), future: date > today, today: date === today, planned: plannedTaskDates.includes(date) || schedules.some(rule => (rule.frequency === "daily" || rule.frequency === "weekdays") && available(rule, date)) }));
  let expected = 0, completed = 0;
  const periods = new Set<string>(), evidence: string[] = [];
  for (let date = window.since; date <= window.until; date = shiftDate(date, 1)) {
    for (const rule of schedules) {
      if (!available(rule, date)) continue;
      const period = habitPeriod(rule, date), key = `${rule.id}:${period.startsOn}`;
      if (periods.has(key) || period.endsOn > window.until || period.endsOn < window.since) continue;
      // A pause or archival inside a grouped period makes that period neutral.
      if ((rule.frequency === "weekly" || rule.frequency === "monthly") && ((rule.archivedOn && rule.archivedOn <= period.endsOn) || pauses.some(p => p.habitId === rule.habitId && p.startsOn <= period.endsOn && (!p.endsOn || p.endsOn >= period.startsOn)))) continue;
      periods.add(key); expected++; evidence.push(period.endsOn);
      let total = 0n;
      for (let day = period.startsOn; day <= period.endsOn; day = shiftDate(day, 1)) total += quantities.get(`${rule.id}:${day}`) ?? 0n;
      if (total >= quantityUnits(rule.target)) completed++;
    }
  }
  evidence.sort();
  const enoughHistory = expected >= 2 && evidence.at(-1)! >= shiftDate(evidence[0], 6);
  const totalActive = active.size, recent = [...active].filter(date => date >= window.since && date <= window.until).length;
  return { ...window, days, weekActive: days.filter(day => day.active).length, recent, totalActive, expected, completed, rate: enoughHistory ? Math.round(completed / expected * 100) : null, milestones: [3, 7, 14].map(target => ({ target, reached: totalActive >= target })) };
}
export type Consistency = ReturnType<typeof buildConsistency>;
