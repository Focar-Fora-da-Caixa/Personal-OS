import { z } from "zod";
import { quantityInput } from "@/features/daily/domain";
import { quantityUnits } from "@/lib/quantity";
import { DomainError } from "@/lib/domain-error";

const DECIMAL_SCALE = 1_000_000n;
const CENT_UNITS = DECIMAL_SCALE / 100n;
export const measurementTypes = ["manual", "quantity", "money"] as const;
export type MeasurementType = typeof measurementTypes[number];
export const measurementLabels: Record<MeasurementType, string> = {
  manual: "Percentual manual", quantity: "Quantidade", money: "Valor em R$",
};
const optionalValue = z.preprocess(value => value === "" ? null : value, quantityInput.nullable().optional());
export const goalMeasurementFields = {
  measurementType: z.enum(measurementTypes).optional(),
  baselineValue: optionalValue, targetValue: optionalValue, currentValue: optionalValue,
  measurementUnit: z.string().trim().max(40).nullable().optional(),
};
export type GoalMeasurement = {
  measurementType: MeasurementType;
  baselineValue: string | null;
  targetValue: string | null;
  currentValue: string | null;
  measurementUnit: string | null;
  manualProgress: number;
};
export type MeasurementPatch = Partial<Omit<GoalMeasurement, "manualProgress">> & { manualProgress: number };

function canonical(value: string) {
  const units = quantityUnits(quantityInput.parse(value));
  return `${units / DECIMAL_SCALE}.${String(units % DECIMAL_SCALE).padStart(6, "0")}`;
}
export function measuredProgress(baseline: string, target: string, current: string) {
  const start = quantityUnits(baseline), end = quantityUnits(target), now = quantityUnits(current);
  if (start === end) throw new DomainError("O valor inicial e a meta precisam ser diferentes.");
  const span = end > start ? end - start : start - end;
  const advance = end > start ? now - start : start - now;
  const bounded = advance < 0n ? 0n : advance > span ? span : advance;
  return Number((bounded * 100n + span / 2n) / span);
}
export function measurementSnapshot(value: Partial<GoalMeasurement> & { manualProgress: number }): GoalMeasurement {
  return {
    measurementType: value.measurementType ?? "manual",
    baselineValue: value.baselineValue ?? null, targetValue: value.targetValue ?? null,
    currentValue: value.currentValue ?? null, measurementUnit: value.measurementUnit ?? null,
    manualProgress: value.manualProgress,
  };
}
export function resolveMeasurement(input: MeasurementPatch, current?: GoalMeasurement): GoalMeasurement {
  // Older clients cannot turn a calculated goal back into manual progress.
  if (current && input.measurementType === undefined && current.measurementType !== "manual") return { ...current };
  const type = input.measurementType ?? current?.measurementType ?? "manual";
  if (type === "manual") return measurementSnapshot({ measurementType: type, manualProgress: input.manualProgress });
  if (input.baselineValue == null || input.targetValue == null || input.currentValue == null) {
    throw new DomainError("Informe valor inicial, meta e valor atual.");
  }
  const [baselineValue, targetValue, currentValue] = [input.baselineValue, input.targetValue, input.currentValue].map(canonical);
  if (type === "money" && [baselineValue, targetValue, currentValue].some(value => quantityUnits(value) % CENT_UNITS !== 0n)) {
    throw new DomainError("Em valores em reais, use até duas casas decimais.");
  }
  const measurementUnit = type === "money" ? "BRL" : input.measurementUnit?.trim();
  if (!measurementUnit) throw new DomainError("Informe a unidade da quantidade, como livros ou kg.");
  return { measurementType: type, baselineValue, targetValue, currentValue, measurementUnit, manualProgress: measuredProgress(baselineValue, targetValue, currentValue) };
}
export function measurementChanged(before: GoalMeasurement, after: GoalMeasurement) {
  return JSON.stringify(before) !== JSON.stringify(after);
}
export function measurementDefinitionChanged(before: GoalMeasurement, after: GoalMeasurement) {
  const fields = ["measurementType", "baselineValue", "targetValue", "measurementUnit"] as const;
  return fields.some(key => before[key] !== after[key]);
}
export const goalProgressInput = z.object({
  id: z.uuid(), expectedVersion: z.coerce.number().int().positive(),
  manualProgress: z.coerce.number().int().min(0).max(100).optional(), currentValue: optionalValue,
});
export function measurementValue(value: string, type: MeasurementType) {
  const options = type === "money" ? { style: "currency" as const, currency: "BRL" } : { maximumFractionDigits: 6 };
  return new Intl.NumberFormat("pt-BR", options).format(Number(value));
}
export function measurementSummary(value: GoalMeasurement) {
  if (value.measurementType === "manual") return `${value.manualProgress}% informado`;
  const unit = value.measurementType === "quantity" ? ` ${value.measurementUnit}` : "";
  return `Atual: ${measurementValue(value.currentValue ?? "0", value.measurementType)}${unit} · Meta: ${measurementValue(value.targetValue ?? "0", value.measurementType)}${unit}`;
}
