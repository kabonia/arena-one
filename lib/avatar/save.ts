import "server-only";
import type { Actor } from "@/lib/auth/guards";
import { getOwnedItems } from "@/lib/athletes/queries";
import { catalogItem, SLOTS, type Loadout } from "@/lib/avatar/catalog";
import { legendaryCount, MAX_LEGENDARY } from "@/lib/avatar/compose";
import { findLook } from "@/lib/avatar/looks";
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

/** Готовый образ поверх сборки: сами предметы остаются, к ним можно вернуться. */
export async function saveLook(actor: Pick<Actor, "id">, code: string): Promise<Result<null>> {
  const look = findLook(code);
  if (!look) return fail("VALIDATION", "Такого образа нет", { look: "Выбери образ из списка" });
  if (!(await getOwnedItems(actor.id)).includes(look.item)) return fail("FORBIDDEN", `«${look.name}» ещё не открыт`, { look: "Образ закрыт" });
  await db.$transaction(async (tx) => {
    if (!(await tx.avatarConfig.findUnique({ where: { userId: actor.id } }))) await saveLoadout(tx, actor.id);
    await tx.avatarConfig.update({ where: { userId: actor.id }, data: { look: look.code } });
  });
  return ok(null);
}
