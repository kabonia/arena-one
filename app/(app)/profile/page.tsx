import type { Metadata } from "next";
import Link from "next/link";
import { changePasswordAction, inviteParentAction, revokeAllAction, saveProfileAction } from "@/app/(app)/profile/actions";
import { logoutAction } from "@/app/(auth)/actions";
import { AvatarView } from "@/components/avatar/avatar-view";
import { SectionTitle } from "@/components/brand/section-title";
import { ActionForm, FormCheck, FormInput, SubmitButton } from "@/components/forms/action-form";
import { Button } from "@/components/ui/button";
import { Status } from "@/components/ui/status";
import { getAvatar } from "@/lib/athletes/queries";
import { getAccount } from "@/lib/auth/account";
import { requirePage } from "@/lib/auth/guards";
import { formatMoney } from "@/lib/format";
import { myPreorders, PREORDER_STATUS } from "@/lib/merch/service";

export const metadata: Metadata = { title: "Профиль" };

export default async function ProfilePage() {
  const actor = await requirePage("/profile", "ATHLETE", "PARENT", "COACH", "ADMIN");
  const me = await getAccount(actor.id);
  const athlete = actor.role === "ATHLETE";
  const [avatar, orders] = athlete ? await Promise.all([getAvatar(actor.id), myPreorders(actor.id)]) : [null, []];
  return (
    <div className="mx-auto max-w-2xl space-y-14">
      <SectionTitle as="h1">Профиль</SectionTitle>
      {avatar && <section className="flex items-center gap-5"><AvatarView avatar={avatar} sizes="7rem" className="cut w-28" /><Button asChild variant="outline"><Link href="/cabinet/avatar">Изменить аватар</Link></Button></section>}
      <section>
        <h2 className="mb-5 text-2xl font-bold">Данные</h2>
        <ActionForm action={saveProfileAction} success="Профиль сохранён" label="Данные профиля">
          <p>Вход: <strong>{me.email}</strong></p>
          <div className="grid gap-5 sm:grid-cols-2">
            <FormInput name="firstName" label="Имя" defaultValue={me.firstName} autoComplete="given-name" /><FormInput name="lastName" label="Фамилия" defaultValue={me.lastName} autoComplete="family-name" />
            <FormInput name="phone" label="Телефон" optional type="tel" defaultValue={me.phone ?? ""} autoComplete="tel" /><FormInput name="city" label="Город" optional defaultValue={me.city ?? ""} />
          </div>
          <FormCheck name="notifyEmail" label="Присылать уведомления на почту" defaultChecked={me.notifyEmail} />
          <SubmitButton>Сохранить профиль</SubmitButton>
        </ActionForm>
      </section>
      {athlete && (
        <section>
          <h2 className="mb-2 text-2xl font-bold">Родители</h2>
          <p className="mb-5 text-muted">Родитель увидит посещаемость, метрики и заявки. Менять ничего не сможет.</p>
          {me.childLinks.length > 0 && <ul className="mb-6">{me.childLinks.map((l) => <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-line py-3"><span className="font-semibold">{l.parent.lastName} {l.parent.firstName}</span>{l.status === "ACTIVE" ? <Status tone="ok">Подключён</Status> : <Status tone="warn">Приглашение отправлено</Status>}</li>)}</ul>}
          <ActionForm action={inviteParentAction} success="Приглашение отправлено" resetOnSuccess label="Приглашение родителя">
            <div className="grid gap-5 sm:grid-cols-2"><FormInput name="firstName" id="p-first" label="Имя родителя" /><FormInput name="lastName" id="p-last" label="Фамилия родителя" /></div>
            <FormInput name="email" id="p-email" label="Email родителя" type="email" inputMode="email" />
            <SubmitButton variant="outline">Пригласить родителя</SubmitButton>
          </ActionForm>
        </section>
      )}
      {orders.length > 0 && <section><h2 className="mb-3 text-2xl font-bold">Предзаказы</h2><ul>{orders.map((o) => <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-line py-3"><span><span className="font-semibold">{o.variant.product.title}, {o.variant.size}, {o.quantity} шт.</span><span className="block text-muted">{formatMoney(o.quantity * o.variant.product.price)}</span></span><Status tone={PREORDER_STATUS[o.status].tone}>{PREORDER_STATUS[o.status].label}</Status></li>)}</ul></section>}
      <section>
        <h2 className="mb-5 text-2xl font-bold">Пароль</h2>
        <ActionForm action={changePasswordAction} success="Пароль изменён, остальные устройства вышли" resetOnSuccess label="Смена пароля">
          <FormInput name="current" label="Текущий пароль" type="password" autoComplete="current-password" /><FormInput name="password" label="Новый пароль" type="password" autoComplete="new-password" hint="Минимум 10 символов" />
          <SubmitButton variant="outline">Сменить пароль</SubmitButton>
        </ActionForm>
      </section>
      <section className="flex flex-col gap-3 border-t border-line pt-8 sm:flex-row"><form action={logoutAction}><Button type="submit" variant="outline" size="full">Выйти</Button></form><form action={revokeAllAction}><Button type="submit" variant="danger" size="full">Выйти на всех устройствах</Button></form></section>
    </div>
  );
}
