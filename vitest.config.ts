import { resolve } from "node:path";
import tsconfigPaths from "vite-tsconfig-paths";
import { defineConfig } from "vitest/config";

const common = {
  AUTH_SECRET: "test-secret-for-signatures-only", NEXTAUTH_URL: "http://localhost:3000", AI_PROVIDER: "local", AI_MODEL: "local-rules",
  AGENT_API_KEY: "old-agent-key-0123456789abcdef,new-agent-key-0123456789abcdef", AGENT_REVIEW_THRESHOLD: "0.8", AGENT_DRY_RUN: "false", SMTP_URL: "",
};
/** Модульным тестам база и Redis не нужны: случайное обращение сразу упадёт. */
const unit = { ...common, DATABASE_URL: "postgresql://none:none@127.0.0.1:1/none", REDIS_URL: "redis://127.0.0.1:1" };
/** Отдельная база: перед прогоном она очищается целиком. */
const integration = {
  ...common,
  DATABASE_URL: process.env.TEST_DATABASE_URL ?? "postgresql://arena:arena@localhost:5432/arena_test",
  REDIS_URL: process.env.TEST_REDIS_URL ?? "redis://localhost:6379/2",
};

export default defineConfig({
  plugins: [tsconfigPaths()],
  resolve: { alias: { "server-only": resolve(import.meta.dirname, "tests/setup/server-only.ts") } },
  test: {
    // Журнал агента нужен только у упавших тестов
    silent: "passed-only",
    // next-auth импортирует next/server без расширения: Node такой путь не находит, Vite находит
    server: { deps: { inline: ["next-auth"] } },
    projects: [
      { extends: true, test: { name: "unit", include: ["tests/unit/**/*.test.ts"], env: unit } },
      {
        extends: true,
        test: { name: "integration", include: ["tests/integration/**/*.test.ts"], env: integration, globalSetup: "tests/setup/database.ts", setupFiles: "tests/setup/integration.ts", testTimeout: 20_000, hookTimeout: 30_000 },
      },
    ],
    coverage: {
      provider: "v8", include: ["lib/**/*.ts"], reporter: ["text", "json-summary"],
      thresholds: { statements: 80, branches: 80, functions: 80, lines: 80, "lib/agent/**": { statements: 90, branches: 90, functions: 90, lines: 90 } },
    },
  },
});
