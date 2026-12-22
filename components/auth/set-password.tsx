import Link from "next/link";
import { ActionForm, FormInput, SubmitButton, type FormAction } from "@/components/forms/action-form";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export function SetPassword({ title, token, valid, action, hello }: { title: string; token: string; valid: boolean; action: FormAction; hello?: string }) {
  if (!valid) return <><h1 className="sr-only">{title}</h1><EmptyState title="Ссылка не работает" text="Она устарела или уже использована. Запросите новую по своему email." action={<Button asChild><Link href="/forgot">Прислать новую ссылку</Link></Button>} /></>;
  return (
    <>
      <h1 className="display mb-3 text-6xl">{title}</h1>
      {hello && <p className="mb-8 text-lg">{hello}</p>}
      <ActionForm action={action} label={title}>
        <input type="hidden" name="token" value={token} />
        <FormInput name="password" label="Пароль" type="password" autoComplete="new-password" hint="Минимум 10 символов" />
        <FormInput name="repeat" label="Пароль ещё раз" type="password" autoComplete="new-password" />
        <SubmitButton size="full">Сохранить и войти</SubmitButton>
      </ActionForm>
    </>
  );
}
