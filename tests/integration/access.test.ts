import type { Role } from "@prisma/client";
import { describe, expect, it } from "vitest";
import * as admin from "@/app/(app)/admin/actions";
import * as avatar from "@/app/(app)/cabinet/avatar/actions";
import * as coach from "@/app/(app)/coach/actions";
import * as profile from "@/app/(app)/profile/actions";
import * as merch from "@/app/(public)/merch/actions";
import { authorize, canAccessAthlete, canSeeAvatar, canSeeLeaderboard, getActor, loadActor, requirePage } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { loginAs } from "@/tests/support/context";
import { actorOf, book, formData, makeAthlete, makeCoach, makeEvent, makeParent, makeUser } from "@/tests/support/factory";
import { redirectOf } from "@/tests/support/redirect";

type Action = (...args: unknown[]) => Promise<{ ok: boolean; error?: { code: string } }>;
type Signed = Exclude<Role, "AGENT">;
const ROLES: Signed[] = ["ATHLETE", "PARENT", "COACH", "ADMIN"];
/** Каждое действие каждого раздела: новое без проверки роли сюда попадёт само и уронит тест. */
const ACTIONS = (([["admin", admin, ["ADMIN"]], ["coach", coach, ["COACH", "ADMIN"]], ["avatar", avatar, ["ATHLETE"]], ["merch", merch, ["ATHLETE"]]] as [string, object, Signed[]][])
  .flatMap(([section, module, roles]) => Object.entries(module).map(([name, action]) => ({ name: `${section}.${name}`, action: action as Action, roles }))));
const member = (role: Signed) => (role === "ATHLETE" ? makeAthlete() : role === "COACH" ? makeCoach() : makeUser(role));

describe("серверные действия под чужими ролями", () => {
  it("список действий не пуст", () => expect(ACTIONS.length).toBeGreaterThan(28));
  it.each(ACTIONS)("$name: гость", async ({ action }) => expect(await action(new FormData(), new FormData())).toMatchObject({ ok: false, error: { code: "UNAUTHORIZED" } }));
  it.each(ACTIONS.flatMap((a) => ROLES.filter((r) => !a.roles.includes(r)).map((role) => ({ ...a, role }))))("$name: $role", async ({ action, role }) => {
    loginAs(await member(role));
    expect(await action(new FormData(), new FormData())).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } });
  });
  it.each(ACTIONS.filter((a) => a.roles.includes("COACH")))("$name: тренер без подтверждения", async ({ action }) => {
    loginAs(await makeCoach({ status: "PENDING" }));
    expect(await action(new FormData(), new FormData())).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } });
  });
  it.each([profile.saveProfileAction, profile.changePasswordAction, profile.inviteParentAction])("профиль: гость, %s", async (action) => expect(await action(new FormData())).toMatchObject({ error: { code: "UNAUTHORIZED" } }));
  it.each(["PARENT", "COACH", "ADMIN"] as const)("родителя зовёт только спортсмен, не %s", async (role) => { loginAs(await member(role)); expect(await profile.inviteParentAction(new FormData())).toMatchObject({ error: { code: "FORBIDDEN" } }); });

  it("тренер не трогает чужого спортсмена и чужой сбор", async () => {
    const [mine, stranger] = [await makeCoach(), await makeAthlete()];
    const event = await makeEvent({ inDays: -1 });
    const booking = await book(event.id, stranger.id);
    loginAs(mine);
    const metric = formData({ WEIGHT: 64, body: "x", achievementId: "x", metricId: "x", value: 1 });
    for (const action of [coach.recordMetricsAction, coach.correctMetricAction, coach.addNoteAction, coach.awardAction]) expect(await action(stranger.id, metric)).toMatchObject({ error: { code: "FORBIDDEN" } });
    expect(await coach.rateTechniqueAction(stranger.id, { tagId: "x", level: 1 })).toMatchObject({ error: { code: "FORBIDDEN" } });
    expect(await coach.summaryAction(stranger.id, 30)).toMatchObject({ error: { code: "FORBIDDEN" } });
    expect(await coach.attendanceAction({ bookingId: booking.id, date: event.startDate.toISOString().slice(0, 10), present: "true" })).toMatchObject({ error: { code: "FORBIDDEN" } });
    expect(await coach.announceAction(event.id, formData({ body: "x" }))).toMatchObject({ error: { code: "FORBIDDEN" } });
    expect(await db.metric.count({ where: { athleteId: stranger.id } })).toBe(0);
  });
});

