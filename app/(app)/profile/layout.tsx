import { CalendarDays, House } from "lucide-react";
import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/app-shell";

export default function ProfileLayout({ children }: { children: ReactNode }) {
  return <AppShell home="/me" tabs={[{ href: "/me", label: "Мой кабинет", icon: House }, { href: "/events", label: "Календарь", icon: CalendarDays }]}>{children}</AppShell>;
}
