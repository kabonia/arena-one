import { FlatCompat } from "@eslint/eslintrc";

const compat = new FlatCompat({ baseDirectory: import.meta.dirname });
const HEX = "/#([0-9a-fA-F]{6}|[0-9a-fA-F]{8}|[0-9a-fA-F]{3})(?![0-9a-zA-Z_-])/";
const colorMessage = "Хардкод цвета запрещён: используйте токены из app/globals.css.";

const config = [
  { ignores: [".next/**", "node_modules/**", "coverage/**", "playwright-report/**", "test-results/**", "next-env.d.ts", "public/**"] },
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "no-warning-comments": ["error", { terms: ["todo", "fixme"] }],
      "no-restricted-imports": ["error", { patterns: [{ group: ["./*", "../*"], message: "Только абсолютные импорты через @/." }] }],
      "no-restricted-syntax": [
        "error",
        { selector: `Literal[value=${HEX}]`, message: colorMessage },
        { selector: `TemplateElement[value.raw=${HEX}]`, message: colorMessage },
        { selector: "ExportAllDeclaration", message: "Баррель-файлы запрещены." },
      ],
    },
  },
  {
    // Компоненты и страницы не ходят в базу: данные приходят из /lib
    files: ["components/**/*.tsx", "app/**/*.tsx", "app/**/actions.ts"],
    rules: {
      "no-restricted-imports": ["error", {
        patterns: [{ group: ["./*", "../*"], message: "Только абсолютные импорты через @/." }],
        paths: [{ name: "@/lib/db", message: "База доступна только из /lib." }],
      }],
    },
  },
];
export default config;
