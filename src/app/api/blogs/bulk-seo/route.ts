import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/utils/supabaseServer";
import { invalidateServerCache } from "@/utils/serverCache";
import { requirePanel } from "@/utils/authSession";
import { blanksForArticle } from "@/lib/articleScore";
import { revalidateArticles } from "@/lib/articleRevalidate";

export const dynamic = "force-dynamic";

/**
 * Fills the EMPTY basics for every article: quick answer, focus keyword, SEO title, meta description and cover alt text.
 * Never overwrites anything already written, and does not change the article's "Updated" date.
 */
export async function POST(req: NextRequest) {
  const auth = requirePanel(req);
  if (!auth.ok) return auth.response;

  const { data, error } = await supabaseServer.from("blogs").select("*").order("created_at", { ascending: true }).limit(2000);
  if (error) return NextResponse.json({ success: false, error: "Could not load the articles." }, { status: 500 });

  const all = data || [];
  let updated = 0;
  for (const row of all) {
    const patch = blanksForArticle(row);
    if (Object.keys(patch).length === 0) continue;
    const { error: upErr } = await supabaseServer.from("blogs").update(patch).eq("id", row.id);
    if (!upErr) updated += 1;
  }
  invalidateServerCache("blog");
  invalidateServerCache("pillar");
  revalidateArticles(all.map((b) => b.slug || b.id));
  return NextResponse.json({ success: true, updated, total: all.length });
}
