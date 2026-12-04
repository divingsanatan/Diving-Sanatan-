import { SITE_NAME, SITE_URL, stripHtml, truncate, wordCount } from "./shopShared";
import { covers, defaultFocusKeyword, isUrl, sentences, sumChecks, tokens, FAQ_SLUG_MAX, type Check, type Scores } from "./faqShared";
import { leadingWords } from "./glossaryShared";
import { cleanFaqs, displaySources } from "./articleExtras";

/**
 * Readiness score for an article: how well the page is set up for classic search (SEO), for AI assistants that
 * cite sources (GEO) and for direct answers and voice (AEO). Same method as the Q&A, glossary and video scores:
 * three pillars of weighted checks that each add up to 100, blended 40 / 35 / 25 into an overall score.
 */

/** The article fields the score reads (the shape the blogs API returns; the editor works on the same shape). */
export interface ScorableArticle {
  title?: string;
  slug?: string;
  category?: string;
  author?: string;
  author_bio?: string;
  reviewed_by?: string;
  last_reviewed?: string | null;
  content?: string;
  date?: string;
  updated_at?: string;
  image?: string;
  featured_image_alt?: string;
  og_image_override?: string;
  meta_title?: string;
  meta_description?: string;
  focus_keyword?: string;
  secondary_keywords?: string[];
  canonical_url?: string;
  robots_directive?: string;
  /** "draft" | "published" (the editor) or the stored approval status */
  status?: string;
  approval_status?: string;
  tldr?: string;
  key_takeaways?: string[];
  faq_pairs?: { question: string; answer: string }[];
  sources?: { title: string; url: string }[];
  same_as?: string[];
  tags?: string[];
  pinned_related_articles?: string[];
}

const QUESTION = /^(what|why|how|is|are|can|could|does|do|did|who|when|where|which|should|will|would)\b/i;
const MONTH_MS = 1000 * 60 * 60 * 24 * 30.4;

export const isPublished = (a: ScorableArticle) => (a.status || a.approval_status || "published") === "published";
export const isNoindex = (a: ScorableArticle) => /noindex/i.test(a.robots_directive || "");

const headingTexts = (html: string, level: "2" | "3" | "23"): string[] => {
  const re = level === "2" ? /<h2\b[^>]*>([\s\S]*?)<\/h2>/gi : level === "3" ? /<h3\b[^>]*>([\s\S]*?)<\/h3>/gi : /<h[23]\b[^>]*>([\s\S]*?)<\/h[23]>/gi;
  return Array.from(html.matchAll(re)).map((m) => stripHtml(m[1]).replace(/\s+/g, " ").trim()).filter(Boolean);
};

/** Links inside the article text that stay on this site. */
export const internalLinkCount = (html: string): number => {
  const hrefs = Array.from(html.matchAll(/<a\b[^>]*\bhref\s*=\s*["']([^"']+)["']/gi)).map((m) => m[1].trim());
  const mine = hrefs.filter((h) => (h.startsWith("/") && !h.startsWith("//")) || h.startsWith(SITE_URL));
  return new Set(mine.map((h) => h.split("#")[0])).size;
};

/** What search engines will show as the title (the site adds its name unless the title already has it). */
export function effectiveMetaTitle(a: ScorableArticle): string {
  const raw = (a.meta_title || "").trim() || `${(a.title || "Article").replace(/\s+/g, " ").trim()}${a.category ? ` | ${a.category}` : ""}`;
  return /diving sanatan/i.test(raw) ? raw : `${raw} | ${SITE_NAME}`;
}

/** The text search engines will use as the snippet: the meta description, else the quick answer, else the opening text. */
export function effectiveMetaDescription(a: ScorableArticle): string {
  const raw = (a.meta_description || "").trim() || (a.tldr || "").trim() || stripHtml(a.content || "");
  return truncate(raw.replace(/\s+/g, " ").trim(), 160);
}

