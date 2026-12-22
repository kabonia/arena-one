import { Accent } from "@/components/brand/section-title";
import { PageHero } from "@/components/layout/page-hero";

export function CalendarHero() {
  return <PageHero title={<>Кален<Accent>дарь</Accent></>} lead="Выбери даты и подай заявку. Ответ придёт на почту." />;
}
