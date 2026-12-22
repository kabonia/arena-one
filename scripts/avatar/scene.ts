import { silhouette } from "@/scripts/avatar/body";
import { both, chevron, circle, glow, group, line, poly, rect, smooth, tag, type Point } from "@/scripts/avatar/draw";

/* ---------- Аура: позади тела, свет только тонкий или полупрозрачный ---------- */
const CLOTH: Point[][] = [[[200, 170], [158, 174], [134, 204], [110, 344], [160, 352], [182, 252]], [[256, 160], [198, 170], [178, 190], [178, 250], [190, 336], [173, 418], [256, 422]], [[182, 384], [172, 440], [164, 566], [237, 568], [256, 428]]];
/** Сплошная подложка тела вместе с одеждой: наружу выходит только ровная кромка. */
const outline = (color: string, width: number, opacity: number) => { const o = { fill: color, stroke: color, "stroke-width": width, "stroke-linejoin": "round" }; return group({ opacity }, silhouette(color, color, width), both(CLOTH.map((p) => poly(p, o)).join(""))); };
const wave = (k: number) => both(smooth([[256, 40 - k * 16], [196 - k * 14, 58 - k * 6], [140 - k * 26, 168], [92 - k * 26, 300], [96 - k * 24, 430], [150 - k * 28, 560], [170 - k * 26, 632]], "glow-blue", 7 - k * 1.6, { "stroke-opacity": 0.95 - k * 0.22 }));
const ray = ([x, y]: Point, dx: number, dy: number) => { const n = Math.hypot(dx, dy); const w: Point = [(-dy / n) * 8, (dx / n) * 8]; return poly([[x + w[0], y + w[1]], [x + dx, y + dy], [x - w[0], y - w[1]]], { fill: "glow-blue", "fill-opacity": 0.6 }) + line([[x, y], [x + dx * 0.8, y + dy * 0.8]], "glow-cyan", 2.4); };
const grid = () => both(Array.from({ length: 12 }, (_, i) => line([[70, 90 + i * 46], [256, 90 + i * 46]], "glow-blue", 2, { "stroke-opacity": 0.75 })).join("") + [80, 116, 152, 188, 224].map((x) => line([[x, 60 + (224 - x) * 0.5], [x, 624]], "glow-blue", 2, { "stroke-opacity": 0.75 })).join("") + [[80, 182], [116, 136], [80, 366], [116, 504], [152, 90], [80, 550]].map(([x, y]) => circle(x!, y!, 4.5, { fill: "glow-cyan" })).join(""));
const BOLTS: Point[][] = [[[190, 70], [150, 92], [164, 118], [110, 150], [126, 184], [76, 226]], [[104, 250], [66, 290], [92, 318], [52, 372], [84, 402], [60, 448]], [[150, 440], [108, 470], [130, 504], [84, 540], [110, 572], [90, 620]]];
export const AURA: Record<string, () => string> = {
  "aura-none": () => "",
  "aura-edge": () => glow(outline("glow-blue", 18, 0.3) + outline("glow-blue", 8, 1)),
  "aura-pulse": () => glow(wave(0) + wave(1) + wave(2), true),
  "aura-diag": () => glow(poly([[60, 640], [150, 640], [470, 40], [380, 40]], { fill: "glow-blue", "fill-opacity": 0.75 }) + line([[168, 640], [488, 40]], "glow-cyan", 3) + line([[42, 640], [362, 40]], "glow-cyan", 2)) + chevron(424, 70, 54, 42, 13, "white"),
  "aura-grid": () => glow(grid()),
  "aura-flare": () => glow(both(([[[160, 190], -70, -70], [[140, 190], -86, -10], [[126, 300], -84, -26], [[126, 312], -76, 34], [[106, 410], -70, 40], [[184, 498], -92, -18], [[184, 508], -74, 48], [[222, 60], -40, -46]] as [Point, number, number][]).map(([p, x, y]) => ray(p, x, y)).join("")) + outline("glow-blue", 7, 0.7)),
  "aura-storm": () => glow(both(BOLTS.map((b) => line(b, "glow-blue", 12, { "stroke-opacity": 0.4 }) + line(b, "glow-blue", 5) + line(b, "glow-cyan", 2)).join("") + line([[110, 150], [84, 132], [66, 146]], "glow-cyan", 2) + line([[92, 318], [122, 330]], "glow-cyan", 2)), true),
  "aura-sigil": () => glow(chevron(256, 10, 470, 470, 86, "glow-blue", { "fill-opacity": 0.55 }) + both(line([[256, 10], [21, 480]], "glow-cyan", 4) + line([[256, 194], [107, 480]], "glow-cyan", 2.5)), true),
};

