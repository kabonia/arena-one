import { Bot, ChevronRight, FileText, Scale, Tent } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { AuditList } from "@/components/admin/audit-list";
import { SectionTitle } from "@/components/brand/section-title";
import { recentAudit } from "@/lib/admin/content";
import { requirePage } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "Ещё" };
const LINKS = [
  { href: "/admin/agent", label: "Агент заявок", text: "Точность, скорость, стоимость и порог", icon: Bot }, { href: "/admin/content", label: "Тексты сайта", text: "Главная, о нас, цели", icon: FileText },
  { href: "/admin/categories", label: "Весовые категории", text: "Границы по возрасту и полу", icon: Scale }, { href: "/coach", label: "Кабинет тренера", text: "Метрики и посещаемость", icon: Tent },
];

export default async function MorePage() {
  await requirePage("/admin/more", "ADMIN");
  const log = await recentAudit();
  return (
    <div className="space-y-12">
      <div><SectionTitle as="h1">Ещё</SectionTitle><ul className="border-b border-line">{LINKS.map(({ href, label, text, icon: Icon }) => <li key={href} className="border-t border-line"><Link href={href} className="flex min-h-16 items-center gap-4 py-2 hover:text-accent"><Icon className="size-6 shrink-0 text-accent" aria-hidden /><span className="flex-1"><span className="block text-lg font-bold">{label}</span><span className="text-muted">{text}</span></span><ChevronRight className="size-5" aria-hidden /></Link></li>)}</ul></div>
      <section className="max-w-3xl"><SectionTitle>Журнал</SectionTitle><AuditList items={log} /></section>
    </div>
  );
}
