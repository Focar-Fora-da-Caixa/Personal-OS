import Link from "next/link";
import type { ComponentProps, ComponentPropsWithoutRef } from "react";

/** References embedded in prose, never a substitute for a standalone action. */
export function InlineLink({ className = "", ...props }: ComponentProps<typeof Link>) {
  return <Link {...props} className={`inline-link ${className}`.trim()} />;
}

export function NativeInlineLink({ className = "", ...props }: ComponentPropsWithoutRef<"a">) {
  return <a {...props} className={`inline-link ${className}`.trim()} />;
}
