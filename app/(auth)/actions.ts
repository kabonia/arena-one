"use server";

import { AuthError } from "next-auth";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import {
  athleteOnboardingSchema, coachOnboardingSchema, forgotSchema, onboardAthlete, onboardCoach, registerSchema, registerUser, requestReset, setPasswordByToken, setPasswordSchema,
} from "@/lib/auth/account";
import { actorByEmail, getActor, homeOf } from "@/lib/auth/guards";
import { safeNext } from "@/lib/auth/permissions";
import { limitByIp } from "@/lib/auth/rate-limit";
import { signIn, signOut } from "@/lib/auth/session";
import { log } from "@/lib/log";
import { fail, ok, type Result } from "@/lib/result";
import { formToObject, parseInput } from "@/lib/validation";

async function enter(email: string, password: string): Promise<Result<null>> {
  try {
    await signIn("credentials", { email, password, redirect: false });
    return ok(null);
  } catch (error) {
    if (!(error instanceof AuthError)) throw error;
    if ("code" in error && error.code === "rate_limited") return fail("RATE_LIMITED", "Слишком много попыток. Подождите 10 минут.");
    return fail("UNAUTHORIZED", "Email или пароль не подошли");
  }
}

/** Ведём сразу в нужный раздел: редирект действия на /me оставил бы /me в адресной строке. */
async function land(email: string, next?: string): Promise<never> {
  const target = safeNext(next);
  redirect(target === "/me" ? homeOf(await actorByEmail(email)) : target);
}

const loginSchema = z.object({ email: z.string({ error: "Введите email" }).trim(), password: z.string({ error: "Введите пароль" }), next: z.string().optional() });
export async function loginAction(form: FormData): Promise<Result<unknown>> {
  const input = parseInput(loginSchema, formToObject(form));
  if (!input.ok) return input;
  const entered = await enter(input.data.email, input.data.password);
  if (!entered.ok) return entered;
  return land(input.data.email, input.data.next);
}

export async function registerAction(form: FormData): Promise<Result<unknown>> {
  const limited = await limitByIp("register");
  if (limited) return limited;
  const input = parseInput(registerSchema, formToObject(form));
  if (!input.ok) return input;
  const created = await registerUser(input.data);
  if (!created.ok) return created;
  const entered = await enter(input.data.email, input.data.password);
  if (!entered.ok) return entered;
  redirect("/onboarding");
}

export async function forgotAction(form: FormData): Promise<Result<unknown>> {
  const limited = await limitByIp("recovery");
  if (limited) return limited;
  const input = parseInput(forgotSchema, formToObject(form));
  if (!input.ok) return input;
  // После ответа: по времени ожидания нельзя понять, есть ли такой адрес
  after(() => requestReset(input.data).catch((error: unknown) => log.error("auth.reset_failed", { error })));
  redirect("/forgot?sent=1");
}

async function setPassword(kind: "INVITE" | "PASSWORD_RESET", form: FormData): Promise<Result<unknown>> {
  const limited = await limitByIp("token");
  if (limited) return limited;
  const input = parseInput(setPasswordSchema, formToObject(form));
  if (!input.ok) return input;
  const done = await setPasswordByToken(kind, input.data);
  if (!done.ok) return done;
  const entered = await enter(done.data.email, input.data.password);
  if (!entered.ok) return entered;
  return land(done.data.email);
}
export async function acceptInviteAction(form: FormData) { return setPassword("INVITE", form); }
export async function resetPasswordAction(form: FormData) { return setPassword("PASSWORD_RESET", form); }

export async function onboardAthleteAction(form: FormData): Promise<Result<unknown>> {
  const actor = await getActor();
  if (actor?.role !== "ATHLETE") return fail("FORBIDDEN", "Недостаточно прав");
  // Второй раз анкету не меняем: дату рождения и вес дальше ведут организатор и тренер
  if (actor.onboarded) redirect("/cabinet");
  const input = parseInput(athleteOnboardingSchema, formToObject(form));
  if (!input.ok) return input;
  const done = await onboardAthlete(actor, input.data);
  if (!done.ok) return done;
  redirect("/cabinet");
}

export async function onboardCoachAction(form: FormData): Promise<Result<unknown>> {
  const actor = await getActor();
  if (actor?.role !== "COACH") return fail("FORBIDDEN", "Недостаточно прав");
  if (actor.onboarded) redirect("/onboarding");
  const input = parseInput(coachOnboardingSchema, formToObject(form));
  if (!input.ok) return input;
  const done = await onboardCoach(actor, input.data);
  if (done.ok) revalidatePath("/onboarding");
  return done;
}

export async function logoutAction() {
  await signOut({ redirectTo: "/" });
}
