import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { CATALOG } from "@/lib/avatar/catalog";
import { frame, FRAMES, head, TISSUES } from "@/scripts/avatar/body";
import { document } from "@/scripts/avatar/draw";
import { BELT, EXO, GI, OCULAR } from "@/scripts/avatar/gear";
import { AURA, BACKDROP } from "@/scripts/avatar/scene";

const ART: Record<string, () => string> = { ...Object.fromEntries(Object.entries(FRAMES).map(([code, f]) => [code, () => frame(f)])), ...TISSUES, ...GI, ...BELT, ...EXO, ...Object.fromEntries(Object.entries(OCULAR).map(([code, draw]) => [code, () => { const art = draw(); return art && head(art); }])), ...AURA, ...BACKDROP };

/** Рисует все предметы каталога в public/av. Нет рисунка или лишний код: сборка падает. */
async function main() {
  const extra = Object.keys(ART).filter((code) => !CATALOG.some((i) => i.code === code));
  if (extra.length) throw new Error(`Нет в каталоге: ${extra.join(", ")}`);
  for (const item of CATALOG) {
    const draw = ART[item.code];
    if (!draw) throw new Error(`Нет рисунка для ${item.code}`);
    const file = join(process.cwd(), "public", item.asset);
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, document(draw()));
  }
  console.log(`Предметов: ${CATALOG.length}`);
}
await main();
