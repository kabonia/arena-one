"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type Props = { href: string; children: ReactNode; exact?: boolean; className?: string; activeClassName?: string };

export function NavLink({ href, children, exact, className, activeClassName }: Props) {
  const path = usePathname();
  const active = exact ? path === href : path === href || path.startsWith(`${href}/`);
  return <Link href={href} aria-current={active ? "page" : undefined} className={cn(className, active && activeClassName)}>{children}</Link>;
}
