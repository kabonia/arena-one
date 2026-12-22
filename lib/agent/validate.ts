import { AGE_GROUPS, AGE_RANGE_TEXT } from "@/lib/judo/age-groups";
import { fitsCategory, suggestCategory, WEIGHT_TOLERANCE_KG } from "@/lib/judo/weight";
import type { Normalized, RuleContext, RuleIssue, RuleReport } from "@/lib/agent/types";

const REQUIRED: [(n: Normalized) => unknown, string][] = [
  [(n) => n.lastName, "фамилия"], [(n) => n.firstName, "имя"], [(n) => n.birthDate, "дата рождения"], [(n) => n.gender, "пол"], [(n) => n.athleteEmail, "email спортсмена"],
  [(n) => n.weightKg, "вес"], [(n) => n.weightCategory, "весовая категория"], [(n) => n.city, "город"], [(n) => n.club, "клуб"], [(n) => n.submitter.phone, "телефон заявителя"], [(n) => n.submitter.email, "email заявителя"],
  [(n) => n.emergencyContactName, "экстренный контакт"], [(n) => n.emergencyContactPhone, "телефон экстренного контакта"],
];

/** Правила. Их решение модель изменить не может. */
export function validate(n: Normalized, ctx: RuleContext): RuleReport {
  const issues: RuleIssue[] = [];
  const add = (level: RuleIssue["level"], code: string, message: string) => issues.push({ level, code, message });
  const { event } = ctx;

  const missing = REQUIRED.filter(([get]) => { const v = get(n); return v === null || v === ""; }).map(([, label]) => label);
  if (missing.length) add("review", "missing", `Не заполнено или не распознано: ${missing.join(", ")}`);
  if (!n.consentParent) add("reject", "consent-parent", "Нет согласия на участие");
  if (!n.consentData) add("reject", "consent-data", "Нет согласия на обработку данных");

  if (!event.published) add("reject", "closed", "Мероприятие снято с публикации");
  if (event.startDate <= ctx.today) add("reject", "started", "Приём заявок закрыт: мероприятие уже началось");

  if (n.age !== null && !n.ageGroup) add("reject", "age", `Возраст ${n.age} на дату старта: принимаем ${AGE_RANGE_TEXT}`);
  else if (n.ageGroup && event.ageGroup && n.ageGroup !== event.ageGroup) add("reject", "age-group", `Мероприятие для группы ${AGE_GROUPS[event.ageGroup].label}, а спортсмен в группе ${n.ageGroup}`);
  if (n.gender && event.gender !== "ANY" && n.gender !== event.gender) add("reject", "gender", event.gender === "MALE" ? "Мероприятие только для юношей" : "Мероприятие только для девушек");

  if (n.weightKg !== null && n.weightCategory && ctx.categories.length) {
    const category = ctx.categories.find((c) => c.label === n.weightCategory);
    const nearest = suggestCategory(n.weightKg, ctx.categories);
    if (!category) add("review", "category-unknown", `Категории ${n.weightCategory} нет в группе ${n.ageGroup}, ближайшая ${nearest?.label}`);
    else if (!fitsCategory(n.weightKg, category)) add("review", "category", `Вес ${n.weightKg} кг не подходит к категории ${n.weightCategory}: разница больше ${WEIGHT_TOLERANCE_KG} кг, ближайшая ${nearest?.label}`);
  }
  if (!n.rank && !n.rankUnsure) add("review", "rank", "Разряд не распознан");
  if (n.experienceYears !== null && n.age !== null && n.experienceYears > n.age - 3) add("review", "experience", `Стаж ${n.experienceYears} лет не сходится с возрастом ${n.age}`);

  if (ctx.duplicate === "booking") add("reject", "duplicate", "Спортсмен уже записан на это мероприятие");
  if (ctx.duplicate === "active-application") add("review", "duplicate", "Уже есть другая заявка с тем же телефоном или email на это мероприятие");
  if (ctx.foreignAccount) add("review", "account", "Email спортсмена уже есть в системе, а заявку подал человек без доступа к этому кабинету");
  if (ctx.dateConflict) add("review", "dates", `Даты пересекаются с «${ctx.dateConflict}», куда спортсмен уже записан`);
  return { issues, full: ctx.taken >= event.capacity };
}
