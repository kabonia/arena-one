import type { Metadata } from "next";
import Link from "next/link";
import { Accent, SectionTitle } from "@/components/brand/section-title";
import { Blocks } from "@/components/content/blocks";
import { PageHero } from "@/components/layout/page-hero";
import { Button } from "@/components/ui/button";
import { getPage } from "@/lib/content/queries";
import { publicCoaches } from "@/lib/events/queries";

export const revalidate = 60;
export const metadata: Metadata = { title: "Об организации", description: "Кто основал Arena One, как мы работаем и что входит в сбор." };

export default async function AboutPage() {
  const [page, coaches] = await Promise.all([getPage("about"), publicCoaches()]);
  return (
    <>
      <PageHero title={<>Дзюдоисты <Accent>для дзюдоистов</Accent></>} lead="Коммерческая организация из Сочи, которая возвращает часть прибыли в спорт." />
      <div className="shell pb-16 pt-6">
        <Blocks blocks={page.blocks} />
        <section className="border-t border-line py-10">
          <SectionTitle number={String(page.blocks.length + 1).padStart(2, "0")}>Команда</SectionTitle>
          <ul className="grid gap-x-10 md:grid-cols-3">
            {coaches.map((c) => <li key={c.id} className="border-t-2 border-blue py-5"><h3 className="display text-3xl">{c.name}</h3><p className="mt-2 text-muted">{c.bio}</p><p className="caps mt-3">{c.disciplines.join(" / ")}</p></li>)}
          </ul>
        </section>
        <Button asChild><Link href="/events">Выбрать сбор</Link></Button>
      </div>
    </>
  );
}
