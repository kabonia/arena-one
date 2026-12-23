import { describe, expect, it } from "vitest";
import { GET } from "@/app/api/avatar/[userId]/route";
import { saveAvatarAction, saveLookAction } from "@/app/(app)/cabinet/avatar/actions";
import { getAvatar, getLoadout, getOwnedItems } from "@/lib/athletes/queries";
import { CATALOG, DEFAULT_LOADOUT, SLOTS, type Loadout } from "@/lib/avatar/catalog";
import { db } from "@/lib/db";
import { loginAs } from "@/tests/support/context";
import { makeAthlete, makeParent } from "@/tests/support/factory";

const own = async (userId: string, codes: string[]) => { const items = await db.avatarItem.findMany({ where: { code: { in: codes } } }); await db.userAvatarItem.createMany({ data: items.map((i) => ({ userId, itemId: i.id })), skipDuplicates: true }); };
const legendary = CATALOG.filter((i) => i.rarity === "legendary");

describe("сохранение аватара", () => {
  it("открытые предметы сохраняются и читаются обратно", async () => {
    const user = await makeAthlete();
    loginAs(user);
    const loadout: Loadout = { ...DEFAULT_LOADOUT, tissue: "tissue-bone", backdrop: "backdrop-tatami" };
    expect(await saveAvatarAction(loadout)).toEqual({ ok: true, data: null });
    expect(await getLoadout(user.id)).toEqual(loadout);
  });
  it("закрытый предмет не надеть, прежний образ остаётся", async () => {
    const user = await makeAthlete();
    loginAs(user);
    const closed = legendary[0]!;
    expect(await saveAvatarAction({ ...DEFAULT_LOADOUT, [closed.slot]: closed.code })).toMatchObject({ error: { code: "FORBIDDEN", fields: { [closed.slot]: "Предмет закрыт" } } });
    expect(await getLoadout(user.id)).toEqual(DEFAULT_LOADOUT);
  });
  it("предмет не в свой слот и выдуманный", async () => {
    loginAs(await makeAthlete());
    expect(await saveAvatarAction({ ...DEFAULT_LOADOUT, belt: DEFAULT_LOADOUT.gi })).toMatchObject({ error: { code: "VALIDATION" } });
    expect(await saveAvatarAction({ ...DEFAULT_LOADOUT, aura: "aura-god" })).toMatchObject({ error: { code: "VALIDATION" } });
    expect(await saveAvatarAction({ aura: "aura-none" } as Loadout)).toMatchObject({ error: { code: "VALIDATION" } });
  });
  it("два легендарных можно, три нельзя", async () => {
    const user = await makeAthlete();
    loginAs(user);
    const bySlot = SLOTS.flatMap((slot) => legendary.filter((i) => i.slot === slot).slice(0, 1)).slice(0, 3);
    await own(user.id, bySlot.map((i) => i.code));
    const wear = (count: number) => saveAvatarAction({ ...DEFAULT_LOADOUT, ...Object.fromEntries(bySlot.slice(0, count).map((i) => [i.slot, i.code])) });
    expect(await wear(2)).toEqual({ ok: true, data: null });
    expect(await wear(3)).toMatchObject({ error: { code: "VALIDATION", message: "Больше 2 легендарных предметов сразу надеть нельзя" } });
  });
  it("новичку открыт ровно стартовый набор", async () => {
    const user = await makeAthlete();
    expect((await getOwnedItems(user.id)).sort()).toEqual(["aura-none", "backdrop-flat", "backdrop-tatami", "belt-white", "exo-none", "frame-lite", "gi-standard", "ocular-none", "tissue-ash", "tissue-bone"]);
  });
});

describe("готовый образ", () => {
  it("стартовый открыт сразу, сборка под ним сохраняется, сохранение сборки его снимает", async () => {
    const user = await makeAthlete();
    loginAs(user);
    const loadout: Loadout = { ...DEFAULT_LOADOUT, tissue: "tissue-bone" };
    await saveAvatarAction(loadout);
    expect(await saveLookAction({ look: "look-start-f" })).toEqual({ ok: true, data: null });
    expect(await getAvatar(user.id)).toEqual({ loadout, look: "look-start-f" });
    await saveAvatarAction(loadout);
    expect(await getAvatar(user.id)).toEqual({ loadout, look: null });
  });
  it("открывается вместе со своим предметом", async () => {
    const user = await makeAthlete();
    loginAs(user);
    expect(await saveLookAction({ look: "look-champion-m" })).toMatchObject({ error: { code: "FORBIDDEN", fields: { look: "Образ закрыт" } } });
    expect((await getAvatar(user.id)).look).toBeNull();
    await own(user.id, ["exo-champion"]);
    expect(await saveLookAction({ look: "look-champion-m" })).toEqual({ ok: true, data: null });
  });
  it("выдуманный образ, гость и чужая роль получают отказ", async () => {
    const user = await makeAthlete();
    expect(await saveLookAction({ look: "look-start-m" })).toMatchObject({ error: { code: "UNAUTHORIZED" } });
    loginAs(await makeParent(user.id));
    expect(await saveLookAction({ look: "look-start-m" })).toMatchObject({ error: { code: "FORBIDDEN" } });
    loginAs(user);
    expect(await saveLookAction({ look: "look-god" })).toMatchObject({ error: { code: "VALIDATION" } });
    expect(await saveLookAction({} as { look: string })).toMatchObject({ error: { code: "VALIDATION" } });
  });
});

describe("картинка аватара", () => {
  const png = async (userId: string, query = "") => GET(new Request(`http://localhost/api/avatar/${userId}${query}`), { params: Promise.resolve({ userId }) });
  it("гостю и чужим закрыта, своим PNG нужной ширины", async () => {
    const user = await makeAthlete();
    expect((await png(user.id)).status).toBe(401);
    loginAs(await makeAthlete());
    expect((await png(user.id)).status).toBe(403);
    loginAs(await makeParent(user.id));
    const res = await png(user.id, "?w=256");
    expect([res.status, res.headers.get("content-type"), res.headers.get("cache-control")]).toEqual([200, "image/png", "private, max-age=300"]);
    expect(Buffer.from(await res.arrayBuffer()).readUInt32BE(16)).toBe(256);
    expect(Buffer.from(await (await png(user.id, "?w=99999")).arrayBuffer()).readUInt32BE(16)).toBe(96);
  });
});
