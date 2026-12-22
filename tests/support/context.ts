import type { Role } from "@prisma/client";
import { unique } from "@/tests/support/unique";

type Session = { user: { id: string; role: Role; sessionVersion: number } } | null;

/** Окружение запроса, которое в приложении дают Next, Auth.js и почта. */
export const context = {
  session: null as Session,
  ip: "",
  mails: [] as { to: string; subject: string; text: string }[],
  mailFails: false,
  signedIn: [] as { email: string; password: string }[],
  /** Чем ответит вход: null означает, что пароль подошёл. */
  signInError: null as Error | null,
  after: [] as (() => Promise<unknown>)[],
};

export function resetContext() {
  // Свой адрес у каждого теста: лимиты по IP не пересекаются
  Object.assign(context, { session: null, ip: `test-${unique()}`, mails: [], mailFails: false, signedIn: [], signInError: null, after: [] });
}

export const loginAs = (user: { id: string; role: Role; sessionVersion: number }) => { context.session = { user: { id: user.id, role: user.role, sessionVersion: user.sessionVersion } }; };
export const mailsTo = (email: string) => context.mails.filter((m) => m.to === email);
