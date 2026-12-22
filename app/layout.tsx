import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { ServiceWorker } from "@/components/layout/service-worker";
import { ToastProvider } from "@/components/ui/toast";
import { brandToken, getBaseUrl } from "@/lib/site";
import "@/app/globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(getBaseUrl()),
  title: { default: "Arena One: сборы и турниры по дзюдо в Сочи", template: "%s · Arena One" },
  description: "Сборы, турниры и семинары по дзюдо в Сочи, Адлере и Красной Поляне. Расписание, заявки и кабинет с прогрессом.",
  applicationName: "Arena One",
  icons: { icon: [{ url: "/icons/icon.svg", type: "image/svg+xml" }, { url: "/icons/icon-192.png", sizes: "192x192" }], apple: "/icons/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "Arena One", statusBarStyle: "black-translucent" },
  openGraph: { siteName: "Arena One", locale: "ru_RU", type: "website", images: ["/covers/tatami.webp"] },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: brandToken("--brand-navy") };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ru">
      <head>
        <link rel="preload" href="/fonts/sofia-sans-cyrillic-wght-normal.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href="/fonts/sofia-sans-extra-condensed-cyrillic-wght-normal.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
      </head>
      <body>
        <a href="#main" className="sr-only z-50 bg-blue px-4 py-3 font-bold text-white focus:not-sr-only focus:fixed focus:left-2 focus:top-2">К содержанию</a>
        <ToastProvider>{children}</ToastProvider>
        <ServiceWorker />
      </body>
    </html>
  );
}
