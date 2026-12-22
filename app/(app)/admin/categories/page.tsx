import type { Metadata } from "next";
import { saveCategoryAction } from "@/app/(app)/admin/actions";
import { SectionTitle } from "@/components/brand/section-title";
import { ActionForm, FormInput, SubmitButton } from "@/components/forms/action-form";
import { listCategories } from "@/lib/admin/content";
import { requirePage } from "@/lib/auth/guards";
import { AGE_GROUP_CODES, AGE_GROUPS } from "@/lib/judo/age-groups";

export const metadata: Metadata = { title: "Весовые категории" };

export default async function CategoriesPage() {
  await requirePage("/admin/categories", "ADMIN");
  const all = await listCategories();
  return (
    <div className="max-w-3xl">
      <SectionTitle as="h1" lead="Границы нужны агенту и подсказке в форме заявки. У верхней категории максимум оставьте пустым.">Веса</SectionTitle>
      <div className="border-b border-line">{AGE_GROUP_CODES.flatMap((code) => (["MALE", "FEMALE"] as const).map((gender) => (
        <details key={code + gender} className="border-t border-line"><summary className="flex min-h-14 cursor-pointer items-center text-lg font-bold">{AGE_GROUPS[code].label}, {gender === "MALE" ? "юноши" : "девушки"}</summary>
          <ul className="pb-4">{all.filter((c) => c.ageGroup.code === code && c.gender === gender).map((c) => <li key={c.id} className="border-t border-line py-4"><ActionForm action={saveCategoryAction.bind(null, c.id)} success="Категория сохранена" label={`Категория ${c.label}`} className="grid grid-cols-3 items-end gap-3 sm:grid-cols-[1fr_1fr_1fr_auto]"><FormInput id={`${c.id}-l`} name="label" label="Имя" defaultValue={c.label} /><FormInput id={`${c.id}-a`} name="minKg" type="number" step="0.1" inputMode="decimal" label="От, кг" defaultValue={Number(c.minKg)} /><FormInput id={`${c.id}-b`} name="maxKg" type="number" step="0.1" inputMode="decimal" label="До, кг" defaultValue={c.maxKg === null ? "" : Number(c.maxKg)} /><SubmitButton variant="outline" className="max-sm:col-span-3">Сохранить</SubmitButton></ActionForm></li>)}</ul>
        </details>
      )))}</div>
    </div>
  );
}
