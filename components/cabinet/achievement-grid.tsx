import { Anchor, ChartLine, Flame, Handshake, Lock, RefreshCw, Scale, Shield, Star, Swords, Target, Tent, TrendingUp, Trophy, Users, Zap, type LucideIcon } from "lucide-react";
import type { AchievementView } from "@/lib/athletes/queries";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format";
import { describeRule } from "@/lib/gamification/rules";

const ICONS: Record<string, LucideIcon> = { scale: Scale, flame: Flame, chart: ChartLine, trend: TrendingUp, swords: Swords, zap: Zap, tent: Tent, trophy: Trophy, shield: Shield, handshake: Handshake, star: Star, target: Target, anchor: Anchor, refresh: RefreshCw, users: Users };
const RARITY = { BASE: "Базовая", RARE: "Редкая", EPIC: "Эпическая", LEGENDARY: "Легендарная" } as const;

export function AchievementGrid({ items }: { items: AchievementView[] }) {
  return (
    <ul className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((a) => {
        const Icon = ICONS[a.icon] ?? Star;
        const open = !!a.unlockedAt;
        return (
          <li key={a.id} className="flex gap-4 border-t border-line py-4">
            <span className={cn("cut-sm grid size-14 shrink-0 place-items-center", open ? "bg-blue text-white" : "bg-disabled text-disabled-fg")} aria-hidden>{open ? <Icon className="size-7" /> : <Lock className="size-6" />}</span>
            <div className="min-w-0"><h3 className="text-lg font-bold leading-tight">{a.title}</h3><p className="mt-1 leading-snug text-muted">{open ? a.description : describeRule(a.rule)}</p><p className="mt-1 text-[0.9375rem] text-muted">{RARITY[a.rarity]}, {a.xpReward} XP{open && `, ${formatDate(a.unlockedAt!)}`}</p></div>
          </li>
        );
      })}
    </ul>
  );
}
