"use client";

import { useRef, useState, useTransition } from "react";
import { onboardAthleteAction } from "@/app/(auth)/actions";
import { callAction } from "@/components/forms/call-action";
import { useErrorFocus } from "@/components/forms/use-error-focus";
import { Button } from "@/components/ui/button";
import { CheckField, ErrorSummary, FieldError, InputField, SelectField } from "@/components/ui/field";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/components/ui/toast";
import type { AppError } from "@/lib/result";
import { AGE_RANGE_TEXT, isAdultToday } from "@/lib/judo/age-groups";
import { RANK_LABELS } from "@/lib/judo/ranks";

const STEPS = [
  { title: "О тебе", fields: ["birthDate", "gender", "city"] },
  { title: "Дзюдо", fields: ["weightKg", "rank", "experienceYears", "club"] },
  { title: "Кому звонить", fields: ["emergencyContactName", "emergencyContactPhone", "parentConsentName", "consent"] },
  { title: "Твой аватар", fields: ["starter"] },
];

export function AthleteOnboarding({ starters }: { starters: { code: string; name: string; svg: string }[] }) {
  const [step, setStep] = useState(0);
  const [adult, setAdult] = useState(false);
  const [error, setError] = useState<AppError | null>(null);
  const [pending, start] = useTransition();
  const form = useRef<HTMLFormElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const toast = useToast();
  useErrorFocus(form, error);
  const err = (name: string) => error?.fields?.[name];

  const go = (n: number) => { setStep(n); requestAnimationFrame(() => heading.current?.focus()); };
  const missing = (names: string[]) => {
    const data = new FormData(form.current!);
    return Object.fromEntries(names.filter((n) => !data.get(n)).map((n) => [n, "Заполни поле"]));
  };
  const next = () => {
    const fields = missing(STEPS[step]!.fields);
    if (Object.keys(fields).length) return setError({ code: "VALIDATION", message: "Заполни всё на этом шаге", fields });
    setError(null);
    go(step + 1);
  };
  const submit = () => start(async () => {
    const result = await callAction(() => onboardAthleteAction(new FormData(form.current!)));
    if (result === null) return toast({ tone: "error", text: "Не сохранилось: нет связи. Ответы на месте.", retry: submit });
    if (result === "moved" || result.ok) return;
    setError(result.error);
    const bad = STEPS.findIndex((s) => s.fields.some((f) => result.error.fields?.[f]));
    if (bad >= 0) setStep(bad);
  });

  return (
    <form ref={form} noValidate onSubmit={(e) => { e.preventDefault(); if (step < STEPS.length - 1) next(); else submit(); }}>
      <div className="mb-6 space-y-3">
        <p className="caps text-muted">Шаг {step + 1} из {STEPS.length}</p>
        <h1 ref={heading} tabIndex={-1} className="display text-5xl outline-none">{STEPS[step]!.title}</h1>
        <Progress value={step + 1} max={STEPS.length} label="Шаги знакомства" />
      </div>
      {error && <div className="mb-5"><ErrorSummary message={error.message} fields={error.fields} /></div>}
      <div hidden={step !== 0} className="space-y-5">
        <InputField id="birthDate" name="birthDate" type="date" label="Дата рождения" hint={`Кабинет открыт для ${AGE_RANGE_TEXT}`} error={err("birthDate")} onChange={(e) => setAdult(isAdultToday(e.target.value))} />
        <SelectField id="gender" name="gender" label="Пол" placeholder="Выбери" options={[{ value: "MALE", label: "Мужской" }, { value: "FEMALE", label: "Женский" }]} error={err("gender")} />
        <InputField id="city" name="city" label="Город" error={err("city")} />
      </div>
      <div hidden={step !== 1} className="space-y-5">
        <InputField id="weightKg" name="weightKg" type="number" step="0.1" inputMode="decimal" label="Вес, кг" hint="Категорию определим сами, точно зафиксирует тренер" error={err("weightKg")} />
        <SelectField id="rank" name="rank" label="Разряд" placeholder="Выбери" options={Object.entries(RANK_LABELS).map(([value, label]) => ({ value, label }))} error={err("rank")} />
        <InputField id="experienceYears" name="experienceYears" type="number" inputMode="numeric" min={0} label="Сколько лет в дзюдо" error={err("experienceYears")} />
        <InputField id="club" name="club" label="Клуб или школа" error={err("club")} />
      </div>
      <div hidden={step !== 2} className="space-y-5">
        <InputField id="emergencyContactName" name="emergencyContactName" label="Кому звонить в экстренном случае" error={err("emergencyContactName")} />
        <InputField id="emergencyContactPhone" name="emergencyContactPhone" type="tel" inputMode="tel" label="Телефон" error={err("emergencyContactPhone")} />
        <InputField id="parentConsentName" name="parentConsentName" label={adult ? "Твои имя и фамилия" : "Имя и фамилия родителя"} hint={adult ? "Тебе уже 18, согласие даёшь сам" : "Кто согласен, что ты пользуешься кабинетом"} error={err("parentConsentName")} />
        <CheckField id="consent" name="consent" label={adult ? "Согласен на обработку моих данных" : "Родитель согласен на обработку моих данных"} error={err("consent")} />
      </div>
      <fieldset hidden={step !== 3} aria-describedby={err("starter") ? "starter-error" : undefined}>
        <legend className="mb-3 text-muted">Начни с этого, остальное откроешь на тренировках.</legend>
        <div className="grid grid-cols-3 gap-3">
          {starters.map((s, i) => (
            <label key={s.code} className="border-2 border-line text-center font-semibold has-checked:border-blue has-focus-visible:outline-3 has-focus-visible:outline-blue">
              <input type="radio" name="starter" value={s.code} defaultChecked={i === 0} className="sr-only" />
              <span aria-hidden className="block" dangerouslySetInnerHTML={{ __html: s.svg }} />
              <span className="block py-2">{s.name}</span>
            </label>
          ))}
        </div>
        <FieldError id="starter" error={err("starter")} />
      </fieldset>
      <div className="mt-8 flex gap-3">
        {step > 0 && <Button variant="outline" onClick={() => go(step - 1)}>Назад</Button>}
        <Button type="submit" className="flex-1" loading={pending}>{step === STEPS.length - 1 ? "Открыть кабинет" : "Дальше"}</Button>
      </div>
    </form>
  );
}
