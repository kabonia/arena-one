"use server";

import { revalidatePath } from "next/cache";
import { authorize } from "@/lib/auth/guards";
import { loadoutSchema, type Loadout } from "@/lib/avatar/catalog";
import { saveAvatar } from "@/lib/avatar/save";
import type { Result } from "@/lib/result";
import { parseInput } from "@/lib/validation";

export async function saveAvatarAction(raw: Loadout): Promise<Result<null>> {
  const actor = await authorize("ATHLETE");
  if (!actor.ok) return actor;
  const input = parseInput(loadoutSchema, raw);
  if (!input.ok) return input;
  const result = await saveAvatar(actor.data, input.data);
  if (result.ok) revalidatePath("/cabinet", "layout");
  return result;
}
