import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/** Файлы проекта с нужным расширением, пути от корня. */
export const filesIn = (dir: string, extension: RegExp) =>
  readdirSync(dir, { recursive: true, encoding: "utf8" }).filter((f) => extension.test(f)).map((f) => join(dir, f)).sort();
export const read = (path: string) => readFileSync(path, "utf8");
