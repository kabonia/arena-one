import { describe, expect, it } from "vitest";
import { decide } from "@/lib/agent/decide";
import type { Extraction, RuleIssue } from "@/lib/agent/types";
import { extraction, gap, normalized, sure } from "@/tests/support/agent";

const THRESHOLD = 0.8;
const run = (e: Partial<Extraction> = {}, issues: RuleIssue[] = [], full = false, n = normalized()) => decide(n, { issues, full }, extraction(e), THRESHOLD);
const reject: RuleIssue = { level: "reject", code: "age", message: "Возраст 19" };
const review: RuleIssue = { level: "review", code: "category", message: "Вес не подходит" };

describe("решение", () => {
  it("подтверждает, когда правила пройдены и модель уверена", () => expect(run()).toEqual({ decision: "AUTO_CONFIRM", confidence: 0.95, reasons: ["Все проверки пройдены", "Уверенность 0,95, порог 0,80"] }));
  it("мест нет: лист ожидания", () => expect(run({}, [], true)).toMatchObject({ decision: "AUTO_WAITLIST", reasons: ["Свободных мест нет"] }));

  it("правило сильнее уверенной модели", () => expect(run({}, [reject])).toEqual({ decision: "AUTO_REJECT", confidence: 1, reasons: ["Возраст 19"] }));
  it("в отказе только причины отказа", () => expect(run({}, [review, reject]).reasons).toEqual(["Возраст 19"]));
  it("замечание правила отправляет к человеку даже при уверенности 1", () => expect(run({ rank: sure("II", 1) }, [review])).toMatchObject({ decision: "NEEDS_REVIEW", reasons: ["Вес не подходит"] }));

  it.each([[0.8, "AUTO_CONFIRM"], [0.79, "NEEDS_REVIEW"], [0, "NEEDS_REVIEW"]])("порог 0,8 при уверенности %d: %s", (confidence, decision) => expect(run({ club: sure("СШОР", confidence) }).decision).toBe(decision));
  it("уверенность заявки равна самой низкой из полей", () => expect(run({ rank: sure("II", 0.9), city: sure("Сочи", 0.85) }).confidence).toBe(0.85));
  it("называет поле с низкой уверенностью", () => expect(run({ rank: sure("II", 0.4) }).reasons).toEqual(["Низкая уверенность (0,40): разряд"]));

  it("расхождение формы и текста решает человек", () => expect(run({ weightKg: sure(71) })).toMatchObject({ decision: "NEEDS_REVIEW", reasons: ["Расхождение: вес в форме и в тексте отличается"] }));
  it("регистр и кавычки расхождением не считает", () => expect(run({ club: sure("«сшор»") }).decision).toBe("AUTO_CONFIRM"));
  it("пропуск в тексте не мешает: значение есть в форме", () => expect(run({ club: gap, city: gap }).decision).toBe("AUTO_CONFIRM"));
  it("вопрос в комментарии ждёт человека", () => expect(run({ needsHuman: sure(true) })).toMatchObject({ decision: "NEEDS_REVIEW", reasons: ["В комментарии вопрос или просьба, нужен ответ человека"] }));

  describe("разряд «не уверен»", () => {
    const unsure = normalized({ rank: null, rankUnsure: true });
    it("взят из комментария и объяснён", () => expect(run({ rank: sure("YOUTH_II", 0.88) }, [], false, unsure)).toEqual({ decision: "AUTO_CONFIRM", confidence: 0.88, reasons: ["Разряд взят из комментария: II юн.", "Все проверки пройдены", "Уверенность 0,88, порог 0,80"] }));
    it("в комментарии его нет: человек", () => expect(run({ rank: gap }, [], false, unsure)).toMatchObject({ decision: "NEEDS_REVIEW", confidence: 0, reasons: ["Разряд не указан, и в комментарии его нет"] }));
    it("сомнение в комментарии: человек", () => expect(run({ rank: sure("II", 0.62) }, [], false, unsure).decision).toBe("NEEDS_REVIEW"));
  });
});
