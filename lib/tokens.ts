/** Подстановка токенов в SVG для серверного рендера: librsvg не понимает CSS-переменные. */
export function parseTokens(css: string): Record<string, string> {
  const root = css.match(/:root\s*\{([\s\S]*?)\n\}/)?.[1] ?? "";
  return Object.fromEntries([...root.matchAll(/(--[\w-]+):\s*(#[0-9A-Fa-f]{6});/g)].map((m) => [m[1]!, m[2]!]));
}

export function applyTokens(svg: string, tokens: Record<string, string>): string {
  return svg.replace(/var\((--[\w-]+)\)/g, (_, name: string) => {
    const value = tokens[name];
    if (!value) throw new Error(`Нет токена ${name}`);
    return value;
  });
}
