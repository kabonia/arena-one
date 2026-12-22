import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { logoutAction, onboardCoachAction } from "@/app/(auth)/actions";
import { AthleteOnboarding } from "@/components/auth/athlete-onboarding";
import { ActionForm, FormInput, FormTextarea, SubmitButton } from "@/components/forms/action-form";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/status";
import { getActor } from "@/lib/auth/guards";
import { HOME } from "@/lib/auth/permissions";
import { DEFAULT_LOADOUT } from "@/lib/avatar/catalog";
import { avatarSvg } from "@/lib/avatar/render";
import { STARTERS } from "@/lib/avatar/starters";

export const metadata: Metadata = { title: "Знакомство" };

export default async function OnboardingPage() {
  const actor = await getActor();
  if (!actor) redirect("/login");
  if (actor.role === "ATHLETE" && !actor.onboarded) {
    const starters = await Promise.all(Object.entries(STARTERS).map(async ([code, s]) => ({ code, name: s.name, svg: await avatarSvg({ ...DEFAULT_LOADOUT, ...s.items }) })));
    return <AthleteOnboarding starters={starters} />;
  }
  if (actor.role === "COACH" && !actor.onboarded) return (
    <>
      <h1 className="display mb-3 text-6xl">О вас</h1>
      <p className="mb-8 text-muted">Администратор проверит анкету и откроет кабинет тренера.</p>
      <ActionForm action={onboardCoachAction} label="Анкета тренера">
        <FormTextarea name="bio" label="Коротко о себе" hint="Опыт, звания, с кем работаете" />
        <FormInput name="disciplines" label="Дисциплины" hint="Через запятую: тачи-ваза, ОФП" />
        <FormInput name="cities" label="Города" hint="Через запятую" />
        <SubmitButton size="full">Отправить анкету</SubmitButton>
      </ActionForm>
    </>
  );
  if (actor.role === "COACH" && actor.status !== "ACTIVE") return (
    <>
      <h1 className="display mb-6 text-6xl">Анкета на проверке</h1>
      <Notice tone="warn" title="Ждём подтверждения">Администратор проверит анкету и откроет кабинет. Загляните сюда позже.</Notice>
      <div className="mt-8 flex gap-3"><Button asChild variant="outline"><Link href="/events">Открыть календарь</Link></Button><form action={logoutAction}><Button type="submit" variant="ghost">Выйти</Button></form></div>
    </>
  );
  redirect(HOME[actor.role]);
}
