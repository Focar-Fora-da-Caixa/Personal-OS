import type { ComponentPropsWithoutRef } from "react";

type HeaderProps = ComponentPropsWithoutRef<"header">;

/** Shared page rhythm; titles, context and actions remain owned by each feature. */
export function PageHeader({ className = "", ...props }: HeaderProps) {
  return <header {...props} className={`page-heading ${className}`.trim()} />;
}

/** Keeps card titles and actions aligned without adding another visual container. */
export function PanelHeader({ className = "", ...props }: HeaderProps) {
  return <header {...props} className={`panel-heading ${className}`.trim()} />;
}
