import type { ReactNode } from "react";
import { Mark } from "@/components/brand/mark";

export function FullScreen({ code, title, text, children }: { code?: string; title: string; text: ReactNode; children?: ReactNode }) {
  return (
    <main id="main" className="on-dark diagonal min-h-svh bg-navy">
      <div className="shell over-diagonal flex min-h-svh flex-col justify-between gap-8 py-10">
        <Mark className="h-10 self-start" title="Arena One" />
        <div>{code && <p className="display text-3xl text-accent">{code}</p>}<h1 className="display mt-2 text-7xl md:text-9xl">{title}</h1><p className="mt-5 max-w-[42ch] pr-14 text-lg text-muted">{text}</p></div>
        <div className="flex flex-col gap-3 sm:flex-row">{children}</div>
      </div>
    </main>
  );
}
