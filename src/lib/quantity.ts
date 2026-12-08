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
