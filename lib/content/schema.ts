import { z } from "zod";

const text = z.string().trim().min(1);
export const blockSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("text"), title: text.optional(), body: text }),
  z.object({ type: z.literal("list"), title: text, items: z.array(text).min(1) }),
  /** sample: цифры для примера, в интерфейсе помечаются, пока админ не подтвердит */
  z.object({ type: z.literal("figures"), title: text, body: text.optional(), sample: z.boolean().default(false), items: z.array(z.object({ value: text, label: text })).min(1) }),
]);
export const blocksSchema = z.array(blockSchema).max(40);
export type Block = z.infer<typeof blockSchema>;

/** Страницы, которые знает приложение. */
export const PAGE_SLUGS = ["home", "about", "goals"] as const;
export type PageSlug = (typeof PAGE_SLUGS)[number];
