import { describe, expect, it } from "vitest";
import { HOME, PERMISSIONS, rolesForPath, safeNext, scopeOf, type Action, type AppRole, type Resource, type Scope } from "@/lib/auth/permissions";

type Row = [Resource, Action, Partial<Record<AppRole, Scope>>];
const ROLES: AppRole[] = ["GUEST", "ATHLETE", "PARENT", "COACH", "ADMIN", "AGENT"];
/** Раздел 3 ТЗ. Роль, которой в строке нет, доступа не имеет. */
const EXPECTED: Row[] = [
  ["events", "read", { GUEST: "all", ATHLETE: "all", PARENT: "all", COACH: "all", ADMIN: "all" }], ["events", "manage", { ADMIN: "all" }], ["events", "write", { ADMIN: "all" }],
  ["applications", "create", { GUEST: "all", ATHLETE: "own", PARENT: "child", COACH: "assigned", ADMIN: "all" }], ["applications", "read", { ATHLETE: "own", PARENT: "child", COACH: "assigned", ADMIN: "all", AGENT: "all" }], ["applications", "write", { ADMIN: "all", AGENT: "all" }],
  ["athlete", "read", { ATHLETE: "own", PARENT: "child", COACH: "assigned", ADMIN: "all" }], ["athlete", "write", { ATHLETE: "own", COACH: "assigned", ADMIN: "all" }],
  ["metrics", "read", { ATHLETE: "own", PARENT: "child", COACH: "assigned", ADMIN: "all" }], ["metrics", "write", { COACH: "assigned", ADMIN: "all" }],
  ["attendance", "write", { COACH: "assigned", ADMIN: "all" }], ["achievements", "write", { COACH: "assigned", ADMIN: "all" }],
  ["avatar", "write", { ATHLETE: "own" }], ["avatar", "manage", { ADMIN: "all" }], ["review", "read", { ADMIN: "all" }], ["review", "manage", { ADMIN: "all" }],
  ["merch", "read", { GUEST: "all", ATHLETE: "all", PARENT: "all", COACH: "all", ADMIN: "all" }], ["merch", "create", { ATHLETE: "own", ADMIN: "all" }], ["leaderboard", "read", { ATHLETE: "member", PARENT: "member", COACH: "assigned", ADMIN: "all" }],
];

describe("матрица прав", () => {
  it.each(EXPECTED.flatMap(([resource, action, roles]) => ROLES.map((role) => [role, resource, action, roles[role] ?? null] as const)))("%s · %s · %s: %s", (role, resource, action, scope) => expect(scopeOf(role, resource, action)).toBe(scope));
  it("родитель и гость ничего не меняют", () => {
    for (const resource of Object.keys(PERMISSIONS) as Resource[]) for (const action of ["write", "manage"] as const) for (const role of ["PARENT", "GUEST"] as const) expect(scopeOf(role, resource, action)).toBeNull();
  });
  it("агент видит только заявки", () => expect((Object.keys(PERMISSIONS) as Resource[]).filter((r) => PERMISSIONS[r].AGENT)).toEqual(["applications"]));
});

describe("разделы", () => {
  it.each([
    ["/cabinet", ["ATHLETE"]], ["/cabinet/avatar", ["ATHLETE"]], ["/coach/athlete/1", ["COACH", "ADMIN"]], ["/parent", ["PARENT"]], ["/admin/review/1", ["ADMIN"]], ["/profile", ["ATHLETE", "PARENT", "COACH", "ADMIN"]], ["/pay/1", ["ATHLETE", "PARENT"]],
    ["/", null], ["/events/letniy-sbor", null], ["/apply/1", null], ["/merch", null], ["/administrator", null],
  ])("%s: %j", (path, roles) => expect(rolesForPath(path)).toEqual(roles));
  it("домашний раздел открыт своей роли", () => Object.entries(HOME).forEach(([role, path]) => expect(rolesForPath(path)).toContain(role)));
});

describe("возврат после входа", () => {
  it.each(["/cabinet", "/apply/1?from=event", "/events#top"])("свой путь: %s", (path) => expect(safeNext(path)).toBe(path));
  it.each(["https://evil.test", "//evil.test", "/\\evil.test", "javascript:alert(1)", "/a b", "", null, undefined])("чужой адрес: %s", (path) => expect(safeNext(path)).toBe("/me"));
});
