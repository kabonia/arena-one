"use client";

import { Sparkles } from "lucide-react";
import { useState, useTransition } from "react";
import { draftAction, saveEventAction } from "@/app/(app)/admin/actions";
import { ActionForm, FormInput, FormSelect, FormTextarea, SubmitButton } from "@/components/forms/action-form";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { EVENT_GENDER_LABELS, EVENT_TYPE_LABELS } from "@/lib/events/schema";
import { AGE_GROUP_CODES, AGE_GROUPS, AGE_RANGE_TEXT } from "@/lib/judo/age-groups";

export type EventFormValues = { type: string; title: string; city: string; address: string; lat: number | null; lng: number | null; startDate: string; endDate: string; price: number; lodgingPrice: number | null; capacity: number; level: string; ageGroup: string; gender: string; description: string; included: string; coverImage: string; coachIds: string[] };
type Props = { id: string | null; values?: EventFormValues; covers: { value: string; label: string }[]; coaches: { id: string; name: string }[] };
const options = (labels: Record<string, string>) => Object.entries(labels).map(([value, label]) => ({ value, label }));

export function EventForm({ id, values: v, covers, coaches }: Props) {
  const [draft, setDraft] = useState<{ text?: string; error?: string }>({});
  const [writing, start] = useTransition();

  /** Агент пишет только текст. Описание меняется после явного согласия, публикует человек. */
  const suggest = (form: HTMLFormElement) => start(async () => {
    const result = await draftAction(new FormData(form)).catch(() => null);
    if (!result) return setDraft({ error: "Нет связи, попробуйте ещё раз" });
    setDraft(result.ok ? { text: result.data.text } : { error: Object.values(result.error.fields ?? {}).join(". ") || result.error.message });
  });

  return (
    <ActionForm action={saveEventAction.bind(null, id)} success="Мероприятие сохранено" label="Мероприятие" className="max-w-3xl space-y-6">
      <div className="grid gap-5 sm:grid-cols-2">
        <FormSelect name="type" label="Тип" options={options(EVENT_TYPE_LABELS)} defaultValue={v?.type} />
        <FormInput name="title" label="Название" defaultValue={v?.title} />
        <FormInput name="city" label="Город" defaultValue={v?.city} /><FormInput name="address" label="Адрес" defaultValue={v?.address} />
        <FormInput name="startDate" type="date" label="Старт" defaultValue={v?.startDate} /><FormInput name="endDate" type="date" label="Окончание" defaultValue={v?.endDate} />
        <FormInput name="price" type="number" inputMode="numeric" min={0} label="Взнос, ₽" defaultValue={v?.price} />
        <FormInput name="lodgingPrice" type="number" inputMode="numeric" min={0} label="Проживание, ₽" optional hint="Если участник платит отелю сам" defaultValue={v?.lodgingPrice ?? ""} />
        <FormInput name="capacity" type="number" inputMode="numeric" min={1} label="Мест" defaultValue={v?.capacity} /><FormInput name="level" label="Уровень" hint="Например: от 2 лет занятий" defaultValue={v?.level} />
        <FormSelect name="ageGroup" label="Возраст" placeholder={`Все, ${AGE_RANGE_TEXT}`} options={AGE_GROUP_CODES.map((c) => ({ value: c, label: AGE_GROUPS[c].label }))} defaultValue={v?.ageGroup} />
        <FormSelect name="gender" label="Участники" options={options(EVENT_GENDER_LABELS)} defaultValue={v?.gender} />
        <FormInput name="lat" type="number" step="any" label="Широта" optional defaultValue={v?.lat ?? ""} /><FormInput name="lng" type="number" step="any" label="Долгота" optional defaultValue={v?.lng ?? ""} />
        <FormSelect name="coverImage" label="Обложка" options={covers} defaultValue={v?.coverImage} />
      </div>
      <FormTextarea name="description" label="Описание" rows={6} defaultValue={v?.description} />
      <div className="space-y-4 bg-surface p-5">
        <FormInput name="brief" label="Подсказка для черновика" optional hint="Что важно сказать. Город, даты и цену агент возьмёт из формы." />
        <Button variant="outline" loading={writing} onClick={(e) => { const form = e.currentTarget.form; if (form) suggest(form); }}>{!writing && <Sparkles aria-hidden />}Набросать описание</Button>
        <div aria-live="polite">{draft.text && <><p className="whitespace-pre-line">{draft.text}</p><Button variant="ghost" onClick={(e) => { const area = e.currentTarget.form?.elements.namedItem("description"); if (area instanceof HTMLTextAreaElement) { area.value = draft.text!; area.focus(); } }}>Вставить в описание</Button></>}<FieldError id="draft" error={draft.error} /></div>
      </div>
      <FormTextarea name="included" label="Что входит" hint="Каждый пункт с новой строки" rows={5} defaultValue={v?.included} />
      <fieldset><legend className="mb-1 font-semibold">Тренеры</legend>{coaches.map((c) => <label key={c.id} className="flex min-h-11 items-center gap-3"><input type="checkbox" name="coachIds" value={c.id} defaultChecked={v?.coachIds.includes(c.id)} className="size-6 accent-blue" />{c.name}</label>)}</fieldset>
      <SubmitButton>{id ? "Сохранить мероприятие" : "Создать черновик"}</SubmitButton>
    </ActionForm>
  );
}
