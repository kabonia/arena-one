import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { assignCoachAction, deleteUserAction, resendInviteAction, resetAvatarAction, verifyCoachAction } from "@/app/(app)/admin/actions";
import { ActionButton } from "@/components/admin/action-button";
import { AuditList } from "@/components/admin/audit-list";
import { AvatarView } from "@/components/avatar/avatar-view";
import { SectionTitle } from "@/components/brand/section-title";
import { ActionForm, FormSelect, SubmitButton } from "@/components/forms/action-form";
import { Button } from "@/components/ui/button";
import { Notice, Status } from "@/components/ui/status";
import { auditFor } from "@/lib/admin/content";
import { activeCoaches } from "@/lib/admin/events";
import { getUser, ROLE_LABELS, USER_STATUS } from "@/lib/admin/users";
import { getAvatar } from "@/lib/athletes/queries";
import { requirePage } from "@/lib/auth/guards";
import { formatDate, formatPhone, fullName } from "@/lib/format";
import { RANK_LABELS } from "@/lib/judo/ranks";

export const metadata: Metadata = { title: "Человек" };

export default async function UserPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const actor = await requirePage(`/admin/users/${id}`, "ADMIN");
  const user = await getUser(id);
  if (!user) notFound();
  const [history, coaches, avatar] = await Promise.all([auditFor("User", id), activeCoaches(), user.athleteProfile ? getAvatar(id) : null]);
  const p = user.athleteProfile;
  const facts: [string, string | null | undefined][] = [["Email", user.email], ["Телефон", user.phone && formatPhone(user.phone)], ["Город", user.city], ["Дата рождения", user.birthDate && formatDate(user.birthDate)], ["Разряд", p && RANK_LABELS[p.rank]], ["Уровень", p && String(p.level)], ["Экстренный контакт", p && [p.emergencyContactName, p.emergencyContactPhone && formatPhone(p.emergencyContactPhone)].filter(Boolean).join(", ")], ["Согласие", p?.parentConsentAt && `${p.parentConsentName ?? ""}, ${formatDate(p.parentConsentAt)}`], ["Дисциплины", user.coachProfile?.disciplines.join(", ")], ["О себе", user.coachProfile?.bio], ["Родители", user.childLinks.map((l) => fullName(l.parent)).join(", ")]];
  return (
    <div className="max-w-3xl space-y-12">
      <div><SectionTitle as="h1" lead={ROLE_LABELS[user.role]}>{fullName(user)}</SectionTitle><Status tone={USER_STATUS[user.status].tone}>{USER_STATUS[user.status].label}</Status></div>
      {user.role === "COACH" && user.coachProfile && !user.coachProfile.verified && <Notice tone="warn" title="Тренер ждёт подтверждения"><p className="mb-3">Проверьте анкету ниже. До подтверждения кабинет тренера закрыт.</p><ActionButton action={verifyCoachAction.bind(null, id)} success="Тренер подтверждён">Подтвердить тренера</ActionButton></Notice>}
      {!user.activated && user.status !== "BLOCKED" && <Notice tone="info" title="Пароль ещё не задан"><div className="mt-3"><ActionButton action={resendInviteAction.bind(null, id)} success="Письмо отправлено">Отправить приглашение ещё раз</ActionButton></div></Notice>}
      <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-2">{facts.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt className="text-muted">{k}</dt><dd className="break-words font-semibold">{v}</dd></div>)}</dl>
      {user.parentLinks.length > 0 && <section><h2 className="mb-2 text-2xl font-bold">Дети</h2><ul>{user.parentLinks.map((l) => <li key={l.id} className="border-t border-line"><Link href={`/admin/users/${l.athlete.id}`} className="flex min-h-12 items-center font-semibold hover:text-accent">{fullName(l.athlete)}</Link></li>)}</ul></section>}
      {p && avatar && <>
        <section><h2 className="mb-4 text-2xl font-bold">Личный тренер</h2><ActionForm action={assignCoachAction.bind(null, id)} success="Тренер назначен" label="Личный тренер" className="flex flex-col gap-3 sm:flex-row sm:items-end"><FormSelect name="coachId" label="Тренер" placeholder="Не назначен" options={coaches.map((c) => ({ value: c.id, label: fullName(c) }))} defaultValue={p.coachId ?? ""} className="sm:w-80" /><SubmitButton variant="outline">Назначить</SubmitButton></ActionForm></section>
        <section><h2 className="mb-4 text-2xl font-bold">Аватар</h2><div className="flex items-end gap-5"><AvatarView avatar={avatar} sizes="8rem" className="cut w-32 bg-navy" /><ActionButton action={resetAvatarAction.bind(null, id)} success="Аватар сброшен" confirm="Вернуть стартовый образ? Открытые предметы останутся.">Сбросить аватар</ActionButton></div></section>
        <Button asChild variant="outline"><Link href={`/coach/athlete/${id}`}>Метрики и ачивки</Link></Button>
      </>}
      <section><h2 className="mb-3 text-2xl font-bold">Журнал</h2><AuditList items={history} /></section>
      {id !== actor.id && <section className="flex flex-wrap gap-3 border-t border-line pt-6"><Button asChild variant="danger"><Link href={`/admin/users/confirm?op=${user.status === "BLOCKED" ? "unblock" : "block"}&ids=${id}`}>{user.status === "BLOCKED" ? "Разблокировать" : "Заблокировать"}</Link></Button><ActionButton danger action={deleteUserAction.bind(null, id)} confirm="Удалить? Вход закроется, брони отменятся, история сохранится.">Удалить</ActionButton></section>}
    </div>
  );
}