describe("роль всегда из базы", () => {
  it("токен со старой ролью прав не даёт", async () => {
    const user = await makeAthlete();
    loginAs({ ...user, role: "ADMIN" });
    expect(await authorize("ADMIN")).toMatchObject({ error: { code: "FORBIDDEN" } });
    expect(await getActor()).toMatchObject({ id: user.id, role: "ATHLETE", onboarded: true });
  });
  it.each([
    ["отозван", { sessionVersion: 5 }, 4], ["заблокирован", { status: "BLOCKED" as const }, 0], ["удалён", { deletedAt: new Date() }, 0],
  ])("%s: сессия больше не действует", async (_, data, version) => expect(await loadActor((await makeUser("ADMIN", data)).id, version)).toBeNull());
  it("агент и неизвестный", async () => { expect(await loadActor((await makeUser("AGENT")).id, 0)).toBeNull(); expect(await loadActor("нет", 0)).toBeNull(); });
});

describe("страницы", () => {
  const open = (...roles: Signed[]) => redirectOf(() => requirePage("/cabinet/progress", ...roles));
  it("гость идёт на вход и вернётся обратно", async () => expect(await open("ATHLETE")).toBe("/login?next=%2Fcabinet%2Fprogress"));
  it("чужая роль", async () => { loginAs(await makeUser("PARENT")); expect(await open("ATHLETE")).toBe("/no-access"); });
  it("без анкеты и без подтверждения: знакомство", async () => {
    loginAs(await makeUser("ATHLETE")); expect(await open("ATHLETE")).toBe("/onboarding");
    loginAs(await makeCoach({ status: "PENDING" })); expect(await open("COACH")).toBe("/onboarding");
  });
  it("своя роль проходит", async () => { loginAs(await makeAthlete()); expect(await open("ATHLETE")).toBeNull(); });
});

describe("связь с конкретным спортсменом", () => {
  it("спортсмен: только он сам", async () => {
    const [me, other] = [await makeAthlete(), await makeAthlete()];
    expect([await canAccessAthlete(actorOf(me), me.id, "metrics", "read"), await canAccessAthlete(actorOf(me), other.id, "metrics", "read"), await canAccessAthlete(actorOf(me), me.id, "metrics", "write")]).toEqual([true, false, false]);
  });
  it("родитель: свой ребёнок и только чтение", async () => {
    const [child, other] = [await makeAthlete(), await makeAthlete()];
    const parent = actorOf(await makeParent(child.id));
    expect([await canAccessAthlete(parent, child.id, "metrics", "read"), await canAccessAthlete(parent, other.id, "metrics", "read"), await canAccessAthlete(parent, child.id, "metrics", "write"), await canAccessAthlete(parent, child.id, "avatar", "write")]).toEqual([true, false, false, false]);
  });
  it.each(["PENDING", "REVOKED"] as const)("родитель со связью %s ничего не видит", async (status) => {
    const child = await makeAthlete();
    expect(await canAccessAthlete(actorOf(await makeParent(child.id, status)), child.id, "athlete", "read")).toBe(false);
  });
  it("тренер: личный спортсмен и подтверждённый участник его сбора", async () => {
    const user = await makeCoach();
    const event = await makeEvent({ coachIds: [user.id] });
    const [own, guest, waiting, other] = [await makeAthlete({ coachId: user.id }), await makeAthlete(), await makeAthlete(), await makeAthlete()];
    await book(event.id, guest.id); await book(event.id, waiting.id, "WAITLIST");
    const can = (id: string) => canAccessAthlete(actorOf(user), id, "metrics", "write");
    expect([await can(own.id), await can(guest.id), await can(waiting.id), await can(other.id)]).toEqual([true, true, false, false]);
    expect(await canAccessAthlete(actorOf(await makeUser("ADMIN")), other.id, "metrics", "write")).toBe(true);
  });
  it("лидерборд и чужой аватар: только внутри общего сбора", async () => {
    const user = await makeCoach();
    const event = await makeEvent({ coachIds: [user.id] });
    const [a, b, outsider] = [await makeAthlete(), await makeAthlete(), await makeAthlete()];
    await book(event.id, a.id); await book(event.id, b.id, "COMPLETED"); await book(event.id, outsider.id, "WAITLIST");
    const viewers = { member: actorOf(a), outsider: actorOf(outsider), parent: actorOf(await makeParent(a.id)), stranger: actorOf(await makeParent(outsider.id)), coach: actorOf(user), otherCoach: actorOf(await makeCoach()), admin: actorOf(await makeUser("ADMIN")) };
    const seen = async (check: (actor: (typeof viewers)["member"]) => Promise<boolean>) => { const names: string[] = []; for (const [name, actor] of Object.entries(viewers)) if (await check(actor)) names.push(name); return names; };
    expect(await seen((actor) => canSeeLeaderboard(actor, event.id))).toEqual(["member", "parent", "coach", "admin"]);
    expect(await seen((actor) => canSeeAvatar(actor, b.id))).toEqual(["member", "parent", "coach", "admin"]);
    expect(await canSeeAvatar(viewers.outsider, outsider.id)).toBe(true);
  });
});
