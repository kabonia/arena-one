"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useForm, useWatch, type FieldPath } from "react-hook-form";
import { DoneScreen } from "@/components/apply/done-screen";
import { useDraft } from "@/components/apply/use-draft";
import { useErrorFocus } from "@/components/forms/use-error-focus";
import { Button } from "@/components/ui/button";
import { CheckField, ErrorSummary, InputField, SelectField, TextareaField } from "@/components/ui/field";
import { Progress } from "@/components/ui/progress";
import { Notice } from "@/components/ui/status";
import type { Prefill } from "@/lib/applications/prefill";
import { applicationFormSchema, MIN_FILL_MS, RANK_UNSURE, SUBMITTER_LABELS, type ApplicationInput, type ApplicationPayload } from "@/lib/applications/schema";
import { dateOnly } from "@/lib/dates";
import { AGE_GROUPS, AGE_RANGE_TEXT, ageGroupOn, isAdultToday } from "@/lib/judo/age-groups";
import { RANK_LABELS } from "@/lib/judo/ranks";
import { categoriesFor, suggestCategory } from "@/lib/judo/weight";
import type { AppError } from "@/lib/result";
import { plainError } from "@/lib/validation";

type Name = FieldPath<ApplicationInput>;
const STEPS: { title: string; fields: Name[] }[] = [
  { title: "Кто заполняет", fields: ["submitterRole", "submitterName", "submitterPhone", "submitterEmail"] },
  { title: "Спортсмен", fields: ["lastName", "firstName", "middleName", "birthDate", "gender", "city", "athleteEmail"] },
  { title: "Дзюдо", fields: ["weightKg", "weightCategory", "rank", "experienceYears", "club", "comment"] },
  { title: "Контакт и согласия", fields: ["emergencyContactName", "emergencyContactPhone", "consentParent", "consentData"] },
];

/** Пустые значения всех полей. reset({}) вернул бы последние, то есть сам черновик. */
const EMPTY = Object.fromEntries(STEPS.flatMap((s) => s.fields).map((name) => [name, name.startsWith("consent") ? false : ""])) as unknown as ApplicationInput;

