import { z } from "zod";
import raw from "@/lib/avatar/avatar-items.json";
import { unlockRuleSchema } from "@/lib/gamification/rules";

/** Порядок совпадает с порядком слоёв снизу вверх. */
export const SLOTS = ["backdrop", "aura", "chassis", "tissue", "gi", "exo", "belt", "ocular"] as const;
export type Slot = (typeof SLOTS)[number];
export const SLOT_LABELS: Record<Slot, string> = {
  chassis: "Каркас", tissue: "Ткань", gi: "Дзюдоги", belt: "Пояс", exo: "Экзо", ocular: "Оптика", aura: "Аура", backdrop: "Фон",
};
export const RARITY_LABELS = { base: "Базовый", rare: "Редкий", epic: "Эпический", legendary: "Легендарный" } as const;

const itemSchema = z.object({
  code: z.string().regex(/^[a-z-]+$/),
  slot: z.enum(SLOTS),
  name: z.string(),
  rarity: z.enum(["base", "rare", "epic", "legendary"]),
  unlockRule: unlockRuleSchema.min(1),
  asset: z.string().startsWith("/av/"),
  z: z.number().int(),
  glow: z.number().min(0).max(1),
  chevron: z.boolean(),
  alt: z.string().min(1),
  /** Только у каркаса: масштаб всех слоёв тела относительно опоры */
  fit: z.object({ x: z.number(), y: z.number() }).optional(),
});
export type CatalogItem = z.infer<typeof itemSchema>;

export const CATALOG: CatalogItem[] = z.array(itemSchema).parse(raw);
const BY_CODE = new Map(CATALOG.map((i) => [i.code, i]));
export const catalogItem = (code: string) => BY_CODE.get(code);
export const itemsOf = (slot: Slot) => CATALOG.filter((i) => i.slot === slot);

export type Loadout = Record<Slot, string>;
export const loadoutSchema = z.object(Object.fromEntries(SLOTS.map((s) => [s, z.string()])) as Record<Slot, z.ZodString>);

export const DEFAULT_LOADOUT = Object.fromEntries(
  SLOTS.map((slot) => [slot, itemsOf(slot).find((i) => i.unlockRule.every((r) => r.type === "DEFAULT"))!.code]),
) as Loadout;
