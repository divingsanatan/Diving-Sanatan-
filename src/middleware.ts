import { NextRequest, NextResponse } from "next/server";
import { slugify } from "@/utils/slugify";

/** The /blog/<name> sections that are not articles. They are never judged by the article check below. */
const BLOG_SECTIONS = new Set(["case-studies", "glossary", "pillar", "quora-qa", "topics", "video-transcripts"]);

/** Addresses (id, slug, slugified title) of the published articles, kept for a short while so most requests need no lookup. */
let articleKeys: { at: number; keys: Set<string> } | null = null;

/**
 * Loads the published articles' addresses. Returns null whenever it cannot be SURE of the full list (database error,
 * timeout, or so many rows that the list may be cut short), and the caller then lets the request through unjudged.
 */
async function loadArticleKeys(supabaseUrl: string, supabaseKey: string): Promise<Set<string> | null> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 1500);
    const res = await fetch(`${supabaseUrl}/rest/v1/blogs?select=id,slug,title&approval_status=eq.published&limit=1000`, {
      headers: { apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}` },
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
    if (!res.ok) return null;
    const rows = await res.json();
    if (!Array.isArray(rows) || rows.length >= 1000) return null;
    const keys = new Set<string>();
    for (const r of rows) {
      if (r?.id) keys.add(String(r.id));
      if (r?.slug) keys.add(String(r.slug));
      const guess = slugify(r?.slug || r?.title || ""); // the page also finds articles by their slugified title
      if (guess) keys.add(guess);
    }
    articleKeys = { at: Date.now(), keys };
    return keys;
  } catch {
    return null;
  }
}

/**
 * Next.js Middleware — handles dynamic redirect lookups via Supabase REST.
 */
export async function middleware(req: NextRequest) {
  const pathname = req.nextUrl.pathname;

  // Skip static assets, API routes, admin, and common file extensions
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api") ||
    pathname.startsWith("/admin") ||
    pathname.match(/\.(ico|png|jpg|jpeg|gif|svg|webp|css|js|woff2?|ttf|otf|map)$/)
  ) {
    return NextResponse.next();
  }

  // Direct Supabase REST Redirect Lookup
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (supabaseUrl && supabaseKey && !supabaseUrl.includes("placeholder")) {
      const cleanPath = pathname.endsWith("/") && pathname.length > 1 ? pathname.slice(0, -1) : pathname;
      const endpoint = `${supabaseUrl}/rest/v1/redirects?select=target_path,status_code&or=(source_path.eq.${encodeURIComponent(cleanPath)},source_path.eq.${encodeURIComponent(cleanPath + "/")})&limit=1`;

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 1000);

      const res = await fetch(endpoint, {
        headers: {
          apikey: supabaseKey,
          Authorization: `Bearer ${supabaseKey}`,
        },
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0 && data[0]?.target_path) {
          return NextResponse.redirect(
            new URL(data[0].target_path, req.url),
            data[0].status_code || 301
          );
        }
      }
    }
  } catch (e) {
    // Non-fatal fallback — continue normal routing
  }

  // An article address that does not exist gets a real 404 status. (The page itself cannot do this: the site-wide loading
  // screen makes pages stream, so by the time a page knows the article is missing the "200 OK" has already been sent.)
  const articleMatch = pathname.match(/^\/blog\/([^/]+)\/?$/);
  if (articleMatch) {
    try {
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      let id = articleMatch[1];
      try { id = decodeURIComponent(id); } catch { /* keep as is */ }
      if (supabaseUrl && supabaseKey && !supabaseUrl.includes("placeholder") && !BLOG_SECTIONS.has(id)) {
        const fresh = (a: typeof articleKeys) => !!a && Date.now() - a.at < 60_000;
        let keys = fresh(articleKeys) ? articleKeys!.keys : await loadArticleKeys(supabaseUrl, supabaseKey);
        // Never judge from an old list: if it looks missing, check again against the database (at most every 10 seconds),
        // so an article published a moment ago is not turned away.
        if (keys && !keys.has(id) && articleKeys && Date.now() - articleKeys.at > 10_000) keys = await loadArticleKeys(supabaseUrl, supabaseKey);
        if (keys && !keys.has(id)) return NextResponse.rewrite(new URL("/article-not-found", req.url));
      }
    } catch {
      // Non-fatal: if anything is unclear the normal page decides
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - api/ (API routes)
     * - admin/ (Admin routes)
     */
    "/((?!_next/static|_next/image|favicon\\.ico|api/|admin/).*)",
  ],
};
