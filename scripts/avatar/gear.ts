import { JOINTS } from "@/scripts/avatar/body";
import { both, chevron, circle, glow, line, mirror, poly, rect, smooth, WIDTH, type Point } from "@/scripts/avatar/draw";

/* ---------- Дзюдоги ---------- */
type Cloth = { base: string; light: string; shade: string; edge: string; collar: string; opacity?: number };
type Cut = { sleeve: "long" | "crop" | "none"; hem: number; leg: number };
const NAVY: Cloth = { base: "navy-3", light: "ash-3", shade: "navy-2", edge: "steel-2", collar: "navy-2" };
const FULL: Cut = { sleeve: "long", hem: 418, leg: 566 };
/** Кромка верхнего борта: от шеи через грудь под пояс. Левый борт всегда поверх правого. */
const LAPEL: Point[] = [[288, 156], [250, 258], [214, 336]];
const flip = (points: readonly Point[]): Point[] => points.map(([x, y]) => [WIDTH - x, y]);

function sleeve(c: Cloth, cut: Cut): string {
  if (cut.sleeve === "none") return "";
  const o = { "fill-opacity": c.opacity };
  const long = cut.sleeve === "long";
  const outer: Point = long ? [110, 344] : [122, 270];
  const inner: Point = long ? [160, 352] : [174, 280];
  return (
    poly([[200, 170], [158, 174], [134, 204], outer, inner, [182, 252]], { fill: c.base, ...o }) + poly([[158, 174], [134, 204], outer, [outer[0] + 13, outer[1] + 2], [150, 214], [176, 190]], { fill: c.light, ...o }) +
    poly([[180, 210], [inner[0] - 16, inner[1] - 3], inner, [182, 252]], { fill: c.shade, ...o }) + (long ? poly([[126, 296], [160, 286], [138, 306]], { fill: c.shade, ...o }) + poly([[132, 262], [166, 266], [142, 272]], { fill: c.shade, ...o }) : "") + line([outer, inner], c.edge, 3.5)
  );
}

