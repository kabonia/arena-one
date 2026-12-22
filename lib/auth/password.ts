import "server-only";
import { hash, verify } from "@node-rs/argon2";
import { z } from "zod";

/** Частые пароли длиной от 10 символов и их основы: короче отсекает длина. */
const COMMON = new Set([
  "1234567890", "0123456789", "12345678910", "0987654321", "1111111111", "0000000000", "qwertyuiop", "qwerty12345", "qwerty123456", "1q2w3e4r5t",
  "1q2w3e4r5t6y", "1qaz2wsx3edc", "zaq12wsxcde3", "password123", "password1234", "passw0rd123", "йцукенгшщз", "йцукен12345", "пароль12345", "пароль123456",
  "iloveyou123", "asdfghjkl123", "asdfghjkl1", "qazwsxedcrfv", "abcdefghij", "abc1234567", "abcd123456", "letmein1234", "welcome1234", "football123",
  "superman123", "dragon12345", "monkey12345", "1234567899", "9876543210", "123qweasdzxc", "qwe123qwe123", "q1w2e3r4t5", "q1w2e3r4t5y6", "admin123456",
  "administrator", "arenaone123", "arena12345", "judo123456", "judo1234567", "дзюдо12345", "sochi12345", "sochi2014!", "russia12345", "1234554321",
]);
const isTrivial = (p: string) => new Set(p).size < 4;

export const passwordSchema = z
  .string({ error: "Введите пароль" })
  .min(10, "Минимум 10 символов")
  .max(128, "Не длиннее 128 символов")
  .refine((p) => !COMMON.has(p.toLowerCase()) && !isTrivial(p), "Такой пароль подберут первым, придумайте другой");

// Argon2id (algorithm: 2), параметры OWASP
const OPTIONS = { algorithm: 2, memoryCost: 19_456, timeCost: 2, parallelism: 1 } as const;
export const hashPassword = (password: string) => hash(password, OPTIONS);

/** Для несуществующего пользователя считаем хеш всё равно: время ответа не выдаёт, есть ли email. */
let decoy: Promise<string> | undefined;
export async function verifyPassword(passwordHash: string | null | undefined, password: string): Promise<boolean> {
  decoy ??= hashPassword("decoy-password-for-timing");
  const valid = await verify(passwordHash ?? (await decoy), password);
  return valid && !!passwordHash;
}
