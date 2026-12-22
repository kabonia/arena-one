import type { Metadata } from "next";
import Link from "next/link";
import { registerAction } from "@/app/(auth)/actions";
import { ActionForm, FormInput, FormSelect, SubmitButton } from "@/components/forms/action-form";

export const metadata: Metadata = { title: "Регистрация" };

export default function RegisterPage() {
  return (
    <>
      <h1 className="display mb-3 text-6xl">Создать кабинет</h1>
      <p className="mb-8 text-muted">Родителю регистрироваться не нужно: спортсмен пришлёт приглашение из своего профиля.</p>
      <ActionForm action={registerAction} label="Регистрация">
        <FormSelect name="role" label="Кто вы" placeholder="Выберите" options={[{ value: "ATHLETE", label: "Спортсмен" }, { value: "COACH", label: "Тренер" }]} />
        <div className="grid gap-5 sm:grid-cols-2"><FormInput name="firstName" label="Имя" autoComplete="given-name" /><FormInput name="lastName" label="Фамилия" autoComplete="family-name" /></div>
        <FormInput name="email" label="Email" type="email" inputMode="email" autoComplete="username" />
        <FormInput name="password" label="Пароль" type="password" autoComplete="new-password" hint="Минимум 10 символов. Удобно взять три случайных слова" />
        <SubmitButton size="full">Создать кабинет</SubmitButton>
      </ActionForm>
      <Link href="/login" className="mt-6 flex min-h-11 items-center font-semibold text-accent hover:underline">Уже есть кабинет? Войти</Link>
    </>
  );
}
