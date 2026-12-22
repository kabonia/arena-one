/** Точка подключения эквайринга. Экран и бронь о конкретном банке не знают. */
export type PaymentRequest = { bookingId: string; amount: number; description: string; returnUrl: string };
export type PaymentStart = { kind: "redirect"; url: string } | { kind: "unavailable"; message: string };
export interface PaymentProvider { start(request: PaymentRequest): Promise<PaymentStart> }

export const paymentProvider: PaymentProvider = {
  async start() { return { kind: "unavailable", message: "Онлайн-оплату ещё не подключили. Организатор пришлёт реквизиты на почту." }; },
};