function gi(c: Cloth, cut: Cut = FULL, extra = ""): string {
  const o = { "fill-opacity": c.opacity };
  const t = (cut.leg - 390) / 176;
  const hemOut: Point = [178 - 14 * t, cut.leg], hemIn: Point = [240 - 3 * t, cut.leg + 2];
  const legs = both(
    poly([[182, 384], [172, 440], hemOut, hemIn, [256, 428], [256, 384]], { fill: c.base, ...o }) + poly([[226, 414], [hemIn[0] - 24, cut.leg + 1], hemIn, [256, 428]], { fill: c.shade, ...o }) + poly([[184, 408], [172, 440], hemOut, [hemOut[0] + 14, cut.leg + 1], [192, 440]], { fill: c.light, ...o }) +
    (cut.leg > 520 ? line([[182, 466], [218, 470], [214, 524], [178, 520]], c.shade, 2.5) + poly([[200, 540], [226, 546], [198, 552]], { fill: c.shade, ...o }) : "") + line([hemOut, hemIn], c.edge, 3.5),
  );
  const arm: Point[] = cut.sleeve === "none" ? [[204, 166], [190, 196], [184, 250]] : [[198, 170], [178, 190], [178, 250]];
  const side = (free: Point[]) => poly([...free.slice(0, 1), ...arm, [190, 336], ...free.slice(1).reverse()], { fill: c.base, ...o }) + poly([arm[1]!, arm[2]!, [190, 336], [206, 336], [196, 262]], { fill: c.shade, ...o }) + poly([[224, 158], arm[0]!, arm[1]!, [196, 206], [216, 176]], { fill: c.light, ...o }) + poly([[212, 336], [216, 286], [224, 336]], { fill: c.shade, ...o }) + (cut.sleeve === "none" ? line(arm, c.edge, 6) : line([arm[1]!, [175, 226], arm[2]!], c.shade, 2.5));
  const h = cut.hem;
  const skirt = poly([[190, 334], [173, h], [262, h + 5], [262, 334]], { fill: c.base, ...o }) + poly([[190, 334], [173, h], [190, h + 1], [204, 336]], { fill: c.light, ...o }) + line([[173, h], [262, h + 5]], c.edge, 3.5);
  const over = poly([[322, 334], [339, h], [202, h + 6], [212, 334]], { fill: c.base, ...o }) + poly([[322, 334], [339, h], [322, h + 1], [308, 336]], { fill: c.light, ...o }) + poly([[270, 340], [282, h + 2], [258, h + 3]], { fill: c.shade, ...o }) + line([[339, h], [202, h + 6], [212, 334]], c.edge, 3.5);
  const under = flip(LAPEL).slice(0, 2);
  const collar = (p: Point[]) => line(p, c.edge, 17, { "stroke-linecap": "butt" }) + line(p, c.collar, 12, { "stroke-linecap": "butt" });
  return legs + both(sleeve(c, cut)) + skirt + side([[224, 156], [254, 262], [262, 336]]) + collar([[234, 146], ...under, [262, 276]]) + over + mirror(side([[224, 156], [262, 258], [298, 336]])) + collar([[278, 146], ...LAPEL]) + extra;
}
/** Сетка поверх полупрозрачной ткани. */
const mesh = () => both([0, 1, 2, 3, 4, 5].map((i) => line([[184, 206 + i * 24], [240, 212 + i * 24]], "white", 1, { "stroke-opacity": 0.5 })).join("") + [0, 1, 2, 3, 4, 5].map((i) => line([[174, 414 + i * 26], [242, 418 + i * 26]], "white", 1, { "stroke-opacity": 0.5 })).join("") + [194, 210, 226].map((x) => line([[x, 200], [x, 330], [x - 10, 420], [x - 14, 562]], "white", 1, { "stroke-opacity": 0.5 })).join("") + [0, 1, 2, 3, 4].map((i) => line([[136 - i * 4, 216 + i * 26], [176 - i * 3, 222 + i * 26]], "white", 1, { "stroke-opacity": 0.5 })).join(""));
const SEAMS: Point[][] = [[[296, 160], [258, 261], [222, 338]], [[212, 340], [202, 424]]];
const PANELS: Point[][] = [[[186, 214], [204, 196], [226, 216], [226, 262], [190, 262]], [[178, 446], [204, 430], [218, 446], [214, 516], [174, 520]], [[134, 214], [156, 208], [162, 226], [150, 282], [122, 276]]];
export const GI: Record<string, () => string> = {
  "gi-standard": () => gi(NAVY),
  "gi-cropped": () => gi(NAVY, { sleeve: "crop", hem: 384, leg: 484 }),
  "gi-sleeveless": () => gi(NAVY, { ...FULL, sleeve: "none" }),
  "gi-panel": () => gi(NAVY, FULL, both(PANELS.map((p) => poly(p, { fill: "ash-2", stroke: "steel", "stroke-width": 2 })).join(""))),
  "gi-chevron": () => gi(NAVY, FULL, chevron(156, 196, 40, 30, 8, "white") + mirror(chevron(156, 196, 40, 30, 8, "white", { "data-mark": "pair" })) + both(line([[130, 236], [172, 246]], "steel", 2))),
  "gi-seam": () => gi({ ...NAVY, base: "navy-2", light: "navy-3", shade: "ink" }, FULL, glow(SEAMS.map((p) => line(p, "glow-blue", 9, { "stroke-opacity": 0.4 }) + line(p, "glow-cyan", 2.8)).join(""))),
  "gi-holo": () => gi({ base: "steel-2", light: "steel", shade: "navy-3", edge: "white", collar: "navy-2", opacity: 0.42 }, FULL, mesh()),
  "gi-blackout": () => gi({ base: "belt-black", light: "deep", shade: "ink", edge: "white", collar: "ink" }, FULL, chevron(304, 218, 34, 28, 8, "white")),
};

