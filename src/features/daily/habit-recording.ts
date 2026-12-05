import { DomainError } from "@/lib/domain-error";

export type HabitRecordingMode = "check" | "count";
type RecordingRule = { recordingMode?: HabitRecordingMode | null; frequency?: string; target: string; unit: string };
export function habitRecordingMode(rule: RecordingRule): HabitRecordingMode {
  return rule.recordingMode ?? (Number(rule.target) === 1 && rule.unit === "vez" ? "check" : "count");
}
export function validateHabitRecording(rule: RecordingRule) {
  if (habitRecordingMode(rule) !== "check") return;
  const max = rule.frequency === "weekly" ? 7 : rule.frequency === "monthly" ? 31 : 1;
  if (!Number.isInteger(Number(rule.target)) || Number(rule.target) < 1 || Number(rule.target) > max || rule.unit !== "vez") throw new DomainError("No modo check, use uma meta de dias compatível com o período.");
}
