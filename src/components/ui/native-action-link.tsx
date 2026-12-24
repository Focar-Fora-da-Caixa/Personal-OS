import { ChevronRight, ArrowUpRight } from "lucide-react";
import type { ComponentPropsWithoutRef } from "react";
import { actionClassName, type ActionVariant } from "./action-appearance";
/** Native destinations; also usable outside the Next.js runtime. */
export function NativeActionLink({ children, className = "", indicator = true, variant = "secondary", ...props }: ComponentPropsWithoutRef<"a"> & { indicator?: boolean; variant?: ActionVariant }) {
  const Icon = props.target === "_blank" ? ArrowUpRight : ChevronRight;
  return <a {...props} className={actionClassName(variant, className)}>{children}{indicator && <Icon size={16} aria-hidden="true" />}</a>;
}
