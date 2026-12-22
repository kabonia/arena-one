import type { Metadata } from "next";
import { Accent } from "@/components/brand/section-title";
import { Blocks } from "@/components/content/blocks";
import { PageHero } from "@/components/layout/page-hero";
import { getPage } from "@/lib/content/queries";

export const revalidate = 60;
export const metadata: Metadata = { title: "Цели и задачи", description: "Уставные цели, задачи и принципы Arena One." };

export default async function GoalsPage() {
  const page = await getPage("goals");
  return (
    <>
      <PageHero title={<>Цели и <Accent>задачи</Accent></>} lead="Зачем мы это делаем и по каким правилам." />
      <div className="shell pb-16 pt-6"><Blocks blocks={page.blocks} /></div>
    </>
  );
}
