import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import nodemailer from "nodemailer";
import { getEnv } from "@/lib/env";
import { log } from "@/lib/log";

export type Mail = { to: string; subject: string; text: string };
/** Письма ждут и кнопка в админке, и воркер: молчащий почтовый сервер не должен держать их минутами. */
const TIMEOUTS = { connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 15_000 };

/** Без SMTP_URL письмо ложится файлом в .mail/: удобно в разработке, в сеть не уходит. */
export async function sendMail(mail: Mail): Promise<boolean> {
  const { SMTP_URL, MAIL_FROM } = getEnv();
  try {
    if (SMTP_URL) {
      await nodemailer.createTransport({ url: SMTP_URL, ...TIMEOUTS }).sendMail({ from: MAIL_FROM, ...mail });
    } else {
      await mkdir(".mail", { recursive: true });
      // Одному адресу за миллисекунду может уйти два письма: решение и приглашение
      await writeFile(`.mail/${Date.now()}-${randomUUID().slice(0, 8)}-${mail.to.replace(/[^\w.@-]/g, "_")}.txt`, `To: ${mail.to}\nSubject: ${mail.subject}\n\n${mail.text}\n`);
    }
    return true;
  } catch (error) {
    // Письмо не должно ронять решение по заявке: админ может выслать приглашение повторно
    log.error("mail.failed", { subject: mail.subject, error });
    return false;
  }
}
