/** Иконки, обложки и витрина мерча из одной геометрии и токенов. */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import { applyTokens, parseTokens } from "@/lib/tokens";

const tokens = parseTokens(readFileSync("app/globals.css", "utf8"));
const NAVY = "var(--brand-navy)", BLUE = "var(--brand-blue)", WHITE = "var(--brand-white)";
const N2 = "var(--av-navy-2)", N3 = "var(--av-navy-3)", INK = "var(--av-ink)", STEEL = "var(--av-steel)", ASH = "var(--av-ash-2)";
const markPaths = (fill: string) =>
  `<path fill="${fill}" d="M254 753 1008 264 610 639Q440 704 254 753ZM806 503 708 753H651L711 618 687 622Q738 560 806 503Z"/><path fill="${BLUE}" d="M926 373 839 468 723 753Q812 614 926 373Z"/>`;
const mark = (x: number, y: number, w: number, fill = WHITE, opacity = 1) => `<g transform="translate(${x} ${y}) scale(${w / 754}) translate(-254 -264)" opacity="${opacity}">${markPaths(fill)}</g>`;
const svg = (w: number, h: number, body: string) => applyTokens(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`, tokens);
const poly = (points: string, fill: string, opacity = 1) => `<polygon points="${points}" fill="${fill}" opacity="${opacity}"/>`;

for (const dir of ["icons", "covers", "merch"]) mkdirSync(`public/${dir}`, { recursive: true });

async function icons() {
  const icon = (size: number, scale: number) => svg(size, size, `<rect width="${size}" height="${size}" fill="${NAVY}"/>${mark(size * (1 - scale) / 2, size * (1 - scale * 0.65) / 2, size * scale)}`);
  await sharp(Buffer.from(icon(192, 0.72))).png().toFile("public/icons/icon-192.png");
  await sharp(Buffer.from(icon(512, 0.72))).png().toFile("public/icons/icon-512.png");
  await sharp(Buffer.from(icon(512, 0.56))).png().toFile("public/icons/maskable-512.png");
  await sharp(Buffer.from(icon(180, 0.72))).png().toFile("public/icons/apple-touch-icon.png");
  writeFileSync("public/icons/icon.svg", icon(64, 0.78));
}

const W = 1280, H = 800;
const sky = (from: string, to: string) => `<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#s)"/>`;
const slash = `<polygon points="1190,-10 1196,-10 1000,810 994,810" fill="${BLUE}"/>`;
/** Фигура дзюдоиста: простые грани, читается силуэтом. */
const judoka = (x: number, y: number, s: number, gi: string, shade: string, belt: string) =>
  `<g transform="translate(${x} ${y}) scale(${s})"><circle cx="0" cy="-268" r="24" fill="${ASH}"/><polygon points="-14,-248 14,-248 46,-232 62,-130 40,-124 34,-176 36,-120 46,0 14,0 2,-92 -10,0 -44,0 -36,-120 -34,-176 -44,-124 -64,-130 -46,-232" fill="${gi}"/><polygon points="-14,-248 4,-150 -34,-120 -34,-176 -46,-232" fill="${shade}"/><polygon points="-36,-136 36,-136 37,-122 -37,-122" fill="${belt}"/><polygon points="-6,-124 4,-124 10,-84 0,-86" fill="${belt}"/></g>`;

const tatami = (() => {
  const lines: string[] = [];
  for (let i = -8; i <= 16; i++) lines.push(`<line x1="${640 + (i - 4) * 60}" y1="420" x2="${640 + (i - 4) * 330}" y2="800" stroke="${N3}" stroke-width="3"/>`);
  for (const y of [420, 444, 480, 534, 616, 740]) lines.push(`<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="${N3}" stroke-width="3"/>`);
  return `<rect y="420" width="${W}" height="380" fill="${N2}"/>${poly("440,480 840,480 1010,740 270,740", BLUE, 0.55)}${lines.join("")}`;
})();

const covers: Record<string, string> = {
  mountains: `${sky(N3, STEEL)}${poly("0,520 210,250 330,380 520,120 700,360 830,230 1060,470 1280,300 1280,800 0,800", ASH)}${poly("520,120 460,205 505,190 540,225 575,195", WHITE)}${poly("210,250 170,302 208,290 246,305 262,306", WHITE, 0.9)}${poly("0,640 260,430 470,600 720,400 960,610 1280,440 1280,800 0,800", N3)}${poly("720,400 540,555 740,520 960,610", N2)}${poly("0,730 300,590 640,710 940,580 1280,700 1280,800 0,800", NAVY)}`,
  peak: `${sky(NAVY, N3)}<circle cx="930" cy="230" r="86" fill="${WHITE}" opacity=".92"/>${poly("120,800 640,90 1180,800", N2)}${poly("640,90 540,800 1180,800", N3)}${poly("640,90 520,254 600,236 640,300 690,240 764,253", WHITE)}${poly("0,800 0,600 300,520 620,700 900,560 1280,680 1280,800", INK)}`,
  sea: `${sky(N3, STEEL)}<circle cx="420" cy="370" r="112" fill="${WHITE}"/><rect y="420" width="${W}" height="380" fill="${N2}"/>${[450, 480, 520, 575, 645, 725].map((y, i) => poly(`${330 - i * 44},${y} ${520 + i * 40},${y} ${500 + i * 34},${y + 7 + i * 2} ${350 - i * 36},${y + 7 + i * 2}`, WHITE, 0.75 - i * 0.09)).join("")}${poly("760,420 960,300 1090,350 1280,250 1280,420", NAVY)}${poly("0,800 0,740 520,700 1280,770 1280,800", INK)}`,
  tatami: `${sky(INK, NAVY)}${[160, 460, 760, 1060].map((x) => poly(`${x},60 ${x + 120},60 ${x + 104},84 ${x + 16},84`, WHITE, 0.85)).join("")}${tatami}${judoka(520, 700, 1.5, WHITE, STEEL, INK)}${judoka(760, 700, 1.5, BLUE, "var(--av-navy-3)", WHITE)}`,
  arena: `${sky(INK, N2)}${[0, 1, 2, 3, 4].map((i) => poly(`${-40 + i * 24},${300 + i * 34} ${1320 - i * 24},${300 + i * 34} ${1320 - i * 24},${316 + i * 34} ${-40 + i * 24},${316 + i * 34}`, N3, 0.9 - i * 0.12)).join("")}${poly("260,0 340,0 620,520 380,520", WHITE, 0.1)}${poly("940,0 1020,0 900,520 660,520", WHITE, 0.1)}${tatami}${mark(505, 540, 270)}`,
  belt: `${sky(NAVY, N3)}${poly("0,330 1280,210 1280,330 0,450", INK)}${poly("0,340 1280,220 1280,232 0,352", ASH, 0.8)}${poly("560,240 760,220 790,440 590,462", INK)}${poly("560,240 760,220 763,240 563,260", ASH)}${poly("600,452 690,444 560,760 450,740", INK)}${poly("690,440 780,432 920,730 810,760", INK)}${poly("462,700 578,718 570,738 454,718", WHITE)}${poly("888,664 780,690 788,710 898,684", WHITE)}`,
};

const merchBase = (body: string) => svg(800, 800, `<rect width="800" height="800" fill="${STEEL}" opacity=".28"/>${poly("690,-10 696,-10 560,810 554,810", BLUE)}${body}`);
const merch: Record<string, string> = {
  tee: `${poly("270,170 340,140 460,140 530,170 680,290 610,380 560,340 560,680 240,680 240,340 190,380 120,290", NAVY)}${poly("340,140 400,186 460,140 440,140 400,166 360,140", BLUE)}${poly("560,340 560,680 470,680 520,320", N2)}${mark(330, 290, 140)}`,
  shorts: `${poly("220,190 580,190 660,610 430,630 400,400 370,630 140,610", NAVY)}${poly("220,190 580,190 586,232 214,232", N2)}${poly("580,232 586,232 660,610 600,615", BLUE)}${mark(190, 500, 120)}`,
  towel: `${poly("230,130 570,130 570,670 230,670", WHITE)}${poly("400,130 570,130 570,670 440,670", STEEL, 0.35)}${poly("230,560 570,560 570,590 230,590", NAVY)}${poly("230,600 570,600 570,608 230,608", BLUE)}${mark(300, 300, 200, NAVY)}`,
  bag: `<path d="M280 320Q400 90 520 320" fill="none" stroke="${INK}" stroke-width="22"/>${poly("120,320 680,320 710,400 680,620 120,620 90,400", NAVY)}${poly("590,320 680,320 710,400 680,620 560,620", N2)}${poly("120,350 680,350 684,362 116,362", BLUE)}${mark(250, 400, 240)}`,
};

await icons();
for (const [name, body] of Object.entries(covers)) await sharp(Buffer.from(svg(W, H, body + slash))).webp({ quality: 82 }).toFile(`public/covers/${name}.webp`);
for (const [name, body] of Object.entries(merch)) await sharp(Buffer.from(merchBase(body))).webp({ quality: 84 }).toFile(`public/merch/${name}.webp`);
console.info("Графика собрана");
