/** Куда ведёт redirect() из Next: он бросает исключение с адресом внутри. null: редиректа не было. */
export async function redirectOf(run: () => Promise<unknown>): Promise<string | null> {
  try {
    await run();
    return null;
  } catch (error) {
    const digest = (error as { digest?: string }).digest;
    if (digest?.startsWith("NEXT_REDIRECT")) return digest.split(";")[2]!;
    throw error;
  }
}