/* ---------- Пояс ---------- */
type Belt = { fill: string; shade: string; edge?: string; double?: boolean };
function belt({ fill, shade, edge, double }: Belt, knot = true): string {
  const wrap = (y: number) => poly([[186, y], [256, y + 6], [326, y], [328, y + 17], [256, y + 24], [184, y + 17]], { fill }) + poly([[185, y + 12], [256, y + 18], [327, y + 12], [328, y + 17], [256, y + 24], [184, y + 17]], { fill: shade }) + (edge ? line([[186, y + 1], [256, y + 7], [326, y + 1]], edge, 2.5) + line([[184, y + 17], [256, y + 23], [328, y + 17]], edge, 2.5) : "");
  const tail = (points: Point[]) => poly(points, { fill, stroke: edge ?? shade, "stroke-width": 2 });
  return wrap(328) + (double ? wrap(341) + line([[185, 346], [256, 352], [327, 346]], "ink", 2) : "") + (knot ? tail([[234, 344], [250, 346], [230, 428], [208, 422]]) + tail([[244, 346], [260, 344], [270, 432], [248, 436]]) + poly([[226, 330], [256, 328], [264, 344], [254, 360], [230, 358], [220, 344]], { fill, stroke: edge ?? shade, "stroke-width": 2.5 }) + poly([[230, 350], [262, 346], [254, 360], [232, 358]], { fill: shade }) : "");
}
const buckle = (body: string) => poly([[230, 326], [282, 326], [296, 345], [282, 366], [230, 366], [216, 345]], { fill: "ink", stroke: "steel", "stroke-width": 3 }) + body;
export const BELT: Record<string, () => string> = {
  "belt-white": () => belt({ fill: "belt-white", shade: "steel" }), "belt-yellow": () => belt({ fill: "belt-yellow", shade: "belt-orange" }), "belt-orange": () => belt({ fill: "belt-orange", shade: "belt-brown" }),
  "belt-green": () => belt({ fill: "belt-green", shade: "navy-3" }), "belt-blue": () => belt({ fill: "brand-blue", shade: "navy-3" }), "belt-brown": () => belt({ fill: "belt-brown", shade: "ink", double: true }),
  "belt-core": () => belt({ fill: "ash-3", shade: "ink", edge: "ash-2" }, false) + buckle("") + glow(circle(256, 346, 34, { fill: "glow-blue", "fill-opacity": 0.22 }) + circle(256, 346, 17, { fill: "none", stroke: "glow-blue", "stroke-width": 6 }) + circle(256, 346, 17, { fill: "none", stroke: "glow-cyan", "stroke-width": 2 }), true) + chevron(256, 336, 20, 17, 5, "white"),
  "belt-dan": () => belt({ fill: "belt-black", shade: "ink", edge: "belt-white" }) + buckle("") + chevron(256, 333, 34, 26, 8, "white"),
};

