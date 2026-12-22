import { z } from "zod";

const bool = z.enum(["true", "false"]).default("false").transform((v) => v === "true");
const optional = z.string().optional().transform((v) => v || undefined);

const schema = z.object({
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().default("redis://localhost:6379"),
  NEXTAUTH_URL: z.url().default("http://localhost:3000"),
  AI_PROVIDER: z.enum(["local", "openai-compatible"]).default("local"),
  AI_API_KEY: optional,
  AI_MODEL: z.string().default("local-rules"),
  AI_BASE_URL: optional,
  AI_PRICE_IN_PER_MTOK: z.coerce.number().min(0).default(0),
  AI_PRICE_OUT_PER_MTOK: z.coerce.number().min(0).default(0),
  AGENT_API_KEY: optional,
  AGENT_REVIEW_THRESHOLD: z.coerce.number().min(0).max(1).default(0.8),
  AGENT_DRY_RUN: bool,
  SMTP_URL: optional,
  MAIL_FROM: z.string().default("Arena One <no-reply@localhost>"),
});

export type Env = z.infer<typeof schema>;

/** Читается при вызове, а не при импорте: сборка и тесты подставляют своё окружение. */
export function getEnv(): Env {
  const source = Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== ""));
  return schema.parse(source);
}
