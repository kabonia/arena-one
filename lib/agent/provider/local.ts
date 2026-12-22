import type { AiProvider, ExtractInput } from "@/lib/agent/provider/provider";
import { NO_USAGE, type Extracted, type Extraction } from "@/lib/agent/types";
import { parseRank } from "@/lib/judo/ranks";

const found = <T>(value: T | null | undefined, confidence: number): Extracted<T> => (value === null || value === undefined ? { value: null, confidence: 0, missing: true } : { value, confidence, missing: false });
const HEDGE = /вроде|кажется|наверн|примерно|возможно|не помн|не уверен/i;
const ASKS = /\?|можно ли|просим|прошу|просьба|нужен ответ|перезвон|аллерг|травм|лекарств/i;
const RANK_IN_TEXT = /((?:перв|втор|трет)(?:ый|ой|ий)|[123](?:-?[йы]\S*)?|I{1,3})\s*(юн\S*|взросл\S*|разряд\S*|спортивн\S*)|кмс|кандидат в мастера|мастер спорта/i;
const WORDS: Record<string, string> = { перв: "1", втор: "2", трет: "3" };

/** «Разряд вроде бы второй», «3 юношеский» → код. Ничего похожего: undefined. */
function rankFromText(text: string) {
  const m = text.match(RANK_IN_TEXT);
  if (m) {
    const grade = m[1] ? (WORDS[m[1].slice(0, 4).toLowerCase()] ?? m[1].replace(/-?[йы]\S*$/i, "")) : "";
    return parseRank(m[1] ? `${grade} ${/^юн/i.test(m[2]!) ? "юн" : ""}` : m[0]);
  }
  const tail = text.match(/разряд\S*\s+(?:[\p{L}]+\s+){0,2}(перв|втор|трет)(?:ый|ой|ий)(?:\s+(юн))?/iu);
  return tail ? parseRank(`${WORDS[tail[1]!.toLowerCase()]} ${tail[2] ?? ""}`) : undefined;
}

/** Без сети и ключа: те же контракты, простые правила. Для разработки, тестов и запуска без внешней модели. */
export class LocalProvider implements AiProvider {
  readonly model = "local-rules";

  async extract(input: ExtractInput) {
    const comment = input.comment ?? "";
    const rank = input.rankUnsure ? found(rankFromText(comment), HEDGE.test(comment) ? 0.62 : 0.88) : found(parseRank(input.rank), 0.97);
    const data: Extraction = {
      rank, weightKg: found(input.weightKg, 0.97), experienceYears: found(input.experienceYears, 0.97), club: found(input.club, 0.96), city: found(input.city, 0.97),
      needsHuman: { value: ASKS.test(comment), confidence: 0.9, missing: false },
    };
    return { data, usage: { ...NO_USAGE, model: this.model } };
  }

  async summarize({ facts }: { facts: string[] }) {
    return { text: facts.join(" "), usage: { ...NO_USAGE, model: this.model } };
  }
}
