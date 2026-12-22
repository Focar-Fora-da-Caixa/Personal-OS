import type { ComponentProps } from "react";

// React 19 forwards ref as a normal prop. Native validation and events stay intact.
type InputType = "text" | "search" | "date" | "time" | "month" | "week" | "datetime-local" | "number" | "email" | "password" | "url" | "file" | "tel";
export function Input({ className = "", ...props }: Omit<ComponentProps<"input">, "type"> & { type?: InputType }) {
  return <input {...props} className={`ui-input ${className}`.trim()} />;
}

export function Select({ className = "", ...props }: ComponentProps<"select">) {
  return <select {...props} className={`ui-select ${className}`.trim()} />;
}

export function Textarea({ className = "", ...props }: ComponentProps<"textarea">) {
  return <textarea {...props} className={`ui-textarea ${className}`.trim()} />;
}

export function Checkbox({ className = "", ...props }: Omit<ComponentProps<"input">, "type">) {
  return <input {...props} type="checkbox" className={`ui-checkbox ${className}`.trim()} />;
}

export function Field({ className = "", layout = "stack", ...props }: ComponentProps<"label"> & { layout?: "stack" | "choice" }) {
  return <label {...props} data-layout={layout} className={`ui-field ${className}`.trim()} />;
}

export function Form({ className = "", variant = "stack", ...props }: ComponentProps<"form"> & { variant?: "stack" | "preferences" }) {
  return <form {...props} className={`${variant === "preferences" ? "preferences-form" : "entry-form"} ${className}`.trim()} />;
}
