import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Panel, type PanelProps } from "./panel";

export function EmptyState({ title, description, icon: Icon, children, className = "", ...props }: Omit<PanelProps, "title"> & { title: ReactNode; description?: ReactNode; icon?: LucideIcon }) {
  return <Panel {...props} className={`ui-empty-state ${className}`.trim()}>
    {Icon && <Icon size={26} aria-hidden="true" />}<h2>{title}</h2>
    {description && <p className="muted">{description}</p>}{children}
  </Panel>;
}
