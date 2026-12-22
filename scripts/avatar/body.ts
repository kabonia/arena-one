import { band, between, both, circle, glow, group, line, poly, polys, smooth, smooths, type Muscle, type Point } from "@/scripts/avatar/draw";

/** Левая половина тела. Правая получается зеркалом. Опора: центр нижней кромки. */
export const MUSCLES = {
  trap: { a: [[238, 148], [232, 166], [196, 180]], b: [[256, 154], [256, 180], [256, 194]] },
  pec: { a: [[254, 196], [214, 184], [180, 192]], b: [[254, 248], [222, 260], [184, 240]] },
  delt: { a: [[190, 180], [156, 184], [143, 212], [146, 244]], b: [[194, 188], [182, 200], [176, 218], [172, 240]] },
  arm: { a: [[146, 242], [135, 266], [133, 294]], b: [[174, 238], [170, 268], [154, 298]] },
  forearm: { a: [[130, 310], [113, 342], [112, 386]], b: [[155, 308], [152, 346], [133, 388]] },
  oblique: { a: [[184, 246], [192, 290], [200, 336]], b: [[226, 262], [227, 298], [227, 334]] },
  hip: { a: [[202, 342], [198, 366], [240, 384]], b: [[254, 338], [254, 360], [254, 384]] },
  thigh: { a: [[194, 372], [177, 416], [180, 452], [194, 486]], b: [[250, 392], [247, 430], [236, 460], [223, 486]] },
  shin: { a: [[193, 510], [176, 540], [181, 570], [190, 600]], b: [[224, 510], [229, 538], [219, 570], [207, 600]] },
} satisfies Record<string, Muscle>;
type Name = keyof typeof MUSCLES;
export const NAMES = Object.keys(MUSCLES) as Name[];
const ABS: Point[][] = [252, 280, 308].map((y, i) => [[231, y + 3], [253, y], [253, y + 25], [233 + i, y + 24]]);

/** Верхний край лица и есть линия волос: каркас лежит ниже ткани и виден только над ней. */
const FACE: Point[] = [[256, 76], [245, 84], [231, 76], [221, 90], [219, 104], [226, 125], [242, 142], [256, 146]];
const SKULL: Point[] = [[256, 36], [234, 39], [217, 52], [211, 76], [213, 102], [224, 126], [240, 143], [256, 148]];
/** Голова чуть крупнее анатомической: так персонаж моложе и лицо читается в миниатюре. */
export const head = (body: string) => group({ transform: "translate(256 146) scale(1.07) translate(-256 -146)" }, body);
const FIST: Point[] = [[109, 396], [134, 397], [140, 414], [134, 436], [116, 443], [102, 432], [100, 410]];
const FOOT: Point[] = [[189, 604], [209, 604], [216, 622], [212, 637], [160, 637], [157, 629], [178, 617]];
export const JOINTS: { elbow: Point; wrist: Point; knee: Point; ankle: Point; shoulder: Point } = { elbow: [143, 303], wrist: [122, 392], knee: [209, 498], ankle: [199, 603], shoulder: [168, 204] };

/** Сплошной силуэт: подложка каркаса и обводка для ауры. */
export function silhouette(fill: string, stroke?: string, width = 0, opacity?: number): string {
  const o = { fill, stroke, "stroke-width": stroke ? width : undefined, "stroke-linejoin": "round", "stroke-opacity": opacity } as const;
  const half = [
    ...NAMES.map((n) => band(MUSCLES[n], -0.05, 1.05, o)), poly([[238, 136], [256, 136], [256, 200], [232, 170]], o),
    poly([[200, 244], [257, 200], [257, 386], [200, 370]], o), poly(FIST, o), poly(FOOT, o), ...(["elbow", "wrist", "knee", "ankle"] as const).map((j) => circle(...JOINTS[j], j === "knee" ? 17 : j === "elbow" ? 13 : 10, o)),
  ].join("");
  return both(half) + head(both(poly(SKULL, o)));
}

const joint = ([x, y]: Point, r: number) => circle(x, y, r, { fill: "ash-3" }) + circle(x, y, r * 0.72, { fill: "steel-2" }) + circle(x, y, r * 0.4, { fill: "ink" });

const cuff = (points: Point[], core: Point[]) => poly(points, { fill: "steel-2" }) + line(core, "ink", 2.5);

