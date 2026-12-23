import { describe, expect, it } from "vitest";
import { assignCoachAction, bulkEventsAction, bulkUsersAction, completeEventAction, decideAction, deleteProgramAction, deleteUserAction, draftAction, inviteStaffAction, resendInviteAction, resetAvatarAction, saveCategoryAction, saveEventAction, savePageAction, saveProgramAction, verifyCoachAction } from "@/app/(app)/admin/actions";
import { auditFor, getEditablePage, listCategories, listPages, recentAudit } from "@/lib/admin/content";
import { activeCoaches, eventListSchema, getAdminEvent, listAdminEvents, previewEvents } from "@/lib/admin/events";
import { getUser, inviteFirstAdmin, listUsers, previewUsers, userListSchema } from "@/lib/admin/users";
import { setPasswordByToken } from "@/lib/auth/account";
import { getLoadout } from "@/lib/athletes/queries";
import { getPage } from "@/lib/content/queries";
import { addDays, isoDay, today } from "@/lib/dates";
import { db } from "@/lib/db";
import { getEventBySlug } from "@/lib/events/queries";
import { context, loginAs, mailsTo } from "@/tests/support/context";
import { book, formData, makeApplication, makeAthlete, makeCoach, makeEvent, makeParent, makeUser } from "@/tests/support/factory";
import { redirectOf } from "@/tests/support/redirect";
import { unique } from "@/tests/support/unique";

const asAdmin = async () => { const user = await makeUser("ADMIN"); loginAs(user); return user; };
const day = (shift: number) => isoDay(addDays(today(), shift));
const actions = async (entity: string, id: string) => (await auditFor(entity, id)).map((a) => a.action).reverse();
const card = (over: Record<string, unknown> = {}) => ({
  type: "CAMP", title: `Горный сбор ${unique()}`, city: "Сочи", address: "ул. Горная, 1", startDate: day(60), endDate: day(69), price: 45_000, lodgingPrice: 30_000, capacity: 20, level: "Любой", ageGroup: "U18", gender: "ANY",
  description: "Десять дней в горах", included: "Тренировки\n\nЗал\n", coverImage: "/covers/mountains.webp", ...over,
});
const idFrom = (path: string | null) => path!.split("/").at(-1)!;

