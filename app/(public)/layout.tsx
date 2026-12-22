import { CalendarDays, House, ShoppingBag, UserRound } from "lucide-react";
import type { ReactNode } from "react";
import { Footer } from "@/components/layout/footer";
import { Header } from "@/components/layout/header";
import { NavLink } from "@/components/layout/nav-link";
import { TabBar } from "@/components/layout/tab-bar";

export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Header
        links={[{ href: "/events", label: "Календарь" }, { href: "/about", label: "Об организации" }, { href: "/goals", label: "Цели" }, { href: "/merch", label: "Мерч" }]}
        action={<NavLink href="/me" className="flex min-h-11 items-center gap-2 border-2 border-blue px-4 font-bold hover:bg-blue">Кабинет</NavLink>}
      />
      <main id="main" className="min-h-[70vh]">{children}</main>
      <Footer />
      <TabBar label="Разделы" tabs={[{ href: "/", label: "Главная", icon: House, exact: true }, { href: "/events", label: "Календарь", icon: CalendarDays }, { href: "/merch", label: "Мерч", icon: ShoppingBag }, { href: "/me", label: "Кабинет", icon: UserRound }]} />
    </>
  );
}
