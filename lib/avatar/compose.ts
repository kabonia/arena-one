import { catalogItem, SLOTS, type CatalogItem, type Loadout, type Slot } from "@/lib/avatar/catalog";

export const VIEWBOX = { width: 512, height: 640 };
export const DIMMED_GLOW = 0.4;
export const MAX_LEGENDARY = 2;
/** Сначала главные источники, потом акценты на теле. При равной яркости побеждает тот, кто раньше. */
const GLOW_PRIORITY: Slot[] = ["aura", "ocular", "belt", "tissue", "gi", "exo"];
const BODY: Slot[] = ["aura", "chassis", "tissue", "gi", "exo", "belt", "ocular"];

export type Layer = { slot: Slot; item: CatalogItem; glowLevel: number; transform?: string };

const pick = (loadout: Loadout) =>
  SLOTS.map((slot) => {
    const item = catalogItem(loadout[slot]);
    if (!item || item.slot !== slot) throw new Error(`Неизвестный предмет ${loadout[slot]} в слоте ${slot}`);
    return item;
  });

/** Бюджет свечения: один источник на полную, остальные 40 %. */
export function glowOwner(items: CatalogItem[]): Slot | null {
  const lit = GLOW_PRIORITY.map((s) => items.find((i) => i.slot === s)).filter((i): i is CatalogItem => !!i && i.glow > 0);
  return lit.length ? lit.reduce((a, b) => (b.glow > a.glow ? b : a)).slot : null;
}

/** Масштаб тела вокруг опоры: центр нижней кромки (256, 640). */
const fitTransform = (fit: { x: number; y: number }) =>
  fit.x === 1 && fit.y === 1 ? undefined : `translate(256 640) scale(${fit.x} ${fit.y}) translate(-256 -640)`;

export function composeLayers(loadout: Loadout): Layer[] {
  const items = pick(loadout);
  const owner = glowOwner(items);
  const fit = items.find((i) => i.slot === "chassis")!.fit ?? { x: 1, y: 1 };
  return items
    .map((item) => ({
      slot: item.slot,
      item,
      glowLevel: item.glow === 0 || item.slot === owner ? 1 : DIMMED_GLOW,
      transform: BODY.includes(item.slot) ? fitTransform(fit) : undefined,
    }))
    .sort((a, b) => a.item.z - b.item.z);
}

export const legendaryCount = (loadout: Loadout) => pick(loadout).filter((i) => i.rarity === "legendary").length;

/** Вырезает содержимое корневого svg, чтобы собрать слои в один документ. */
export const innerSvg = (svg: string) => svg.replace(/^[\s\S]*?<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "");

/** Один корневой SVG. inner: содержимое файлов по коду предмета. */
export function composeSvg(loadout: Loadout, inner: Record<string, string>): string {
  const groups = composeLayers(loadout)
    .map((l) => `<g data-slot="${l.slot}" style="--glow-level:${l.glowLevel}"${l.transform ? ` transform="${l.transform}"` : ""}>${inner[l.item.code] ?? ""}</g>`)
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VIEWBOX.width} ${VIEWBOX.height}">${groups}</svg>`;
}

export const describeLoadout = (loadout: Loadout) =>
  `Аватар. ${pick(loadout).filter((i) => !i.code.endsWith("-none")).map((i) => i.alt).join("; ")}`;
