import { Search } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { controlClass } from "@/components/ui/field";
import { cn } from "@/lib/cn";

type Select = { name: string; label: string; value?: string; options: { value: string; label: string }[] };

/** Поиск, фильтры и сортировка живут в адресе: работают без JS и переживают обновление. */
export function ListTools({ action, q, placeholder, selects, hidden = {} }: { action: string; q?: string; placeholder: string; selects: Select[]; hidden?: Record<string, string> }) {
  return (
    <form action={action} className="mb-6 grid grid-cols-2 gap-3 md:flex md:items-end">
      {Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <label className="col-span-2 md:flex-1"><span className="mb-1.5 block font-semibold">Поиск</span><input type="search" name="q" defaultValue={q} placeholder={placeholder} className={controlClass} /></label>
      {selects.map((s) => (
        <label key={s.name} className="min-w-0"><span className="mb-1.5 block font-semibold">{s.label}</span>
          <select name={s.name} defaultValue={s.value ?? ""} className={cn(controlClass, "px-2 text-base")}>{s.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
        </label>
      ))}
      <Button type="submit" variant="outline" className="max-md:col-span-2"><Search aria-hidden />Показать</Button>
    </form>
  );
}

/** Отмеченные строки уходят на страницу подтверждения, там видно, кого коснётся действие. */
export function BulkForm({ action, ops, children }: { action: string; ops: Record<string, string>; children: ReactNode }) {
  return (
    <form action={action}>
      <ul>{children}</ul>
      <div className="flex flex-col gap-3 border-t border-line pt-5 sm:flex-row sm:items-end">
        <label className="sm:w-72"><span className="mb-1.5 block font-semibold">С отмеченными</span><select name="op" className={controlClass}>{Object.entries(ops).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        <Button type="submit" variant="outline">Проверить список</Button>
      </div>
    </form>
  );
}

export function BulkRow({ id, name, children }: { id: string; name: string; children: ReactNode }) {
  return (
    <li className="flex items-start gap-1 border-t border-line py-3">
      <label className="grid size-11 shrink-0 place-items-center"><input type="checkbox" name="ids" value={id} className="size-6 accent-blue" /><span className="sr-only">Отметить: {name}</span></label>
      <div className="min-w-0 flex-1 pt-1">{children}</div>
    </li>
  );
}