describe("мероприятия", () => {
  it("создаёт черновик с программой, адресом и записью в журнале", async () => {
    const [admin, coach] = [await asAdmin(), await makeCoach()];
    const data = card({ coachIds: [coach.id] });
    const id = idFrom(await redirectOf(() => saveEventAction(null, formData(data))));
    const event = (await getAdminEvent(id))!;
    expect(event).toMatchObject({ published: false, title: data.title, slug: expect.stringMatching(/^gornyi-sbor-/), price: 45_000, lodgingPrice: 30_000, included: ["Тренировки", "Зал"], ageGroup: { code: "U18" }, coaches: [{ coachId: coach.id, role: "Старший тренер" }] });
    expect(new Set(event.program.map((p) => p.dayNumber)).size).toBe(10);
    const [entry] = await auditFor("Event", id);
    expect(entry).toMatchObject({ action: "event.created", actorId: admin.id, diff: { price: [null, 45_000], coachIds: [null, [coach.id]] } });
    expect(await getEventBySlug(event.slug)).toBeNull();
  });
  it("одинаковые названия: адреса разные", async () => {
    await asAdmin();
    const title = `Кубок ${unique()}`;
    const ids = [];
    for (let i = 0; i < 2; i++) ids.push(idFrom(await redirectOf(() => saveEventAction(null, formData(card({ title }))))));
    const slugs = (await db.event.findMany({ where: { id: { in: ids } }, orderBy: { createdAt: "asc" } })).map((e) => e.slug);
    expect(slugs[1]).toBe(`${slugs[0]}-2`);
  });
  it("правка: в журнале только изменившееся, лишние дни программы уходят", async () => {
    await asAdmin();
    const data = card();
    const id = idFrom(await redirectOf(() => saveEventAction(null, formData(data))));
    expect(await saveEventAction(id, formData({ ...data, price: 50_000, endDate: day(64) }))).toEqual({ ok: true, data: { id } });
    expect((await auditFor("Event", id))[0]!.diff).toEqual({ price: [45_000, 50_000], endDate: [`${day(69)}T00:00:00.000Z`, `${day(64)}T00:00:00.000Z`] });
    expect(Math.max(...(await getAdminEvent(id))!.program.map((p) => p.dayNumber))).toBe(5);
  });
  it("вместимость не меньше числа участников, даты и тренеры проверяются", async () => {
    await asAdmin();
    const event = await makeEvent();
    for (let i = 0; i < 2; i++) await book(event.id, (await makeAthlete()).id);
    expect(await saveEventAction(event.id, formData(card({ capacity: 1 })))).toMatchObject({ error: { fields: { capacity: "Уже подтверждено 2, меньше сделать нельзя" } } });
    expect(await saveEventAction(event.id, formData(card({ endDate: day(50) })))).toMatchObject({ error: { fields: { endDate: "Окончание раньше старта" } } });
    expect(await saveEventAction(event.id, formData(card({ endDate: day(100) })))).toMatchObject({ error: { fields: { endDate: expect.stringContaining("длиннее месяца") } } });
    expect(await saveEventAction(event.id, formData(card({ coachIds: [(await makeCoach({ status: "PENDING" })).id] })))).toMatchObject({ error: { fields: { coachIds: expect.any(String) } } });
    expect(await saveEventAction("нет", formData(card()))).toMatchObject({ error: { code: "NOT_FOUND" } });
  });

  it("публикация пачкой, снятие и удаление", async () => {
    await asAdmin();
    const [a, b] = [await makeEvent({ published: false }), await makeEvent({ published: false })];
    const bulk = (op: string, ...ids: string[]) => bulkEventsAction(formData({ op, ids }));
    expect((await previewEvents([a.id, b.id])).map((e) => e.id).sort()).toEqual([a.id, b.id].sort());
    expect(await redirectOf(() => bulk("publish", a.id, b.id))).toBe("/admin");
    expect((await getEventBySlug(a.slug))?.id).toBe(a.id);
    await redirectOf(() => bulk("unpublish", a.id));
    expect(await getEventBySlug(a.slug)).toBeNull();
    await redirectOf(() => bulk("delete", b.id));
    expect(await db.event.findUnique({ where: { id: b.id } })).toMatchObject({ deletedAt: expect.any(Date), published: false });
    expect(await getAdminEvent(b.id)).toBeNull();
    expect(await actions("Event", b.id)).toEqual(["event.publish", "event.delete"]);
    expect(await bulk("publish")).toMatchObject({ error: { fields: { ids: "Отметьте мероприятия" } } });
  });
  it("не удаляет, пока есть участники, лист ожидания или заявки, прошедшее можно", async () => {
    await asAdmin();
    const [booked, waiting, applied, past] = [await makeEvent(), await makeEvent(), await makeEvent(), await makeEvent({ inDays: -30 })];
    await book(booked.id, (await makeAthlete()).id); await book(waiting.id, (await makeAthlete()).id, "WAITLIST"); await makeApplication(applied.id); await book(past.id, (await makeAthlete()).id);
    for (const event of [booked, waiting, applied]) expect(await bulkEventsAction(formData({ op: "delete", ids: [event.id] }))).toMatchObject({ error: { code: "CONFLICT", message: expect.stringContaining(event.title) } });
    expect(await redirectOf(() => bulkEventsAction(formData({ op: "delete", ids: [past.id] })))).toBe("/admin");
  });

  it("программа: пункт добавляется, правится и удаляется", async () => {
    await asAdmin();
    const event = await makeEvent({ days: 3 });
    const item = { dayNumber: 2, timeStart: "10:00", timeEnd: "11:30", title: "Разбор схваток", kind: "THEORY" };
    expect(await saveProgramAction(event.id, formData(item))).toMatchObject({ ok: true });
    const row = await db.eventProgramItem.findFirstOrThrow({ where: { eventId: event.id, title: "Разбор схваток" } });
    await saveProgramAction(event.id, formData({ ...item, itemId: row.id, timeEnd: "12:00" }));
    expect(await db.eventProgramItem.findUnique({ where: { id: row.id } })).toMatchObject({ timeEnd: "12:00" });
    expect(await saveProgramAction(event.id, formData({ ...item, dayNumber: 4 }))).toMatchObject({ error: { fields: { dayNumber: "В мероприятии 3 дн." } } });
    expect(await saveProgramAction(event.id, formData({ ...item, timeEnd: "09:00" }))).toMatchObject({ error: { fields: { timeEnd: expect.any(String) } } });
    expect(await saveProgramAction(event.id, formData({ ...item, itemId: "нет" }))).toMatchObject({ error: { code: "NOT_FOUND" } });
    expect(await saveProgramAction("нет", formData(item))).toMatchObject({ error: { code: "NOT_FOUND" } });
    expect(await deleteProgramAction(event.id, row.id)).toEqual({ ok: true, data: null });
    expect(await deleteProgramAction(event.id, row.id)).toMatchObject({ error: { code: "NOT_FOUND" } });
    expect(await actions("Event", event.id)).toEqual(["event.program", "event.program", "event.program-removed"]);
  });
  it("итоги и решение по заявке доступны из админки", async () => {
    await asAdmin();
    expect(await completeEventAction((await makeEvent()).id, formData({}))).toMatchObject({ error: { code: "CONFLICT" } });
    expect(await decideAction("нет", formData({ outcome: "REJECT" }))).toMatchObject({ error: { code: "VALIDATION" } });
  });
  it("черновик описания: только факты из формы, в базу событие не попадает", async () => {
    await asAdmin();
    const before = await db.event.count({ where: { city: "Дагомыс" } });
    const draft = await draftAction(formData({ type: "CAMP", city: "Дагомыс", startDate: "2027-07-01", endDate: "2027-07-10", price: 45_000, brief: "Упор на нэ-вазу" }));
    expect(draft.ok && draft.data.text).toMatch(/Дагомыс[\s\S]*45\s000[\s\S]*нэ-вазу/);
    expect(await db.event.count({ where: { city: "Дагомыс" } })).toBe(before);
    expect(await draftAction(formData({ type: "CAMP", price: 0 }))).toMatchObject({ error: { fields: { city: "Сначала укажите город" } } });
  });
  it("список: поиск, черновики и порядок", async () => {
    const mark = unique();
    const [near, far] = [await makeEvent({ title: `Б ${mark}`, inDays: 10 }), await makeEvent({ title: `А ${mark}`, inDays: 20, published: false })];
    const find = async (f: object) => (await listAdminEvents(eventListSchema.parse({ q: mark, ...f }))).items.map((e) => e.id);
    expect(await find({})).toEqual([far.id, near.id]);
    expect(await find({ sort: "old" })).toEqual([near.id, far.id]);
    expect(await find({ state: "draft" })).toEqual([far.id]);
    const coach = await makeCoach();
    expect((await activeCoaches()).map((c) => c.id)).toContain(coach.id);
  });
});

