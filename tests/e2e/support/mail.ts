import { readdir, readFile } from "node:fs/promises";
import { expect } from "@playwright/test";

/** Письма сценариев лежат файлами: SMTP в проверках выключен. */
async function lettersTo(email: string): Promise<string[]> {
  const names = await readdir(".mail").catch(() => []);
  return Promise.all(names.filter((name) => name.endsWith(`-${email}.txt`)).sort().map((name) => readFile(`.mail/${name}`, "utf8")));
}
export async function letterTo(email: string, subject: string): Promise<string> {
  await expect.poll(async () => (await lettersTo(email)).some((letter) => letter.includes(subject)), { message: `письмо «${subject}» для ${email}`, timeout: 40_000 }).toBe(true);
  return (await lettersTo(email)).findLast((letter) => letter.includes(subject))!;
}
export const linkIn = (letter: string) => new URL(/https?:\/\/\S+\/(?:invite|reset)\/\S+/.exec(letter)![0]).pathname;