type Frame = { hair: string; extra: string };
const strand = (...lines: Point[][]) => lines.map((l) => line(l, "ink", 2)).join("");
const HAIR = { fill: "ash-3" } as const;
const LIGHT = { fill: "ash-2" } as const;
/** Каркас виден на темени, в суставах и по внешнему контуру. Пропорции задаёт fit в каталоге. */
export const FRAMES: Record<string, Frame> = {
  "frame-lite": {
    hair: poly([[296, 100], [301, 74], [294, 50], [272, 35], [240, 34], [218, 48], [210, 74], [216, 100], [222, 82], [238, 86], [262, 72], [288, 84]], HAIR) + poly([[272, 35], [240, 34], [218, 48], [234, 56], [262, 50]], LIGHT) + strand([[262, 72], [244, 58]], [[288, 84], [272, 56]]),
    extra: "",
  },
  "frame-base": {
    hair: both(poly([[256, 34], [234, 37], [216, 50], [210, 74], [214, 102], [221, 88], [230, 76], [243, 82], [256, 74]], HAIR) + poly([[256, 34], [234, 37], [216, 50], [232, 58], [256, 52]], LIGHT) + strand([[243, 82], [240, 60]], [[221, 88], [222, 62]])),
    extra: both(poly([[186, 178], [152, 180], [140, 204], [150, 190], [180, 186]], LIGHT)),
  },
  "frame-wide": {
    hair: both(poly([[256, 26], [222, 28], [208, 44], [208, 78], [215, 102], [221, 84], [256, 78]], HAIR) + poly([[256, 26], [222, 28], [216, 42], [256, 42]], LIGHT) + strand([[220, 54], [256, 54]], [[219, 66], [256, 66]])),
    extra: both(poly([[196, 176], [150, 170], [130, 204], [138, 232], [148, 194], [186, 186]], LIGHT) + poly([[180, 236], [168, 262], [192, 308]], HAIR)),
  },
  "frame-tall": {
    hair: both(poly([[256, 44], [234, 46], [217, 58], [212, 80], [215, 102], [222, 84], [240, 74], [256, 78]], HAIR)) + poly([[238, 60], [243, 40], [255, 29], [272, 34], [276, 52], [270, 76], [256, 84], [244, 76]], LIGHT) + poly([[243, 40], [255, 29], [272, 34], [262, 44]], { fill: "ash" }) + strand([[262, 44], [258, 78]]),
    extra: both(line([[126, 330], [106, 366], [108, 382]], "ash-2", 5) + line([[172, 530], [170, 566], [186, 592]], "ash-2", 5)),
  },
  "frame-dense": {
    hair: both(poly([[256, 38], [234, 41], [217, 54], [212, 78], [215, 104], [222, 82], [236, 72], [256, 70]], HAIR) + [0, 1, 2].map((i) => line([[213 + i * 2, 86 - i * 10], [224 + i * 3, 80 - i * 10]], "ash", 2.5)).join("")) + both(poly([[210, 86], [220, 84], [221, 112], [212, 116], [205, 104]], { fill: "steel-2" }) + poly([[212, 92], [217, 91], [217, 106], [212, 106]], { fill: "ink" }) + line([[215, 86], [223, 62], [256, 54]], "steel-2", 4)),
    extra: both(poly([[194, 176], [146, 172], [134, 214], [142, 246], [152, 196]], LIGHT) + poly([[200, 338], [180, 372], [176, 416], [194, 374]], LIGHT)),
  },
  "frame-coil": {
    hair: both(poly([[256, 36], [234, 39], [217, 52], [211, 76], [215, 102], [222, 84], [234, 73], [256, 72]], HAIR) + [0, 1, 2].map((i) => smooth([[250 - i * 11, 38 + i * 4], [244 - i * 10, 52 + i * 4], [246 - i * 11, 71 + i * 3]], "ash", 4.5)).join("")) + circle(256, 30, 13, LIGHT) + circle(256, 30, 7, { fill: "none", stroke: "ash", "stroke-width": 2.5 }) + line([[246, 41], [266, 41]], "ink", 3),
    extra: both([0, 1, 2, 3].map((i) => line([[184 + i * 3, 262 + i * 18], [168 + i * 6, 271 + i * 18]], "steel-2", 5)).join("") + [0, 1, 2].map((i) => line([[176, 412 + i * 16], [163, 419 + i * 16]], "steel-2", 5)).join("")),
  },
  "frame-arc": {
    hair: poly([[214, 102], [208, 74], [216, 48], [238, 34], [268, 27], [310, 22], [292, 40], [315, 42], [298, 57], [313, 66], [300, 80], [297, 102], [290, 82], [262, 66], [232, 78]], HAIR) + poly([[216, 48], [238, 34], [268, 27], [310, 22], [272, 47], [236, 57]], LIGHT) + strand([[298, 57], [254, 63]]),
    extra: both(smooth([[190, 178], [140, 176], [126, 214], [130, 244]], "steel-2", 5) + smooth([[182, 246], [166, 286], [190, 336]], "steel-2", 5) + smooth([[186, 380], [164, 430], [186, 482]], "steel-2", 5)),
  },
  "frame-monolith": {
    hair: both(poly([[256, 24], [226, 30], [206, 54], [204, 100], [216, 110], [222, 86], [240, 80], [256, 86]], LIGHT) + poly([[256, 24], [226, 30], [238, 52], [256, 48]], { fill: "ash" }) + poly([[206, 54], [226, 30], [238, 52], [222, 86]], { fill: "steel-2" }) + poly([[204, 100], [206, 54], [222, 86], [216, 110]], HAIR)),
    extra: both(poly([[200, 174], [150, 160], [122, 196], [130, 238], [148, 206], [188, 188]], LIGHT) + poly([[200, 174], [150, 160], [148, 182], [188, 188]], { fill: "ash" }) + poly([[180, 246], [162, 280], [196, 336], [196, 290]], HAIR) + poly([[194, 372], [168, 404], [170, 456], [184, 440]], LIGHT) + poly([[176, 528], [166, 552], [184, 594], [184, 560]], LIGHT)),
  },
};
export const frame = ({ hair, extra }: Frame) =>
  extra + silhouette("ash-3") + both(joint(JOINTS.elbow, 12) + joint(JOINTS.knee, 16) + cuff([[111, 385], [134, 388], [135, 399], [108, 397]], [[111, 392], [134, 394]]) + cuff([[188, 597], [209, 597], [210, 607], [187, 607]], [[189, 602], [208, 602]])) + head(hair);

