import "@/lib/zod-config";
import { z } from "zod";
import { RANKS } from "@/lib/judo/ranks";

const line = (label: string, max = 80) => z.string({ error: `${label}: заполните поле` }).trim().min(1, `${label}: заполните поле`).max(max, `${label}: слишком длинно`);
const name = (label: string) => line(label, 60).regex(/^[\p{L}][\p{L}' -]*$/u, `${label}: только буквы, пробел и дефис`);
const phone = z.string({ error: "Укажите телефон" }).trim().refine((v) => { const n = v.replace(/\D/g, "").length; return n >= 10 && n <= 15; }, "Телефон: 10 цифр после +7");
const email = z.string({ error: "Укажите email" }).trim().max(120).pipe(z.email("Проверьте email: похоже, есть опечатка"));
const consent = (message: string) => z.literal(true, { error: message });

export const SUBMITTER_ROLES = ["PARENT", "COACH", "SELF"] as const;
export const SUBMITTER_LABELS = { PARENT: "Родитель", COACH: "Тренер", SELF: "Сам спортсмен" } as const;
/** «Не уверен»: разряд человек опишет словами, распознает агент. */
export const RANK_UNSURE = "UNSURE";

export const applicationSchema = z.object({
  submitterRole: z.enum(SUBMITTER_ROLES, { error: "Кто заполняет заявку?" }),
  submitterName: name("Имя и фамилия"),
  submitterPhone: phone,
  submitterEmail: email,
  lastName: name("Фамилия"),
  firstName: name("Имя"),
  middleName: z.string().trim().max(60).optional().transform((v) => v || undefined),
  birthDate: z.iso.date("Укажите дату рождения"),
  gender: z.enum(["MALE", "FEMALE"], { error: "Выберите пол" }),
  city: line("Город", 60),
  athleteEmail: email,
  weightKg: z.coerce.number({ error: "Укажите вес" }).min(20, "Вес: от 20 кг").max(200, "Вес: до 200 кг"),
  weightCategory: z.string({ error: "Выберите категорию" }).regex(/^[+-]\d{2,3}$/, "Выберите категорию"),
  rank: z.enum([...RANKS, RANK_UNSURE], { error: "Выберите разряд" }),
  experienceYears: z.coerce.number({ error: "Сколько лет в дзюдо?" }).int("Целое число лет").min(0, "Не меньше 0").max(15, "Не больше 15"),
  club: line("Клуб", 100),
  emergencyContactName: name("Экстренный контакт"),
  emergencyContactPhone: phone,
  comment: z.string().trim().max(1000, "До 1000 символов").optional().transform((v) => v || undefined),
  consentParent: consent("Без согласия на участие заявку не принять"),
  consentData: consent("Нужно согласие на обработку данных"),
});
const separateEmails = (v: { submitterRole: string; submitterEmail: string; athleteEmail: string }) => v.submitterRole === "SELF" || v.submitterEmail.toLowerCase() !== v.athleteEmail.toLowerCase();
const EMAIL_CLASH = { path: ["athleteEmail"], message: "Нужен отдельный email: у спортсмена свой кабинет" };
export const applicationFormSchema = applicationSchema.refine(separateEmails, EMAIL_CLASH);
export type ApplicationInput = z.input<typeof applicationSchema>;
export type ApplicationPayload = z.output<typeof applicationSchema>;

/** Быстрее человек форму не заполнит. */
export const MIN_FILL_MS = 3000;
/** Публичная отправка: плюс мероприятие и защита от ботов. */
export const submitSchema = applicationSchema.extend({
  eventId: z.string().min(1).max(64),
  website: z.string().max(200).optional(),
  // Длительность, а не время начала: часы на телефоне могут врать, и заявка живого человека ушла бы в корзину
  elapsedMs: z.number().min(0),
}).refine(separateEmails, EMAIL_CLASH);

export const APPLICATION_STATUS: Record<string, { label: string; tone: "ok" | "warn" | "error" | "info" }> = {
  NEW: { label: "Новая", tone: "info" },
  PROCESSING: { label: "Проверяется", tone: "warn" },
  AUTO_CONFIRMED: { label: "Подтверждена агентом", tone: "ok" },
  AUTO_WAITLIST: { label: "Лист ожидания", tone: "warn" },
  NEEDS_REVIEW: { label: "Ждёт решения", tone: "warn" },
  CONFIRMED: { label: "Подтверждена", tone: "ok" },
  WAITLIST: { label: "Лист ожидания", tone: "warn" },
  REJECTED: { label: "Отклонена", tone: "error" },
};
