import type { XpReason } from "@prisma/client";

/** Все числа геймификации живут здесь. */
export const XP: Record<Exclude<XpReason, "ACHIEVEMENT" | "REVERSAL">, number> = {
  ATTENDANCE: 20, WEIGH_IN: 10, METRICS_FILLED: 15, PERSONAL_RECORD: 40, CAMP_COMPLETED: 200, TOURNAMENT_WIN: 300,
};
export const XP_LABELS: Record<XpReason, string> = {
  ATTENDANCE: "Тренировка", WEIGH_IN: "Взвешивание", METRICS_FILLED: "Метрики за день", PERSONAL_RECORD: "Личный рекорд",
  CAMP_COMPLETED: "Сбор завершён", TOURNAMENT_WIN: "Победа в турнире", ACHIEVEMENT: "Ачивка", REVERSAL: "Исправление",
};
/** Сколько разных показателей за день считается «метрики заполнены». */
export const METRICS_PER_DAY = 3;
export const LEVEL_CURVE = { linear: 40, quadratic: 10 };
export const MAX_LEVEL = 30;
