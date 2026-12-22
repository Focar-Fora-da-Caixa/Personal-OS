export type ActionVariant = "primary" | "secondary" | "item" | "subtle" | "danger";

export function actionClassName(variant: ActionVariant, className: string) {
  const tone = variant === "primary" ? "primary" : variant === "danger" ? "danger" : "quiet";
  return `button ${tone} action-link action-link-${variant} ${className}`.trim();
}
