import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { savePageAction } from "@/app/(app)/admin/actions";
import { SectionTitle } from "@/components/brand/section-title";
import { ActionForm, FormCheck, FormInput, FormTextarea, SubmitButton } from "@/components/forms/action-form";
import { getEditablePage } from "@/lib/admin/content";
import { requirePage } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "Правка текста" };

export default async function EditPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  await requirePage(`/admin/content/${slug}`, "ADMIN");
  const page = await getEditablePage(slug);
  if (!page) notFound();
  return (
    <div className="max-w-3xl">
      <SectionTitle as="h1" lead="На сайте текст обновится сразу после сохранения.">{page.title}</SectionTitle>
      <ActionForm action={savePageAction.bind(null, slug)} success="Текст сохранён" label={page.title} className="space-y-10">
        {page.blocks.map((b, i) => (
          <fieldset key={i} className="space-y-4 border-t border-line pt-5"><legend className="sr-only">Блок {i + 1}</legend>
            <FormInput name={`b${i}.title`} label={`Заголовок блока ${i + 1}`} optional={b.type === "text"} defaultValue={b.title ?? ""} />
            {b.type !== "list" && <FormTextarea name={`b${i}.body`} label="Текст" optional={b.type === "figures"} rows={5} defaultValue={b.body ?? ""} />}
            {b.type === "list" && <FormTextarea name={`b${i}.items`} label="Пункты" hint="Каждый с новой строки" rows={6} defaultValue={b.items.join("\n")} />}
            {b.type === "figures" && <><FormTextarea name={`b${i}.items`} label="Цифры" hint="Каждая строка: число | подпись" rows={4} defaultValue={b.items.map((f) => `${f.value} | ${f.label}`).join("\n")} /><FormCheck name={`b${i}.sample`} label="Цифры для примера: показывать пометку на сайте" defaultChecked={b.sample} /></>}
          </fieldset>
        ))}
        <SubmitButton>Сохранить текст</SubmitButton>
      </ActionForm>
    </div>
  );
}
