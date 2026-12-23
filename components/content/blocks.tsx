import { SectionTitle } from "@/components/brand/section-title";
import { Stat } from "@/components/ui/stat";
import type { Block } from "@/lib/content/schema";

export const SampleNote = () => <p className="mt-4 text-[0.9375rem] text-muted">Цифры для примера, итоговые опубликуем после утверждения.</p>;

export function Blocks({ blocks, startAt = 1 }: { blocks: Block[]; startAt?: number }) {
  return blocks.map((block, i) => {
    const number = String(i + startAt).padStart(2, "0");
    return (
      <section key={i} className="grid gap-2 border-t border-line py-10 md:grid-cols-[minmax(0,22rem)_1fr] md:items-baseline md:gap-12">
        {block.title ? <SectionTitle number={number}>{block.title}</SectionTitle> : <span />}
        {block.type === "text" && <p className="max-w-[62ch] whitespace-pre-line text-lg">{block.body}</p>}
        {block.type === "list" && <ul className="grid gap-x-8 lg:grid-cols-2">{block.items.map((item) => <li key={item} className="flex gap-3 border-b border-line py-3 text-lg leading-snug"><span className="font-black text-accent" aria-hidden>/</span>{item}</li>)}</ul>}
        {block.type === "figures" && (
          <div>{block.body && <p className="mb-6 max-w-[62ch] text-lg">{block.body}</p>}<dl className="grid gap-6 sm:grid-cols-3">{block.items.map((f) => <Stat key={f.label} {...f} />)}</dl>{block.sample && <SampleNote />}</div>
        )}
      </section>
    );
  });
}
