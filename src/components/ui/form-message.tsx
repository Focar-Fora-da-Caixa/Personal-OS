import type { ComponentPropsWithoutRef } from "react";

export function FormMessage({ tone = "error", role = "status", className = "", ...props }: ComponentPropsWithoutRef<"p"> & { tone?: "error" | "success" }) {
  return <p {...props} role={role} className={`form-${tone} ${className}`.trim()} />;
}
