import "server-only";
import { unstable_cache } from "next/cache";
import { blocksSchema, type PageSlug } from "@/lib/content/schema";
import { db } from "@/lib/db";

export const CONTENT_TAG = "content";
export const getPage = unstable_cache(
  async (slug: PageSlug) => {
    const page = await db.staticPage.findUnique({ where: { slug } });
    return page ? { title: page.title, blocks: blocksSchema.parse(page.blocks) } : { title: "", blocks: [] };
  },
  ["static-page"], { revalidate: 60, tags: [CONTENT_TAG] },
);
