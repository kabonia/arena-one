import { createServer, type AddressInfo, type Server } from "node:net";
import { afterEach, describe, expect, it, vi } from "vitest";
import { sendMail } from "@/lib/mail/send";

/** Почтовый сервер на одно письмо: отвечает по протоколу и запоминает всё, что ему сказали. */
async function smtpServer(replies: Record<string, string> = {}) {
  const heard: string[] = [];
  const server = createServer((socket) => {
    let data = false;
    socket.write("220 test\r\n");
    socket.on("data", (chunk: Buffer) => {
      for (const line of chunk.toString().split("\r\n").filter((text, i, all) => text || i < all.length - 1)) {
        heard.push(line);
        if (data) { if (line === ".") { data = false; socket.write("250 ok\r\n"); } continue; }
        const command = line.slice(0, 4).toUpperCase();
        data = command === "DATA";
        socket.write(`${replies[command] ?? { EHLO: "250 test", DATA: "354 go", QUIT: "221 bye" }[command] ?? "250 ok"}\r\n`);
      }
    });
    socket.on("error", () => undefined);
  });
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  vi.stubEnv("SMTP_URL", `smtp://127.0.0.1:${(server.address() as AddressInfo).port}`);
  vi.stubEnv("MAIL_FROM", "Arena One <no-reply@example.test>");
  return heard;
}
const servers: Server[] = [];
afterEach(() => { vi.unstubAllEnvs(); servers.splice(0).forEach((server) => server.close()); });

const mail = { to: "anna@example.test", subject: "Место подтверждено: Летний сбор", text: "Здравствуйте!\n\nМесто подтверждено." };
const base64 = (text: string) => Buffer.from(text, "base64");
/** Длинная тема едет несколькими кусками: =?UTF-8?B?…?= */
const subjectOf = (headers: string[]) => Buffer.concat([...headers.join("").matchAll(/=\?UTF-8\?B\?([^?]*)\?=/g)].map(([, text]) => base64(text!))).toString();

describe("почтовый сервер", () => {
  it("получает письмо целиком: адреса, тема и текст на русском", async () => {
    const heard = await smtpServer();
    expect(await sendMail(mail)).toBe(true);
    expect(heard).toEqual(expect.arrayContaining(["MAIL FROM:<no-reply@example.test>", "RCPT TO:<anna@example.test>", "From: Arena One <no-reply@example.test>", "To: anna@example.test"]));
    const message = heard.slice(heard.indexOf("DATA") + 1, heard.lastIndexOf("."));
    const headersEnd = message.indexOf("");
    expect(subjectOf(message.slice(0, headersEnd))).toBe(mail.subject);
    expect(base64(message.slice(headersEnd).join("")).toString().replace(/\r\n/g, "\n").trim()).toBe(mail.text);
  });
  it("отказал в приёме: отправка не удалась, исключения нет", async () => {
    await smtpServer({ RCPT: "550 no such user" });
    expect(await sendMail(mail)).toBe(false);
  });
});
