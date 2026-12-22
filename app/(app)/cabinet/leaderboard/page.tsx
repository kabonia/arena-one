import type { Metadata } from "next";
import Link from "next/link";
import { Accent, SectionTitle } from "@/components/brand/section-title";
import { Leaderboard } from "@/components/cabinet/leaderboard";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Strip } from "@/components/ui/strip";
import { getLeaderboard, leaderboardEvents } from "@/lib/athletes/queries";
import { canSeeLeaderboard, requirePage } from "@/lib/auth/guards";
import { formatDateRange } from "@/lib/format";

export const metadata: Metadata = { title: "Лидеры сбора" };

export default async function LeaderboardPage({ searchParams }: { searchParams: Promise<{ event?: string }> }) {
  const actor = await requirePage("/cabinet/leaderboard", "ATHLETE");
  const [{ event: wanted }, events] = await Promise.all([searchParams, leaderboardEvents(actor.id)]);
  const event = events.find((e) => e.id === wanted) ?? events[0];
  if (!event || !(await canSeeLeaderboard(actor, event.id))) return <><h1 className="sr-only">Лидеры</h1><EmptyState title="Таблица появится на сборе" text="Она своя у каждого сбора и видна только участникам." action={<Button asChild><Link href="/events">Выбрать сбор</Link></Button>} /></>;
  const rows = await getLeaderboard(event.id);
  return (
    <>
      <SectionTitle as="h1" lead={`${event.title}, ${formatDateRange(event.startDate, event.endDate)}. Считается только XP с этого сбора.`}>Лидеры <Accent>сбора</Accent></SectionTitle>
      {events.length > 1 && <Strip as="nav" aria-label="Выбор сбора" className="mb-6">{events.map((e) => <Link key={e.id} href={`/cabinet/leaderboard?event=${e.id}`} aria-current={e.id === event.id ? "page" : undefined} className="flex min-h-11 shrink-0 items-center border-2 border-line px-3.5 font-semibold aria-[current]:border-blue aria-[current]:bg-blue aria-[current]:text-white">{e.title}</Link>)}</Strip>}
      <Leaderboard rows={rows} meId={actor.id} />
    </>
  );
}