describe("пользователи", () => {
  const load = (id: string) => db.user.findUniqueOrThrow({ where: { id } });

  it("приглашение сотрудника: письмо, запись, повтор", async () => {
    const admin = await asAdmin();
    const email = `staff-${unique()}@example.test`;
    expect(await inviteStaffAction(formData({ role: "COACH", firstName: "Тимур", lastName: "Тренеров", email }))).toEqual({ ok: true, data: null });
    const user = await db.user.findUniqueOrThrow({ where: { email } });
    expect(user).toMatchObject({ role: "COACH", status: "PENDING", passwordHash: null });
    expect(await getUser(user.id)).toMatchObject({ activated: false });
    expect(await inviteStaffAction(formData({ role: "ADMIN", firstName: "Тимур", lastName: "Тренеров", email }))).toMatchObject({ error: { code: "CONFLICT", fields: { email: expect.any(String) } } });
    expect(await inviteStaffAction(formData({ role: "ATHLETE", firstName: "Т", lastName: "Т", email: `x-${email}` }))).toMatchObject({ error: { fields: { role: expect.any(String) } } });
    expect((await resendInviteAction(user.id)).ok).toBe(true);
    expect(mailsTo(email)).toHaveLength(2);
    context.mailFails = true;
    expect(await resendInviteAction(user.id)).toMatchObject({ error: { code: "INTERNAL" } });
    expect(await resendInviteAction((await makeUser("COACH", { passwordHash: "x" })).id)).toMatchObject({ error: { code: "CONFLICT" } });
    expect(await actions("User", user.id)).toEqual(["user.invited", "user.reinvited", "user.reinvited"]);
    expect((await auditFor("User", user.id))[0]!.actorId).toBe(admin.id);
  });

  it("первый администратор: ссылка вместо письма, роль всегда ADMIN", async () => {
    const input = { role: "COACH" as const, firstName: "Ирина", lastName: "Первая", email: `first-${unique()}@example.test` };
    const link = await inviteFirstAdmin(input);
    const [token] = link.ok ? /[^/]+$/.exec(link.data)! : [""];
    expect((await setPasswordByToken("INVITE", { token, password: "Первый-Пояс-27", repeat: "Первый-Пояс-27" })).ok).toBe(true);
    const user = await db.user.findUniqueOrThrow({ where: { email: input.email } });
    expect(user).toMatchObject({ role: "ADMIN", status: "ACTIVE" });
    expect(mailsTo(input.email)).toHaveLength(0);
    expect((await auditFor("User", user.id)).map((a) => a.actorId)).toEqual([null]);
    expect(await inviteFirstAdmin(input)).toMatchObject({ error: { code: "CONFLICT" } });
  });

  it("подтверждение тренера открывает кабинет, обновляет сессию и шлёт письмо", async () => {
    const admin = await asAdmin();
    const coach = await makeCoach({ status: "PENDING" });
    expect((await verifyCoachAction(coach.id)).ok).toBe(true);
    expect(await load(coach.id)).toMatchObject({ status: "ACTIVE", sessionVersion: coach.sessionVersion + 1 });
    expect(await db.coachProfile.findUnique({ where: { userId: coach.id } })).toMatchObject({ verified: true, verifiedById: admin.id });
    expect((await verifyCoachAction(coach.id)).ok).toBe(true);
    expect((await load(coach.id)).sessionVersion).toBe(coach.sessionVersion + 1);
    expect(mailsTo(coach.email).map((m) => m.subject)).toEqual(["Кабинет тренера открыт"]);
    expect(await verifyCoachAction((await makeUser("COACH", { status: "PENDING" })).id)).toMatchObject({ error: { message: "Тренер ещё не заполнил анкету" } });
    expect(await verifyCoachAction((await makeCoach({ status: "BLOCKED" })).id)).toMatchObject({ error: { message: "Сначала разблокируйте тренера" } });
  });

  it("блокировка пачкой закрывает сессии, разблокировка возвращает прежний статус", async () => {
    const admin = await asAdmin();
    const [active, invited, newCoach] = [await makeUser("PARENT", { passwordHash: "x" }), await makeUser("PARENT", { status: "PENDING" }), await makeCoach({ status: "PENDING", passwordHash: "x" })];
    const ids = [active.id, invited.id, newCoach.id];
    expect(await bulkUsersAction(formData({ op: "block", ids: [...ids, admin.id] }))).toMatchObject({ error: { message: "Себя заблокировать нельзя" } });
    expect((await previewUsers(ids)).length).toBe(3);
    expect(await redirectOf(() => bulkUsersAction(formData({ op: "block", ids })))).toBe("/admin/users");
    expect(await load(active.id)).toMatchObject({ status: "BLOCKED", sessionVersion: active.sessionVersion + 1 });
    await redirectOf(() => bulkUsersAction(formData({ op: "unblock", ids })));
    expect([(await load(active.id)).status, (await load(invited.id)).status, (await load(newCoach.id)).status]).toEqual(["ACTIVE", "PENDING", "PENDING"]);
  });

  it("тренер назначается и снимается, аватар сбрасывается", async () => {
    await asAdmin();
    const [athlete, coach] = [await makeAthlete(), await makeCoach()];
    await assignCoachAction(athlete.id, formData({ coachId: coach.id }));
    expect(await db.athleteProfile.findUnique({ where: { userId: athlete.id } })).toMatchObject({ coachId: coach.id });
    await assignCoachAction(athlete.id, formData({ coachId: "" }));
    expect(await db.athleteProfile.findUnique({ where: { userId: athlete.id } })).toMatchObject({ coachId: null });
    expect(await assignCoachAction(athlete.id, formData({ coachId: athlete.id }))).toMatchObject({ error: { fields: { coachId: "Тренер недоступен" } } });
    expect(await assignCoachAction("нет", formData({}))).toMatchObject({ error: { code: "NOT_FOUND" } });
    await db.avatarConfig.update({ where: { userId: athlete.id }, data: { tissue: { connect: { code: "tissue-bone" } } } });
    expect((await resetAvatarAction(athlete.id)).ok).toBe(true);
    expect((await getLoadout(athlete.id)).tissue).not.toBe("tissue-bone");
    expect(await resetAvatarAction(coach.id)).toMatchObject({ error: { code: "NOT_FOUND" } });
    expect(await actions("User", athlete.id)).toEqual(["athlete.coach", "athlete.coach", "avatar.reset"]);
  });

  it("удаление спортсмена: место свободно, родитель ничего не видит, email можно занять снова", async () => {
    const admin = await asAdmin();
    const athlete = await makeAthlete();
    const [event, parent] = [await makeEvent(), await makeParent(athlete.id)];
    await book(event.id, athlete.id);
    expect(await redirectOf(() => deleteUserAction(athlete.id))).toBe("/admin/users");
    expect(await load(athlete.id)).toMatchObject({ deletedAt: expect.any(Date), status: "BLOCKED", email: `${athlete.id}@deleted.invalid` });
    expect(await db.booking.findFirst({ where: { athleteId: athlete.id } })).toMatchObject({ status: "CANCELLED" });
    expect(await db.parentLink.findFirst({ where: { parentId: parent.id } })).toMatchObject({ status: "REVOKED" });
    expect((await auditFor("User", athlete.id))[0]).toMatchObject({ action: "user.deleted", diff: { email: [athlete.email, `${athlete.id}@deleted.invalid`] } });
    await makeUser("ATHLETE", { email: athlete.email });
    expect(await getUser(athlete.id)).toBeNull();
    expect(await deleteUserAction(athlete.id)).toMatchObject({ error: { code: "NOT_FOUND" } });
    expect(await deleteUserAction(admin.id)).toMatchObject({ error: { message: "Себя удалить нельзя" } });
  });
  it("удаление тренера: спортсмены без тренера, на странице сбора его нет", async () => {
    await asAdmin();
    const coach = await makeCoach();
    const [athlete, event] = [await makeAthlete({ coachId: coach.id }), await makeEvent({ coachIds: [coach.id] })];
    expect((await getEventBySlug(event.slug))!.coaches).toHaveLength(1);
    await redirectOf(() => deleteUserAction(coach.id));
    expect(await db.athleteProfile.findUnique({ where: { userId: athlete.id } })).toMatchObject({ coachId: null });
    expect((await getEventBySlug(event.slug))!.coaches).toEqual([]);
  });

  it("список: роль, статус, поиск по имени и почте", async () => {
    const mark = unique();
    const [a, b] = [await makeUser("PARENT", { lastName: `Яшин${mark}` }), await makeUser("COACH", { lastName: `Агеев${mark}`, status: "PENDING" })];
    const find = async (f: object) => (await listUsers(userListSchema.parse({ q: mark, ...f }))).items.map((u) => u.id);
    expect(await find({})).toEqual([b.id, a.id]);
    expect(await find({ sort: "new" })).toEqual([b.id, a.id]);
    expect(await find({ role: "PARENT" })).toEqual([a.id]);
    expect(await find({ status: "PENDING", role: "мусор" })).toEqual([b.id]);
    expect(await find({ q: a.email.toUpperCase() })).toEqual([a.id]);
  });
});

