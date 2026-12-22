import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";

type Props = { page: number; pages: number; base: string; params: Record<string, unknown> };

export function Pagination({ page, pages, base, params }: Props) {
  if (pages <= 1) return null;
  const href = (n: number) => {
    const query = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "" && k !== "page") query.set(k, String(v));
    query.set("page", String(n));
    return `${base}?${query}`;
  };
  const link = "flex min-h-12 items-center gap-1 px-3 font-bold text-accent hover:underline";
  return (
    <nav aria-label="Страницы" className="mt-8 flex items-center justify-between border-t border-line pt-3">
      {page > 1 ? <Link href={href(page - 1)} className={link}><ChevronLeft className="size-5" aria-hidden />Назад</Link> : <span />}
      <span className="text-muted">Страница {page} из {pages}</span>
      {page < pages ? <Link href={href(page + 1)} className={link}>Дальше<ChevronRight className="size-5" aria-hidden /></Link> : <span />}
    </nav>
  );
}
