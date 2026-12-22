"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useRef, useState, useTransition, type ComponentProps, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { CheckField, ErrorSummary, InputField, SelectField, TextareaField } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import type { AppError, Result } from "@/lib/result";

export type FormAction = (form: FormData) => Promise<Result<unknown>>;
type State = { error: AppError | null; pending: boolean };
const FormContext = createContext<State>({ error: null, pending: false });
export const useFormState = () => useContext(FormContext);

type Props = { action: FormAction; children: ReactNode; success?: string; className?: string; resetOnSuccess?: boolean; onSuccess?: () => void; label?: string };

/**
 * Форма поверх server action. Ввод не теряется при ошибке: действие вызываем сами,
 * потому что <form action> в React 19 очищает поля.
 */
export function ActionForm({ action, children, success, className, resetOnSuccess, onSuccess, label }: Props) {
  const [error, setError] = useState<AppError | null>(null);
  const [pending, start] = useTransition();
  const ref = useRef<HTMLFormElement>(null);
  const toast = useToast();
  const router = useRouter();

  const run = () => start(async () => {
    const form = ref.current;
    if (!form) return;
    let result: Result<unknown>;
    try {
      result = await action(new FormData(form));
    } catch (e) {
      // redirect() из действия приходит исключением и должен дойти до роутера
      if (e instanceof Error && "digest" in e && String(e.digest).startsWith("NEXT_")) throw e;
      toast({ tone: "error", text: "Не сохранилось: нет связи. Данные на месте.", retry: run });
      return;
    }
    // Действие закончилось редиректом: ответа нет
    if (!result) return;
    if (!result.ok) {
      setError(result.error);
      requestAnimationFrame(() => (form.querySelector<HTMLElement>("[aria-invalid='true']") ?? form.querySelector<HTMLElement>("[data-error-summary]"))?.focus());
      return;
    }
    setError(null);
    if (resetOnSuccess) form.reset();
    if (success) toast({ tone: "ok", text: success });
    onSuccess?.();
    router.refresh();
  });

  return (
    <FormContext.Provider value={{ error, pending }}>
      <form ref={ref} noValidate aria-label={label} className={className ?? "space-y-5"} onSubmit={(e) => { e.preventDefault(); run(); }}>
        {error && <ErrorSummary message={error.message} fields={error.fields} />}
        {children}
      </form>
    </FormContext.Provider>
  );
}

type Named<T> = Omit<T, "id" | "error"> & { name: string; id?: string };
const useError = (name: string) => useFormState().error?.fields?.[name];

export const FormInput = ({ name, id = name, ...props }: Named<ComponentProps<typeof InputField>>) => <InputField id={id} name={name} error={useError(name)} {...props} />;
export const FormSelect = ({ name, id = name, ...props }: Named<ComponentProps<typeof SelectField>>) => <SelectField id={id} name={name} error={useError(name)} {...props} />;
export const FormTextarea = ({ name, id = name, ...props }: Named<ComponentProps<typeof TextareaField>>) => <TextareaField id={id} name={name} error={useError(name)} {...props} />;
export const FormCheck = ({ name, id = name, ...props }: Named<ComponentProps<typeof CheckField>>) => <CheckField id={id} name={name} error={useError(name)} {...props} />;
export function SubmitButton({ children, ...props }: ComponentProps<typeof Button>) {
  const { pending } = useFormState();
  return <Button type="submit" loading={pending} {...props}>{children}</Button>;
}