export function scoreArticle(a: ScorableArticle, now: number = Date.now()): Scores {
  const html = a.content || "";
  const text = stripHtml(html).replace(/\s+/g, " ").trim();
  const words = wordCount(html);
  const kw = (a.focus_keyword || "").trim().toLowerCase();
  const title = (a.title || "").trim();
  const customTitle = (a.meta_title || "").trim();
  const customDesc = (a.meta_description || "").trim();
  const shownTitle = effectiveMetaTitle(a);
  const shownDesc = effectiveMetaDescription(a);
  const slug = (a.slug || "").trim();
  const first100 = text.split(/\s+/).slice(0, 100).join(" ");

  const h2 = headingTexts(html, "2");
  const allHeadings = headingTexts(html, "23");
  const internalLinks = internalLinkCount(html);

  const tldr = (a.tldr || "").trim();
  const hasTldr = !!tldr;
  const tldrWords = hasTldr ? tldr.split(/\s+/).length : 0;
  const avgSentence = (() => {
    const s = sentences(tldr);
    return s.length ? tldrWords / s.length : 0;
  })();
  const takeaways = (a.key_takeaways || []).filter((t) => t && t.trim());
  const faqs = cleanFaqs(a.faq_pairs);
  const validSources = displaySources(a.sources);
  const tags = (a.tags || []).filter((t) => t && t.trim());
  const pinned = (a.pinned_related_articles || []).filter((p) => p && p.trim());

  const reviewedMonths = a.last_reviewed ? (now - new Date(a.last_reviewed).getTime()) / MONTH_MS : Infinity;
  const touched = a.updated_at || a.date;
  const touchedMonths = touched ? (now - new Date(touched).getTime()) / MONTH_MS : Infinity;

  const slugWords = new Set(slug.split("-"));
  const kwWords = tokens(kw);
  const kwInSlug = kwWords.length > 0 && kwWords.filter((w) => slugWords.has(w) || slug.includes(w)).length / kwWords.length >= 0.5;
  const titleWords = title.split(/\s+/).filter(Boolean).length;

  const seo: Check[] = [
    { id: "title", label: "Custom SEO title is 30–60 characters", pass: customTitle.length >= 30 && customTitle.length <= 60, weight: 10,
      hint: customTitle ? `Currently ${customTitle.length} characters.` : `Not set. Search engines will use: “${truncate(shownTitle, 70)}”.` },
    { id: "desc", label: "Custom meta description is 70–160 characters", pass: customDesc.length >= 70 && customDesc.length <= 160, weight: 10,
      hint: customDesc ? `Currently ${customDesc.length} characters.` : "Not set. An automatic snippet is used, which is rarely the most clickable." },
    { id: "kw", label: "Focus keyword is set", pass: !!kw, weight: 6, hint: "The phrase people search for, e.g. “root chakra grounding”." },
    { id: "kwTitle", label: "Focus keyword is in the title", pass: covers(`${title} ${customTitle}`, kw), weight: 9, hint: "Use the words people search for in the title." },
    { id: "kwDesc", label: "Focus keyword is in the meta description", pass: covers(shownDesc, kw), weight: 7, hint: "Use it naturally once." },
    { id: "kwSlug", label: "Focus keyword is in the page address", pass: kwInSlug, weight: 5, hint: "Short, keyword-rich addresses rank and read better." },
    { id: "kwBody", label: "Focus keyword appears in the first 100 words", pass: covers(first100, kw), weight: 5, hint: "Mention it early in the article." },
    { id: "words", label: "Article has 600+ words", pass: words >= 600, weight: 14, hint: `Currently ${words} words. Thin pages rank poorly; cover the topic fully.` },
    { id: "headings", label: "3+ section headings (h2)", pass: h2.length >= 3, weight: 8, hint: `Currently ${h2.length}. Headings break the text up and let search engines see its structure.` },
    { id: "internal", label: "Links to 2+ other pages on this site (in the text)", pass: internalLinks >= 2, weight: 8, hint: `Currently ${internalLinks}. Link to related articles, services or the glossary.` },
    { id: "cover", label: "Cover image is set", pass: !!(a.image || "").trim(), weight: 3, hint: "A cover image is shown in search results and when the page is shared." },
    { id: "alt", label: "Cover image has alt text", pass: !!(a.image || "").trim() && !!(a.featured_image_alt || "").trim(), weight: 5, hint: "Describes the image for screen readers and image search." },
    { id: "tags", label: "3+ tags", pass: tags.length >= 3, weight: 4, hint: "Tags connect this article to related ones." },
    { id: "tlen", label: "Title is clear and 3–15 words", pass: titleWords >= 3 && titleWords <= 15, weight: 4, hint: `Currently ${titleWords} words.` },
    { id: "slug", label: "Page address is short and clean (≤ 60 characters)", pass: slug.length > 0 && slug.length <= FAQ_SLUG_MAX, weight: 1, hint: "Remove filler words from the address." },
    { id: "index", label: "Live and allowed in search results", pass: isPublished(a) && !isNoindex(a), weight: 1,
      hint: !isPublished(a) ? "Draft articles are not public." : "Marked noindex: hidden from Google." },
  ];

  const geo: Check[] = [
    { id: "answer", label: "Has a quick answer (TL;DR) of 30–70 words", pass: hasTldr && tldrWords >= 30 && tldrWords <= 70, weight: 16,
      hint: hasTldr ? `Currently ${tldrWords} words.` : "AI assistants quote a clear, self-contained answer. Write one." },
    { id: "subject", label: "Quick answer names its subject (doesn’t start with “It”, “This”, “They”…)", pass: hasTldr && !/^(it|this|that|they|these|those|there|here)\b/i.test(tldr), weight: 6,
      hint: "AI engines lift the answer out of the page, so it must make sense on its own." },
    { id: "lead", label: "Quick answer leads with the point (no “in this article…” filler)", pass: hasTldr && !/^(in this (article|post|guide)|welcome|hello|hi |today)/i.test(tldr), weight: 6,
      hint: "State the answer first. “In this article…” adds nothing." },
    { id: "takeaways", label: "3+ key takeaways", pass: takeaways.length >= 3, weight: 10, hint: "Short bullet facts are easy for AI systems to cite." },
    { id: "sources", label: "2+ cited sources", pass: validSources.length >= 2, weight: 12, hint: "Cite the scripture, book or study you mention. AI engines trust pages that cite sources." },
    { id: "entity", label: "Linked to a trusted reference (Wikipedia / Wikidata)", pass: (a.same_as || []).filter(isUrl).length >= 1, weight: 10, hint: "Entity links connect the article to the knowledge graph AI systems use." },
    { id: "reviewed", label: "Reviewed by a named expert in the last 12 months", pass: !!(a.reviewed_by || "").trim() && reviewedMonths <= 12, weight: 8, hint: "Freshness and expertise signals (E-E-A-T). Set the expert and the review date." },
    { id: "author", label: "Author is named with a bio and credentials", pass: !!(a.author || "").trim() && !!(a.author_bio || "").trim(), weight: 10, hint: "Say who wrote it and why they can be trusted on this topic." },
    { id: "faq", label: "2+ frequently asked questions", pass: faqs.length >= 2, weight: 8, hint: "Real questions with short answers are what assistants quote." },
    { id: "depth", label: "Article has 800+ words", pass: words >= 800, weight: 6, hint: `Currently ${words} words. Depth gives AI systems more to draw on.` },
    { id: "fresh", label: "Published or updated in the last 12 months", pass: touchedMonths <= 12, weight: 8, hint: "Assistants prefer recent pages. Update older articles and save." },
  ];

  const aeo: Check[] = [
    { id: "ans", label: "Quick answer is 40–60 words (featured-snippet length)", pass: hasTldr && tldrWords >= 40 && tldrWords <= 60, weight: 22, hint: `Currently ${tldrWords} words.` },
    { id: "q", label: "The title or a heading starts with What / Why / How…", pass: QUESTION.test(title) || allHeadings.some((h) => QUESTION.test(h)), weight: 15,
      hint: "Phrase one heading as the question people ask, e.g. “What is the root chakra?”." },
    { id: "speak", label: "Quick answer can be read aloud (≤ 3 sentences)", pass: hasTldr && sentences(tldr).length <= 3 && tldrWords <= 60, weight: 10, hint: "Voice assistants read short, complete answers." },
    { id: "plain", label: "Quick answer is easy to follow (sentences average ≤ 22 words)", pass: hasTldr && avgSentence > 0 && avgSentence <= 22, weight: 5, hint: "Shorter sentences are easier to read aloud." },
    { id: "bullets", label: "Key takeaways list", pass: takeaways.length >= 3, weight: 10, hint: "Bullet lists are favoured for list-style answers." },
    { id: "toc", label: "3+ sections for the “In this article” jump links", pass: h2.length >= 3, weight: 10, hint: "Section headings become jump links that answer engines can point to." },
    { id: "faq", label: "2+ FAQ pairs for voice follow-ups", pass: faqs.length >= 2, weight: 15, hint: "People ask the same thing in many ways. Answer the common ones." },
    { id: "related", label: "2+ pinned related articles, or 3+ tags", pass: pinned.length >= 2 || tags.length >= 3, weight: 8, hint: "Answer engines love connected topics. Pin related articles or add tags." },
    { id: "text", label: "Article has 300+ words", pass: words >= 300, weight: 5, hint: "Without enough text, the page has little to answer with." },
  ];

  const s = sumChecks(seo), g = sumChecks(geo), e = sumChecks(aeo);
  return {
    seo: { score: s, checks: seo },
    geo: { score: g, checks: geo },
    aeo: { score: e, checks: aeo },
    overall: Math.round(s * 0.4 + g * 0.35 + e * 0.25),
  };
}

