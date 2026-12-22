import { createHash } from "node:crypto";

/** Мелкие помощники для SVG. Все цвета приходят именами токенов. */
export type Point = readonly [number, number];
type Attrs = Record<string, string | number | undefined>;

export const WIDTH = 512;
export const HEIGHT = 640;
export const token = (name: string) => `var(--${name.startsWith("brand-") ? name : `av-${name}`})`;
const num = (n: number) => String(Math.round(n * 10) / 10);

const COLOR = new Set(["fill", "stroke"]);
export function tag(name: string, attrs: Attrs, body = ""): string {
  const list = Object.entries(attrs).filter(([, v]) => v !== undefined).map(([k, v]) => ` ${k}="${COLOR.has(k) && v !== "none" ? token(String(v)) : typeof v === "number" ? num(v) : v}"`).join("");
  return body ? `<${name}${list}>${body}</${name}>` : `<${name}${list}/>`;
}

const facets = (points: readonly Point[], closed: boolean) => `M${points.map(([x, y]) => `${num(x)} ${num(y)}`).join("L")}${closed ? "Z" : ""}`;
/** Гранёный контур из точек. polys: много контуров одного вида одним элементом. */
export const poly = (points: readonly Point[], attrs: Attrs, closed = true) => tag("path", { d: facets(points, closed), ...attrs });
export const polys = (list: readonly (readonly Point[])[], attrs: Attrs) => tag("path", { d: list.map((p) => facets(p, true)).join(""), ...attrs });
export const line = (points: readonly Point[], stroke: string, width: number, attrs: Attrs = {}) => poly(points, { fill: "none", stroke, "stroke-width": width, "stroke-linecap": "round", "stroke-linejoin": "round", ...attrs }, false);
export const circle = (cx: number, cy: number, r: number, attrs: Attrs) => tag("circle", { cx, cy, r, ...attrs });
export const rect = (x: number, y: number, width: number, height: number, attrs: Attrs) => tag("rect", { x, y, width, height, ...attrs });
export const group = (attrs: Attrs, ...body: string[]) => tag("g", attrs, body.join("") || " ");

/** Плавная линия через точки (Catmull–Rom в кубические Безье). */
function curve(points: readonly Point[], start: "M" | "L"): string {
  let d = `${start}${num(points[0]![0])} ${num(points[0]![1])}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)]!, p1 = points[i]!, p2 = points[i + 1]!, p3 = points[Math.min(points.length - 1, i + 2)]!;
    d += `C${num(p1[0] + (p2[0] - p0[0]) / 6)} ${num(p1[1] + (p2[1] - p0[1]) / 6)} ${num(p2[0] - (p3[0] - p1[0]) / 6)} ${num(p2[1] - (p3[1] - p1[1]) / 6)} ${num(p2[0])} ${num(p2[1])}`;
  }
  return d;
}
export const smooth = (points: readonly Point[], stroke: string, width: number, attrs: Attrs = {}) => smooths([points], stroke, width, attrs);
export const smooths = (list: readonly (readonly Point[])[], stroke: string, width: number, attrs: Attrs = {}) => tag("path", { d: list.map((p) => curve(p, "M")).join(""), fill: "none", stroke, "stroke-width": width, "stroke-linecap": "round", ...attrs });

/** Мышца: два края. Между ними ложатся блик, тень и волокна. */
export type Muscle = { a: readonly Point[]; b: readonly Point[] };
export const between = ({ a, b }: Muscle, t: number): Point[] => a.map(([x, y], i) => [x + (b[i]![0] - x) * t, y + (b[i]![1] - y) * t]);
export const band = (m: Muscle, from: number, to: number, attrs: Attrs) => tag("path", { d: `${curve(between(m, from), "M")}${curve(between(m, to).reverse(), "L")}Z`, ...attrs });

const FLIP = "matrix(-1 0 0 1 512 0)";
export const mirror = (body: string) => group({ transform: FLIP }, body);
/** Обе половины тела. Вторая ссылается на первую; id из содержимого, поэтому слои в одном документе не спорят. */
export function both(body: string): string {
  if (body.length < 200) return body + mirror(body);
  const id = `m${createHash("sha256").update(body).digest("hex").slice(0, 10)}`;
  return group({ id }, body) + tag("use", { href: `#${id}`, transform: FLIP });
}
export const glow = (body: string, pulse = false) => group({ class: pulse ? "av-glow av-pulse" : "av-glow" }, body);

/** Знак Λ: единственный способ поставить шеврон, поэтому его легко сосчитать. */
export function chevron(cx: number, top: number, width: number, height: number, thickness: number, fill: string, attrs: Attrs = {}): string {
  const h = width / 2;
  const inner = h - thickness;
  const drop = (thickness / h) * height * 1.05;
  return poly([[cx, top], [cx + h, top + height], [cx + inner, top + height], [cx, top + drop], [cx - inner, top + height], [cx - h, top + height]], { fill, "data-mark": "lambda", ...attrs });
}

export const document = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}">${body}</svg>\n`;
