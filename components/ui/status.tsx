import { CircleAlert, CircleCheck, Clock, Info } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export type Tone = "ok" | "warn" | "error" | "info";
const TONES = {
  ok: { icon: CircleCheck, box: "bg-ok-wash text-ok" },
  warn: { icon: Clock, box: "bg-warn-wash text-warn" },
  error: { icon: CircleAlert, box: "bg-error-wash text-error" },
  info: { icon: Info, box: "bg-surface text-fg" },
} as const;

/** Статус никогда не держится на одном цвете: всегда иконка и текст. */
export function Status({ tone, children, className }: { tone: Tone; children: ReactNode; className?: string }) {
  const { icon: Icon, box } = TONES[tone];
  return <span className={cn("inline-flex items-center gap-1.5 px-2.5 py-1 text-[0.9375rem] font-semibold leading-tight", box, className)}><Icon className="size-4 shrink-0" aria-hidden />{children}</span>;
}

export function Notice({ tone, title, children, className }: { tone: Tone; title?: string; children?: ReactNode; className?: string }) {
  const { icon: Icon, box } = TONES[tone];
  return (
    <div className={cn("flex gap-3 p-4", box, className)}>
      <Icon className="mt-0.5 size-5 shrink-0" aria-hidden />
      <div className="min-w-0 leading-snug">{title && <p className="font-bold">{title}</p>}{children && <div className={title ? "mt-1" : ""}>{children}</div>}</div>
    </div>
  );
}
