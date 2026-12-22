import { AuthError } from "next-auth";
import { describe, expect, it } from "vitest";
import { acceptInviteAction, forgotAction, loginAction, logoutAction, onboardAthleteAction, onboardCoachAction, registerAction, resetPasswordAction } from "@/app/(auth)/actions";
import { changePasswordAction, inviteParentAction, revokeAllAction, saveProfileAction } from "@/app/(app)/profile/actions";
import { LIMITS } from "@/lib/auth/rate-limit";
import { getAccount } from "@/lib/auth/account";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { issueToken, peekToken } from "@/lib/auth/tokens";
import { getLoadout, getOwnedItems } from "@/lib/athletes/queries";
import { isoDay } from "@/lib/dates";
import { db } from "@/lib/db";
import { birthFor } from "@/tests/support/birth";
import { context, loginAs, mailsTo } from "@/tests/support/context";
import { formData, makeAthlete, makeCoach, makeParent, makeUser } from "@/tests/support/factory";
import { redirectOf } from "@/tests/support/redirect";
import { unique, uniquePhone } from "@/tests/support/unique";

const PASSWORD = "Крепкий-Пояс-27";
const newcomer = (over: Record<string, unknown> = {}) => ({ role: "ATHLETE", firstName: "Артём", lastName: "Борцов", email: `new-${unique()}@example.test`, password: PASSWORD, ...over });
const byEmail = (email: string) => db.user.findUnique({ where: { email } });
const load = (id: string) => db.user.findUniqueOrThrow({ where: { id } });
const tokenIn = (text: string) => /\/(?:invite|reset)\/(\S+)/.exec(text)![1]!;
const answers = (over: Record<string, unknown> = {}) => ({
  birthDate: isoDay(birthFor(16)), gender: "MALE", weightKg: 64, rank: "II", experienceYears: 5, club: "СШОР", city: "Сочи", emergencyContactName: "Борцова Анна", emergencyContactPhone: uniquePhone(), parentConsentName: "Борцова Анна", consent: true, starter: "bone", ...over,
});

describe("регистрация", () => {
  it("спортсмен сразу активен и идёт знакомиться", async () => {
    const data = newcomer({ email: `NEW-${unique()}@Example.test` });
    expect(await redirectOf(() => registerAction(formData(data)))).toBe("/onboarding");
    const user = await byEmail(data.email.toLowerCase());
    expect(user).toMatchObject({ role: "ATHLETE", status: "ACTIVE" });
    expect(user!.passwordHash).toMatch(/^\$argon2id\$/);
    expect(context.signedIn).toEqual([{ email: data.email.toLowerCase(), password: PASSWORD, redirect: false }]);
  });
  it("тренер ждёт подтверждения", async () => {
    const data = newcomer({ role: "COACH" });
    await redirectOf(() => registerAction(formData(data)));
    expect(await byEmail(data.email)).toMatchObject({ role: "COACH", status: "PENDING" });
  });
  it.each(["ADMIN", "PARENT", "AGENT"])("роль %s из формы не принимаем", async (role) => {
    const data = newcomer({ role });
    expect(await registerAction(formData(data))).toMatchObject({ error: { code: "VALIDATION", fields: { role: expect.any(String) } } });
    expect(await byEmail(data.email)).toBeNull();
  });
  it("занятый email и слабый пароль: ошибка у поля", async () => {
    const taken = await makeUser("PARENT");
    expect(await registerAction(formData(newcomer({ email: taken.email })))).toMatchObject({ error: { code: "CONFLICT", fields: { email: expect.any(String) } } });
    expect(await registerAction(formData(newcomer({ password: "1234567890" })))).toMatchObject({ error: { fields: { password: expect.any(String) } } });
  });
  it("после лимита с одного адреса регистрация закрыта", async () => {
    for (let i = 0; i < LIMITS.register.max; i++) await registerAction(formData({}));
    expect(await registerAction(formData(newcomer()))).toMatchObject({ error: { code: "RATE_LIMITED" } });
  });
});

