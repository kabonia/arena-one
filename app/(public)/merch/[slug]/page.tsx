import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PreorderForm } from "@/components/merch/preorder-form";
import { formatMoney } from "@/lib/format";
import { getProduct, listProducts } from "@/lib/merch/service";

export const revalidate = 60;
type Props = { params: Promise<{ slug: string }> };
export const generateStaticParams = async () => (await listProducts()).map((p) => ({ slug: p.slug }));
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = await getProduct((await params).slug);
  return product ? { title: product.title, description: product.description } : {};
}

export default async function ProductPage({ params }: Props) {
  const product = await getProduct((await params).slug);
  if (!product) notFound();
  return (
    <div className="shell py-6 md:py-12">
      <Link href="/merch" className="mb-4 inline-flex min-h-11 items-center font-semibold text-accent hover:underline">Весь мерч</Link>
      <div className="grid gap-8 md:grid-cols-2 md:gap-14">
        <div className="cut diagonal relative aspect-[4/5] bg-navy"><Image src={product.image} alt={product.title} fill priority sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" /></div>
        <div className="space-y-6"><h1 className="display text-5xl md:text-7xl">{product.title}</h1><p className="text-3xl font-extrabold">{formatMoney(product.price)}</p><p className="max-w-[55ch] text-lg">{product.description}</p><PreorderForm variants={product.variants.map(({ id, size }) => ({ id, size }))} path={`/merch/${product.slug}`} /></div>
      </div>
    </div>
  );
}