/* ---------- Экзо ---------- */
const plate = (points: Point[], fill = "steel-2", edge = "steel") => poly(points, { fill, stroke: edge, "stroke-width": 2, "stroke-linejoin": "round" });
const shoulderPlate = (fill: string, top: string) => plate([[202, 166], [160, 162], [128, 190], [124, 226], [146, 238], [184, 206]], fill) + poly([[202, 166], [160, 162], [128, 190], [150, 192], [190, 180]], { fill: top });
const kneeRing = ([x, y]: Point) => circle(x, y, 22, { fill: "ink", stroke: "steel", "stroke-width": 5 }) + circle(x, y, 12, { fill: "none", stroke: "steel-2", "stroke-width": 4 }) + glow(circle(x, y, 5, { fill: "glow-blue" }));
const ribs = (fill: string, edge: string) => [0, 1, 2, 3].map((i) => plate([[180 + i * 3, 236 + i * 23], [226, 246 + i * 21], [244, 252 + i * 20], [244, 263 + i * 20], [222, 260 + i * 21], [182 + i * 3, 250 + i * 23]], fill, edge)).join("");
const strut = (points: Point[], fill = "steel-2") => line(points, "ink", 11) + line(points, fill, 7) + line(points, "steel", 2);
const contour = (fill?: string) => strut([[150, 190], [128, 226], [128, 300]], fill) + strut([[126, 312], [106, 346], [108, 388]], fill) + strut([[182, 352], [168, 420], [184, 488]], fill) + strut([[188, 508], [168, 548], [184, 600]], fill) + [[150, 188], [127, 304], [108, 392], [186, 498], [186, 604]].map(([x, y]) => circle(x!, y!, 11, { fill: "ink", stroke: "steel", "stroke-width": 3.5 })).join("");
const bracelet = (fill: string) => plate([[104, 366], [138, 370], [134, 396], [108, 394]], fill) + line([[106, 380], [136, 384]], "ink", 2.5);
export const EXO: Record<string, () => string> = {
  "exo-none": () => "",
  "exo-shoulder": () => mirror(shoulderPlate("steel-2", "steel") + chevron(154, 192, 32, 26, 7, "white")),
  "exo-knee": () => both(kneeRing(JOINTS.knee)),
  "exo-back": () => both([0, 1, 2, 3, 4].map((i) => plate([[204 - i * 13, 158 + i * 7 + i * i * 2.2], [184 - i * 15, 126 + i * 11 + i * i * 2.4], [172 - i * 14, 140 + i * 11 + i * i * 2.4], [190 - i * 12, 170 + i * 8 + i * i * 2.2]], i % 2 ? "ash-2" : "steel-2")).join("") + plate([[238, 146], [214, 154], [204, 172], [224, 170]], "ash-2")),
  "exo-grip": () => both(bracelet("steel-2") + smooth([[112, 366], [118, 336], [136, 308]], "steel", 3) + smooth([[124, 368], [132, 338], [146, 310]], "steel", 3) + line([[112, 396], [108, 414]], "steel", 4) + line([[128, 397], [130, 416]], "steel", 4)),
  "exo-core": () => both(ribs("steel-2", "steel")) + plate([[248, 226], [264, 226], [266, 318], [256, 326], [246, 318]], "ash-3"),
  "exo-full": () => both(contour()),
  "exo-champion": () => both(contour("belt-white") + shoulderPlate("belt-white", "white") + line([[136, 214], [174, 200]], "ash-2", 3) + bracelet("belt-white") + kneeRing(JOINTS.knee) + ribs("belt-white", "ash-2").slice(0)) + plate([[222, 204], [290, 204], [300, 232], [256, 274], [212, 232]], "ink", "belt-white") + chevron(256, 210, 50, 40, 12, "white"),
};