describe("вход", () => {
  it.each([
    ["спортсмена с анкетой в кабинет", () => makeAthlete(), undefined, "/cabinet"],
    ["новичка знакомиться", () => makeUser("ATHLETE"), undefined, "/onboarding"],
    ["тренера к группам", () => makeCoach(), undefined, "/coach"],
    ["администратора в админку", () => makeUser("ADMIN"), "/me", "/admin"],
    ["туда, откуда пришёл", () => makeAthlete(), "/merch/polotentse", "/merch/polotentse"],
    ["чужой сайт в next не принимаем", () => makeUser("PARENT"), "//evil.test", "/parent"],
  ])("ведёт %s", async (_, make, next, target) => {
    const user = await make();
    expect(await redirectOf(() => loginAction(formData({ email: user.email, password: PASSWORD, next })))).toBe(target);
  });
  it("неверный пароль и лимит: понятный ответ, email не раскрываем", async () => {
    context.signInError = new AuthError("bad");
    expect(await loginAction(formData({ email: "a@example.test", password: "x" }))).toMatchObject({ error: { code: "UNAUTHORIZED", message: "Email или пароль не подошли" } });
    context.signInError = Object.assign(new AuthError("limit"), { code: "rate_limited" });
    expect(await loginAction(formData({ email: "a@example.test", password: "x" }))).toMatchObject({ error: { code: "RATE_LIMITED" } });
    context.signInError = new Error("база недоступна");
    await expect(loginAction(formData({ email: "a@example.test", password: "x" }))).rejects.toThrow("база недоступна");
    expect(await loginAction(formData({}))).toMatchObject({ error: { fields: { email: expect.any(String), password: expect.any(String) } } });
  });
  it("выход", async () => { loginAs(await makeUser("ATHLETE")); await logoutAction(); expect(context.session).toBeNull(); });
});

