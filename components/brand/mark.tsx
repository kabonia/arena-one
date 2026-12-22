import { cn } from "@/lib/cn";

/** Знак Concept 05: пропорции сняты с assets/brand/lockup-concept-05.jpg. */
export function Mark({ className, title }: { className?: string; title?: string }) {
  return (
    <svg viewBox="254 264 754 490" className={cn("h-7 w-auto", className)} role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <path fill="currentColor" d="M254 753 1008 264 610 639Q440 704 254 753ZM806 503 708 753H651L711 618 687 622Q738 560 806 503Z" />
      <path fill="var(--brand-blue)" d="M926 373 839 468 723 753Q812 614 926 373Z" />
    </svg>
  );
}
