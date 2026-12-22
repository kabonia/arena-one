import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseTokens } from "@/lib/tokens";

export const getBaseUrl = () => process.env.NEXTAUTH_URL || "http://localhost:3000";

let tokens: Record<string, string> | undefined;
/** Для мест, где CSS-переменные не работают: манифест, theme-color, PNG. */
export const brandToken = (name: "--brand-navy" | "--brand-blue" | "--brand-white") => {
  tokens ??= parseTokens(readFileSync(join(process.cwd(), "app/globals.css"), "utf8"));
  return tokens[name]!;
};
