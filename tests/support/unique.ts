import { randomBytes } from "node:crypto";

/** Каждый тест заводит свои данные, поэтому файлы идут параллельно на одной базе. */
export const unique = () => randomBytes(5).toString("hex");
export const uniquePhone = () => `+79${String(parseInt(randomBytes(5).toString("hex"), 16) % 1_000_000_000).padStart(9, "0")}`;
