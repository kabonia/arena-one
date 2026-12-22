import { UserRound } from "lucide-react";
import type { ReactNode } from "react";
import { Header } from "@/components/layout/header";
import { NavLink } from "@/components/layout/nav-link";
import { TabBar, type Tab } from "@/components/layout/tab-bar";
import { cn } from "@/lib/cn";

export function AppShell({ tabs, children, dark, home }: { tabs: Tab[]; children: ReactNode; dark?: boolean; home: string }) {
  return (
    <div className={cn("min-h-svh", dark && "on-dark bg-navy")}>
      <Header links={tabs} home={home} action={<NavLink href="/profile" className="grid size-11 place-items-center border-2 border-transparent hover:border-blue" activeClassName="border-blue"><UserRound className="size-6" aria-hidden /><span className="sr-only">Профиль</span></NavLink>} />
      <main id="main" className="shell pb-32 pt-6 md:pb-16 md:pt-10">{children}</main>
      <TabBar tabs={tabs} label="Разделы кабинета" />
    </div>
  );
}