/* ---------- Оптика ---------- */
const lens = (points: Point[]) => poly(points, { fill: "ink", stroke: "steel", "stroke-width": 2.5, "stroke-linejoin": "round" });
export const OCULAR: Record<string, () => string> = {
  "ocular-none": () => "",
  "ocular-line": () => glow(rect(214, 95, 84, 10, { fill: "glow-blue", "fill-opacity": 0.4 }) + rect(210, 98, 92, 4, { fill: "glow-cyan" })),
  "ocular-visor": () => lens([[208, 86], [256, 82], [304, 86], [302, 108], [276, 114], [256, 110], [236, 114], [210, 108]]) + poly([[216, 90], [250, 87], [240, 98], [218, 100]], { fill: "navy-3" }) + glow(line([[211, 109], [236, 115], [256, 111], [276, 115], [301, 109]], "glow-blue", 5) + line([[211, 109], [236, 115], [256, 111], [276, 115], [301, 109]], "glow-cyan", 1.6)),
  "ocular-scan": () => lens([[258, 84], [302, 80], [304, 112], [262, 116]]) + glow(poly([[280, 98], [376, 40], [392, 66]], { fill: "glow-blue", "fill-opacity": 0.35 }) + line([[214, 128], [282, 98], [384, 52]], "glow-cyan", 3) + circle(281, 98, 7, { fill: "glow-cyan" })),
  "ocular-mono": () => line([[210, 92], [302, 92]], "steel-2", 9) + circle(256, 98, 25, { fill: "ink", stroke: "steel", "stroke-width": 5 }) + glow(circle(256, 98, 16, { fill: "glow-blue" }) + circle(256, 98, 16, { fill: "none", stroke: "glow-cyan", "stroke-width": 2 })) + [92, 98, 104].map((y) => line([[249, y], [263, y]], "white", 2.2)).join("") + chevron(256, 58, 20, 14, 5, "white"),
  "ocular-neuro": () => both(poly([[218, 74], [202, 78], [198, 116], [216, 124], [222, 108]], { fill: "ink", stroke: "steel", "stroke-width": 2.5 }) + [86, 98, 110].map((y) => circle(209, y, 4, { fill: "steel-2" })).join("")) + glow(both([86, 98, 110].map((y) => circle(209, y, 2.6, { fill: "glow-cyan" })).join("") + [[196, 82], [182, 72], [170, 58], [192, 102], [176, 104], [160, 100]].map(([x, y], i) => circle(x!, y!, 3.4 - (i % 3) * 0.7, { fill: i % 2 ? "glow-blue" : "glow-cyan" })).join("") + smooth([[209, 86], [182, 72], [164, 52]], "glow-blue", 1.6) + smooth([[209, 98], [176, 104], [152, 98]], "glow-blue", 1.6)), true),
  "ocular-hud": () => lens([[262, 84], [300, 82], [304, 110], [266, 114]]) + glow(circle(283, 98, 34, { fill: "none", stroke: "glow-blue", "stroke-width": 2.4, "stroke-dasharray": "10 6" }) + circle(283, 98, 8, { fill: "none", stroke: "glow-cyan", "stroke-width": 2.4 }) + [0, 1, 2, 3, 4].map((i) => line([[326, 74 + i * 12], [i % 2 ? 338 : 346, 74 + i * 12]], "glow-cyan", 2.2)).join("") + poly([[352, 64], [402, 64], [402, 134], [352, 134]], { fill: "glow-blue", "fill-opacity": 0.2, stroke: "glow-blue", "stroke-width": 1.6 }) + digit(360, 72, "abdeg") + digit(380, 72, "abcdfg") + line([[360, 120], [370, 112], [380, 118], [394, 106]], "glow-cyan", 2.2)),
  "ocular-oracle": () => poly([[256, 58], [222, 66], [206, 88], [212, 122], [236, 146], [256, 154], [276, 146], [300, 122], [306, 88], [290, 66]], { fill: "ink", stroke: "steel", "stroke-width": 3 }) + both(poly([[256, 64], [226, 71], [214, 90], [236, 86], [256, 88]], { fill: "navy-3" }) + line([[222, 124], [240, 138]], "steel-2", 2.5)) + glow(poly([[216, 98], [256, 104], [296, 98], [256, 112]], { fill: "glow-cyan" }) + poly([[208, 94], [256, 98], [304, 94], [256, 122]], { fill: "glow-blue", "fill-opacity": 0.4 }), true),
};
/** Цифра семисегментным индикатором: шрифты в SVG-слоях не используем. */
function digit(x: number, y: number, on: string): string {
  const s: Record<string, Point[]> = { a: [[0, 0], [12, 0]], b: [[12, 0], [12, 12]], c: [[12, 12], [12, 24]], d: [[0, 24], [12, 24]], e: [[0, 12], [0, 24]], f: [[0, 0], [0, 12]], g: [[0, 12], [12, 12]] };
  return [...on].map((k) => line(s[k]!.map(([dx, dy]) => [x + dx, y + dy] as Point), "glow-cyan", 2.6)).join("");
}
