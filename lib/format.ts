const TZ = "Europe/Moscow";
const money = new Intl.NumberFormat("ru-RU", { style: "currency", currency: "RUB", maximumFractionDigits: 0 });
const decimal = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 1 });
const date = new Intl.DateTimeFormat("ru-RU", { timeZone: TZ, day: "2-digit", month: "2-digit", year: "numeric" });
const dayMonth = new Intl.DateTimeFormat("ru-RU", { timeZone: TZ, day: "2-digit", month: "2-digit" });
const dateTime = new Intl.DateTimeFormat("ru-RU", { timeZone: TZ, day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
const weekday = new Intl.DateTimeFormat("ru-RU", { timeZone: TZ, weekday: "long" });
const plurals = new Intl.PluralRules("ru-RU");

export const formatMoney = (rub: number) => money.format(rub);
export const formatNumber = (n: number) => decimal.format(n);
export const formatDate = (d: Date) => date.format(d);
export const formatDayMonth = (d: Date) => dayMonth.format(d);
export const formatDateTime = (d: Date) => dateTime.format(d);
export const formatWeekday = (d: Date) => weekday.format(d);
export const formatPercent = (share: number) => `${decimal.format(share * 100)}\u00a0%`;

export const formatDateRange = (from: Date, to: Date) =>
  from.getTime() === to.getTime() ? formatDate(from) : `${formatDate(from)} – ${formatDate(to)}`;

/** plural(5, ["сбор", "сбора", "сборов"]) → «сборов» */
export function plural(n: number, forms: [string, string, string]): string {
  const rule = plurals.select(Math.abs(n));
  return rule === "one" ? forms[0] : rule === "few" ? forms[1] : forms[2];
}
export const count = (n: number, forms: [string, string, string]) => `${decimal.format(n)} ${plural(n, forms)}`;

export const fullName = (u: { firstName: string; lastName: string }) => `${u.lastName} ${u.firstName}`;
/** Для лидерборда: имя и первая буква фамилии, чтобы не светить полные данные детей. */
export const shortName = (u: { firstName: string; lastName: string }) => `${u.firstName} ${u.lastName.slice(0, 1)}.`;

/** +79000000300 → +7 900 000-03-00. Незнакомый формат показываем как есть. */
export const formatPhone = (phone: string) => phone.replace(/^\+7(\d{3})(\d{3})(\d{2})(\d{2})$/, "+7\u00a0$1\u00a0$2-$3-$4");

export const maskEmail = (email: string) => email.replace(/^(.).*(@.*)$/, "$1***$2");
export const maskPhone = (phone: string) => (phone.length > 4 ? `***${phone.slice(-2)}` : "***");
