import { CalendarHero } from "@/components/events/calendar-hero";

export default function Loading() {
  return (
    <>
      <CalendarHero />
      <div role="status" className="shell grid gap-5 py-8 md:grid-cols-2 lg:grid-cols-3">
        <span className="sr-only">Загружаем календарь</span>
        {["a", "b", "c"].map((k) => <div key={k} className="skeleton h-96" />)}
      </div>
    </>
  );
}
