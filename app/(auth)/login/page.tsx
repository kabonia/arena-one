import type { Metadata } from "next";
import Link from "next/link";
import { loginAction } from "@/app/(auth)/actions";
import { ActionForm, FormInput, SubmitButton } from "@/components/forms/action-form";

export const metadata: Metadata = { title: "Вход" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <>
      <h1 className="display mb-8 text-6xl">Вход</h1>
      <ActionForm action={loginAction} label="Вход">
        <input type="hidden" name="next" value={typeof next === "string" ? next : ""} />
        <FormInput name="email" label="Email" type="email" inputMode="email" autoComplete="username" />
        <FormInput name="password" label="Пароль" type="password" autoComplete="current-password" />
        <SubmitButton size="full">Войти</SubmitButton>
      </ActionForm>
      <div className="mt-6 flex flex-wrap justify-between gap-x-6">
        <Link href="/forgot" className="flex min-h-11 items-center font-semibold text-accent hover:underline">Забыли пароль?</Link>
        <Link href="/register" className="flex min-h-11 items-center font-semibold text-accent hover:underline">Создать кабинет</Link>
      </div>
    </>
  );
}
