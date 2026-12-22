import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { ComponentProps } from "react";

type ActionLinkProps = ComponentProps<typeof Link> & {
  indicator?: boolean;
  variant?: "secondary" | "item";
};

/** Navigation presented as an action; inline references remain ordinary links. */
export function ActionLink({ children, className = "", indicator = true, variant = "secondary", ...props }: ActionLinkProps) {
  return <Link {...props} className={`button quiet action-link action-link-${variant} ${className}`.trim()}>
    {children}{indicator && <ChevronRight size={16} aria-hidden="true" />}
  </Link>;
}
