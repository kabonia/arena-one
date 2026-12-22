"use client";

import { FullScreen } from "@/components/layout/full-screen";
import { Button } from "@/components/ui/button";
import "@/app/globals.css";

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return <html lang="ru"><body><FullScreen code="500" title="Сбой на нашей стороне" text="Обнови страницу или зайди чуть позже."><Button onClick={reset}>Обновить</Button></FullScreen></body></html>;
}
