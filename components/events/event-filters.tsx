import { SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { InputField, SelectField } from "@/components/ui/field";
import { EVENT_TYPE_LABELS, type EventFilter } from "@/lib/events/schema";
import { AGE_GROUP_CODES, AGE_GROUPS } from "@/lib/judo/age-groups";
import { categoriesFor } from "@/lib/judo/weight";

/** Обычная GET-форма: работает без JavaScript, фильтр живёт в адресе. */
export function EventFilters({ filter, cities }: { filter: EventFilter; cities: string[] }) {
  const groups = filter.group ? [filter.group] : AGE_GROUP_CODES;
  const genders = filter.gender ? [filter.gender] : (["MALE", "FEMALE"] as const);
  const weights = [...new Set(groups.flatMap((g) => genders.flatMap((s) => categoriesFor(g, s).map((c) => c.label))))]
    .sort((a, b) => Math.abs(Number(a)) - Math.abs(Number(b)) || a.localeCompare(b));
  const active = [filter.type, filter.group, filter.gender, filter.weight, filter.city, filter.from, filter.to, filter.priceMax].filter(Boolean).length;
  return (
    <details className="group mb-8 border-y border-line" open={active > 0}>
      <summary className="flex min-h-14 list-none items-center gap-3 font-bold [&::-webkit-details-marker]:hidden">
        <SlidersHorizontal className="size-5 text-accent" aria-hidden />Фильтры{active > 0 && <span className="text-accent">выбрано: {active}</span>}
        <span className="ml-auto text-2xl leading-none text-accent transition-transform group-open:rotate-45" aria-hidden>+</span>
      </summary>
      <form method="get" className="grid grid-cols-2 gap-4 pb-6 md:grid-cols-4">
        <SelectField id="type" name="type" label="Что" defaultValue={filter.type ?? ""} placeholder="Всё" options={Object.entries(EVENT_TYPE_LABELS).map(([value, label]) => ({ value, label }))} />
        <SelectField id="group" name="group" label="Возраст" defaultValue={filter.group ?? ""} placeholder="Любой" options={AGE_GROUP_CODES.map((c) => ({ value: c, label: AGE_GROUPS[c].label }))} />
        <SelectField id="gender" name="gender" label="Пол" defaultValue={filter.gender ?? ""} placeholder="Любой" options={[{ value: "MALE", label: "Юноши" }, { value: "FEMALE", label: "Девушки" }]} />
        <SelectField id="weight" name="weight" label="Категория" defaultValue={filter.weight ?? ""} placeholder="Любая" options={weights.map((w) => ({ value: w, label: `${w} кг` }))} />
        <SelectField id="city" name="city" label="Город" defaultValue={filter.city ?? ""} placeholder="Любой" options={cities.map((c) => ({ value: c, label: c }))} />
        <InputField id="priceMax" name="priceMax" label="Цена до, ₽" inputMode="numeric" type="number" min={1} defaultValue={filter.priceMax} />
        <InputField id="from" name="from" label="С даты" type="date" defaultValue={filter.from} />
        <InputField id="to" name="to" label="По дату" type="date" defaultValue={filter.to} />
        <SelectField id="sort" name="sort" label="Порядок" defaultValue={filter.sort} options={[{ value: "date", label: "Сначала ближайшие" }, { value: "price", label: "Сначала дешевле" }]} />
        <div className="col-span-2 flex items-end gap-2 md:col-span-3"><Button type="submit">Показать</Button>{active > 0 && <Button asChild variant="ghost"><Link href="/events">Сбросить</Link></Button>}</div>
      </form>
    </details>
  );
}
