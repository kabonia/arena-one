import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Accent } from "@/components/brand/section-title";
import { PageHero } from "@/components/layout/page-hero";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { formatMoney } from "@/lib/format";
import { listProducts } from "@/lib/merch/service";

export const metadata: Metadata = { title: "Мерч", description: "Футболки, шорты и полотенца Arena One. Предзаказ без оплаты." };
export const revalidate = 60;

export default async function MerchPage() {
  const products = await listProducts();
  return (
    <>
      <PageHero title={<>Форма <Accent>команды</Accent></>} lead="Выбери размер и оформи предзаказ. Платить сейчас не нужно." />
      <div className="shell py-10">
        {products.length ? <ul className="grid grid-cols-2 gap-4 lg:grid-cols-4">{products.map((p, i) => (
          <li key={p.id} className="group relative"><div className="cut relative aspect-[4/5] bg-navy"><Image src={p.image} alt="" fill priority={i < 2} sizes="(min-width: 1024px) 300px, 50vw" className="object-cover" /></div><h2 className="mt-3 text-lg font-bold leading-tight"><Link href={`/merch/${p.slug}`} className="after:absolute after:inset-0 group-hover:text-accent">{p.title}</Link></h2><p className="mt-1 font-semibold text-muted">{formatMoney(p.price)}</p></li>
        ))}</ul> : <EmptyState title="Витрина готовится" text="Мерч появится после первого сбора." action={<Button asChild><Link href="/events">Смотреть сборы</Link></Button>} />}
      </div>
    </>
  );
}
