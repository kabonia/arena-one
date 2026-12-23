import "server-only";
import type { Prisma } from "@prisma/client";
import { unstable_cache } from "next/cache";
import { cache } from "react";
import { dateOnly, isoDay } from "@/lib/dates";
import { db } from "@/lib/db";
import { PAGE_SIZE, type EventFilter } from "@/lib/events/schema";

export const EVENTS_TAG = "events";
const visible = { published: true, deletedAt: null } satisfies Prisma.EventWhereInput;
export const TAKEN = ["CONFIRMED", "COMPLETED"] as const;

const cardInclude = {
  ageGroup: { select: { code: true } },
  _count: { select: { bookings: { where: { status: { in: [...TAKEN] } } } } },
} satisfies Prisma.EventInclude;

type CardRow = Prisma.EventGetPayload<{ include: typeof cardInclude }>;
// Кэш Next хранит JSON, поэтому даты едут строками
const toCard = (e: CardRow) => ({
  id: e.id, slug: e.slug, type: e.type, title: e.title, city: e.city, level: e.level, gender: e.gender, coverImage: e.coverImage, price: e.price, lodgingPrice: e.lodgingPrice,
  startDate: e.startDate.toISOString(), endDate: e.endDate.toISOString(), group: e.ageGroup?.code ?? null, capacity: e.capacity, free: Math.max(0, e.capacity - e._count.bookings),
});
export type EventCard = ReturnType<typeof toCard>;

export function eventWhere(f: EventFilter, todayIso: string): Prisma.EventWhereInput {
  const from = dateOnly(f.from ?? todayIso);
  const category = f.weight ? { label: f.weight, ...(f.gender ? { gender: f.gender } : {}) } : undefined;
  return {
    ...visible,
    // Идущие сейчас тоже показываем: важна дата окончания
    endDate: { gte: from },
    ...(f.to ? { startDate: { lte: dateOnly(f.to) } } : {}),
    ...(f.type ? { type: f.type } : {}),
    ...(f.city ? { city: f.city } : {}),
    ...(f.priceMax ? { price: { lte: f.priceMax } } : {}),
    ...(f.gender ? { gender: { in: ["ANY", f.gender] } } : {}),
    AND: [
      ...(f.group ? [{ OR: [{ ageGroupId: null }, { ageGroup: { code: f.group } }] }] : []),
      ...(category ? [{ OR: [{ ageGroupId: null }, { ageGroup: { categories: { some: category } } }] }] : []),
    ],
  };
}

export const listEvents = (filter: EventFilter) =>
  unstable_cache(async (f: EventFilter, day: string) => {
    const where = eventWhere(f, day);
    const [rows, total] = await Promise.all([
      db.event.findMany({ where, include: cardInclude, orderBy: f.sort === "price" ? [{ price: "asc" }, { startDate: "asc" }] : [{ startDate: "asc" }, { id: "asc" }], take: PAGE_SIZE, skip: (f.page - 1) * PAGE_SIZE }),
      db.event.count({ where }),
    ]);
    return { items: rows.map(toCard), total, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
  }, ["events-list"], { revalidate: 60, tags: [EVENTS_TAG] })(filter, isoDay(new Date()));

export const listCities = unstable_cache(
  async () => (await db.event.findMany({ where: visible, distinct: ["city"], select: { city: true }, orderBy: { city: "asc" } })).map((e) => e.city),
  ["event-cities"], { revalidate: 60, tags: [EVENTS_TAG] },
);

export const upcomingEvents = (type?: "CAMP") =>
  unstable_cache(async (day: string) => {
    const rows = await db.event.findMany({ where: { ...visible, ...(type ? { type } : {}), startDate: { gt: dateOnly(day) } }, include: cardInclude, orderBy: { startDate: "asc" }, take: 3 });
    return rows.map(toCard);
  }, ["events-upcoming", type ?? "all"], { revalidate: 60, tags: [EVENTS_TAG] })(isoDay(new Date()));

export const getEventBySlug = unstable_cache(
  async (slug: string) => {
    const e = await db.event.findFirst({
      where: { slug, ...visible },
      include: {
        ...cardInclude,
        program: { orderBy: [{ dayNumber: "asc" }, { timeStart: "asc" }] },
        coaches: { where: { coach: { status: "ACTIVE", deletedAt: null } }, include: { coach: { select: { id: true, firstName: true, lastName: true, coachProfile: true } } } },
      },
    });
    if (!e) return null;
    return {
      ...toCard(e), description: e.description, address: e.address, lat: e.lat, lng: e.lng, included: e.included,
      program: e.program.map(({ id, dayNumber, timeStart, timeEnd, title, description, kind }) => ({ id, dayNumber, timeStart, timeEnd, title, description, kind })),
      coaches: e.coaches.map((c) => ({ id: c.coach.id, name: `${c.coach.firstName} ${c.coach.lastName}`, role: c.role, bio: c.coach.coachProfile?.bio ?? "", disciplines: c.coach.coachProfile?.disciplines ?? [] })),
    };
  },
  ["event-by-slug"], { revalidate: 60, tags: [EVENTS_TAG] },
);
export type EventDetails = NonNullable<Awaited<ReturnType<typeof getEventBySlug>>>;

/** Для формы заявки: без кэша, чтобы не принять заявку на снятое мероприятие. */
/** Шапка и форма заявки читают событие одним запросом. */
export const getEventForApply = cache(async (id: string) => {
  const e = await db.event.findFirst({ where: { id, ...visible }, include: cardInclude });
  return e ? toCard(e) : null;
});

export const publicStats = unstable_cache(
  async () => {
    const [camps, athletes, cities] = await Promise.all([
      db.event.count({ where: { ...visible, type: "CAMP" } }),
      db.user.count({ where: { role: "ATHLETE", deletedAt: null, bookings: { some: { status: { in: [...TAKEN] } } } } }),
      db.user.findMany({ where: { role: "ATHLETE", deletedAt: null, city: { not: null } }, distinct: ["city"], select: { city: true } }),
    ]);
    return { camps, athletes, cities: cities.length };
  },
  ["public-stats"], { revalidate: 60, tags: [EVENTS_TAG] },
);
export const publicCoaches = unstable_cache(
  async () => (await db.coachProfile.findMany({ where: { verified: true, user: { deletedAt: null, status: "ACTIVE" } }, include: { user: true }, orderBy: { user: { lastName: "asc" } } }))
    .map((c) => ({ id: c.userId, name: `${c.user.firstName} ${c.user.lastName}`, bio: c.bio, disciplines: c.disciplines, cities: c.cities })),
  ["public-coaches"], { revalidate: 60, tags: [EVENTS_TAG] },
);
