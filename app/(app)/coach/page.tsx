import type { Metadata } from "next";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { SectionTitle } from "@/components/brand/section-title";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { InputField, SelectField } from "@/components/ui/field";
import { Pagination } from "@/components/ui/pagination";
import { requirePage } from "@/lib/auth/guards";
import { athleteFilterSchema, coachAthletes } from "@/lib/coach/service";
import { formatNumber, fullName } from "@/lib/format";
import type { SearchParams } from "@/lib/paging";
import { AGE_GROUP_CODES } from "@/lib/judo/age-groups";

export const metadata: Metadata = { title: "Спортсмены" };

export default async function CoachPage({ searchParams }: { searchParams: SearchParams }) {
  const actor = await requirePage("/coach", "COACH", "ADMIN");
  const filter = athleteFilterSchema.parse(await searchParams);
  const { items, total, pages } = await coachAthletes(actor, filter);
  return (
    <>
      <SectionTitle as="h1" lead={`Всего: ${total}. Личные спортсмены и участники ваших сборов.`}>Спортсмены</SectionTitle>
      <form method="get" className="mb-6 grid grid-cols-[1fr_7rem] items-end gap-3 md:grid-cols-[20rem_8rem_auto] md:justify-start">
        <InputField id="q" name="q" label="Имя или фамилия" type="search" defaultValue={filter.q} />
        <SelectField id="group" name="group" label="Группа" placeholder="Все" defaultValue={filter.group ?? ""} options={AGE_GROUP_CODES.map((c) => ({ value: c, label: c }))} />
        <Button type="submit" variant="outline" className="col-span-2 md:col-span-1">Найти</Button>
      </form>
      {items.length ? <ul>{items.map((a) => (
        <li key={a.id} className="border-t border-line"><Link href={`/coach/athlete/${a.id}`} className="flex min-h-18 items-center justify-between gap-4 py-3 hover:text-accent">
          <span><span className="text-lg font-bold">{fullName(a)}</span><span className="block text-muted">{[a.athleteProfile?.ageGroup, a.athleteProfile?.weightCategory && `${a.athleteProfile.weightCategory.label} кг`, a.athleteProfile?.weightKg && `вес ${formatNumber(Number(a.athleteProfile.weightKg))}`].filter(Boolean).join(", ")}</span></span>
          <ChevronRight className="size-6 shrink-0 text-accent" aria-hidden />
        </Link></li>
      ))}</ul> : <EmptyState title="Никого не нашли" text="Измените поиск или дождитесь подтверждённых заявок на ваш сбор." action={<Button asChild variant="outline"><Link href="/coach">Показать всех</Link></Button>} />}
      <Pagination page={filter.page} pages={pages} base="/coach" params={filter} />
    </>
  );
}
