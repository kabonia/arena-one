import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type Props = { number?: string; children: ReactNode; lead?: ReactNode; as?: "h1" | "h2" | "h3"; className?: string; action?: ReactNode };

export function SectionTitle({ number, children, lead, as: Tag = "h2", className, action }: Props) {
  return (
    <div className={cn("mb-6 flex items-end justify-between gap-6", className)}>
      <div>
        <Tag className={cn("display", Tag === "h1" ? "text-5xl md:text-7xl" : "text-4xl md:text-5xl")}>
          {number && <span className="mr-3 text-accent" aria-hidden>{number}</span>}
          {children}
        </Tag>
        {lead && <p className="mt-3 max-w-[60ch] text-muted">{lead}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

/** Одно синее слово на заголовок. */
export const Accent = ({ children }: { children: ReactNode }) => <span className="text-accent">{children}</span>;
