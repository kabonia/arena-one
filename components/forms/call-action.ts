const isRedirect = (error: unknown) => error instanceof Error && "digest" in error && String(error.digest).startsWith("NEXT_REDIRECT");

/**
 * Вызов действия сервера: его ответ, "moved" при переходе на другую страницу или null при обрыве связи.
 * redirect() приходит исключением, но новую страницу Next к этому моменту уже применил. Если бросить
 * исключение дальше, поверх начнётся второй такой же переход, и экран зависает на первом.
 */
export async function callAction<T>(run: () => Promise<T>): Promise<T | "moved" | null> {
  try {
    return await run();
  } catch (error) {
    return isRedirect(error) ? "moved" : null;
  }
}
