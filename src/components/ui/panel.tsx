import type { ComponentPropsWithoutRef } from "react";

export type PanelProps = ComponentPropsWithoutRef<"section"> & { as?: "section" | "article" | "div" | "aside" | "li"; density?: "default" | "compact" };

export function Panel({ as: Tag = "section", className = "", density = "default", ...props }: PanelProps) {
  return <Tag {...props} data-density={density} className={`panel ${className}`.trim()} />;
}