/** A focus keyword suggestion from the title: the part before any “:” or “|”, lower-cased, up to nine words. */
export const defaultArticleFocusKeyword = (title: string) => defaultFocusKeyword(title.replace(/[|:–-].*$/, ""));

/**
 * The EMPTY basics an article is missing, as database column values: quick answer, focus keyword, SEO title,
 * meta description and cover alt text. Anything already written is never touched. Returns {} when nothing is blank.
 */
export function blanksForArticle(a: ScorableArticle): Record<string, string> {
  const patch: Record<string, string> = {};
  const text = stripHtml(a.content || "").replace(/\s+/g, " ").trim();
  const title = (a.title || "").replace(/\s+/g, " ").trim();
  if (!(a.tldr || "").trim() && text.split(/\s+/).length >= 15) patch.tldr = leadingWords(text, 55);
  if (!(a.focus_keyword || "").trim() && title) patch.focus_keyword = defaultArticleFocusKeyword(title);
  if (!(a.meta_title || "").trim() && title) {
    const t = title.length >= 30 ? title : `${title} | ${SITE_NAME}`;
    patch.meta_title = t.length <= 60 ? t : truncate(t, 60);
  }
  if (!(a.meta_description || "").trim()) {
    const src = patch.tldr || (a.tldr || "").trim() || text;
    if (src) patch.meta_description = truncate(src, 155);
  }
  if ((a.image || "").trim() && !(a.featured_image_alt || "").trim() && title) patch.featured_image_alt = title;
  return patch;
}
