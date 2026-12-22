import { CalendarDays, ClipboardList } from "lucide-react";
import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/app-shell";

export default function ParentLayout({ children }: { children: ReactNode }) {
  return <AppShell home="/parent" tabs={[{ href: "/parent", label: "Ребёнок", icon: ClipboardList }, { href: "/events", label: "Календарь", icon: CalendarDays }]}>{children}</AppShell>;
}
