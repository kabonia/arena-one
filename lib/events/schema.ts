import "@/lib/zod-config";
import { z } from "zod";

export const EVENT_TYPE_LABELS = { CAMP: "Сбор", TOURNAMENT: "Турнир", SEMINAR: "Семинар", CERTIFICATION: "Аттестация" } as const;
export const EVENT_GENDER_LABELS = { ANY: "Юноши и девушки", MALE: "Юноши", FEMALE: "Девушки" } as const;
export const APPLY_LABELS = { CAMP: "Записаться на сбор", TOURNAMENT: "Записаться на турнир", SEMINAR: "Записаться на семинар", CERTIFICATION: "Записаться на аттестацию" } as const;
export const PAGE_SIZE = 6;

const lenient = <T extends z.ZodType>(schema: T) => schema.optional().catch(undefined);
/** Фильтры из адресной строки: мусор отбрасываем, страница всё равно откроется. */
export const eventFilterSchema = z.object({
  type: lenient(z.enum(["CAMP", "TOURNAMENT", "SEMINAR", "CERTIFICATION"])),
  group: lenient(z.enum(["U15", "U18", "U21"])),
  gender: lenient(z.enum(["MALE", "FEMALE"])),
  weight: lenient(z.string().regex(/^[+-]\d{2,3}$/)),
  city: lenient(z.string().trim().min(1).max(60)),
  from: lenient(z.iso.date()),
  to: lenient(z.iso.date()),
  priceMax: lenient(z.coerce.number().int().min(1).max(10_000_000)),
  sort: z.enum(["date", "price"]).catch("date"),
  page: z.coerce.number().int().min(1).max(1000).catch(1),
});
export type EventFilter = z.output<typeof eventFilterSchema>;
/** Сколько условий выбрано. Порядок и страница список не сужают. */
export const activeFilters = (filter: EventFilter) => Object.entries(filter).filter(([key, value]) => value !== undefined && key !== "sort" && key !== "page").length;