/* ---------- Фон: непрозрачный нижний слой ---------- */
const base = (fill = "navy") => rect(0, 0, 512, 640, { fill });
const mat = (y: number, fill: string, edge: string) => poly([[256 - 60, y], [256 + 60, y], [560, 640], [-48, 640]], { fill, stroke: edge, "stroke-width": 3 });
const floor = () => poly([[0, 470], [512, 470], [512, 640], [0, 640]], { fill: "navy-2" }) + [-420, -250, -110, 0, 110, 250, 420].map((d) => line([[256 + d * 0.42, 470], [256 + d * 1.5, 640]], "navy-3", 3)).join("") + [494, 526, 572].map((y) => line([[0, y], [512, y]], "navy-3", 3)).join("");
const stands = (rows: number, top: number) => Array.from({ length: rows }, (_, i) => both(poly([[0, top + i * 34], [150 - i * 6, top + 40 + i * 24], [150 - i * 6, top + 52 + i * 24], [0, top + 18 + i * 34]], { fill: i % 2 ? "navy-3" : "navy-2" }))).join("");
/** Клетка 41 px. Каждая третья линия толще: иначе в 24 px сетка пропадает. */
const mesh = (every: number, width: number) => {
  const at = (n: number) => Array.from({ length: n }, (_, i) => i).filter((i) => every === 1 || i % every === 1).map((i) => 32 + i * 41);
  return tag("path", { d: at(12).map((x) => `M${x} 0V640`).join("") + at(15).map((y) => `M0 ${y}H512`).join(""), stroke: "navy-3", "stroke-width": width, fill: "none" });
};
const ticks = () => Array.from({ length: 15 }, (_, i) => line([[0, 32 + i * 41], [i % 5 ? 10 : 22, 32 + i * 41]], "ash-3", 2) + line([[512, 32 + i * 41], [i % 5 ? 502 : 490, 32 + i * 41]], "ash-3", 2)).join("");
export const BACKDROP: Record<string, () => string> = {
  "backdrop-flat": () => base(),
  "backdrop-tatami": () => base() + floor() + poly([[120, 500], [392, 500], [470, 620], [42, 620]], { fill: "none", stroke: "ash-3", "stroke-width": 6 }) + line([[232, 560], [280, 560]], "ash-2", 5),
  "backdrop-grid": () => base() + mesh(1, 1.5) + mesh(3, 7) + ticks() + both(line([[60, 73], [86, 73]], "steel", 2) + line([[73, 60], [73, 86]], "steel", 2)),
  "backdrop-frame": () => base() + poly([[20, 20], [440, 20], [492, 72], [492, 620], [72, 620], [20, 568]], { fill: "navy-2", stroke: "ash-3", "stroke-width": 3 }) + poly([[440, 20], [492, 20], [492, 72]], { fill: "brand-blue" }) + poly([[20, 568], [20, 620], [72, 620]], { fill: "brand-blue" }) + poly([[40, 40], [62, 40], [62, 88], [40, 88]], { fill: "none", stroke: "steel", "stroke-width": 5 }) + line([[78, 48], [88, 40], [88, 88]], "steel", 5) + chevron(452, 560, 46, 36, 11, "white"),
  "backdrop-chevron": () => base() + chevron(256, 60, 560, 520, 120, "navy-2") + both(line([[256, 60], [-24, 580]], "navy-3", 4)),
  "backdrop-hall": () => base("ink") + stands(6, 150) + poly([[150, 190], [362, 190], [362, 430], [150, 430]], { fill: "navy" }) + [180, 232, 280, 332].map((x) => poly([[x - 8, 200], [x + 8, 200], [x + 20, 240], [x - 20, 240]], { fill: "navy-3" })).join("") + poly([[150, 430], [362, 430], [560, 640], [-48, 640]], { fill: "navy-2" }) + both(line([[150, 430], [-48, 640]], "ash-3", 3)) + both(poly([[60, 0], [90, 0], [230, 430], [160, 430]], { fill: "steel", "fill-opacity": 0.07 })),
  "backdrop-holo": () => base("ink") + mat(520, "navy", "steel-2") + [0, 1, 2].map((i) => poly([[256 - 120 - i * 22, 556 + i * 14], [256 + 120 + i * 22, 556 + i * 14], [256 + 190 + i * 24, 610 + i * 12], [256 - 190 - i * 24, 610 + i * 12]], { fill: "none", stroke: "steel", "stroke-width": 2, "stroke-opacity": 0.8 - i * 0.22 })).join("") + both([60, 120, 184].map((x) => line([[x, 600], [x + 14, 130]], "steel-2", 1.5, { "stroke-opacity": 0.5 })).join("") + [150, 250, 350, 450].map((y) => line([[74, y], [120, y]], "steel-2", 2, { "stroke-opacity": 0.6 })).join("")),
  "backdrop-arena": () => base("ink") + both(poly([[70, 0], [110, 0], [250, 520], [120, 520]], { fill: "white", "fill-opacity": 0.1 }) + poly([[6, 0], [26, 0], [150, 520], [30, 520]], { fill: "white", "fill-opacity": 0.07 }) + rect(66, 0, 48, 12, { fill: "white" }) + rect(4, 0, 24, 12, { fill: "white" })) + [0, 1, 2, 3].map((i) => tag("path", { d: `M-20 ${300 + i * 40}Q256 ${430 + i * 30} 532 ${300 + i * 40}V${322 + i * 40}Q256 ${452 + i * 30} -20 ${322 + i * 40}Z`, fill: i % 2 ? "navy-2" : "navy-3" })).join("") + tag("ellipse", { cx: 256, cy: 596, rx: 250, ry: 74, fill: "navy-2", stroke: "steel", "stroke-width": 4 }) + chevron(256, 26, 470, 400, 92, "navy-3") + both(line([[256, 26], [21, 426]], "brand-blue", 5)),
};
