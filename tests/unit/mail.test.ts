import { mkdir, writeFile } from "node:fs/promises";
import nodemailer from "nodemailer";
import { afterEach, describe, expect, it, vi } from "vitest";
import { sendMail } from "@/lib/mail/send";
import { coachMail, decisionMail, inviteMail, resetMail } from "@/lib/mail/templates";

vi.mock("node:fs/promises", () => ({ mkdir: vi.fn(), writeFile: vi.fn() }));
vi.mock("nodemailer", () => ({ default: { createTransport: vi.fn() } }));
const mail = { to: "anna@example.test", subject: "Тема", text: "Текст" };
afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks(); });

describe("отправка", () => {
  it("без SMTP_URL письмо остаётся на диске", async () => {
    expect(await sendMail({ ...mail, to: "a/../b@example.test" })).toBe(true);
    expect(mkdir).toHaveBeenCalledWith(".mail", { recursive: true });
    expect(vi.mocked(writeFile).mock.calls[0]).toEqual([expect.stringMatching(/^\.mail\/\d+-[0-9a-f]{8}-a_\.\._b@example\.test\.txt$/), expect.stringContaining("Subject: Тема")]);
    expect(nodemailer.createTransport).not.toHaveBeenCalled();
  });
  it("с SMTP_URL уходит через сервер", async () => {
    const send = vi.fn(async () => undefined);
    vi.stubEnv("SMTP_URL", "smtp://mail.example.test"); vi.stubEnv("MAIL_FROM", "Arena One <no-reply@example.test>");
    vi.mocked(nodemailer.createTransport).mockReturnValue({ sendMail: send } as unknown as ReturnType<typeof nodemailer.createTransport>);
    expect(await sendMail(mail)).toBe(true);
    expect(send).toHaveBeenCalledWith({ from: "Arena One <no-reply@example.test>", ...mail });
  });
  it("сбой почты не роняет решение по заявке", async () => {
    vi.stubEnv("SMTP_URL", "smtp://mail.example.test");
    vi.mocked(nodemailer.createTransport).mockReturnValue({ sendMail: async () => { throw new Error("нет связи"); } } as unknown as ReturnType<typeof nodemailer.createTransport>);
    expect(await sendMail(mail)).toBe(false);
  });
});

describe("тексты", () => {
  it("приглашение: ссылка, срок и название сбора", () => { const { text } = inviteMail("a@b.test", "Артём", "tok.en", "Летний сбор"); expect(text).toContain("http://localhost:3000/invite/tok.en"); expect(text).toContain("7 дней и только один раз"); expect(text).toContain("Заявка на «Летний сбор» принята"); expect(inviteMail("a@b.test", "Артём", "t").text).not.toContain("Заявка"); });
  it("сброс пароля", () => expect(resetMail("a@b.test", "tok").text).toContain("http://localhost:3000/reset/tok"));
  it.each([["CONFIRMED", "Место подтверждено"], ["WAITLIST", "Вы в листе ожидания"], ["REJECTED", "Заявка отклонена"], ["REVIEW", "Заявка на проверке"]] as const)("решение %s", (status, subject) => expect(decisionMail("a@b.test", "Сбор", "25.06.2027 – 04.07.2027", status).subject).toBe(`${subject}: Сбор`));
  it("в отказе перечислены причины", () => expect(decisionMail("a@b.test", "Сбор", "", "REJECTED", ["Возраст 19", "Нет согласия"]).text).toContain("– Возраст 19\n– Нет согласия"));
  it("тренеру: кто записан и куда смотреть", () => expect(coachMail("c@b.test", "Сбор", "Борцов Артём").text).toMatch(/Борцов Артём[\s\S]*\/coach/));
});
