import type { LucideIcon } from "lucide-react";
import { NavLink } from "@/components/layout/nav-link";

export type Tab = { href: string; label: string; icon: LucideIcon; exact?: boolean; also?: string[] };

/** Нижняя навигация: всё главное под большим пальцем. */
export function TabBar({ tabs, label }: { tabs: Tab[]; label: string }) {
  return (
    <nav aria-label={label} className="on-dark fixed inset-x-0 bottom-0 z-40 border-t border-line bg-navy pb-[env(safe-area-inset-bottom)] md:hidden">
      <ul className="flex">
        {tabs.map(({ href, label: text, icon: Icon, exact, also }) => (
          <li key={href} className="min-w-0 flex-1">
            <NavLink href={href} exact={exact} also={also} className="flex min-h-16 flex-col items-center justify-center gap-1 border-t-2 border-transparent text-[0.8125rem] font-semibold text-muted focus-visible:-outline-offset-4" activeClassName="border-blue text-fg">
              <Icon className="size-6" aria-hidden />{text}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
