import "server-only";
import type { Actor } from "@/lib/auth/guards";
import { getOwnedItems } from "@/lib/athletes/queries";
import { catalogItem, SLOTS, type Loadout } from "@/lib/avatar/catalog";
import { legendaryCount, MAX_LEGENDARY } from "@/lib/avatar/compose";
import { db } from "@/lib/db";
import { saveLoadout } from "@/lib/gamification/progress";
import { fail, ok, type Result } from "@/lib/result";

/** Клиенту не верим: слот, право на предмет и лимит легендарных проверяются здесь. */
export async function saveAvatar(actor: Pick<Actor, "id">, loadout: Loadout): Promise<Result<null>> {
  const owned = new Set(await getOwnedItems(actor.id));
  for (const slot of SLOTS) {
    const item = catalogItem(loadout[slot]);
    if (!item || item.slot !== slot) return fail("VALIDATION", "Такого предмета нет", { [slot]: "Выбери предмет из списка" });
    if (!owned.has(item.code)) return fail("FORBIDDEN", `«${item.name}» ещё не открыт`, { [slot]: "Предмет закрыт" });
  }
  if (legendaryCount(loadout) > MAX_LEGENDARY) return fail("VALIDATION", `Больше ${MAX_LEGENDARY} легендарных предметов сразу надеть нельзя`);
  await db.$transaction((tx) => saveLoadout(tx, actor.id, loadout));
  return ok(null);
}
