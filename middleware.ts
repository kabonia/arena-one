import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authConfig } from "@/lib/auth/config";
import { rolesForPath } from "@/lib/auth/permissions";

const { auth } = NextAuth(authConfig);

/** Первый рубеж по роли из токена. Окончательную проверку по БД делает guard в каждом обработчике. */
export default auth((request) => {
  const { pathname, search } = request.nextUrl;
  const roles = rolesForPath(pathname);
  if (!roles) return NextResponse.next();
  const user = request.auth?.user;
  if (!user) {
    const login = new URL("/login", request.nextUrl);
    login.searchParams.set("next", pathname + search);
    return NextResponse.redirect(login);
  }
  return roles.includes(user.role) ? NextResponse.next() : NextResponse.redirect(new URL("/no-access", request.nextUrl));
});

export const config = {
  runtime: "nodejs",
  matcher: ["/cabinet/:path*", "/coach/:path*", "/parent/:path*", "/admin/:path*", "/profile/:path*", "/onboarding/:path*", "/me", "/pay/:path*"],
};
