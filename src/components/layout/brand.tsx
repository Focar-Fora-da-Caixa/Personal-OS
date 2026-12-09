import { PRODUCT_NAME } from "@/lib/product";
import { Layers3 } from "lucide-react";

export function Brand() {
  return <span className="brand"><span className="brand-icon"><Layers3 size={20} aria-hidden="true" /></span><span>{PRODUCT_NAME}<span className="brand-dot">.</span></span></span>;
}
