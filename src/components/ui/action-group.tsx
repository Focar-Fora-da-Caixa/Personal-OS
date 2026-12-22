import type { ComponentPropsWithoutRef } from "react";

/** Shared spacing and wrapping for sibling actions. */
export function ActionGroup({ className = "", ...props }: ComponentPropsWithoutRef<"div">) {
  return <div {...props} className={`form-actions action-group ${className}`.trim()} />;
}
