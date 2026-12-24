import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { ComponentProps } from "react";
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

export { NativeActionLink } from "./native-action-link";
