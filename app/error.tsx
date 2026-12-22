"use client";

import { FullScreen } from "@/components/layout/full-screen";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return <FullScreen code="500" title="Сбой на нашей стороне" text="Данные на месте. Попробуй ещё раз, а если не поможет, зайди позже."><Button onClick={reset}>Попробовать ещё раз</Button></FullScreen>;
}
