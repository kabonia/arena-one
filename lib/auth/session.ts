import "server-only";
import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";
import { authConfig } from "@/lib/auth/config";
import { verifyPassword } from "@/lib/auth/password";
import { hit, ipFrom } from "@/lib/auth/rate-limit";
import { db } from "@/lib/db";

class RateLimited extends CredentialsSignin { code = "rate_limited"; }

const credentials = z.object({ email: z.string().trim().toLowerCase().pipe(z.email()), password: z.string().min(1).max(128) });

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(raw, request) {
        const parsed = credentials.safeParse(raw);
        if (!parsed.success) return null;
        const { email, password } = parsed.data;
        if (!(await hit("login", `ip:${ipFrom(request.headers)}`)) || !(await hit("login", `email:${email}`))) throw new RateLimited();
        const user = await db.user.findUnique({ where: { email } });
        const valid = await verifyPassword(user?.passwordHash, password);
        if (!user || !valid || user.deletedAt || user.status === "BLOCKED" || user.role === "AGENT") return null;
        return { id: user.id, role: user.role, sessionVersion: user.sessionVersion };
      },
    }),
  ],
});
