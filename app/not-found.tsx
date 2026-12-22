import Link from "next/link";
import { Button } from "@/components/ui/button";
import { FullScreen } from "@/components/layout/full-screen";

export default function NotFound() {
  return <FullScreen code="404" title="Мимо татами" text="Такой страницы нет. Возможно, мероприятие сняли с публикации."><Button asChild><Link href="/events">Открыть календарь</Link></Button></FullScreen>;
}
