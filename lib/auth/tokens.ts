import "server-only";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { TokenKind } from "@prisma/client";
import { db, type Db, type Tx } from "@/lib/db";

export const TOKEN_TTL_MS: Record<TokenKind, number> = { INVITE: 7 * 86_400_000, PASSWORD_RESET: 3_600_000 };

const secret = () => {
  const value = process.env.AUTH_SECRET;
  if (!value) throw new Error("AUTH_SECRET не задан");
  return value;
};
const sign = (body: string, kind: TokenKind) => createHmac("sha256", secret()).update(`${kind}:${body}`).digest("base64url");
const digest = (token: string) => createHash("sha256").update(token).digest("hex");

/** Подпись проверяем до обращения к базе: перебор не создаёт нагрузку. */
export function hasValidSignature(token: string, kind: TokenKind): boolean {
  const [body, mac] = token.split(".");
  if (!body || !mac) return false;
  const expected = Buffer.from(sign(body, kind));
  const actual = Buffer.from(mac);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

/** Новый токен гасит прежние того же вида. В базе только хеш. */
export async function issueToken(client: Db, userId: string, kind: TokenKind): Promise<string> {
  const body = randomBytes(32).toString("base64url");
  const token = `${body}.${sign(body, kind)}`;
  await client.authToken.updateMany({ where: { userId, kind, usedAt: null }, data: { usedAt: new Date() } });
  await client.authToken.create({ data: { userId, kind, tokenHash: digest(token), expiresAt: new Date(Date.now() + TOKEN_TTL_MS[kind]) } });
  return token;
}

export async function peekToken(token: string, kind: TokenKind) {
  if (!hasValidSignature(token, kind)) return null;
  const row = await db.authToken.findUnique({ where: { tokenHash: digest(token) }, include: { user: true } });
  return row && row.kind === kind && !row.usedAt && row.expiresAt > new Date() && !row.user.deletedAt && row.user.status !== "BLOCKED" ? row : null;
}

/** Атомарно: второй параллельный запрос получит null. Заблокированному ссылка доступ не вернёт. */
export async function consumeToken(tx: Tx, token: string, kind: TokenKind): Promise<string | null> {
  if (!hasValidSignature(token, kind)) return null;
  const tokenHash = digest(token);
  const { count } = await tx.authToken.updateMany({ where: { tokenHash, kind, usedAt: null, expiresAt: { gt: new Date() }, user: { deletedAt: null, status: { not: "BLOCKED" } } }, data: { usedAt: new Date() } });
  return count ? (await tx.authToken.findUniqueOrThrow({ where: { tokenHash } })).userId : null;
}
