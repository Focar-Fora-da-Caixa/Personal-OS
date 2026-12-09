import { PRODUCT_NAME } from "@/lib/product";
import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/", name: PRODUCT_NAME, short_name: PRODUCT_NAME, lang: "pt-BR", start_url: "/", scope: "/",
    description: "Planejamento pessoal, hábitos, metas e finanças.",
    background_color: "#f7f7f8", theme_color: "#002fa7",
    display: "standalone",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
