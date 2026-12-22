"use client";

import { useState } from "react";
import { deleteProgramAction, saveProgramAction } from "@/app/(app)/admin/actions";
import { ActionButton } from "@/components/admin/action-button";
import { ActionForm, FormInput, FormSelect, SubmitButton } from "@/components/forms/action-form";
import { Button } from "@/components/ui/button";

type Item = { id: string; dayNumber: number; timeStart: string; timeEnd: string; title: string; description: string | null; kind: string };
type Props = { eventId: string; days: number; items: Item[]; kinds: { value: string; label: string }[] };

export function ProgramEditor({ eventId, days, items, kinds }: Props) {
  const [day, setDay] = useState(1);
  const [editing, setEditing] = useState<string | null>(null);
  const form = (item?: Item) => (
    <ActionForm key={item?.id ?? `new-${day}`} action={saveProgramAction.bind(null, eventId)} success="Программа сохранена" resetOnSuccess={!item} onSuccess={() => setEditing(null)} label={item ? "Изменить пункт" : "Новый пункт"} className="space-y-4 bg-surface p-5">
      {item && <input type="hidden" name="itemId" value={item.id} />}<input type="hidden" name="dayNumber" value={day} />
      <div className="grid grid-cols-2 gap-4">
        <FormInput id={`start-${item?.id ?? "new"}`} name="timeStart" type="time" label="Начало" defaultValue={item?.timeStart} /><FormInput id={`end-${item?.id ?? "new"}`} name="timeEnd" type="time" label="Конец" defaultValue={item?.timeEnd} />
        <FormInput id={`title-${item?.id ?? "new"}`} name="title" label="Название" defaultValue={item?.title} className="max-sm:col-span-2" /><FormSelect id={`kind-${item?.id ?? "new"}`} name="kind" label="Вид" options={kinds} defaultValue={item?.kind} className="max-sm:col-span-2" />
        <FormInput id={`text-${item?.id ?? "new"}`} name="description" label="Детали" optional defaultValue={item?.description ?? ""} className="col-span-2" />
      </div>
      <div className="flex flex-wrap gap-2"><SubmitButton size="sm">{item ? "Сохранить пункт" : "Добавить пункт"}</SubmitButton><Button size="sm" variant="ghost" onClick={() => setEditing(null)}>Отмена</Button></div>
    </ActionForm>
  );
  return (
    <div>
      <div role="group" aria-label="День" className="no-scrollbar -mx-5 mb-4 flex gap-2 overflow-x-auto px-5 py-1">
        {Array.from({ length: days }, (_, i) => i + 1).map((d) => <button key={d} type="button" aria-pressed={d === day} onClick={() => { setDay(d); setEditing(null); }} className="min-h-11 shrink-0 border-2 border-line px-3.5 font-semibold aria-pressed:border-blue aria-pressed:bg-blue aria-pressed:text-white">День {d}</button>)}
      </div>
      <ul className="mb-5">
        {items.filter((i) => i.dayNumber === day).map((i) => (
          <li key={i.id} className="border-t border-line py-3">
            {editing === i.id ? form(i) : (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span><span className="font-semibold tabular-nums">{i.timeStart}–{i.timeEnd}</span> {i.title}{i.description && <span className="block text-muted">{i.description}</span>}</span>
                <span className="flex gap-2"><Button size="sm" variant="outline" aria-label={`Изменить: ${i.title}, ${i.timeStart}`} onClick={() => setEditing(i.id)}>Изменить</Button><ActionButton small danger action={() => deleteProgramAction(eventId, i.id)} success="Пункт удалён" confirm="Удалить пункт?" label={`Удалить: ${i.title}, ${i.timeStart}`}>Удалить</ActionButton></span>
              </div>
            )}
          </li>
        ))}
      </ul>
      {editing === "new" ? form() : <Button variant="outline" onClick={() => setEditing("new")}>Добавить пункт</Button>}
    </div>
  );
}
