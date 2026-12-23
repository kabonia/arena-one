import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { catalogItem, type Loadout } from "@/lib/avatar/catalog";
import { findLook, type Avatar } from "@/lib/avatar/looks";
import { composeSvg, innerSvg, VIEWBOX } from "@/lib/avatar/compose";
import { applyTokens, parseTokens } from "@/lib/tokens";

const root = process.cwd();
const cache = new Map<string, Promise<string>>();

/** Файлы меняются только при сборке, поэтому держим их в памяти. */
const loadInner = (code: string) => {
  let hit = cache.get(code);
  if (!hit) {
    const item = catalogItem(code);
    if (!item) throw new Error(`Нет предмета ${code}`);
    hit = readFile(join(root, "public", item.asset), "utf8").then(innerSvg);
    cache.set(code, hit);
  }
  return hit;
};

export async function loadLayers(loadout: Loadout): Promise<Record<string, string>> {
  const codes = Object.values(loadout);
  return Object.fromEntries(await Promise.all(codes.map(async (code) => [code, await loadInner(code)] as const)));
}

export const avatarSvg = async (loadout: Loadout) => composeSvg(loadout, await loadLayers(loadout));

let tokens: Promise<Record<string, string>> | undefined;
/** PNG для лидерборда и OG. librsvg не знает переменных, поэтому подставляем значения. */
export async function avatarPng(loadout: Loadout, width: number): Promise<Buffer> {
  tokens ??= readFile(join(root, "app/globals.css"), "utf8").then(parseTokens);
  const flat = applyTokens(await avatarSvg(loadout), await tokens)
    .replace(/<g data-slot="[a-z]+" style="--glow-level:([\d.]+)"([^>]*)>([\s\S]*?)(?=<g data-slot=|<\/svg>$)/g, (_, level: string, attrs: string, body: string) =>
      `<g${attrs}>${body.replace(/class="av-glow([^"]*)"/g, `opacity="${level}"`)}`);
  return sharp(Buffer.from(flat), { density: 96 }).resize(width, Math.round((width * VIEWBOX.height) / VIEWBOX.width)).png({ palette: true }).toBuffer();
}

/** На мелкой картинке фигура целиком не читается, поэтому у готового образа берём голову и плечи. Доли кадра. */
const PORTRAIT = { left: 0.3, top: 0, size: 0.4 };
const PORTRAIT_MAX_WIDTH = 96;

/** PNG того, что спортсмен носит сейчас: готовый образ или сборка. */
export async function wornPng({ loadout, look: code }: Avatar, width: number): Promise<Buffer> {
  const look = findLook(code);
  if (!look) return avatarPng(loadout, width);
  const picture = sharp(join(root, "public", look.asset));
  if (width <= PORTRAIT_MAX_WIDTH) {
    const { width: w, height: h } = await picture.metadata();
    picture.extract({ left: Math.round(w * PORTRAIT.left), top: Math.round(h * PORTRAIT.top), width: Math.round(w * PORTRAIT.size), height: Math.round(h * PORTRAIT.size) });
  }
  return picture.resize(width, Math.round((width * VIEWBOX.height) / VIEWBOX.width)).png({ palette: true }).toBuffer();
}
