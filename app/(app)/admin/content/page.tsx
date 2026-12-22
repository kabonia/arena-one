import type { Metadata } from "next";
import Link from "next/link";
import { SectionTitle } from "@/components/brand/section-title";
import { listPages } from "@/lib/admin/content";
import { requirePage } from "@/lib/auth/guards";
import { formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Тексты сайта" };

export default async function ContentPage() {
  await requirePage("/admin/content", "ADMIN");
  const pages = await listPages();
  return <><SectionTitle as="h1">Тексты</SectionTitle><ul className="max-w-2xl border-b border-line">{pages.map((p) => <li key={p.slug} className="border-t border-line"><Link href={`/admin/content/${p.slug}`} className="flex min-h-16 flex-col justify-center py-2 hover:text-accent"><span className="text-lg font-bold">{p.title}</span><span className="text-muted">Изменено {formatDateTime(p.updatedAt)}</span></Link></li>)}</ul></>;
}
