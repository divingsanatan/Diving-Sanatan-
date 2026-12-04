import { stripHtml, truncate } from "./shopShared";
import { slugify } from "../utils/slugify";

/**
 * Small, pure helpers for the article page (no database, no React), so the server page and the
 * client component produce exactly the same result for the same article text.
 */

export interface TocItem {
  id: string;
  text: string;
}

const HEADING_RE = /<h([23])\b([^>]*)>([\s\S]*?)<\/h\1>/gi;

const slugifyHeading = (text: string): string =>
  text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9\u0900-\u097f]+/g, "-") // keep Devanagari letters so Hindi headings still get an address
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");

/**
 * Gives every h2 / h3 in the article HTML an `id` (when it has none), so the "In this article" links
 * and any shared link can jump straight to a section. Deterministic: same HTML in, same ids out.
 */
export function addHeadingIds(html: string): string {
  if (!html) return html;
  const used = new Set<string>();
  // Existing ids are kept and reserved first, so a generated id can never collide with them.
  html.replace(/<h[23]\b[^>]*\bid\s*=\s*["']([^"']+)["']/gi, (_m, id: string) => {
    used.add(id);
    return "";
  });
  return html.replace(HEADING_RE, (full, level: string, attrs: string, inner: string) => {
    if (/\bid\s*=/i.test(attrs)) return full;
    const text = stripHtml(inner).trim();
    if (!text) return full;
    const base = slugifyHeading(text) || `section-${used.size + 1}`;
    let id = base;
    let n = 2;
    while (used.has(id)) id = `${base}-${n++}`;
    used.add(id);
    return `<h${level}${attrs} id="${id}">${inner}</h${level}>`;
  });
}

/** The h2 headings of an article, in order, as { id, text }. Run on HTML that already has ids (see addHeadingIds). */
export function extractToc(htmlWithIds: string): TocItem[] {
  if (!htmlWithIds) return [];
  const items: TocItem[] = [];
  for (const m of htmlWithIds.matchAll(HEADING_RE)) {
    if (m[1] !== "2") continue;
    const id = (m[2].match(/\bid\s*=\s*["']([^"']+)["']/i) || [])[1];
    const text = stripHtml(m[3]).replace(/\s+/g, " ").trim();
    if (id && text) items.push({ id, text });
  }
  return items;
}

const sentences = (text: string): string[] => text.match(/[^.!?।]+[.!?।]+(?:\s|$)|[^.!?।]+$/g)?.map((s) => s.trim()).filter(Boolean) || [];

/**
 * The short answer shown at the top of an article. The editor's TL;DR when there is one; otherwise the
 * opening sentences of the article, cut at a sentence end (never mid-word) at about 45 words.
 * Returns "" when the article has no usable opening (the box is then simply not shown).
 */
export function quickAnswerFor(tldr: string | undefined, contentHtml: string | undefined): string {
  const given = stripHtml(tldr || "").replace(/\s+/g, " ").trim();
  if (given) return given;

  const text = stripHtml((contentHtml || "").replace(/<h[1-6]\b[\s\S]*?<\/h[1-6]>/gi, " ")).replace(/\s+/g, " ").trim();
  if (!text) return "";
  let out = "";
  for (const s of sentences(text)) {
    const next = out ? `${out} ${s}` : s;
    if (next.split(/\s+/).length > 55 && out) break;
    out = next;
    if (out.split(/\s+/).length >= 35) break;
  }
  if (out.split(/\s+/).length < 15) return "";
  return out.split(/\s+/).length > 60 ? truncate(out, 330) : out;
}

