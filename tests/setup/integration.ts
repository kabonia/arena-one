import { beforeEach, vi } from "vitest";
import { context, resetContext } from "@/tests/support/context";

vi.mock("next/cache", () => ({ unstable_cache: <T>(fn: T) => fn, revalidatePath: vi.fn(), revalidateTag: vi.fn() }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-forwarded-for": context.ip }) }));
vi.mock("next/server", async (original) => ({ ...(await original<typeof import("next/server")>()), after: (work: () => Promise<unknown>) => { context.after.push(work); } }));
vi.mock("@/lib/auth/session", () => ({
  auth: async () => context.session,
  signIn: async (_: string, credentials: { email: string; password: string }) => { if (context.signInError) throw context.signInError; context.signedIn.push(credentials); },
  signOut: async () => { context.session = null; },
}));
vi.mock("@/lib/mail/send", () => ({ sendMail: async (mail: { to: string; subject: string; text: string }) => { context.mails.push(mail); return !context.mailFails; } }));

beforeEach(resetContext);
