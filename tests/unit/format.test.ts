import { describe, expect, it } from "vitest";
import { ageOn, dateOnly, daysBetween, isoDay, rangesOverlap, today } from "@/lib/dates";
import { count, formatDate, formatDateRange, formatDateTime, formatDayMonth, formatMoney, formatNumber, formatPercent, formatPhone, formatWeekday, fullName, maskEmail, maskPhone, plural, shortName } from "@/lib/format";

const NB = "\u00a0";
const day = dateOnly("2027-06-05");

describe("для людей", () => {
  it("деньги", () => expect(formatMoney(12_500)).toBe(`12${NB}500${NB}₽`));
  it("числа и проценты", () => { expect(formatNumber(1234.56)).toBe(`1${NB}234,6`); expect(formatPercent(0.875)).toBe(`87,5${NB}%`); });
  it("даты дд.мм.гггг, день недели словом", () => { expect(formatDate(day)).toBe("05.06.2027"); expect(formatDayMonth(day)).toBe("05.06"); expect(formatWeekday(day)).toBe("суббота"); });
  it("время московское", () => expect(formatDateTime(new Date("2027-06-05T21:30:00Z"))).toBe("06.06.2027, 00:30"));
  it("период из одного дня пишется одной датой", () => { expect(formatDateRange(day, day)).toBe("05.06.2027"); expect(formatDateRange(day, dateOnly("2027-06-14"))).toBe("05.06.2027 – 14.06.2027"); });
  it.each([[1, "1 сбор"], [2, "2 сбора"], [5, "5 сборов"], [11, "11 сборов"], [21, "21 сбор"], [104, "104 сбора"], [0, "0 сборов"]])("%i → %s", (n, text) => expect(count(n, ["сбор", "сбора", "сборов"])).toBe(text));
  it("дробное склоняется как «много»", () => expect(plural(1.5, ["кг", "килограмма", "килограммов"])).toBe("килограммов"));
  it("имена", () => { const u = { firstName: "Артём", lastName: "Борцов" }; expect(fullName(u)).toBe("Борцов Артём"); expect(shortName(u)).toBe("Артём Б."); });
  it("телефон", () => { expect(formatPhone("+79001112233")).toBe(`+7${NB}900${NB}111-22-33`); expect(formatPhone("+375291234567")).toBe("+375291234567"); });
  it("маски", () => { expect(maskEmail("anna@example.test")).toBe("a***@example.test"); expect(maskPhone("+79001112233")).toBe("***33"); expect(maskPhone("12")).toBe("***"); });
});

describe("даты", () => {
  it("сутки меняются в полночь по Москве", () => { expect(isoDay(new Date("2027-06-05T20:59:59Z"))).toBe("2027-06-05"); expect(isoDay(new Date("2027-06-05T21:00:00Z"))).toBe("2027-06-06"); expect(today(new Date("2027-06-05T21:00:00Z"))).toEqual(dateOnly("2027-06-06")); });
  it("полные годы", () => { expect(ageOn(dateOnly("2012-06-06"), day)).toBe(14); expect(ageOn(dateOnly("2012-06-05"), day)).toBe(15); expect(ageOn(dateOnly("2012-02-29"), dateOnly("2027-02-28"))).toBe(14); });
  it("дни между датами", () => expect(daysBetween(day, dateOnly("2027-06-14"))).toBe(9));
  it("пересечение включает общий день", () => { const at = (d: number) => dateOnly(`2027-06-${String(d).padStart(2, "0")}`); expect(rangesOverlap(at(1), at(10), at(10), at(12))).toBe(true); expect(rangesOverlap(at(1), at(9), at(10), at(12))).toBe(false); });
});
