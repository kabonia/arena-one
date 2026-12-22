import "server-only";
import { NextResponse } from "next/server";
import { getBaseUrl } from "@/lib/site";
import { fail, HTTP_STATUS, type Result } from "@/lib/result";
import { log } from "@/lib/log";

/** Единый ответ API: данные или { code, message, fields? }. */
export const respond = <T>(result: Result<T>, okStatus = 200) =>
  result.ok ? NextResponse.json(result.data, { status: okStatus }) : NextResponse.json(result.error, { status: HTTP_STATUS[result.error.code] });

/** CSRF для route handlers. Server actions проверяет сам Next. */
export function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  // Из песочницы и после чужих редиректов браузер присылает строку «null»
  if (!origin || !URL.canParse(origin)) return false;
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  return origin === new URL(getBaseUrl()).origin || new URL(origin).host === host;
}

export const handle = <A extends unknown[]>(fn: (...args: A) => Promise<Response>) => async (...args: A) => {
  try {
    return await fn(...args);
  } catch (error) {
    log.error("api.failed", { error });
    return respond(fail("INTERNAL", "Что-то сломалось у нас. Попробуйте ещё раз."));
  }
};

export async function readJson(request: Request, maxBytes = 20_000): Promise<unknown> {
  const text = await request.text();
  if (text.length > maxBytes) return null;
  try { return JSON.parse(text) as unknown; } catch { return null; }
}
