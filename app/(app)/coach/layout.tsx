import { CalendarDays, Tent, Users } from "lucide-react";
import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/app-shell";

export default function CoachLayout({ children }: { children: ReactNode }) {
  return <AppShell home="/coach" tabs={[{ href: "/coach", label: "Спортсмены", icon: Users, exact: true, also: ["/coach/athlete"] }, { href: "/coach/events", label: "Сборы", icon: Tent }, { href: "/events", label: "Календарь", icon: CalendarDays }]}>{children}</AppShell>;
}
