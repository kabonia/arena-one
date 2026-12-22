import { cn } from "@/lib/cn";

const LAMBDA = "M0 48 20 0h8l20 48h-9L24 11 9 48Z";
const XI = "M2 0h34v8H2zM2 20h34v8H2zM2 40h34v8H2z";
const N = "M0 48V0h7l26 33V0h8v48h-7L8 15v33Z";
const R = "M0 48V0h20c12 0 18 6 18 16 0 8-4 13-11 15l12 17h-10L18 32H8v16ZM8 8v17h12c7 0 10-3 10-9 0-5-3-8-10-8Z";
const O = "M25 0c15 0 26 10 26 24S40 48 25 48 0 38 0 24 10 0 25 0Zm0 8C15 8 8 15 8 24s7 16 17 16 18-7 18-16S35 8 25 8Z";
const LETTERS: [string, number][] = [[LAMBDA, 0], [R, 98], [XI, 186], [N, 276], [LAMBDA, 366], [O, 496], [N, 593], [XI, 684]];

/** Разрядка капса с заменой A на Λ и E на Ξ. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 722 48" className={cn("h-3 w-auto", className)} role="img" aria-label="Arena One">
      {LETTERS.map(([d, x]) => <path key={x} d={d} transform={`translate(${x})`} fill="currentColor" fillRule="evenodd" />)}
    </svg>
  );
}
