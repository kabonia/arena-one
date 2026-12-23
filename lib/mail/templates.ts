import type { Mail } from "@/lib/mail/send";
import { getEnv } from "@/lib/env";

const url = (path: string) => `${getEnv().NEXTAUTH_URL}${path}`;
const sign = "\n\nArena One, Сочи";

export const inviteUrl = (token: string) => url(`/invite/${token}`);
export const inviteMail = (to: string, firstName: string, token: string, eventTitle?: string): Mail => ({
  to, subject: "Приглашение в Arena One",
  text: `${firstName}, здравствуйте!\n\n${eventTitle ? `Заявка на «${eventTitle}» принята. ` : ""}Для вас создан кабинет. Придумайте пароль по ссылке, она работает 7 дней и только один раз:\n${inviteUrl(token)}${sign}`,
});
export const resetMail = (to: string, token: string): Mail => ({
  to, subject: "Новый пароль в Arena One",
  text: `Чтобы задать новый пароль, откройте ссылку. Она работает 1 час:\n${url(`/reset/${token}`)}\n\nЕсли вы этого не просили, ничего делать не нужно.${sign}`,
});
export const decisionMail = (to: string, eventTitle: string, dates: string, status: "CONFIRMED" | "WAITLIST" | "REJECTED" | "REVIEW", reasons: string[] = []): Mail => {
  const body = {
    CONFIRMED: `Место на «${eventTitle}» подтверждено.\nДаты: ${dates}.\nПрограмма и подготовка: ${url("/me")}`,
    WAITLIST: `Все места на «${eventTitle}» заняты, вы в листе ожидания. Напишем, как только место освободится.`,
    REJECTED: `Заявку на «${eventTitle}» принять не получилось.\n${reasons.map((r) => `– ${r}`).join("\n")}\n\nДругие мероприятия: ${url("/events")}`,
    REVIEW: `Заявка на «${eventTitle}» у нас. Её проверяет сотрудник, решение пришлём письмом.`,
  }[status];
  const subject = { CONFIRMED: "Место подтверждено", WAITLIST: "Вы в листе ожидания", REJECTED: "Заявка отклонена", REVIEW: "Заявка на проверке" }[status];
  return { to, subject: `${subject}: ${eventTitle}`, text: `Здравствуйте!\n\n${body}${sign}` };
};
export const coachMail = (to: string, eventTitle: string, athlete: string): Mail => ({
  to, subject: `Новый участник: ${eventTitle}`, text: `На «${eventTitle}» подтверждён участник: ${athlete}.\nСписок группы: ${url("/coach")}${sign}`,
});
export const coachVerifiedMail = (to: string, firstName: string): Mail => ({
  to, subject: "Кабинет тренера открыт", text: `${firstName}, здравствуйте!\n\nАнкету проверили, кабинет тренера открыт. Войдите заново:\n${url("/login?next=/coach")}${sign}`,
});
