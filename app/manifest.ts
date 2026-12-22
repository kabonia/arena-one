import type { MetadataRoute } from "next";
import { brandToken } from "@/lib/site";

export default function manifest(): MetadataRoute.Manifest {
  const navy = brandToken("--brand-navy");
  return {
    name: "Arena One: дзюдо в Сочи", short_name: "Arena One", description: "Сборы, турниры и прогресс спортсмена", lang: "ru", id: "/", start_url: "/?source=pwa", scope: "/", display: "standalone", orientation: "portrait",
    background_color: navy, theme_color: navy,
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
