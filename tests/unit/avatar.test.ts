import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { CATALOG, catalogItem, DEFAULT_LOADOUT, itemsOf, loadoutSchema, SLOTS, type CatalogItem, type Loadout } from "@/lib/avatar/catalog";
import { composeLayers, composeSvg, describeLoadout, DIMMED_GLOW, glowOwner, innerSvg, legendaryCount } from "@/lib/avatar/compose";
import { LOOKS, lookRule, looksOf } from "@/lib/avatar/looks";
import { avatarPng, avatarSvg, wornPng } from "@/lib/avatar/render";
import { STARTERS } from "@/lib/avatar/starters";
import { isUnlocked } from "@/lib/gamification/rules";
import { parseTokens } from "@/lib/tokens";
import { filesIn, read } from "@/tests/support/files";

const KB = 1024;
const CHEVRONS = ["exo-shoulder", "exo-champion", "gi-chevron", "gi-blackout", "belt-dan", "belt-core", "ocular-mono", "aura-diag", "aura-sigil", "backdrop-chevron", "backdrop-frame", "backdrop-arena"];
const source = (code: string) => read(`public${catalogItem(code)!.asset}`);
const wear = (over: Partial<Loadout>): Loadout => ({ ...DEFAULT_LOADOUT, ...over });

describe("каталог", () => {
  it("64 предмета: по 8 на слот, в каждом 3 базовых, 2 редких, 2 эпических, 1 легендарный", () => {
    expect(CATALOG).toHaveLength(64);
    for (const slot of SLOTS) expect(itemsOf(slot).map((i) => i.rarity).sort()).toEqual(["base", "base", "base", "epic", "epic", "legendary", "rare", "rare"]);
  });
  it("коды не повторяются, файлов ровно столько же", () => {
    expect(new Set(CATALOG.map((i) => i.code)).size).toBe(64);
    expect(filesIn("public/av", /\.svg$/)).toEqual(CATALOG.map((i) => `public${i.asset}`).sort());
  });
  it("шеврон Λ ровно в 12 предметах, и в файлах он тоже нарисован один раз", () => {
    expect(CATALOG.filter((i) => i.chevron).map((i) => i.code).sort()).toEqual([...CHEVRONS].sort());
    for (const { code, chevron } of CATALOG) expect([code, source(code).match(/data-mark="lambda"/g)?.length ?? 0]).toEqual([code, chevron ? 1 : 0]);
  });
  it("первый набор открыт сразу", () => { for (const code of Object.values(DEFAULT_LOADOUT)) expect(catalogItem(code)!.unlockRule).toEqual([{ type: "DEFAULT", value: 0 }]); });
  it("стартовые образы собраны из того, что открыто на первом уровне", () => {
    const rookie = { LEVEL: 1, STREAK: 0, CAMPS: 0, RECORDS: 0, ACHIEVEMENTS: 0, METRICS: 0, RANDORI: 0, WEIGHINS: 0, IPPON: 0, TOURNAMENT_WIN: 0 };
    for (const { items } of Object.values(STARTERS)) {
      const loadout = loadoutSchema.parse({ ...DEFAULT_LOADOUT, ...items });
      for (const slot of SLOTS) { const item = catalogItem(loadout[slot])!; expect(item.slot).toBe(slot); expect([item.code, isUnlocked(item.unlockRule, rookie)]).toEqual([item.code, true]); }
    }
  });
});

