import type { ComponentPropsWithoutRef } from "react";
import { actionClassName, type ActionVariant } from "./action-appearance";

/** In-place commands share the action surface while retaining button semantics. */
export function ActionButton({ className = "", variant = "secondary", type = "button", ...props }: ComponentPropsWithoutRef<"button"> & { variant?: ActionVariant }) {
  return <button {...props} type={type} className={actionClassName(variant, className)} />;
}