export function ApplyForm({ event, prefills }: { event: { id: string; title: string; startDate: string }; prefills: Prefill[] }) {
  const [step, setStep] = useState(0);
  const [done, setDone] = useState<string | null>(null);
  const [failure, setFailure] = useState<AppError | null>(null);
  const [trap, setTrap] = useState("");
  const startedAt = useRef(0);
  const top = useRef<HTMLDivElement>(null);
  const element = useRef<HTMLFormElement>(null);
  const moved = useRef(false);
  const form = useForm<ApplicationInput, unknown, ApplicationPayload>({ resolver: zodResolver(applicationFormSchema, { error: plainError }), mode: "onTouched", shouldFocusError: false });
  const { register, control, formState: { errors, isSubmitting }, setValue, getValues, trigger, reset, handleSubmit } = form;
  const draft = useDraft(event.id, form, step, setStep);
  useErrorFocus(element, failure);

  useEffect(() => { startedAt.current = performance.now(); }, []);

  const [birthDate, gender, weight, role, rank] = useWatch({ control, name: ["birthDate", "gender", "weightKg", "submitterRole", "rank"] });
  const adult = !!birthDate && isAdultToday(birthDate);
  const group = useMemo(() => (birthDate && !Number.isNaN(Date.parse(birthDate)) ? ageGroupOn(dateOnly(birthDate), new Date(event.startDate)) : undefined), [birthDate, event.startDate]);
  const categories = useMemo(() => (group && gender ? categoriesFor(group, gender) : []), [group, gender]);
  const kg = Number(String(weight ?? "").replace(",", "."));
  const suggested = kg > 0 && categories.length ? suggestCategory(kg, categories)?.label : undefined;
  const err = (name: Name) => errors[name]?.message as string | undefined;

  useEffect(() => { if (suggested) setValue("weightCategory", suggested, { shouldValidate: true }); }, [suggested, setValue]);

  // Новый шаг начинается с заголовка: и на экране, и для читалки
  useEffect(() => { if (moved.current) top.current?.focus(); moved.current = false; }, [step]);
  const go = (next: number) => { moved.current = true; setStep(next); setFailure(null); };
  const reject = (names: Name[]) => setFailure({ code: "VALIDATION", message: "Проверьте поля", fields: Object.fromEntries(names.flatMap((n) => { const { error } = form.getFieldState(n); return error?.message ? [[n, error.message]] : []; })) });
  const next = async () => { const { fields } = STEPS[step]!; if (await trigger(fields)) go(step + 1); else reject(fields); };

  const submit = async (values: ApplicationPayload) => {
    setFailure(null);
    // Готовый черновик можно отправить и за секунду: ждём сами, чтобы сервер не принял человека за бота
    const rest = MIN_FILL_MS - (performance.now() - startedAt.current);
    if (rest > 0) await new Promise((resolve) => setTimeout(resolve, rest + 50));
    try {
      const res = await fetch("/api/applications", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...values, eventId: event.id, website: trap, elapsedMs: Math.round(performance.now() - startedAt.current) }),
      });
      const body = (await res.json()) as { id: string } | AppError;
      if (res.ok && "id" in body) { draft.clear(); setDone(body.id); return; }
      const error = body as AppError;
      const bad = Object.keys(error.fields ?? {}) as Name[];
      const at = STEPS.findIndex((s) => s.fields.some((f) => bad.includes(f)));
      if (at >= 0) setStep(at);
      for (const f of bad) form.setError(f, { message: error.fields![f] });
      setFailure(error);
    } catch {
      setFailure({ code: "INTERNAL", message: "Нет связи. Данные сохранены в черновике, попробуйте отправить ещё раз." });
    }
  };

  const jumpToError = (bad: Record<string, unknown>) => {
    const at = STEPS.findIndex((s) => s.fields.some((f) => f in bad));
    if (at < 0) return;
    setStep(at);
    reject(STEPS[at]!.fields);
  };

  if (done) return <DoneScreen applicationId={done} email={getValues("submitterEmail")} title={event.title} />;

  const last = step === STEPS.length - 1;
  const reg = (name: Name) => ({ ...register(name), id: name, error: err(name) });
  return (
    <form ref={element} noValidate onSubmit={handleSubmit(submit, jumpToError)} className="mx-auto max-w-2xl">
      <div ref={top} tabIndex={-1} className="mb-6 space-y-3 outline-none">
        <p className="caps text-muted">Шаг {step + 1} из {STEPS.length}</p>
        <h2 className="display text-4xl">{STEPS[step]!.title}</h2>
        <Progress value={step + 1} max={STEPS.length} label="Шаги заявки" />
      </div>
      {draft.restoredAt === step && <Notice tone="info" className="mb-6" title="Черновик восстановлен"><button type="button" className="min-h-11 font-bold text-accent underline underline-offset-4" onClick={() => { draft.clear(); reset(EMPTY); }}>Начать заново</button></Notice>}
      {failure && <div className="mb-6"><ErrorSummary message={failure.message} fields={failure.fields} /></div>}

      <div className="grid gap-5 sm:grid-cols-2">
        {step === 0 && <>
          {prefills.length > 0 && (
            <SelectField id="prefill" className="sm:col-span-2" label="Кого записываем" placeholder="Нового спортсмена" options={prefills.map((p) => ({ value: p.id, label: p.label }))} hint="Данные подставим из профиля"
              onChange={(e) => { const p = prefills.find((x) => x.id === e.target.value); if (p) reset({ ...getValues(), ...p.values }); }} />
          )}
          <SelectField {...reg("submitterRole")} className="sm:col-span-2" label="Вы кто?" placeholder="Выберите" options={Object.entries(SUBMITTER_LABELS).map(([value, label]) => ({ value, label }))} />
          <InputField {...reg("submitterName")} className="sm:col-span-2" label="Ваши имя и фамилия" autoComplete="name" />
          <InputField {...reg("submitterPhone")} label="Телефон" type="tel" inputMode="tel" autoComplete="tel" placeholder="+7 900 000-00-00" />
          <InputField {...reg("submitterEmail")} label="Email" type="email" inputMode="email" autoComplete="email" hint="Сюда придёт решение" />
        </>}
        {step === 1 && <>
          <InputField {...reg("lastName")} label="Фамилия" autoComplete="off" />
          <InputField {...reg("firstName")} label="Имя" autoComplete="off" />
          <InputField {...reg("middleName")} label="Отчество" optional autoComplete="off" />
          <InputField {...reg("birthDate")} label="Дата рождения" type="date" hint={group ? `Группа ${AGE_GROUPS[group].label}` : group === null ? `На дату старта должно быть ${AGE_RANGE_TEXT}` : undefined} />
          <SelectField {...reg("gender")} label="Пол" placeholder="Выберите" options={[{ value: "MALE", label: "Мужской" }, { value: "FEMALE", label: "Женский" }]} />
          <InputField {...reg("city")} label="Город" autoComplete="address-level2" />
          <InputField {...reg("athleteEmail")} className="sm:col-span-2" label="Email спортсмена" type="email" inputMode="email" autoComplete="off" hint={role === "SELF" ? "Для входа в кабинет" : "Для входа в кабинет. Нужен отдельный адрес, не ваш"} />
        </>}
        {step === 2 && <>
          <InputField {...reg("weightKg")} label="Вес, кг" type="number" step="0.1" inputMode="decimal" hint={suggested ? `Ближайшая категория: ${suggested} кг` : undefined} />
          <SelectField {...reg("weightCategory")} label="Категория" placeholder="Выберите" options={categories.map((c) => ({ value: c.label, label: `${c.label} кг` }))} hint="Окончательно на взвешивании" />
          <SelectField {...reg("rank")} label="Разряд" placeholder="Выберите" options={[...Object.entries(RANK_LABELS).map(([value, label]) => ({ value, label })), { value: RANK_UNSURE, label: "Не уверен, опишу словами" }]} />
          <InputField {...reg("experienceYears")} label="Лет в дзюдо" type="number" inputMode="numeric" min={0} />
          <InputField {...reg("club")} className="sm:col-span-2" label="Клуб или школа" />
          <TextareaField {...reg("comment")} className="sm:col-span-2" label="Комментарий" optional={rank !== RANK_UNSURE} hint="Разряд словами, вопросы, пожелания. О здоровье здесь не пишите, спросим отдельно" />
        </>}
        {step === 3 && <>
          <InputField {...reg("emergencyContactName")} label="Экстренный контакт" hint="Кому звонить, если что-то случилось" />
          <InputField {...reg("emergencyContactPhone")} label="Телефон контакта" type="tel" inputMode="tel" placeholder="+7 900 000-00-00" />
          <div className="space-y-2 sm:col-span-2">
            <CheckField {...reg("consentParent")} label={adult ? "Спортсмену уже 18 лет, на участие согласен" : role === "PARENT" ? "Я родитель или законный представитель и согласен на участие" : "Родитель или законный представитель согласен на участие"} />
            <CheckField {...reg("consentData")} label="Согласен на обработку данных спортсмена для участия в мероприятии" />
          </div>
        </>}
        <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden"><label>Не заполняйте это поле<input tabIndex={-1} autoComplete="off" value={trap} onChange={(e) => setTrap(e.target.value)} /></label></div>
      </div>

      <div className="sticky bottom-[calc(4.1rem+env(safe-area-inset-bottom))] z-20 -mx-5 mt-8 flex gap-3 border-t border-line bg-bg px-5 py-3 md:static md:mx-0 md:px-0">
        {step > 0 ? <Button variant="outline" onClick={() => go(step - 1)}>Назад</Button> : <Button asChild variant="outline"><Link href="/events">К календарю</Link></Button>}
        {last ? <Button key="send" type="submit" className="flex-1" loading={isSubmitting}>Отправить заявку</Button> : <Button key="next" className="flex-1" onClick={next}>Дальше</Button>}
      </div>
    </form>
  );
}