describe("SVG слоёв", () => {
  const tokens = parseTokens(read("app/globals.css"));
  const all = CATALOG.map((i) => [i.code, source(i.code)] as const);

  it.each(all)("%s: сетка 512×640 и до 20 КБ", (_, svg) => { expect(svg).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 512 640">/); expect(Buffer.byteLength(svg)).toBeLessThanOrEqual(20 * KB); });
  it.each(all)("%s: только токены, ничего внешнего", (_, svg) => {
    for (const [, value] of svg.matchAll(/(?:fill|stroke|stop-color|flood-color)="([^"]*)"/g)) expect(value).toMatch(/^(none|url\(#[\w-]+\)|var\(--[\w-]+\))$/);
    for (const [, name] of svg.matchAll(/var\((--[\w-]+)\)/g)) expect(tokens).toHaveProperty([name!]);
    expect(svg).not.toMatch(/<(script|image|text|foreignObject|style)|href="(?!#)|\son\w+=/);
  });
  it("полный набор самых тяжёлых слоёв до 200 КБ", () => {
    const heaviest = SLOTS.map((slot) => Math.max(...itemsOf(slot).map((i) => Buffer.byteLength(source(i.code)))));
    expect(heaviest.reduce((a, b) => a + b)).toBeLessThanOrEqual(200 * KB);
  });
  it("id не пересекаются: в одном документе лежит по слою из каждого слота", () => {
    const owner = new Map<string, string>();
    for (const { code, slot } of CATALOG) for (const [, id] of source(code).matchAll(/\sid="([^"]+)"/g)) { expect(owner.get(id!) ?? slot).toBe(slot); owner.set(id!, slot); }
    expect(owner.size).toBeGreaterThan(0);
  });
  it("светится только то, что заявлено в каталоге, и циан живёт только в свечении", () => {
    for (const item of CATALOG) {
      const svg = source(item.code);
      expect([item.code, /class="av-glow[ "]/.test(svg)]).toEqual([item.code, item.glow > 0]);
      if (!item.glow) expect([item.code, svg.includes("--av-glow-cyan")]).toEqual([item.code, false]);
    }
  });
});

describe("сборка", () => {
  const levels = (loadout: Loadout) => Object.fromEntries(composeLayers(loadout).map((l) => [l.slot, l.glowLevel]));

  it("слои идут снизу вверх", () => {
    const z = composeLayers(DEFAULT_LOADOUT).map((l) => l.item.z);
    expect(z).toEqual([...z].sort((a, b) => a - b));
    expect(composeLayers(DEFAULT_LOADOUT)[0]!.slot).toBe("backdrop");
  });
  it("бюджет свечения: ярок один источник, остальные 40 %", () => {
    expect(levels(wear({ aura: "aura-storm", ocular: "ocular-oracle", belt: "belt-core" }))).toMatchObject({ aura: 1, ocular: DIMMED_GLOW, belt: DIMMED_GLOW });
    expect(levels(wear({ ocular: "ocular-oracle", belt: "belt-core" }))).toMatchObject({ ocular: 1, belt: DIMMED_GLOW });
    expect(levels(wear({ belt: "belt-core" }))).toMatchObject({ belt: 1 });
  });
  it("акценты на теле тоже подчиняются бюджету", () => {
    expect(levels(wear({ aura: "aura-edge", tissue: "tissue-deep", gi: "gi-seam", exo: "exo-champion" }))).toMatchObject({ aura: 1, tissue: DIMMED_GLOW, gi: DIMMED_GLOW, exo: DIMMED_GLOW });
    expect(levels(wear({ tissue: "tissue-pulse", gi: "gi-seam" }))).toMatchObject({ tissue: 1, gi: DIMMED_GLOW });
  });
  it("в любом сочетании на полную светит ровно один", () => {
    const glowing = SLOTS.map((slot) => [itemsOf(slot).find((i) => !i.glow), ...itemsOf(slot).filter((i) => i.glow)].filter((i) => i !== undefined));
    const combos = glowing.reduce<CatalogItem[][]>((acc, list) => acc.flatMap((head) => list.map((i) => [...head, i])), [[]]);
    expect(combos.length).toBeGreaterThan(1000);
    for (const items of combos) {
      const lit = items.filter((i) => i.glow > 0);
      const owner = glowOwner(items);
      if (!lit.length) { expect(owner).toBeNull(); continue; }
      const level = levels(Object.fromEntries(items.map((i) => [i.slot, i.code])) as Loadout);
      if (lit.filter((i) => level[i.slot] === 1).length !== 1 || level[owner!] !== 1) throw new Error(`Лишний свет: ${lit.map((i) => i.code).join(", ")}`);
    }
  });
  it("каркас меняет масштаб тела, фон остаётся на месте", () => {
    const layers = composeLayers(wear({ chassis: "frame-lite" }));
    expect(layers.find((l) => l.slot === "gi")!.transform).toBe("translate(256 640) scale(0.93 0.97) translate(-256 -640)");
    expect(layers.find((l) => l.slot === "backdrop")!.transform).toBeUndefined();
  });
  it("считает легендарные", () => expect(legendaryCount(wear({ aura: "aura-sigil", ocular: "ocular-oracle" }))).toBe(["aura-sigil", "ocular-oracle"].filter((c) => catalogItem(c)!.rarity === "legendary").length));
  it("чужой слот и неизвестный предмет это ошибка", () => { expect(() => composeLayers(wear({ gi: "belt-core" }))).toThrow("belt-core"); expect(() => composeLayers(wear({ gi: "gi-golden" }))).toThrow("gi-golden"); });
  it("описание для скринридера перечисляет надетое без пустых слотов", () => { const text = describeLoadout(DEFAULT_LOADOUT); expect(text).toMatch(/^Аватар\. /); expect(text).not.toMatch(/undefined|none/); });
  it("один корневой SVG на все слои", async () => { const svg = await avatarSvg(DEFAULT_LOADOUT); expect(svg.match(/<svg/g)).toHaveLength(1); expect(svg.match(/data-slot=/g)).toHaveLength(8); expect(innerSvg(svg)).not.toContain("<svg"); });
  it("пропавший слой не ломает картинку", () => expect(composeSvg(DEFAULT_LOADOUT, {})).toContain("data-slot=\"gi\""));
});

describe("PNG", () => {
  it.each(SLOTS)("на 24 px предметы слота %s отличаются друг от друга", async (slot) => {
    const pictures = await Promise.all(itemsOf(slot).map(async (i) => ({ code: i.code, px: await sharp(await avatarPng(wear({ [slot]: i.code }), 24)).ensureAlpha().raw().toBuffer() })));
    for (const [n, a] of pictures.entries()) for (const b of pictures.slice(n + 1)) {
      let differ = 0;
      for (let k = 0; k < a.px.length; k += 4) if (Math.max(...[0, 1, 2].map((c) => Math.abs(a.px[k + c]! - b.px[k + c]!))) > 10) differ++;
      expect([a.code, b.code, differ >= 4]).toEqual([a.code, b.code, true]);
    }
  });
  it.each([96, 256])("ширина %i, стороны 4:5", async (width) => {
    const png = await avatarPng(DEFAULT_LOADOUT, width);
    expect(png.subarray(1, 4).toString()).toBe("PNG");
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([width, width * 1.25]);
  });
});

describe("готовые образы", () => {
  it("по четыре ступени у каждого героя, первая открыта сразу, остальные за достижения", () => {
    for (const gender of ["MALE", "FEMALE"] as const) expect(looksOf(gender).map(lookRule)).toEqual(["Доступно сразу", "Собери 3 ачивки", "Достигни 18 уровня", "Выиграй 10 схваток иппоном"]);
    expect(new Set(LOOKS.map((l) => l.code)).size).toBe(8);
    expect(filesIn("public/av/looks", /./)).toEqual(LOOKS.map((l) => `public${l.asset}`).sort());
  });
  it.each(LOOKS)("$code: кадр 4:5 и до 120 КБ", async ({ asset }) => {
    const file = sharp(`public${asset}`);
    expect(await file.metadata()).toMatchObject({ width: 1024, height: 1280, format: "webp" });
    expect((await file.toBuffer()).byteLength).toBeLessThanOrEqual(120 * KB);
  });
  it.each([96, 256])("PNG шириной %i: образ, а не сборка", async (width) => {
    const png = await wornPng({ loadout: DEFAULT_LOADOUT, look: "look-core-f" }, width);
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([width, width * 1.25]);
    expect(png.equals(await avatarPng(DEFAULT_LOADOUT, width))).toBe(false);
  });
});
