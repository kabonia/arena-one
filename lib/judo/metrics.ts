import type { MetricType } from "@prisma/client";

type Spec = { label: string; unit: string; min: number; max: number; step: number; better: "up" | "down" | "none"; hint: string };

export const METRICS: Record<MetricType, Spec> = {
  WEIGHT: { label: "Вес", unit: "кг", min: 20, max: 200, step: 0.1, better: "none", hint: "Взвешивание тренером фиксирует категорию" },
  RESTING_PULSE: { label: "Пульс покоя", unit: "уд/мин", min: 30, max: 140, step: 1, better: "down", hint: "Утром, до зарядки" },
  UCHIKOMI: { label: "Учи-коми", unit: "повт.", min: 0, max: 2000, step: 10, better: "up", hint: "Объём за тренировку" },
  RANDORI_ROUNDS: { label: "Рандори", unit: "раунд.", min: 0, max: 30, step: 1, better: "none", hint: "Раунды за день" },
  NEWAZA_HOLD: { label: "Удержание в нэ-ваза", unit: "с", min: 0, max: 60, step: 1, better: "up", hint: "Лучшее удержание" },
  GRIP: { label: "Тест на хват", unit: "кг", min: 5, max: 100, step: 0.5, better: "up", hint: "Динамометр, лучшая рука" },
  READINESS: { label: "Готовность", unit: "из 10", min: 1, max: 10, step: 1, better: "none", hint: "Самооценка перед тренировкой" },
  IPPON: { label: "Иппон", unit: "шт.", min: 0, max: 20, step: 1, better: "none", hint: "Чистые победы за день" },
  WAZAARI: { label: "Ваза-ари", unit: "шт.", min: 0, max: 20, step: 1, better: "none", hint: "Оценки за день" },
  SHIDO: { label: "Шидо", unit: "шт.", min: 0, max: 20, step: 1, better: "none", hint: "Предупреждения за день" },
};
export const METRIC_TYPES = Object.keys(METRICS) as MetricType[];
/** Показатели, по которым считается личный рекорд. */
export const RECORD_METRICS = METRIC_TYPES.filter((t) => METRICS[t].better !== "none");

export const isBetter = (type: MetricType, next: number, best: number) =>
  METRICS[type].better === "up" ? next > best : METRICS[type].better === "down" ? next < best : false;
