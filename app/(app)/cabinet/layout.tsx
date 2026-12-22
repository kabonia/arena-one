import { ChartLine, Medal, Shirt, Tent, Trophy } from "lucide-react";
import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/app-shell";

export default function CabinetLayout({ children }: { children: ReactNode }) {
  return (
    <AppShell dark home="/cabinet" tabs={[
      { href: "/cabinet", label: "Сбор", icon: Tent, exact: true }, { href: "/cabinet/progress", label: "Прогресс", icon: ChartLine }, { href: "/cabinet/avatar", label: "Аватар", icon: Shirt },
      { href: "/cabinet/achievements", label: "Ачивки", icon: Medal }, { href: "/cabinet/leaderboard", label: "Лидеры", icon: Trophy },
    ]}>{children}</AppShell>
  );
}
