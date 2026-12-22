import type { Rarity, XpReason } from "@prisma/client";
import { XP_LABELS } from "@/lib/gamification/config";
import type { RuleType, UnlockRule } from "@/lib/gamification/rules";

export type AchievementSeed = { code: string; title: string; description: string; icon: string; rarity: Rarity; xpReward: number; unlockRule: UnlockRule };
const REWARD: Record<Rarity, number> = { BASE: 20, RARE: 40, EPIC: 80, LEGENDARY: 150 };

const auto = (code: string, title: string, description: string, icon: string, rarity: Rarity, type: RuleType, value: number): AchievementSeed =>
  ({ code, title, description, icon, rarity, xpReward: REWARD[rarity], unlockRule: [{ type, value }] });
const manual = (code: string, title: string, description: string, icon: string, rarity: Rarity): AchievementSeed =>
  ({ code, title, description, icon, rarity, xpReward: REWARD[rarity], unlockRule: [] });

/** Пороги у автоматических, пустое правило у тех, что выдаёт тренер. */
export const ACHIEVEMENTS: AchievementSeed[] = [
  auto("first-weigh", "На весах", "Первое взвешивание пройдено", "scale", "BASE", "WEIGHINS", 1),
  auto("weigh-10", "Держу вес", "10 взвешиваний", "scale", "RARE", "WEIGHINS", 10),
  auto("streak-3", "Разгон", "3 дня активности подряд", "flame", "BASE", "STREAK", 3),
  auto("streak-7", "Неделя без пропусков", "7 дней активности подряд", "flame", "RARE", "STREAK", 7),
  auto("streak-14", "Железный режим", "14 дней активности подряд", "flame", "EPIC", "STREAK", 14),
  auto("streak-30", "Месяц воли", "30 дней активности подряд", "flame", "LEGENDARY", "STREAK", 30),
  auto("metrics-1", "Есть точка отсчёта", "Метрики заполнены за первый день", "chart", "BASE", "METRICS", 1),
  auto("metrics-10", "Человек-график", "Метрики заполнены за 10 дней", "chart", "RARE", "METRICS", 10),
  auto("metrics-25", "Аналитик татами", "Метрики заполнены за 25 дней", "chart", "EPIC", "METRICS", 25),
  auto("record-1", "Новый максимум", "Первый личный рекорд", "trend", "BASE", "RECORDS", 1),
  auto("record-5", "Выше себя", "5 личных рекордов", "trend", "RARE", "RECORDS", 5),
  auto("record-15", "Рекордсмен", "15 личных рекордов", "trend", "EPIC", "RECORDS", 15),
  auto("randori-10", "В работе", "10 раундов рандори", "swords", "BASE", "RANDORI", 10),
  auto("randori-50", "Полсотни раундов", "50 раундов рандори", "swords", "RARE", "RANDORI", 50),
  auto("randori-150", "Машина рандори", "150 раундов рандори", "swords", "EPIC", "RANDORI", 150),
  auto("ippon-1", "Иппон!", "Первая чистая победа", "zap", "BASE", "IPPON", 1),
  auto("ippon-5", "Пять чистых", "5 побед иппоном", "zap", "RARE", "IPPON", 5),
  auto("ippon-20", "Мастер броска", "20 побед иппоном", "zap", "LEGENDARY", "IPPON", 20),
  auto("camp-1", "Первый сбор", "Сбор пройден до конца", "tent", "RARE", "CAMPS", 1),
  auto("camp-3", "Свой на сборах", "3 завершённых сбора", "tent", "EPIC", "CAMPS", 3),
  auto("win-1", "Чемпион сбора", "Победа в финальном турнире", "trophy", "EPIC", "TOURNAMENT_WIN", 1),
  auto("win-3", "Трижды первый", "3 победы в финальных турнирах", "trophy", "LEGENDARY", "TOURNAMENT_WIN", 3),
  auto("level-5", "Пятый уровень", "Достигнут 5 уровень", "shield", "BASE", "LEVEL", 5),
  auto("level-15", "Пятнадцатый уровень", "Достигнут 15 уровень", "shield", "EPIC", "LEVEL", 15),
  manual("fair-play", "Честная схватка", "Уважение к сопернику на деле", "handshake", "RARE"),
  manual("captain", "Капитан", "Помогает группе и держит дисциплину", "star", "RARE"),
  manual("technique", "Чистая техника", "Приём выполнен как в учебнике", "target", "RARE"),
  manual("newaza", "Хозяин партера", "Сильная работа в нэ-ваза", "anchor", "RARE"),
  manual("comeback", "Возвращение", "Не сдался и вытащил схватку", "refresh", "EPIC"),
  manual("mentor", "Наставник", "Научил приёму младшего", "users", "RARE"),
];

const TITLES = new Map(ACHIEVEMENTS.map((a) => [a.code, a.title]));
/** Подпись начисления: у ачивки видно, за какую именно. */
export function xpLabel({ reason, refId }: { reason: XpReason; refId: string }): string {
  const title = reason === "ACHIEVEMENT" && TITLES.get(refId);
  return title ? `Ачивка «${title}»` : XP_LABELS[reason];
}
