import type { Metadata } from "next";
import { acceptInviteAction } from "@/app/(auth)/actions";
import { SetPassword } from "@/components/auth/set-password";
import { peekToken } from "@/lib/auth/tokens";

export const metadata: Metadata = { title: "Приглашение", robots: { index: false }, referrer: "no-referrer" };

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const invite = await peekToken(decodeURIComponent(token), "INVITE");
  return <SetPassword title="Придумайте пароль" token={decodeURIComponent(token)} valid={!!invite} action={acceptInviteAction} hello={invite ? `${invite.user.firstName}, вас ждёт кабинет Arena One. Вход по адресу ${invite.user.email}.` : undefined} />;
}
