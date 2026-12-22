import { z } from "zod";

export const PER_PAGE = 20;
export const pageField = z.coerce.number().int().min(1).max(10_000).catch(1);
export const searchField = z.string().trim().max(80).optional().catch(undefined).transform((v) => v || undefined);
export const skipTake = (page: number, size = PER_PAGE) => ({ skip: (page - 1) * size, take: size });
export const pagesOf = (total: number, size = PER_PAGE) => Math.max(1, Math.ceil(total / size));
export type SearchParams = Promise<Record<string, string | string[] | undefined>>;
