import Link from "next/link";
import { ChevronRight, ArrowUpRight } from "lucide-react";
import type { ComponentProps, ComponentPropsWithoutRef } from "react";
import { actionClassName, type ActionVariant } from "./action-appearance";

type ActionLinkProps = ComponentProps<typeof Link> & {
  indicator?: boolean;
  variant?: ActionVariant;
  size?: "default" | "large";
};

/** Navigation presented as an action; inline references remain ordinary links. */
export function ActionLink({ children, className = "", indicator = true, variant = "secondary", size = "default", ...props }: ActionLinkProps) {
  return <Link {...props} data-size={size} className={actionClassName(variant, className)}>
    {children}{indicator && <ChevronRight size={16} aria-hidden="true" />}
  </Link>;
}

/** Downloads, API endpoints and external destinations bypass Next navigation. */
export function NativeActionLink({ children, className = "", indicator = true, variant = "secondary", ...props }: ComponentPropsWithoutRef<"a"> & { indicator?: boolean; variant?: ActionVariant }) {
  const Icon = props.target === "_blank" ? ArrowUpRight : ChevronRight;
  return <a {...props} className={actionClassName(variant, className)}>{children}{indicator && <Icon size={16} aria-hidden="true" />}</a>;
}
