import { createHash } from "node:crypto";
import type { Gender } from "@prisma/client";
import { ageOn, dateOnly } from "@/lib/dates";
import { ageGroupOn } from "@/lib/judo/age-groups";
import { parseRank } from "@/lib/judo/ranks";
import type { Normalized } from "@/lib/agent/types";

export const squash = (v: unknown): string => (typeof v === "string" || typeof v === "number" ? String(v).normalize("NFC").replace(/[\s\u00A0\u200B]+/g, " ").trim() : "");
const orNull = (v: unknown) => squash(v) || null;

/** Российские номера в +7…, остальные как есть с плюсом. */
export function toE164(raw: unknown): string | null {
  const text = squash(raw);
  const digits = text.replace(/\D/g, "");
  if (digits.length === 11 && /^[78]/.test(digits)) return text.startsWith("+8") ? `+${digits}` : `+7${digits.slice(1)}`;
  if (digits.length === 10 && digits.startsWith("9")) return `+7${digits}`;
  return text.startsWith("+") && digits.length >= 11 && digits.length <= 15 ? `+${digits}` : null;
}

/** 2012-03-05, 05.03.2012, 5/3/2012. Несуществующая дата: null. */
export function toIsoDate(raw: unknown): string | null {
  const s = squash(raw);
  const iso = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  const ru = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  const parts = iso ? [iso[1], iso[2], iso[3]] : ru ? [ru[3], ru[2], ru[1]] : null;
  if (!parts) return null;
  const out = `${parts[0]}-${parts[1]!.padStart(2, "0")}-${parts[2]!.padStart(2, "0")}`;
  const date = dateOnly(out);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === out ? out : null;
}

/** «иВАНОВ-петров» → «Иванов-Петров» */
export const titleCase = (s: string) => squash(s).toLocaleLowerCase("ru-RU").replace(/(^|[\s'-])(\p{L})/gu, (_, sep: string, ch: string) => sep + ch.toLocaleUpperCase("ru-RU"));

export function splitName(raw: unknown): { lastName: string; firstName: string; middleName: string | null } {
  const [lastName = "", firstName = "", ...rest] = titleCase(squash(raw)).split(" ");
  return { lastName, firstName, middleName: rest.join(" ") || null };
}

const LATIN: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "e", ж: "zh", з: "z", и: "i", й: "i", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f",
  х: "kh", ц: "ts", ч: "ch", ш: "sh", щ: "shch", ъ: "ie", ы: "y", ь: "", э: "e", ю: "iu", я: "ia",
};
/** Как в загранпаспорте (ИКАО), капсом. */
export const transliterate = (s: string) => [...s.toLocaleLowerCase("ru-RU")].map((ch) => LATIN[ch] ?? ch).join("").toUpperCase();

export function toNumber(raw: unknown): number | null {
  const s = squash(raw).replace(",", ".").replace(/\s*(кг|kg|лет|года?)\.?$/i, "");
  return s !== "" && Number.isFinite(Number(s)) ? Number(s) : null;
}

const toEmail = (raw: unknown) => { const s = squash(raw).toLowerCase(); return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) ? s : null; };
const GENDERS: Record<string, Gender> = { MALE: "MALE", FEMALE: "FEMALE", М: "MALE", Ж: "FEMALE", МУЖСКОЙ: "MALE", ЖЕНСКИЙ: "FEMALE" };

export function normalize(raw: Record<string, unknown>, eventStart: Date): Normalized {
  const whole = squash(raw.firstName) ? null : splitName(raw.lastName ?? raw.fullName);
  const lastName = whole?.lastName ?? titleCase(squash(raw.lastName));
  const firstName = whole?.firstName ?? titleCase(squash(raw.firstName));
  const middleName = whole?.middleName ?? (orNull(raw.middleName) ? titleCase(squash(raw.middleName)) : null);
  const birthDate = toIsoDate(raw.birthDate);
  const birth = birthDate ? dateOnly(birthDate) : null;
  // Свои имя и фамилию человек пишет как привык: порядок «Имя Фамилия»
  const [subFirst = "", ...subRest] = titleCase(squash(raw.submitterName)).split(" ");
  const role = squash(raw.submitterRole);
  return {
    submitterRole: role === "COACH" || role === "SELF" ? role : "PARENT",
    submitter: { firstName: subFirst, lastName: subRest.join(" "), phone: toE164(raw.submitterPhone), email: toEmail(raw.submitterEmail) },
    lastName, firstName, middleName, latinName: transliterate(`${lastName} ${firstName}`),
    birthDate, gender: GENDERS[squash(raw.gender).toUpperCase()] ?? null, ageGroup: birth ? ageGroupOn(birth, eventStart) : null, age: birth ? ageOn(birth, eventStart) : null,
    city: orNull(raw.city) ? titleCase(squash(raw.city)) : null, athleteEmail: toEmail(raw.athleteEmail),
    weightKg: toNumber(raw.weightKg), weightCategory: squash(raw.weightCategory).match(/^[+-]\d{2,3}/)?.[0] ?? null,
    rank: parseRank(squash(raw.rank)) ?? null, rankUnsure: squash(raw.rank).toUpperCase() === "UNSURE",
    experienceYears: toNumber(raw.experienceYears), club: orNull(raw.club),
    emergencyContactName: orNull(raw.emergencyContactName) ? titleCase(squash(raw.emergencyContactName)) : null, emergencyContactPhone: toE164(raw.emergencyContactPhone),
    comment: typeof raw.comment === "string" ? raw.comment.trim().slice(0, 1000) || null : null,
    consentParent: raw.consentParent === true, consentData: raw.consentData === true,
  };
}

/** Один спортсмен на одно мероприятие с теми же данными: один хеш, сколько бы раз ни нажали «Отправить». */
export function normalizedHash(eventId: string, n: Normalized): string {
  const { submitter, ...athlete } = n;
  return createHash("sha256").update(JSON.stringify([eventId, submitter.phone, submitter.email, Object.entries(athlete).sort(([a], [b]) => a.localeCompare(b))])).digest("hex");
}