type Skin = { base: string; light: string; shade: string; fibre: string; fibres: number; fibreWidth?: number; opacity?: number; rim?: string };
const edge = (s: Skin) => (s.rim ? { stroke: s.rim, "stroke-width": 1.6, "stroke-linejoin": "round" } : {});
const face = (s: Skin) => {
  const o = { "fill-opacity": s.opacity };
  return head(both(
    poly([[213, 94], [219, 92], [221, 112], [214, 106]], { fill: s.shade }) + poly(FACE, { fill: s.base, ...o }) + (s.rim ? line(FACE, s.rim, 1.6) : "") + poly([[219, 104], [226, 125], [242, 142], [256, 146], [256, 140], [246, 134], [233, 122], [226, 110]], { fill: s.shade, ...o }) +
    poly([[224, 105], [242, 108], [236, 119], [228, 114]], { fill: s.light, ...o }) + poly([[256, 90], [251, 113], [256, 117]], { fill: s.light, ...o }) + poly([[256, 117], [249, 114], [252, 121], [256, 122]], { fill: s.shade }) +
    poly([[228, 98], [246, 96], [249, 102], [242, 105], [232, 104]], { fill: "white" }) + circle(241, 100, 3.4, { fill: "navy" }) + line([[226, 99], [231, 95], [247, 95], [250, 102]], "ink", 2.6) + poly([[223, 86], [246, 89], [250, 94], [226, 91]], { fill: "ink" }) +
    line([[247, 131], [256, 132]], "ink", 2.2),
  ));
};
const muscle = (name: Name, s: Skin) => {
  const m = MUSCLES[name];
  const o = { "fill-opacity": s.opacity };
  const fibres = s.fibres ? smooths(Array.from({ length: s.fibres }, (_, i) => between(m, (i + 1) / (s.fibres + 1))), s.fibre, s.fibreWidth ?? 1.2, { "stroke-opacity": 0.75 }) : "";
  return band(m, 0, 1, { fill: s.base, ...o, ...edge(s) }) + band(m, 0.62, 1, { fill: s.shade, ...o }) + band(m, 0.1, 0.36, { fill: s.light, ...o }) + fibres;
};
export const skin = (s: Skin) =>
  both(
    NAMES.map((n) => muscle(n, s)).join("") +
    ABS.map((p) => poly(p, { fill: s.base, "fill-opacity": s.opacity }) + poly([p[0]!, p[1]!, [253, p[1]![1] + 7], [231, p[0]![1] + 7]], { fill: s.light, "fill-opacity": s.opacity })).join("") +
    poly(FIST, { fill: s.base, "fill-opacity": s.opacity, ...edge(s) }) + poly([[109, 396], [134, 397], [138, 408], [102, 409]], { fill: s.light, "fill-opacity": s.opacity }) + [418, 426, 434].map((y) => line([[104, y], [122, y + 1]], s.shade, 2)).join("") +
    poly(FOOT, { fill: s.base, "fill-opacity": s.opacity, ...edge(s) }) + poly([[160, 629], [215, 627], [212, 637], [160, 637]], { fill: s.shade, "fill-opacity": s.opacity }) + poly([[189, 604], [198, 604], [196, 620], [178, 617]], { fill: s.light, "fill-opacity": s.opacity }),
  ) + poly([[238, 146], [256, 153], [274, 146], [270, 160], [256, 166], [242, 160]], { fill: s.shade }) + face(s);

