import type { ReactNode } from "react";

export function PageHero({ title, lead, children }: { title: ReactNode; lead?: ReactNode; children?: ReactNode }) {
  return (
    <div className="on-dark diagonal bg-navy">
      <div className="shell over-diagonal py-12 md:py-20">
        <h1 className="display max-w-[16ch] text-6xl md:text-8xl">{title}</h1>
        {lead && <p className="mt-5 max-w-[52ch] pr-10 text-lg text-muted">{lead}</p>}
        {children}
      </div>
    </div>
  );
}
