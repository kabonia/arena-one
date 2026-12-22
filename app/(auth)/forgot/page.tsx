import type { Metadata } from "next";
import Link from "next/link";
import { forgotAction } from "@/app/(auth)/actions";
import { ActionForm, FormInput, SubmitButton } from "@/components/forms/action-form";
import { Notice } from "@/components/ui/status";

export const metadata: Metadata = { title: "Восстановление пароля" };

export default async function ForgotPage({ searchParams }: { searchParams: Promise<{ sent?: string }> }) {
  const { sent } = await searchParams;
  return (
    <>
      <h1 className="display mb-8 text-6xl">Новый пароль</h1>
      {sent ? <Notice tone="ok" title="Проверьте почту">Если такой email есть, письмо со ссылкой уже в пути. Ссылка работает 1 час.</Notice> : (
        <ActionForm action={forgotAction} label="Восстановление пароля"><FormInput name="email" label="Email" type="email" inputMode="email" autoComplete="username" /><SubmitButton size="full">Прислать ссылку</SubmitButton></ActionForm>
      )}
      <Link href="/login" className="mt-6 flex min-h-11 items-center font-semibold text-accent hover:underline">Вернуться ко входу</Link>
    </>
  );
}