describe("восстановление пароля", () => {
  const ask = async (email: string) => { const to = await redirectOf(() => forgotAction(formData({ email }))); await Promise.all(context.after.splice(0).map((work) => work())); return to; };

  it("ответ одинаковый, письмо только настоящему владельцу", async () => {
    const [user, blocked, gone] = [await makeUser("COACH", { passwordHash: "x" }), await makeUser("COACH", { passwordHash: "x", status: "BLOCKED" }), await makeUser("COACH", { passwordHash: "x", deletedAt: new Date() })];
    for (const email of [user.email, blocked.email, gone.email, `nobody-${unique()}@example.test`]) expect(await ask(email)).toBe("/forgot?sent=1");
    expect(context.mails.map((m) => [m.to, m.subject])).toEqual([[user.email, "Новый пароль в Arena One"]]);
  });
  it("пароля ещё не было: приходит приглашение", async () => { const user = await makeUser("PARENT", { status: "PENDING" }); await ask(user.email); expect(mailsTo(user.email)[0]!.text).toContain("/invite/"); });
  it("больше трёх писем в час на один адрес не шлём", async () => { const user = await makeUser("COACH", { passwordHash: "x" }); for (let i = 0; i < 5; i++) await ask(user.email); expect(mailsTo(user.email)).toHaveLength(LIMITS.recoveryEmail.max); });

  it("ссылка меняет пароль один раз и закрывает старые сессии", async () => {
    const user = await makeAthlete({ passwordHash: "x" });
    await ask(user.email);
    const token = tokenIn(mailsTo(user.email)[0]!.text);
    const form = formData({ token, password: PASSWORD, repeat: PASSWORD, role: "ADMIN" });
    const results = await Promise.allSettled([resetPasswordAction(form), resetPasswordAction(form)]);
    expect(results.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
    const after = await load(user.id);
    expect(after).toMatchObject({ role: "ATHLETE", sessionVersion: user.sessionVersion + 1 });
    expect(await verifyPassword(after.passwordHash, PASSWORD)).toBe(true);
    expect(await resetPasswordAction(form)).toMatchObject({ error: { code: "NOT_FOUND" } });
  });
  it("новая ссылка гасит прежнюю, просроченная и чужая не работают", async () => {
    const user = await makeUser("COACH", { passwordHash: "x" });
    const [old, fresh] = [await issueToken(db, user.id, "PASSWORD_RESET"), await issueToken(db, user.id, "PASSWORD_RESET")];
    expect([await peekToken(old, "PASSWORD_RESET"), (await peekToken(fresh, "PASSWORD_RESET"))?.userId, await peekToken(fresh, "INVITE")]).toEqual([null, user.id, null]);
    await db.authToken.updateMany({ where: { userId: user.id }, data: { expiresAt: new Date(0) } });
    for (const token of [old, fresh, `${fresh.slice(0, -2)}xx`]) expect(await resetPasswordAction(formData({ token, password: PASSWORD, repeat: PASSWORD }))).toMatchObject({ error: { code: "NOT_FOUND" } });
    expect(await resetPasswordAction(formData({ token: fresh, password: PASSWORD, repeat: "другой" }))).toMatchObject({ error: { fields: { repeat: "Пароли не совпадают" } } });
  });
  it("в базе только хеш ссылки", async () => { const user = await makeUser("COACH"); const token = await issueToken(db, user.id, "INVITE"); expect(JSON.stringify(await db.authToken.findMany({ where: { userId: user.id } }))).not.toContain(token.split(".")[0]); });
});

describe("приглашение", () => {
  const accept = (token: string, over = {}) => redirectOf(() => acceptInviteAction(formData({ token, password: PASSWORD, repeat: PASSWORD, ...over })));

  it("роль из приглашения, а не из формы", async () => {
    const user = await makeAthlete({ status: "PENDING" });
    expect(await accept(await issueToken(db, user.id, "INVITE"), { role: "ADMIN", status: "ACTIVE" })).toBe("/cabinet");
    expect(await load(user.id)).toMatchObject({ role: "ATHLETE", status: "ACTIVE" });
  });
  it("тренера пароль не подтверждает", async () => { const user = await makeUser("COACH", { status: "PENDING" }); expect(await accept(await issueToken(db, user.id, "INVITE"))).toBe("/onboarding"); expect((await load(user.id)).status).toBe("PENDING"); });
  it.each([{ status: "BLOCKED" as const }, { deletedAt: new Date() }])("закрытый кабинет ссылка не открывает: %o", async (data) => {
    const user = await makeUser("PARENT", data);
    const token = await issueToken(db, user.id, "INVITE");
    expect(await acceptInviteAction(formData({ token, password: PASSWORD, repeat: PASSWORD }))).toMatchObject({ error: { code: "NOT_FOUND" } });
    expect(await load(user.id)).toMatchObject({ passwordHash: null, ...data });
  });

  it("родитель: спортсмен зовёт, родитель задаёт пароль и видит ребёнка", async () => {
    const athlete = await makeAthlete();
    loginAs(athlete);
    const email = `mama-${unique()}@example.test`;
    expect(await inviteParentAction(formData({ firstName: "Анна", lastName: "Борцова", email }))).toEqual({ ok: true, data: null });
    const parent = (await byEmail(email))!;
    expect(parent).toMatchObject({ role: "PARENT", status: "PENDING" });
    expect((await getAccount(athlete.id)).childLinks).toMatchObject([{ status: "PENDING", parent: { email } }]);
    expect(await accept(tokenIn(mailsTo(email)[0]!.text))).toBe("/parent");
    expect(await db.parentLink.findMany({ where: { parentId: parent.id } })).toMatchObject([{ athleteId: athlete.id, status: "ACTIVE" }]);
  });
  it("у родителя уже есть кабинет: второй ребёнок появляется сразу", async () => {
    const parent = await makeParent((await makeAthlete()).id);
    const second = await makeAthlete();
    loginAs(second);
    expect((await inviteParentAction(formData({ firstName: "Анна", lastName: "Борцова", email: parent.email }))).ok).toBe(true);
    expect(await db.parentLink.count({ where: { parentId: parent.id, status: "ACTIVE" } })).toBe(2);
    expect(context.mails).toEqual([]);
  });
  it("чужая роль и закрытый кабинет", async () => {
    loginAs(await makeAthlete());
    for (const user of [await makeCoach(), await makeUser("PARENT", { status: "BLOCKED" })]) {
      expect(await inviteParentAction(formData({ firstName: "Анна", lastName: "Борцова", email: user.email }))).toMatchObject({ error: { code: "CONFLICT", fields: { email: expect.any(String) } } });
      expect(await db.parentLink.count({ where: { parentId: user.id } })).toBe(0);
    }
  });
});

describe("профиль", () => {
  it("смена пароля проверяет текущий, закрывает старые сессии и открывает новую", async () => {
    const user = await makeUser("PARENT", { passwordHash: await hashPassword("Старый-Пароль-26") });
    loginAs(user);
    expect(await changePasswordAction(formData({ current: "не тот", password: PASSWORD }))).toMatchObject({ error: { fields: { current: "Текущий пароль не подошёл" } } });
    expect(await changePasswordAction(formData({ current: "Старый-Пароль-26", password: PASSWORD }))).toEqual({ ok: true, data: null });
    const after = await load(user.id);
    expect(after.sessionVersion).toBe(user.sessionVersion + 1);
    expect(await verifyPassword(after.passwordHash, PASSWORD)).toBe(true);
    expect(context.signedIn).toMatchObject([{ email: user.email, password: PASSWORD }]);
  });
  it("кнопка «выйти везде» отзывает все сессии", async () => {
    const user = await makeUser("COACH");
    loginAs(user);
    expect(await redirectOf(revokeAllAction)).toBe("/login");
    expect([(await load(user.id)).sessionVersion, context.session]).toEqual([user.sessionVersion + 1, null]);
  });
  it("правки профиля, пустой телефон стирается", async () => {
    const user = await makeUser("PARENT", { phone: uniquePhone(), city: "Сочи" });
    loginAs(user);
    expect((await saveProfileAction(formData({ firstName: "Анна-Мария", lastName: "О'Нил", city: "Адлер" }))).ok).toBe(true);
    expect(await load(user.id)).toMatchObject({ firstName: "Анна-Мария", lastName: "О'Нил", city: "Адлер", phone: null, notifyEmail: false });
    expect(await saveProfileAction(formData({ firstName: "<b>", lastName: "Борцова" }))).toMatchObject({ error: { fields: { firstName: expect.any(String) } } });
  });
});

describe("знакомство", () => {
  it("спортсмен: группа, категория и стартовый образ", async () => {
    const user = await makeUser("ATHLETE");
    loginAs(user);
    expect(await redirectOf(() => onboardAthleteAction(formData(answers())))).toBe("/cabinet");
    expect(await db.athleteProfile.findUnique({ where: { userId: user.id }, include: { weightCategory: true } })).toMatchObject({ ageGroup: "U18", weightCategory: { label: "-66" }, parentConsentName: "Борцова Анна", onboardedAt: expect.any(Date) });
    const owned = await getOwnedItems(user.id);
    const loadout = await getLoadout(user.id);
    expect(loadout.tissue).toBe("tissue-bone");
    for (const code of Object.values(loadout)) expect(owned).toContain(code);
  });
  it.each([12, 19])("возраст %i: кабинет не открываем", async (age) => {
    const user = await makeUser("ATHLETE");
    loginAs(user);
    expect(await onboardAthleteAction(formData(answers({ birthDate: isoDay(birthFor(age)) })))).toMatchObject({ error: { fields: { birthDate: "Кабинет открыт для спортсменов 13–18 лет" } } });
    expect(await db.athleteProfile.findUnique({ where: { userId: user.id } })).toBeNull();
  });
  it("без согласия и анкеты дальше не пускает", async () => { loginAs(await makeUser("ATHLETE")); expect(await onboardAthleteAction(formData(answers({ consent: undefined, club: "" })))).toMatchObject({ error: { fields: { consent: expect.any(String), club: expect.any(String) } } }); });
  it("второй раз анкету не переписать: ни возраст, ни вес", async () => {
    const user = await makeAthlete({ age: 16, weight: 64 });
    loginAs(user);
    expect(await redirectOf(() => onboardAthleteAction(formData(answers({ birthDate: isoDay(birthFor(14)), weightKg: 50 }))))).toBe("/cabinet");
    expect(await db.athleteProfile.findUnique({ where: { userId: user.id } })).toMatchObject({ ageGroup: "U18" });
    expect((await load(user.id)).birthDate).toEqual(user.birthDate);
  });
  it("тренер: анкета уходит на проверку, доступ не открывается", async () => {
    const user = await makeUser("COACH", { status: "PENDING" });
    loginAs(user);
    const profile = { bio: "Мастер спорта, двадцать лет на татами", disciplines: "тачи-ваза, ОФП", cities: "Сочи" };
    expect(await onboardCoachAction(formData(profile))).toEqual({ ok: true, data: null });
    expect(await db.coachProfile.findUnique({ where: { userId: user.id } })).toMatchObject({ verified: false, disciplines: ["тачи-ваза", "ОФП"] });
    expect((await load(user.id)).status).toBe("PENDING");
    expect(await redirectOf(() => onboardCoachAction(formData({ ...profile, bio: "Другая анкета после проверки" })))).toBe("/onboarding");
    expect((await db.coachProfile.findUnique({ where: { userId: user.id } }))!.bio).toBe(profile.bio);
  });
  it("чужая анкета", async () => {
    loginAs(await makeUser("PARENT"));
    expect(await onboardAthleteAction(formData(answers()))).toMatchObject({ error: { code: "FORBIDDEN" } });
    expect(await onboardCoachAction(formData({}))).toMatchObject({ error: { code: "FORBIDDEN" } });
  });
});