/** Сосуды идут вдоль мышц: свечение всегда тонкой линией. */
const vessel = (p: Point[], width: number) => smooth(p, "glow-blue", width * 2.6, { "stroke-opacity": 0.28 }) + smooth(p, "glow-cyan", width);
const vessels = (paths: Point[][], width = 2.2) => glow(both(paths.map((p) => vessel(p, width)).join("")) + head(both(vessel(FACE_VESSEL, width * 0.8))));
const MAIN: Point[][] = [[[250, 206], [226, 214], [196, 208], [162, 212], [150, 262]], [[142, 318], [128, 348], [124, 384]], [[214, 268], [210, 300], [218, 340], [212, 396], [204, 442], [210, 478]], [[208, 520], [200, 552], [200, 592]]];
const FACE_VESSEL: Point[] = [[226, 108], [232, 122], [242, 138]];
const pulses = both([[150, 262], [128, 348], [210, 300], [212, 396], [204, 442], [200, 552], [196, 208], [124, 384]].map(([x, y]) => circle(x!, y!, 4.4, { fill: "glow-cyan" })).join(""));
const circuit = ([x, y]: Point, dx: number, dy: number) => line([[x, y], [x + dx, y + Math.abs(dx)], [x + dx, y + dy]], "glow-cyan", 1.8) + circle(x + dx, y + dy, 3, { fill: "glow-cyan" });
const hex = (x: number, y: number, r: number): Point[] => Array.from({ length: 6 }, (_, i) => [x + r * Math.cos((i * Math.PI) / 3), y + r * Math.sin((i * Math.PI) / 3)] as Point);
const inside = (m: Muscle, [x, y]: Point) => {
  const ring = [...m.a, ...[...m.b].reverse()];
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, yi] = ring[i]!, [xj, yj] = ring[j]!; if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit; }
  return hit;
};
/** Соты целиком внутри мышц, одним контуром: так файл остаётся лёгким. */
const lattice = () => {
  const cells: Point[][] = [];
  for (let row = 0, y = 176; y < 610; y += 7.8, row++) for (let x = 100 + (row % 2) * 13.5; x < 256; x += 27) { const cell = hex(x, y, 7.5); if (NAMES.some((n) => cell.every((p) => inside(MUSCLES[n], p)))) cells.push(cell); }
  return both(polys(cells, { fill: "none", stroke: "white", "stroke-width": 1, "stroke-opacity": 0.55 }));
};

const ASH: Skin = { base: "ash", light: "steel", shade: "ash-2", fibre: "ash-2", fibres: 2, fibreWidth: 0.9 };
export const TISSUES: Record<string, () => string> = {
  "tissue-ash": () => skin(ASH),
  "tissue-bone": () => skin({ base: "bone", light: "white", shade: "bone-2", fibre: "bone-2", fibres: 1 }),
  "tissue-steel": () => skin({ base: "steel-2", light: "white", shade: "ash-3", fibre: "steel", fibres: 1, fibreWidth: 2.4 }),
  "tissue-fiber": () => skin({ base: "ash-3", light: "ash-2", shade: "navy-3", fibre: "bone", fibres: 6, fibreWidth: 1.7 }),
  "tissue-pulse": () => skin({ base: "ash-3", light: "ash-2", shade: "navy-3", fibre: "steel", fibres: 4, fibreWidth: 1.4 }) + vessels(MAIN) + glow(pulses, true),
  "tissue-vein": () => skin({ base: "ash-2", light: "ash", shade: "ash-3", fibre: "ash-3", fibres: 1 }) + glow(both([circuit([244, 208], -34, 30), circuit([200, 200], -34, 40), circuit([150, 316], -20, 56), circuit([246, 262], -30, 60), circuit([240, 398], -40, 70), circuit([218, 520], -26, 66)].join("") + MAIN.slice(1, 4).map((p) => line(p, "glow-blue", 2)).join(""))),
  "tissue-nano": () => skin({ base: "steel-2", light: "steel", shade: "ash-3", fibre: "ash-3", fibres: 0, opacity: 0.72 }) + lattice(),
  "tissue-deep": () => skin({ base: "deep", light: "navy-3", shade: "ink", fibre: "navy-3", fibres: 3, opacity: 0.94, rim: "steel-2" }) + vessels([...MAIN, [[190, 200], [196, 232], [222, 246]], [[230, 400], [226, 440], [214, 470]]], 2.8) + glow(circle(256, 226, 30, { fill: "glow-blue", "fill-opacity": 0.25 }) + circle(256, 226, 15, { fill: "glow-blue", "fill-opacity": 0.6 }) + circle(256, 226, 6, { fill: "glow-cyan" }), true),
};
