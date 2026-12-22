import "server-only";
import type { Prisma } from "@prisma/client";
import type { Db } from "@/lib/db";

type Entry = { actorId?: string | null; actorRole: string; action: string; entity: string; entityId: string; diff: Record<string, unknown> };

/** Только изменившиеся поля: { поле: [было, стало] } */
export function diffOf(before: Record<string, unknown>, after: Record<string, unknown>): Record<string, [unknown, unknown]> {
  const plain = (v: unknown) => (v === undefined ? null : (JSON.parse(JSON.stringify(v)) as unknown));
  return Object.fromEntries(
    Object.keys(after).map((k) => [k, [plain(before[k]), plain(after[k])] as [unknown, unknown]]).filter(([, [a, b]]) => JSON.stringify(a) !== JSON.stringify(b)),
  );
}

export const audit = (client: Db, { actorId = null, diff, ...rest }: Entry) =>
  client.auditLog.create({ data: { ...rest, actorId, diff: JSON.parse(JSON.stringify(diff)) as Prisma.InputJsonValue } });
