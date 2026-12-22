import { describe, expect, it } from "vitest";
import { normalize, normalizedHash, splitName, titleCase, toE164, toIsoDate, toNumber, transliterate } from "@/lib/agent/normalize";
import { dateOnly } from "@/lib/dates";

const START = dateOnly("2027-06-25");
const RAW = {
  submitterRole: "PARENT", submitterName: "  анна   борцова ", submitterPhone: "8 (912) 345-67-89", submitterEmail: " Anna@Example.TEST ",
  lastName: "иВАНОВ-петров", firstName: "ПЁТР", middleName: "сергеевич", birthDate: "05.03.2012", gender: "м", city: "нижний  новгород", athleteEmail: "Petr@Example.test",
  weightKg: "54,5 кг", weightCategory: "-55 кг", rank: "2 юношеский", experienceYears: "6 лет", club: " СШОР  №1 ", emergencyContactName: "борцов сергей", emergencyContactPhone: "+7 900 000 00 01",
  comment: "  Приедем вечером  ", consentParent: true, consentData: true,
};

describe("телефон", () => {
  it.each([
    ["8 (912) 345-67-89", "+79123456789"], ["+7 912 345 67 89", "+79123456789"], ["79123456789", "+79123456789"], ["9123456789", "+79123456789"],
    ["+375 29 123-45-67", "+375291234567"], ["+995 555 12 34 56", "+995555123456"], ["+81 90 1234 5678", "+819012345678"],
  ])("%s → %s", (raw, expected) => expect(toE164(raw)).toBe(expected));
  it.each(["", "12345", "нет телефона", "4951234567", null, undefined, {}])("не угадывает: %j", (raw) => expect(toE164(raw)).toBeNull());
});

describe("дата", () => {
  it.each([["2012-03-05", "2012-03-05"], ["5.3.2012", "2012-03-05"], ["05/03/2012", "2012-03-05"], ["05-03-2012", "2012-03-05"], ["2012-3-5T00:00:00Z", "2012-03-05"]])("%s → %s", (raw, expected) => expect(toIsoDate(raw)).toBe(expected));
  it.each(["31.02.2012", "2012-13-01", "05.03.12", "вчера", ""])("несуществующая или непонятная: %s", (raw) => expect(toIsoDate(raw)).toBeNull());
});

describe("имена", () => {
  it("правит регистр, включая дефис", () => expect(titleCase("иВАНОВ-петров  аННА")).toBe("Иванов-Петров Анна"));
  it("делит ФИО на части", () => expect(splitName("борцов артём сергеевич")).toEqual({ lastName: "Борцов", firstName: "Артём", middleName: "Сергеевич" }));
  it("без отчества", () => expect(splitName("Борцов Артём").middleName).toBeNull());
  it("транслитерирует как в загранпаспорте", () => expect(transliterate("Щербаков Юрий Объедков")).toBe("SHCHERBAKOV IURII OBIEEDKOV"));
});

describe("числа", () => {
  it.each([["54,5 кг", 54.5], [60, 60], ["6 лет", 6], ["1 год", 1]])("%s → %s", (raw, expected) => expect(toNumber(raw)).toBe(expected));
  it.each(["", "около 60", null])("не угадывает: %j", (raw) => expect(toNumber(raw)).toBeNull());
});

describe("анкета", () => {
  it("приводит все поля к одному виду", () => {
    expect(normalize(RAW, START)).toMatchObject({
      submitterRole: "PARENT", submitter: { firstName: "Анна", lastName: "Борцова", phone: "+79123456789", email: "anna@example.test" },
      lastName: "Иванов-Петров", firstName: "Пётр", middleName: "Сергеевич", latinName: "IVANOV-PETROV PETR", birthDate: "2012-03-05", gender: "MALE", age: 15, ageGroup: "U18",
      city: "Нижний Новгород", athleteEmail: "petr@example.test", weightKg: 54.5, weightCategory: "-55", rank: "YOUTH_II", rankUnsure: false, experienceYears: 6, club: "СШОР №1",
      emergencyContactName: "Борцов Сергей", emergencyContactPhone: "+79000000001", comment: "Приедем вечером", consentParent: true, consentData: true,
    });
  });
  it("не выдумывает: пустое остаётся null", () => {
    const n = normalize({}, START);
    expect(n).toMatchObject({ birthDate: null, gender: null, ageGroup: null, age: null, city: null, athleteEmail: null, weightKg: null, weightCategory: null, rank: null, experienceYears: null, club: null, emergencyContactPhone: null, comment: null, consentParent: false, consentData: false });
    expect(n.submitter).toEqual({ firstName: "", lastName: "", phone: null, email: null });
  });
  it("разбирает ФИО одной строкой", () => expect(normalize({ fullName: "борцов артём" }, START)).toMatchObject({ lastName: "Борцов", firstName: "Артём" }));
  it("согласие только по явному true", () => expect(normalize({ consentParent: "true", consentData: 1 }, START)).toMatchObject({ consentParent: false, consentData: false }));
  it("«не уверен» это не разряд", () => expect(normalize({ rank: "UNSURE" }, START)).toMatchObject({ rank: null, rankUnsure: true }));
  it("обрезает длинный комментарий", () => expect(normalize({ comment: "а".repeat(5000) }, START).comment).toHaveLength(1000));
});

describe("возраст на дату старта", () => {
  it.each([["2014-06-25", 13, "U15"], ["2014-06-26", 12, null], ["2012-06-26", 14, "U15"], ["2012-06-25", 15, "U18"], ["2009-06-26", 17, "U18"], ["2009-06-25", 18, "U21"], ["2008-06-25", 19, null]])("родился %s: %i лет, %s", (birthDate, age, ageGroup) => {
    expect(normalize({ birthDate }, START)).toMatchObject({ age, ageGroup });
  });
});

describe("хеш заявки", () => {
  const hash = (over: object, event = "event-1") => normalizedHash(event, normalize({ ...RAW, ...over }, START));
  it("одинаковый, как бы ни были записаны данные", () => {
    expect(hash({ submitterPhone: "+79123456789", lastName: "Иванов-Петров", birthDate: "2012-03-05", weightKg: 54.5 })).toBe(hash({}));
  });
  it("имя заявителя на него не влияет", () => expect(hash({ submitterName: "Аня" })).toBe(hash({})));
  it.each([[{ birthDate: "2012-03-06" }], [{ firstName: "Павел" }], [{ submitterPhone: "+79123456780" }], [{ comment: "Другое" }]])("меняется вместе с данными: %j", (over) => expect(hash(over)).not.toBe(hash({})));
  it("своё значение на каждое мероприятие", () => expect(hash({}, "event-2")).not.toBe(hash({})));
});
