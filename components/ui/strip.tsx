"use client";

import { useEffect, useRef, type HTMLAttributes, type RefObject } from "react";
import { cn } from "@/lib/cn";

/** Горизонтальная лента. При открытии подводит к выбранному пункту: на пятый день сбора «День 5» иначе остаётся за краем экрана. */
export function Strip({ as = "div", className, ...props }: HTMLAttributes<HTMLElement> & { as?: "div" | "nav" | "ol" }) {
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = box.current?.querySelector<HTMLElement>("[aria-current], [aria-pressed=true], label:has(:checked)");
    if (box.current && el) box.current.scrollLeft = el.offsetLeft - (box.current.clientWidth - el.offsetWidth) / 2;
  }, []);
  const Tag = as as "div";
  return <Tag ref={box as RefObject<HTMLDivElement | null>} className={cn("no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 py-1", className)} {...props} />;
}
