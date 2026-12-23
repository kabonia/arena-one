import Link from "next/link";
import type { ReactNode } from "react";
import { Mark } from "@/components/brand/mark";
import { Wordmark } from "@/components/brand/wordmark";
import { NavLink } from "@/components/layout/nav-link";

export function Header({ links, action, home = "/" }: { links: { href: string; label: string; exact?: boolean; also?: string[] }[]; action?: ReactNode; home?: string }) {
  return (
    <header className="on-dark sticky top-0 z-40 border-b-[3px] border-blue bg-navy pt-[env(safe-area-inset-top)]">
      <div className="shell flex h-16 items-center justify-between gap-6">
        <Link href={home} className="flex min-h-11 items-center gap-3" aria-label="Arena One, на главную"><Mark className="h-7" /><Wordmark className="h-2.5" /></Link>
        <nav aria-label="Основная навигация" className="hidden md:block">
          <ul className="flex items-center gap-1">
            {links.map((l) => (
              <li key={l.href}><NavLink href={l.href} exact={l.exact} also={l.also} className="flex min-h-11 items-center whitespace-nowrap border-b-2 border-transparent px-2 font-semibold text-muted hover:text-fg lg:px-3" activeClassName="border-blue text-fg">{l.label}</NavLink></li>
            ))}
          </ul>
        </nav>
        {action}
      </div>
    </header>
  );
}
