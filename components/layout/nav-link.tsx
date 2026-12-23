"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type Props = { href: string; children: ReactNode; exact?: boolean; also?: string[]; className?: string; activeClassName?: string };

/** also: разделы без своей вкладки, при которых подсвечивается эта. */
export function NavLink({ href, children, exact, also = [], className, activeClassName }: Props) {
  const path = usePathname();
  const inside = (root: string) => path === root || path.startsWith(`${root}/`);
  const active = (exact ? path === href : inside(href)) || also.some(inside);
  return <Link href={href} aria-current={active ? "page" : undefined} className={cn(className, active && activeClassName)}>{children}</Link>;
}
