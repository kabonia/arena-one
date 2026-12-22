import { describe, expect, it } from "vitest";
import { POST } from "@/app/api/agent/applications/[id]/route";
import { GET } from "@/app/api/agent/applications/route";
import { getQueue } from "@/lib/agent/queue";
import { db } from "@/lib/db";
import { context, loginAs } from "@/tests/support/context";
import { makeApplication, makeEvent, makeUser } from "@/tests/support/factory";

const KEY = { authorization: "Bearer new-agent-key-0123456789abcdef" };
const list = (query = "", headers: Record<string, string> = KEY) => GET(new Request(`http://localhost/api/agent/applications${query}`, { headers }));
const start = (id: string, body?: unknown, headers: Record<string, string> = KEY) => POST(new Request(`http://localhost/api/agent/applications/${id}`, { method: "POST", headers, body: body === undefined ? undefined : JSON.stringify(body) }), { params: Promise.resolve({ id }) });

describe("API агента", () => {
  it("без ключа закрыто, даже если вошёл администратор", async () => {
    loginAs(await makeUser("ADMIN"));
    const app = await makeApplication((await makeEvent()).id);
    expect((await list("", {})).status).toBe(401);
    expect((await start(app.id, {}, { authorization: "Bearer wrong" })).status).toBe(401);
  });

  it("список без персональных данных", async () => {
    const app = await makeApplication((await makeEvent()).id);
    await db.application.update({ where: { id: app.id }, data: { createdAt: new Date(0) } });
    const rows = (await (await list("?limit=1")).json()) as Record<string, unknown>[];
    expect(rows).toEqual([{ id: app.id, eventId: app.eventId, status: "NEW", createdAt: new Date(0).toISOString() }]);
    await db.application.delete({ where: { id: app.id } });
  });
  it.each(["?status=CONFIRMED", "?limit=1000", "?limit=x"])("неверный запрос: %s", async (query) => expect((await list(query)).status).toBe(422));

  it("ставит заявку в очередь", async () => {
    const app = await makeApplication((await makeEvent()).id);
    const res = await start(app.id);
    expect([res.status, await res.json()]).toEqual([202, { queued: true }]);
    await (await getQueue().getJob(app.id))?.remove();
  });
  it("прогон вхолостую сразу отдаёт решение и ничего не пишет", async () => {
    const app = await makeApplication((await makeEvent()).id);
    const res = await start(app.id, { dryRun: true });
    expect([res.status, await res.json()]).toMatchObject([200, { state: "dry-run", decision: { decision: "AUTO_CONFIRM" } }]);
    expect(await db.application.findUnique({ where: { id: app.id }, include: { runs: true } })).toMatchObject({ status: "NEW", runs: [] });
    expect(context.mails).toEqual([]);
  });
  it("неизвестная заявка и неверное тело", async () => { expect((await start("нет")).status).toBe(404); expect((await start("нет", { dryRun: "да" })).status).toBe(422); });
});
