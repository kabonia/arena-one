import type { Metadata } from "next";
import { Accent, SectionTitle } from "@/components/brand/section-title";
import { AchievementGrid } from "@/components/cabinet/achievement-grid";
import { Progress } from "@/components/ui/progress";
import { getAchievements } from "@/lib/athletes/queries";
import { requirePage } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "Ачивки" };

export default async function AchievementsPage() {
  const actor = await requirePage("/cabinet/achievements", "ATHLETE");
  const items = await getAchievements(actor.id);
  const open = items.filter((a) => a.unlockedAt).length;
  return (
    <>
      <SectionTitle as="h1">Твои <Accent>ачивки</Accent></SectionTitle>
      <div className="mb-10 max-w-md"><p className="mb-2 text-lg font-bold">{open} из {items.length}</p><Progress value={open} max={items.length} label="Открыто ачивок" /></div>
      <AchievementGrid items={items} as="h2" />
    </>
  );
}
