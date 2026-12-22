"use server";

import { authorize } from "@/lib/auth/guards";
import { createPreorder, preorderSchema } from "@/lib/merch/service";
import { fail } from "@/lib/result";
import { formToObject, parseInput } from "@/lib/validation";

export async function preorderAction(form: FormData) {
  const actor = await authorize("ATHLETE");
  if (!actor.ok) return actor.error.code === "UNAUTHORIZED" ? fail("UNAUTHORIZED", "Войди в кабинет спортсмена, чтобы оформить предзаказ") : fail("FORBIDDEN", "Предзаказ оформляет спортсмен из своего кабинета");
  const input = parseInput(preorderSchema, formToObject(form));
  return input.ok ? createPreorder(actor.data, input.data) : input;
}
