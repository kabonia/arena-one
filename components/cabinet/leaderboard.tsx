import Image from "next/image";
import type { LeaderRow } from "@/lib/athletes/queries";
import { cn } from "@/lib/cn";

export function Leaderboard({ rows, meId }: { rows: LeaderRow[]; meId?: string }) {
  if (!rows.length) return <p className="text-muted">Участников пока нет.</p>;
  return (
    <ol>
      {rows.map((r) => (
        <li key={r.userId} className={cn("grid grid-cols-[2.5rem_3rem_1fr_auto] items-center gap-3 border-t border-line py-2.5", r.userId === meId && "-mx-3 border-blue bg-surface px-3")}>
          <span className={cn("display text-3xl", r.place <= 3 && "text-accent")}>{r.place}</span>
          <Image src={`/api/avatar/${r.userId}`} alt="" width={48} height={60} unoptimized className="cut-sm bg-navy" />
          <span className="min-w-0"><span className="block truncate font-bold">{r.name}{r.userId === meId && " (ты)"}</span><span className="text-[0.9375rem] text-muted">{r.group ? `${r.group}, ` : ""}уровень {r.level}</span></span>
          <span className="text-xl font-extrabold tabular-nums">{r.xp} <span className="text-[0.9375rem] font-normal text-muted">XP</span></span>
        </li>
      ))}
    </ol>
  );
}