const norm = (s: string) => stripHtml(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

export interface FaqPair {
  question: string;
  answer: string;
}

/** Clean FAQ pairs (both parts present). */
export const cleanFaqs = (pairs: FaqPair[] | undefined): FaqPair[] =>
  (Array.isArray(pairs) ? pairs : []).filter((f) => f && typeof f.question === "string" && typeof f.answer === "string" && f.question.trim() && stripHtml(f.answer).trim());

/**
 * FAQ pairs that are not already written out in the article body. Editors often paste the same questions
 * into the article text; showing them twice would be clutter and thin-content padding.
 */
export function faqsNotInBody(pairs: FaqPair[] | undefined, contentHtml: string | undefined): FaqPair[] {
  const body = norm(contentHtml || "");
  return cleanFaqs(pairs).filter((f) => !body.includes(norm(f.question)));
}

/* ------------------------------------------------------------------------------------------------
 * Saving: the admin editor and the API run these before anything reaches the database, so blank rows,
 * pasted HTML and links without https never get stored.
 * ---------------------------------------------------------------------------------------------- */

const plain = (v: unknown, max: number): string =>
  stripHtml(typeof v === "string" ? v : "").replace(/\s+/g, " ").trim().slice(0, max);

/** Key takeaways: plain text, trimmed, no blanks, no repeats, at most `max` points of `maxLen` characters. */
export function cleanTakeaways(v: unknown, max = 10, maxLen = 240): string[] {
  if (!Array.isArray(v)) return [];
  return Array.from(new Set(v.map((x) => plain(x, maxLen)).filter(Boolean))).slice(0, max);
}

export interface ArticleSource {
  title: string;
  url: string;
}

const HTTP_URL = /^https?:\/\/[^\s]+\.[^\s]+$/i;

/** Sources for saving. A row with a title but no valid https link is reported in `errors` and left out. */
export function cleanSources(v: unknown, max = 10): { sources: ArticleSource[]; errors: string[] } {
  const sources: ArticleSource[] = [];
  const errors: string[] = [];
  if (!Array.isArray(v)) return { sources, errors };
  for (const raw of v.slice(0, max)) {
    const it = (raw || {}) as Record<string, unknown>;
    const url = plain(it.url, 600);
    const title = plain(it.title, 200);
    if (!url && !title) continue; // an empty row the editor left behind
    if (!HTTP_URL.test(url)) {
      errors.push(`Source "${title || url}" needs a full web address starting with https://`);
      continue;
    }
    sources.push({ title: title || url, url });
  }
  return { sources, errors };
}

/** Entity / reference links (Wikipedia, Wikidata...): valid web addresses only, no repeats, at most `max`. */
export function cleanUrlList(v: unknown, max = 8): { urls: string[]; errors: string[] } {
  const urls: string[] = [];
  const errors: string[] = [];
  if (!Array.isArray(v)) return { urls, errors };
  for (const raw of v) {
    const u = plain(raw, 600);
    if (!u) continue;
    if (!HTTP_URL.test(u)) { errors.push(`Reference link "${u}" needs a full web address starting with https://`); continue; }
    if (!urls.includes(u)) urls.push(u);
  }
  return { urls: urls.slice(0, max), errors };
}

/** Related search phrases: trimmed plain text, lower-cased repeats removed, at most `max`. */
export function cleanKeywords(v: unknown, max = 12): string[] {
  if (!Array.isArray(v)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of v) {
    const k = plain(raw, 80);
    if (k && !seen.has(k.toLowerCase())) { seen.add(k.toLowerCase()); out.push(k); }
  }
  return out.slice(0, max);
}

/** A date as YYYY-MM-DD, or null when empty or not a real date. */
export function cleanDate(v: unknown): string | null {
  if (typeof v !== "string" || !v.trim()) return null;
  const d = new Date(v.length === 10 ? `${v}T00:00:00Z` : v);
  return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
}

/** FAQ pairs for saving: trimmed plain text, both parts present, at most `max` pairs. */
export function normalizeFaqPairs(v: unknown, max = 12): FaqPair[] {
  if (!Array.isArray(v)) return [];
  const out: FaqPair[] = [];
  for (const raw of v) {
    const it = (raw || {}) as Record<string, unknown>;
    const question = plain(it.question, 200);
    const answer = (typeof it.answer === "string" ? stripHtml(it.answer) : "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, 1500);
    if (question && answer) out.push({ question, answer });
  }
  return out.slice(0, max);
}

/** Saved sources that are fit to show: they need a title and a valid web address. */
export const displaySources = (v: unknown): ArticleSource[] =>
  (Array.isArray(v) ? v : [])
    .map((x) => ({ title: plain((x || {}).title, 200), url: plain((x || {}).url, 600) }))
    .filter((x) => HTTP_URL.test(x.url))
    .map((x) => ({ title: x.title || x.url, url: x.url }));

/** True when the article text already has a heading for its own FAQ ("FAQ", "Frequently asked questions"). */
export const hasFaqHeading = (contentHtml: string | undefined): boolean =>
  /<h[23]\b[^>]*>[\s\S]*?(\bfaqs?\b|frequently asked)[\s\S]*?<\/h[23]>/i.test(contentHtml || "");

/**
 * The page address for an article title, using the same rules the API applies when no address is given
 * ("Beginner's Guide" becomes "beginners-guide"), cut at 60 characters so it stays short.
 */
export function articleSlug(text: string): string {
  return slugify(text || "").slice(0, 60).replace(/-+$/, "");
}

/** Long date used across the blog pages, e.g. "12 October 2026". Returns "" for an unreadable date. */
export function longDate(d: string | undefined | null): string {
  if (!d) return "";
  const t = new Date(d);
  if (Number.isNaN(t.getTime())) return "";
  return t.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

/** True when the article was changed at least a day after it was published (so "Updated" adds information). */
export function wasUpdated(published: string | undefined | null, updated: string | undefined | null): boolean {
  if (!published || !updated) return false;
  const a = new Date(published).getTime();
  const b = new Date(updated).getTime();
  return !Number.isNaN(a) && !Number.isNaN(b) && b - a >= 24 * 60 * 60 * 1000;
}

export interface RelatedCandidate {
  id: string;
  slug?: string;
  title: string;
  category?: string;
  tags?: string[];
  date?: string;
}

/**
 * Picks up to `limit` related articles: the editor's pinned ones first, then articles that share tags,
 * then the same category; ties go to the newest. Articles with no connection at all are never shown.
 */
export function pickRelated<T extends RelatedCandidate>(
  current: { id: string; slug?: string; category?: string; tags?: string[]; pinned?: string[] },
  candidates: T[],
  limit = 3
): T[] {
  const pinned = new Set((current.pinned || []).map((p) => String(p).trim()).filter(Boolean));
  const myTags = new Set((current.tags || []).map((t) => t.toLowerCase().trim()));
  return candidates
    .filter((c) => c.id !== current.id && (!current.slug || c.slug !== current.slug))
    .map((c) => {
      let score = 0;
      if (pinned.has(c.id) || (c.slug && pinned.has(c.slug))) score += 100;
      score += (c.tags || []).filter((t) => myTags.has(t.toLowerCase().trim())).length * 10;
      if (current.category && c.category && c.category === current.category) score += 5;
      return { c, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || String(b.c.date || "").localeCompare(String(a.c.date || "")))
    .slice(0, limit)
    .map((x) => x.c);
}
