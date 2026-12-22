import type { Metadata } from "next";
import { resetPasswordAction } from "@/app/(auth)/actions";
import { SetPassword } from "@/components/auth/set-password";
import { peekToken } from "@/lib/auth/tokens";

export const metadata: Metadata = { title: "Новый пароль", robots: { index: false }, referrer: "no-referrer" };

export default async function ResetPage({ params }: { params: Promise<{ token: string }> }) {
  const token = decodeURIComponent((await params).token);
  const found = await peekToken(token, "PASSWORD_RESET");
  return <SetPassword title="Новый пароль" token={token} valid={found !== null} action={resetPasswordAction} />;
}
