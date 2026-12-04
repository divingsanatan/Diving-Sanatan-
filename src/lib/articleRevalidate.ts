import { revalidatePath } from "next/cache";

/** Refresh the article pages, blog list, sitemap and AI files right after an edit, so a saved change shows at once. Never throws. */
export function revalidateArticles(slugs: (string | null | undefined)[] = []) {
  try {
    revalidatePath("/blog");
    revalidatePath("/sitemap.xml");
    revalidatePath("/llms.txt");
    revalidatePath("/llm-full.txt");
    for (const s of new Set(slugs.filter(Boolean) as string[])) revalidatePath(`/blog/${s}`);
  } catch {
    /* pages also refresh on their own timer (every minute) */
  }
}
