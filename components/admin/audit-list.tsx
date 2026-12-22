import type { Prisma } from "@prisma/client";
import { formatDateTime, fullName } from "@/lib/format";

const ACTIONS: Record<string, string> = {
  "event.created": "Создано мероприятие", "event.updated": "Изменено мероприятие", "event.publish": "Опубликовано", "event.unpublish": "Снято с публикации", "event.delete": "Удалено мероприятие", "event.program": "Изменена программа", "event.program-removed": "Удалён пункт программы", "event.completed": "Подведены итоги",
  "user.block": "Блокировка", "user.unblock": "Разблокировка", "user.invited": "Приглашение", "user.reinvited": "Повторное приглашение", "user.deleted": "Удалён пользователь", "coach.verified": "Подтверждён тренер", "avatar.reset": "Сброшен аватар", "athlete.coach": "Назначен тренер",
  "content.updated": "Изменена страница", "category.updated": "Изменена категория", "merch.created": "Создан товар", "merch.updated": "Изменён товар", "merch.deleted": "Удалён товар", "preorder.status": "Статус предзаказа", "agent.settings": "Настройки агента", "application.corrected": "Исправлены данные заявки",
};
const short = (v: unknown) => { const s = v === null || v === undefined || v === "" ? "пусто" : typeof v === "string" ? v : JSON.stringify(v); return s.length > 80 ? `${s.slice(0, 80)}…` : s; };
type Item = { id: string; action: string; actorRole: string; entity: string; entityId: string; diff: Prisma.JsonValue; createdAt: Date; actor: { firstName: string; lastName: string } | null };

export function AuditList({ items }: { items: Item[] }) {
  if (!items.length) return <p className="text-muted">Изменений нет.</p>;
  return (
    <ol>{items.map((i) => {
      const changes = Object.entries((i.diff ?? {}) as Record<string, unknown>).filter((e): e is [string, [unknown, unknown]] => Array.isArray(e[1]) && e[1].length === 2);
      return (
        <li key={i.id} className="border-t border-line py-3">
          <p className="font-semibold">{ACTIONS[i.action] ?? i.action}</p>
          <p className="text-[0.9375rem] text-muted">{formatDateTime(i.createdAt)}, {i.actor ? fullName(i.actor) : i.actorRole === "AGENT" ? "агент" : "гость"}</p>
          {changes.length > 0 && <details className="mt-1"><summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold text-accent">Что изменилось</summary><dl className="space-y-2 pb-2">{changes.map(([k, [a, b]]) => <div key={k}><dt className="text-[0.9375rem] text-muted">{k}</dt><dd className="break-words"><del className="text-muted">{short(a)}</del><span className="sr-only"> стало </span><span aria-hidden> / </span><ins className="no-underline">{short(b)}</ins></dd></div>)}</dl></details>}
        </li>
      );
    })}</ol>
  );
}
