import type { EventType, ProgramKind } from "@prisma/client";

export type ProgramItem = { dayNumber: number; timeStart: string; timeEnd: string; title: string; description?: string; kind: ProgramKind };

export const PROGRAM_KIND_LABELS: Record<ProgramKind, string> = {
  CARDIO: "Зарядка / кросс", UCHIKOMI: "Учи-коми", NAGEKOMI: "Наге-коми", TACHIWAZA: "Тачи-ваза", NEWAZA: "Нэ-ваза", STRENGTH: "ОФП",
  STRETCHING: "Растяжка", THEORY: "Теория", RECOVERY: "Восстановление", BANYA: "Баня", MEAL: "Питание", TOURNAMENT: "Турнир", OTHER: "Другое",
};

type Slot = Omit<ProgramItem, "dayNumber">;
const slot = (timeStart: string, timeEnd: string, title: string, kind: ProgramKind, description?: string): Slot => ({ timeStart, timeEnd, title, kind, description });

const MEALS = [
  slot("08:30", "09:15", "Завтрак", "MEAL"), slot("13:00", "14:00", "Обед", "MEAL"), slot("19:00", "19:45", "Ужин", "MEAL"),
];
const TACHI = [
  slot("07:30", "08:15", "Зарядка и кросс", "CARDIO", "Лёгкий темп, 3–4 км"),
  slot("10:00", "10:40", "Учи-коми", "UCHIKOMI", "Входы на скорость и на сопротивление"),
  slot("10:40", "11:20", "Наге-коми", "NAGEKOMI", "Броски на маты"),
  slot("11:20", "12:30", "Тачи-ваза", "TACHIWAZA", "Связки и рандори в стойке"),
  slot("16:30", "17:30", "ОФП", "STRENGTH", "Хват, тяга, корпус"),
  slot("17:30", "18:15", "Растяжка", "STRETCHING"),
];
const NE = [
  slot("07:30", "08:15", "Зарядка и кросс", "CARDIO", "Интервалы в горку"),
  slot("10:00", "10:40", "Учи-коми", "UCHIKOMI", "Комбинации в движении"),
  slot("10:40", "12:30", "Нэ-ваза", "NEWAZA", "Перевороты, удержания, рандори в партере"),
  slot("16:30", "17:15", "Теория", "THEORY", "Разбор схваток и правил"),
  slot("17:15", "18:15", "Растяжка", "STRETCHING"),
];
const EASY = [
  slot("08:00", "08:30", "Лёгкая зарядка", "CARDIO"), slot("10:30", "12:00", "Восстановление", "RECOVERY", "Прогулка, бассейн, мобилизация суставов"),
  slot("16:00", "18:00", "Баня", "BANYA", "По самочувствию, под присмотром тренера"),
];
const FINAL = [
  slot("08:00", "09:00", "Взвешивание", "OTHER"), slot("10:00", "13:00", "Финальный турнир", "TOURNAMENT", "Схватки по категориям"),
  slot("15:00", "16:30", "Итоги и награждение", "TOURNAMENT"),
];

/** Шаблон программы: каждый четвёртый день разгрузочный, последний день сбора турнирный. */
export function generateProgram(type: EventType, days: number): ProgramItem[] {
  const out: ProgramItem[] = [];
  for (let day = 1; day <= days; day++) {
    const last = day === days && (type === "CAMP" || type === "TOURNAMENT");
    const base = last ? FINAL : type === "CAMP" && day % 4 === 0 ? EASY : day % 2 ? TACHI : NE;
    const items = type === "CAMP" ? [...base, ...MEALS] : base;
    out.push(...items.map((i) => ({ ...i, dayNumber: day })));
  }
  return out.sort((a, b) => a.dayNumber - b.dayNumber || a.timeStart.localeCompare(b.timeStart));
}
