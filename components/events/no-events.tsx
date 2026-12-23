import Link from "next/link";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

/** Расписания ещё нет: это не ошибка поиска, сбрасывать нечего. */
export const NoEvents = () => (
  <EmptyState title="Новые даты готовим" text="Как только утвердим расписание, мероприятия появятся здесь." action={<Button asChild variant="outline"><Link href="/about">Узнать о сборах</Link></Button>} />
);
