import { CalendarDays, ClipboardCheck, Ellipsis, Shirt, Users } from "lucide-react";
import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/app-shell";

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <AppShell home="/admin" tabs={[
    { href: "/admin", label: "События", icon: CalendarDays, exact: true, also: ["/admin/events"] }, { href: "/admin/review", label: "Заявки", icon: ClipboardCheck }, { href: "/admin/users", label: "Люди", icon: Users },
    { href: "/admin/merch", label: "Мерч", icon: Shirt }, { href: "/admin/more", label: "Ещё", icon: Ellipsis, also: ["/admin/agent", "/admin/content", "/admin/categories"] },
  ]}>{children}</AppShell>;
}
