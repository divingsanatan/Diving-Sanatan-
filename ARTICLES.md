# Articles (SEO / GEO / AEO, same pattern as Q&A, Glossary and Videos)

Articles live in the `blogs` table and are shown at `/blog/<slug>`. The page is built on the server, so everything below is
in the HTML that search engines and AI assistants receive (checked in the raw server HTML, not only in the browser).

## What a visitor sees (top to bottom)
1. Breadcrumb **Home / Blog / title** (real links; it matches the BreadcrumbList markup).
2. Header: category badge, title, **By** author, **Reviewed by** (if set), **Published** date, **Updated** date (only when the
   article was changed at least a day after publishing), reading time.
3. **Quick answer** box: the article's *TL;DR* field. If it is empty, the opening sentences of the article are used (cut at a sentence
   end, never mid-word). Very short articles (under about 15 words) show no box.
4. **In this article**: jump links to the h2 sections (shown when there are 3 or more). Every h2/h3 gets an address (`#section-name`).
5. Cover image, then the article text.
6. After the text: **Frequently asked questions** (from the *FAQ pairs* field), **Written by / Reviewed by** box (shown when the
   author bio or reviewer is filled in), **Related articles** (only when the article is not part of a topic guide; topic guides already
   show "Keep exploring"), and a short care note.
7. Likes, comments, share and the existing buttons (unchanged).

## Rules worth knowing
- The FAQ block is **hidden for questions already written in the article text** (no double content). If the text has its own FAQ
  heading, the block is titled "More questions answered".
- Related articles: pinned ones first (*Pinned related articles* field, id or address), then shared tags, then same category.
  Articles with no connection are never shown. Drafts, noindex and old video rows are never shown.
- Fonts and sizes follow the global tokens in `globals.css`. The article body uses the same reading scale as the Q&A pages
  (16px text, 1.85 line height, same heading sizes). Word spacing and weight come from `--read-word-spacing` and `--read-weight`
  (Plus Jakarta Sans has a very narrow space, so paragraphs need a little extra). Set them to `0` and `400` to switch that off.

## Structured data (JSON-LD)
- `Article` or `BlogPosting` (author, reviewer, dates, word count, topic guide it belongs to), `BreadcrumbList`, and `FAQPage`
  whenever the article has FAQ pairs (they are always on the page: in the FAQ block or already in the text).
- `speakable` points at the title and the quick answer box (`.speakable-answer`). It used to point at the first paragraph.
- Google no longer shows FAQ rich results (7 May 2026); the markup stays for other search engines and AI systems.

## AI files
- `llms.txt` and `llm-full.txt` now list **published, indexable articles only** (before, drafts could appear). `llm-full.txt` also
  carries category, reviewer, update date and the FAQ answers.

## What editors fill in (Admin > Articles)
TL;DR (25 to 60 words works best), FAQ pairs, Author bio, Reviewed by, Tags, Pinned related articles, Meta description, Focus keyword.
An article with none of these still works; it just shows fewer blocks.

## Where things live
| What | File |
|---|---|
| Heading ids, contents list, quick-answer fallback, FAQ de-duplication, related picking | `src/lib/articleExtras.ts` |
| Quick answer, contents, FAQ, author box, related, care note (server rendered) | `src/components/blog/ArticleParts.tsx`, `ArticleParts.module.css` |
| Article JSON-LD (Article, BreadcrumbList, FAQPage, speakable) | `src/lib/blogSeo.ts` |
| Page, metadata, related lookup, slots | `src/app/blog/[id]/page.tsx` |
| Header, breadcrumb, body, interactions, comments | `src/app/blog/[id]/BlogClient.tsx` |
| Article body typography (scoped to `.blog-article-content`) | `src/app/globals.css` (section "ARTICLE PAGE") |

## Not done (needs a database column and an admin field)
- **Key takeaways** and **Sources** blocks, like the Q&A and glossary pages, need two new fields on the `blogs` table.
- An address that does not exist still answers with status 200 (the page says "not found" and is marked noindex).
