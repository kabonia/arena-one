import type { Gender } from "@prisma/client";
import { catalogItem, type Loadout } from "@/lib/avatar/catalog";
import { describeRule } from "@/lib/gamification/rules";

/** Ступени готового образа. Своего условия у них нет: ступень открыта, когда открыт предмет `item`, поэтому они не расходятся. */
const STAGES = [
  { stage: "start", name: "Старт", item: "gi-standard", alt: "синее дзюдоги, белый пояс, биосенсоры на запястьях" },
  { stage: "chevron", name: "Шеврон", item: "gi-chevron", alt: "синее дзюдоги с шевронами на рукавах, оранжевый пояс, датчики на коленях" },
  { stage: "core", name: "Ядро", item: "exo-core", alt: "стальной корсет поверх дзюдоги, синий пояс, тёмный визор" },
  { stage: "champion", name: "Чемпион", item: "exo-champion", alt: "белый экзоскелет поверх чёрного дзюдоги, чёрный пояс, биореактор на груди" },
] as const;
const PEOPLE = [{ gender: "MALE", suffix: "m", who: "Спортсмен" }, { gender: "FEMALE", suffix: "f", who: "Спортсменка" }] as const satisfies { gender: Gender; suffix: string; who: string }[];
export const LOOK_PEOPLE = PEOPLE.map(({ gender, who }) => ({ gender, who }));

export type LookCode = `look-${(typeof STAGES)[number]["stage"]}-${(typeof PEOPLE)[number]["suffix"]}`;
export type Look = { code: LookCode; name: string; gender: Gender; item: string; asset: string; alt: string };

/** Готовый образ: цельная картинка 4:5 вместо слоёв. */
export const LOOKS: Look[] = PEOPLE.flatMap(({ gender, suffix, who }) =>
  STAGES.map(({ stage, name, item, alt }) => ({ code: `look-${stage}-${suffix}` as const, name, gender, item, asset: `/av/looks/${stage}-${suffix}.webp`, alt: `${who}: ${alt}` })));

/** Что показывать: готовый образ, а без него сборку из предметов. */
export type Avatar = { loadout: Loadout; look: LookCode | null };

export const findLook = (code: string | null | undefined): Look | undefined => LOOKS.find((l) => l.code === code);
export const looksOf = (gender: Gender) => LOOKS.filter((l) => l.gender === gender);
export const describeLook = (look: Look) => `Аватар «${look.name}». ${look.alt}`;
export const lookRule = (look: Look) => describeRule(catalogItem(look.item)!.unlockRule);
