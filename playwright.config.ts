import { defineConfig } from "@playwright/test";

const PORT = "3100";
const baseURL = `http://localhost:${PORT}`;
/** Своя база и своя очередь: сценарии ничего не меняют в данных разработчика. Письма ложатся в .mail/. */
const env = {
  PORT, NODE_ENV: "production", DATABASE_URL: process.env.E2E_DATABASE_URL ?? "postgresql://arena:arena@localhost:5432/arena_e2e", REDIS_URL: process.env.E2E_REDIS_URL ?? "redis://localhost:6379/3",
  NEXTAUTH_URL: baseURL, AUTH_SECRET: "e2e-secret-for-signatures-only", AUTH_TRUST_HOST: "true", SMTP_URL: "", AI_PROVIDER: "local", AI_MODEL: "local-rules", AGENT_API_KEY: "e2e-agent-key-0123456789abcdef", AGENT_REVIEW_THRESHOLD: "0.8", AGENT_DRY_RUN: "false",
};
Object.assign(process.env, { DATABASE_URL: env.DATABASE_URL });

export default defineConfig({
  testDir: "tests/e2e",
  outputDir: "test-results",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  workers: 3,
  reporter: [["list"]],
  use: {
    baseURL, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: "ru-RU", timezoneId: "Europe/Moscow", trace: "retain-on-failure",
    launchOptions: { executablePath: process.env.PW_CHROMIUM_PATH || undefined },
  },
  projects: [{ name: "вход", testMatch: /login\.setup\.ts/ }, { name: "сценарии", testMatch: /\.spec\.ts/, dependencies: ["вход"] }],
  webServer: { command: "node_modules/.bin/tsx tests/e2e/support/serve.ts", env, wait: { stdout: /e2e\.ready/ }, timeout: 240_000, gracefulShutdown: { signal: "SIGTERM", timeout: 10_000 }, stdout: "ignore", stderr: "pipe" },
});