describe("тексты и справочники", () => {
  it("страница правится по блокам, тип и порядок остаются", async () => {
    await asAdmin();
    expect((await listPages()).map((p) => p.slug).sort()).toEqual(["about", "goals", "home"]);
    const before = (await getEditablePage("goals"))!;
    const form = Object.fromEntries(before.blocks.flatMap((b, i): [string, unknown][] => [[`b${i}.title`, b.title], [`b${i}.body`, "body" in b ? b.body : undefined], [`b${i}.items`, "items" in b ? b.items.map((x) => (typeof x === "string" ? x : `${x.value} | ${x.label}`)).join("\n") : undefined], [`b${i}.sample`, "sample" in b && b.sample ? "on" : undefined]]));
    expect((await savePageAction("goals", formData({ ...form, "b0.title": "Новые цели" }))).ok).toBe(true);
    const after = await getPage("goals");
    expect(after.blocks[0]!.title).toBe("Новые цели");
    expect(after.blocks.map((b) => b.type)).toEqual(before.blocks.map((b) => b.type));
    expect((await auditFor("StaticPage", "goals"))[0]!.action).toBe("content.updated");
    expect((await savePageAction("goals", formData(form))).ok).toBe(true);
    expect((await getPage("goals")).blocks).toEqual(before.blocks);
    expect(await savePageAction("goals", formData({}))).toMatchObject({ error: { code: "VALIDATION" } });
    expect(await savePageAction("legal", formData(form))).toMatchObject({ error: { code: "VALIDATION" } });
  });
  it("весовая категория: правка, повтор и границы", async () => {
    await asAdmin();
    const list = (await listCategories()).filter((c) => c.ageGroup.code === "U21" && c.gender === "FEMALE");
    const last = list.at(-1)!;
    const same = { label: last.label, minKg: Number(last.minKg) };
    expect(await saveCategoryAction(last.id, formData({ ...same, minKg: 77.5 }))).toEqual({ ok: true, data: null });
    expect((await auditFor("WeightCategory", last.id))[0]!.diff).toEqual({ minKg: [78, 77.5] });
    await saveCategoryAction(last.id, formData(same));
    expect(await saveCategoryAction(last.id, formData({ ...same, label: list[0]!.label }))).toMatchObject({ error: { fields: { label: "Такая категория уже есть" } } });
    expect(await saveCategoryAction(last.id, formData({ ...same, maxKg: 10 }))).toMatchObject({ error: { fields: { maxKg: "Больше нижней границы" } } });
    expect(await saveCategoryAction("нет", formData(same))).toMatchObject({ error: { code: "NOT_FOUND" } });
  });
  it("общий журнал: свежее сверху, с автором", async () => {
    const admin = await asAdmin();
    await assignCoachAction((await makeAthlete()).id, formData({}));
    expect((await recentAudit(200)).find((e) => e.actorId === admin.id)).toMatchObject({ action: "athlete.coach", actor: { lastName: "Тестов" } });
  });
});
