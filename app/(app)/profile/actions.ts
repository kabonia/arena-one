"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { changePassword, changePasswordSchema, inviteParent, inviteParentSchema, profileSchema, revokeSessions, updateProfile } from "@/lib/auth/account";
import { authorize } from "@/lib/auth/guards";
import { limitByIp } from "@/lib/auth/rate-limit";
import { signIn, signOut } from "@/lib/auth/session";
import { ok, type Result } from "@/lib/result";
import { formToObject, parseInput } from "@/lib/validation";

const anyone = () => authorize("ATHLETE", "PARENT", "COACH", "ADMIN");

export async function saveProfileAction(form: FormData): Promise<Result<unknown>> {
  const actor = await anyone();
  if (!actor.ok) return actor;
  const input = parseInput(profileSchema, formToObject(form));
  if (!input.ok) return input;
  const result = await updateProfile(actor.data, input.data);
  if (result.ok) revalidatePath("/profile");
  return result;
}

export async function changePasswordAction(form: FormData): Promise<Result<unknown>> {
  const actor = await anyone();
  if (!actor.ok) return actor;
  const limited = await limitByIp("login", actor.data.id);
  if (limited) return limited;
  const input = parseInput(changePasswordSchema, formToObject(form));
  if (!input.ok) return input;
  const changed = await changePassword(actor.data, input.data);
  if (!changed.ok) return changed;
  // Старые сессии отозваны, эту открываем заново с новым паролем
  await signIn("credentials", { email: changed.data.email, password: input.data.password, redirect: false });
  return ok(null);
}

export async function inviteParentAction(form: FormData): Promise<Result<unknown>> {
  const actor = await authorize("ATHLETE");
  if (!actor.ok) return actor;
  const limited = await limitByIp("token", "parent");
  if (limited) return limited;
  const input = parseInput(inviteParentSchema, formToObject(form));
  if (!input.ok) return input;
  const result = await inviteParent(actor.data, input.data);
  if (result.ok) revalidatePath("/profile");
  return result;
}

export async function revokeAllAction() {
  const actor = await anyone();
  if (actor.ok) await revokeSessions(actor.data.id);
  await signOut({ redirect: false });
  redirect("/login");
}
