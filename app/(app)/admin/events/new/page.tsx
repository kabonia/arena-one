import type { Metadata } from "next";
import { EventForm } from "@/components/admin/event-form";
import { SectionTitle } from "@/components/brand/section-title";
import { activeCoaches, COVER_OPTIONS } from "@/lib/admin/events";
import { requirePage } from "@/lib/auth/guards";
import { fullName } from "@/lib/format";

export const metadata: Metadata = { title: "Новое мероприятие" };

export default async function NewEventPage() {
  await requirePage("/admin/events/new", "ADMIN");
  const coaches = await activeCoaches();
  return <><SectionTitle as="h1" lead="Программу по дням создадим из шаблона, потом её можно править. До публикации мероприятие никто не увидит.">Новое событие</SectionTitle><EventForm id={null} covers={COVER_OPTIONS} coaches={coaches.map((c) => ({ id: c.id, name: fullName(c) }))} /></>;
}
