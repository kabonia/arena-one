import { formatDateTime } from "@/lib/format";

type Item = { id: string; body: string; createdAt: Date; author: { firstName: string; lastName: string } };
export function Announcements({ items, empty = "Объявлений пока нет." }: { items: Item[]; empty?: string }) {
  if (!items.length) return <p className="text-muted">{empty}</p>;
  return <ul>{items.map((a) => <li key={a.id} className="border-t border-line py-4"><p className="whitespace-pre-line text-lg leading-snug">{a.body}</p><p className="mt-1.5 text-[0.9375rem] text-muted">{a.author.firstName} {a.author.lastName}, {formatDateTime(a.createdAt)}</p></li>)}</ul>;
}
