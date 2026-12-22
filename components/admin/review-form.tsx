"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { decideAction } from "@/app/(app)/admin/actions";
import { ActionForm, FormInput, FormSelect, FormTextarea, SubmitButton } from "@/components/forms/action-form";
import { formatPercent } from "@/lib/format";
import { cn } from "@/lib/cn";
import { RANK_LABELS } from "@/lib/judo/ranks";
import type { ReviewField } from "@/lib/applications/queries";

const RANKS = Object.entries(RANK_LABELS).map(([value, label]) => ({ value, label }));
const GENDERS = [{ value: "MALE", label: "Мужской" }, { value: "FEMALE", label: "Женский" }];
const LABELS: Record<string, string> = { ...RANK_LABELS, MALE: "Мужской", FEMALE: "Женский" };
const TYPES: Partial<Record<ReviewField["key"], string>> = { birthDate: "date", weightKg: "number", experienceYears: "number", emergencyContactPhone: "tel", athleteEmail: "email" };
const OUTCOMES = [["CONFIRM", "Подтвердить"], ["WAITLIST", "В лист ожидания"], ["REJECT", "Отклонить"]] as const;

/** Слева данные человека, под ними мнение агента. Неуверенные поля выделены рамкой и словами. */
export function ReviewForm({ id, fields, categories, free }: { id: string; fields: ReviewField[]; categories: string[]; free: number }) {
  const [outcome, setOutcome] = useState<string>("");
  const router = useRouter();
  return (
    <ActionForm action={decideAction.bind(null, id)} success="Решение сохранено" onSuccess={() => router.push("/admin/review")} label="Решение по заявке" className="space-y-8">
      <div className="grid gap-4 md:grid-cols-2">
        {fields.map((f) => {
          const common = { name: f.key, label: f.label, defaultValue: f.human ?? "", optional: f.key === "middleName" };
          return (
            <div key={f.key} className={cn("border-l-4 border-transparent pl-3", f.low && "border-warn bg-warn-wash py-3 pr-3")}>
              {f.key === "rank" ? <FormSelect {...common} options={RANKS} placeholder="Не указан" /> : f.key === "gender" ? <FormSelect {...common} options={GENDERS} placeholder="Не указан" />
                : f.key === "weightCategory" && categories.length ? <FormSelect {...common} options={categories.map((c) => ({ value: c, label: c }))} placeholder="Не указана" /> : <FormInput {...common} type={TYPES[f.key] ?? "text"} step={f.key === "weightKg" ? "0.1" : undefined} />}
              {f.low && <p className="mt-1.5 font-semibold text-warn">{f.agent === null ? "Агент не нашёл значение" : "Агент не уверен"}</p>}
              {f.agent !== null && <p className="mt-1 text-[0.9375rem] text-muted">Агент: {f.differs ? <strong className="text-fg">{LABELS[String(f.agent)] ?? f.agent}</strong> : "совпадает"}, уверенность {formatPercent(f.confidence!)}</p>}
            </div>
          );
        })}
      </div>
      <fieldset>
        <legend className="mb-3 text-xl font-bold">Решение</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {OUTCOMES.map(([value, label]) => <label key={value} className="flex min-h-14 cursor-pointer items-center gap-3 border-2 border-line px-4 font-semibold has-checked:border-blue"><input type="radio" name="outcome" value={value} checked={outcome === value} onChange={() => setOutcome(value)} className="size-5 accent-blue" />{label}</label>)}
        </div>
        {outcome === "CONFIRM" && free <= 0 && <p className="mt-3 font-semibold text-warn">Свободных мест нет. Увеличьте число мест или выберите лист ожидания.</p>}
      </fieldset>
      <FormTextarea name="reason" label="Комментарий заявителю" optional={outcome !== "REJECT"} hint="Уйдёт в письме" rows={3} />
      <SubmitButton>Сохранить решение</SubmitButton>
    </ActionForm>
  );
}
