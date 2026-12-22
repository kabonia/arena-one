import type { Loadout } from "@/lib/avatar/catalog";

/** Стартовые образы: только предметы, открытые на первом уровне. */
export const STARTERS = {
  ash: { name: "Пепел", items: {} },
  bone: { name: "Кость", items: { tissue: "tissue-bone" } },
  tatami: { name: "На татами", items: { backdrop: "backdrop-tatami" } },
} as const satisfies Record<string, { name: string; items: Partial<Loadout> }>;
