import type { ReactNode } from "react";
import { Mark } from "@/components/brand/mark";
import { Wordmark } from "@/components/brand/wordmark";

/** Рамка из фирменной системы: navy-плашки, знак в углу, синяя диагональ поверх медиа. */
export function Frame({ children, line, note }: { children: ReactNode; line?: string; note?: string }) {
  return (
    <figure className="on-dark cut bg-navy">
      <div className="flex items-center justify-between px-5 py-3">
        <Wordmark className="h-2.5" />
        <Mark className="h-6" />
      </div>
      <div className="diagonal">{children}</div>
      {(line || note) && (
        <figcaption className="caps flex justify-between gap-4 py-4 pl-5 pr-8">
          <span className="border-t-2 border-blue pt-2">{line}</span>
          <span className="pt-2.5 text-muted">{note}</span>
        </figcaption>
      )}
    </figure>
  );
}
