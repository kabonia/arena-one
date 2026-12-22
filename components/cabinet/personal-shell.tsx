import { CalendarDays, House } from "lucide-react";
import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/app-shell";

/** Профиль и оплата общие для всех ролей, поэтому без разделов конкретного кабинета. */
export function PersonalShell({ children }: { children: ReactNode }) {
  return <AppShell home="/me" tabs={[{ href: "/me", label: "Мой кабинет", icon: House }, { href: "/events", label: "Календарь", icon: CalendarDays }]}>{children}</AppShell>;
}
