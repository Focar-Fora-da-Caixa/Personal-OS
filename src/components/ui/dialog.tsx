import type { ComponentProps } from "react";

/** Native modality/focus stay with the browser; each domain owns open/close intent. */
export function Dialog({ className = "", variant = "modal", size = "default", ...props }: ComponentProps<"dialog"> & { variant?: "modal" | "drawer"; size?: "default" | "compact" }) {
  return <dialog {...props} data-variant={variant} data-size={size} className={`ui-dialog ${className}`.trim()} />;
}
