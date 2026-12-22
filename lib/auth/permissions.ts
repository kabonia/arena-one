export type AppRole = "GUEST" | "ATHLETE" | "PARENT" | "COACH" | "ADMIN" | "AGENT";
export type Resource = "events" | "applications" | "athlete" | "metrics" | "attendance" | "achievements" | "avatar" | "review" | "merch" | "leaderboard";
export type Action = "read" | "create" | "write" | "manage";
/** all: без ограничений, own/child/assigned/member: проверяется связь с конкретной записью */
export type Scope = "all" | "own" | "child" | "assigned" | "member";

type Matrix = Record<Resource, Partial<Record<AppRole, Partial<Record<Action, Scope>>>>>;
const FULL = { read: "all", create: "all", write: "all", manage: "all" } as const;

/** Матрица прав из раздела 3 ТЗ. Чего здесь нет, то запрещено. */
export const PERMISSIONS: Matrix = {
  events: { GUEST: { read: "all" }, ATHLETE: { read: "all" }, PARENT: { read: "all" }, COACH: { read: "all" }, ADMIN: FULL },
  applications: {
    // Публичная форма: гость подаёт заявку, но читать заявки не может
    GUEST: { create: "all" }, ATHLETE: { create: "own", read: "own" }, PARENT: { create: "child", read: "child" }, COACH: { create: "assigned", read: "assigned" },
    ADMIN: FULL, AGENT: { read: "all", write: "all" },
  },
  athlete: { ATHLETE: { read: "own", write: "own" }, PARENT: { read: "child" }, COACH: { read: "assigned", write: "assigned" }, ADMIN: FULL },
  metrics: { ATHLETE: { read: "own" }, PARENT: { read: "child" }, COACH: { read: "assigned", write: "assigned" }, ADMIN: FULL },
  attendance: { ATHLETE: { read: "own" }, PARENT: { read: "child" }, COACH: { read: "assigned", write: "assigned" }, ADMIN: FULL },
  achievements: { ATHLETE: { read: "own" }, PARENT: { read: "child" }, COACH: { read: "assigned", write: "assigned" }, ADMIN: FULL },
  avatar: { ATHLETE: { read: "own", write: "own" }, ADMIN: { manage: "all" } },
  review: { ADMIN: FULL },
  merch: { GUEST: { read: "all" }, ATHLETE: { read: "all", create: "own" }, PARENT: { read: "all" }, COACH: { read: "all" }, ADMIN: FULL },
  leaderboard: { ATHLETE: { read: "member" }, PARENT: { read: "member" }, COACH: { read: "assigned" }, ADMIN: FULL },
};

export const scopeOf = (role: AppRole, resource: Resource, action: Action): Scope | null => PERMISSIONS[resource][role]?.[action] ?? null;

/** Разделы, закрытые в middleware. Первый подходящий префикс выигрывает. */
export const ROUTE_ROLES: [string, AppRole[]][] = [
  ["/cabinet", ["ATHLETE"]], ["/coach", ["COACH", "ADMIN"]], ["/parent", ["PARENT"]], ["/admin", ["ADMIN"]],
  ["/profile", ["ATHLETE", "PARENT", "COACH", "ADMIN"]], ["/onboarding", ["ATHLETE", "COACH"]], ["/me", ["ATHLETE", "PARENT", "COACH", "ADMIN"]], ["/pay", ["ATHLETE", "PARENT"]],
];
export const rolesForPath = (path: string) => ROUTE_ROLES.find(([prefix]) => path === prefix || path.startsWith(`${prefix}/`))?.[1] ?? null;
export const HOME: Record<Exclude<AppRole, "GUEST" | "AGENT">, string> = { ATHLETE: "/cabinet", PARENT: "/parent", COACH: "/coach", ADMIN: "/admin" };

/** Только внутренний путь: защита от открытого редиректа. */
export const safeNext = (next: string | null | undefined) => (next && /^\/(?![/\\])[^\s\\]*$/.test(next) ? next : "/me");
