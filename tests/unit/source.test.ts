import { describe, expect, it } from "vitest";
import { filesIn, read } from "@/tests/support/files";

const code = ["app", "components", "lib", "scripts"].flatMap((dir) => filesIn(dir, /\.(ts|tsx|css)$/));

describe("цвета только из токенов", () => {
  const COLOR = /(?<![&\w])#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})(?![\w-])|\b(?:rgba?|hsla?|oklch|oklab|lab|lch)\(\s*[\d.]/i;
  const PALETTE = /(?:text|bg|border|fill|stroke|from|via|to|ring|outline|shadow|accent|decoration)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b/;
  it.each(code.filter((f) => f !== "app/globals.css"))("%s", (file) => {
    const found = read(file).split("\n").flatMap((line, i) => (COLOR.test(line) || PALETTE.test(line) ? [`${file}:${i + 1} ${line.trim()}`] : []));
    expect(found).toEqual([]);
  });
  it("в globals.css значения есть только у переменных", () => expect(read("app/globals.css").split("\n").filter((line) => COLOR.test(line) && !/^\s*--[\w-]+:/.test(line))).toEqual([]));
});

describe("границы кода", () => {
  it("страницы и компоненты не ходят в базу", () => { for (const file of code.filter((f) => /^(app|components)\//.test(f))) expect([file, /@\/lib\/db"|@prisma\/client"/.test(read(file).replace(/import type [^;]+;/g, ""))]).toEqual([file, false]); });
  it("нет any без причины и отложенных дел", () => { for (const file of code) expect([file, /:\s*any\b|\bas any\b|<any>|\bTODO\b|\bFIXME\b/.test(read(file))]).toEqual([file, false]); });
});

describe("каждый вход защищён на сервере", () => {
  const pages = filesIn("app/(app)", /page\.tsx$/);
  it.each(pages)("%s проверяет роль", (file) => expect(read(file)).toContain("await requirePage("));

  const GUARDS = /\b(authorize|anyone|forAthlete|run|getActor|limitByIp|setPassword)\(/;
  /** Вход считает попытки внутри Auth.js, выход прав не требует. */
  const OPEN = ["loginAction", "logoutAction"];
  const actions = filesIn("app", /actions\.ts$/).flatMap((file) => read(file).split(/^export async function /m).slice(1).map((body) => [file, body.match(/^\w+/)![0], body] as const));
  it("действия найдены", () => expect(actions.length).toBeGreaterThan(35));
  it.each(actions.filter(([, name]) => !OPEN.includes(name)))("%s · %s", (_, __, body) => expect(body).toMatch(GUARDS));

  it.each([
    ["app/api/agent/applications/route.ts", "isAgentRequest("], ["app/api/agent/applications/[id]/route.ts", "isAgentRequest("], ["app/api/avatar/[userId]/route.ts", "canSeeAvatar("], ["app/api/applications/route.ts", "sameOrigin("], ["app/me/route.ts", "getActor("],
    ["app/api/auth/[...nextauth]/route.ts", "handlers"], ["app/api/health/route.ts", "checkHealth("],
  ])("%s", (file, guard) => expect(read(file)).toContain(guard));
  it("других обработчиков нет", () => expect(filesIn("app", /route\.ts$/)).toHaveLength(7));
});
