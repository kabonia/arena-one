import { FullScreen } from "@/components/layout/full-screen";
import { Button } from "@/components/ui/button";

export default function OfflinePage() {
  return <FullScreen title="Нет сети" text="Проверь связь и открой страницу заново. Черновик заявки сохранён на этом телефоне."><form action="/" className="w-full sm:w-auto"><Button type="submit" size="full">Проверить связь</Button></form></FullScreen>;
}
