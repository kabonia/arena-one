import type { ReactNode } from "react";
import { Header } from "@/components/layout/header";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return <div className="min-h-svh bg-surface"><Header links={[{ href: "/events", label: "Календарь" }]} /><main id="main" className="mx-auto max-w-xl px-5 py-10">{children}</main></div>;
}
