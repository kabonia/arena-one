import type { Role } from "@prisma/client";
import type { NextAuthConfig } from "next-auth";

type Claims = { uid: string; role: Role; sv: number };

/** Часть без базы: её использует middleware. */
export const authConfig = {
  // Адрес сайта берётся из NEXTAUTH_URL, поэтому заголовок Host подменить его не может
  trustHost: true,
  pages: { signIn: "/login" },
  // Токен перевыпускается при обращениях, живёт 14 дней без активности
  session: { strategy: "jwt", maxAge: 14 * 86_400, updateAge: 86_400 },
  providers: [],
  callbacks: {
    jwt({ token, user }) {
      if (user) Object.assign(token, { uid: user.id, role: user.role, sv: user.sessionVersion, name: undefined, email: undefined, picture: undefined });
      return token;
    },
    session({ session, token }) {
      const { uid, role, sv } = token as unknown as Claims;
      return { expires: session.expires, user: { id: uid, role, sessionVersion: sv } };
    },
  },
} satisfies NextAuthConfig;
