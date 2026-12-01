# Articles (SEO / GEO / AEO, same pattern as Q&A, Glossary and Videos)

Articles live in the `blogs` table and are shown at `/blog/<slug>`. The page is built on the server, so everything below is
in the HTML that search engines and AI assistants receive (checked in the raw server HTML, not only in the browser).

## What a visitor sees (top to bottom)
1. Breadcrumb **Home / Blog / title** (real links; it matches the BreadcrumbList markup).
2. Header: category badge, title, **By** author, **Reviewed by** (if set), **Published** date, **Updated** date (only when the
   article was changed at least a day after publishing), reading time.
3. **Quick answer** box: the article's *TL;DR* field. If it is empty, the opening sentences of the article are used (cut at a sentence
   end, never mid-word). Very short articles (under about 15 words) show no box.
4. **Key takeaways**: the *Key takeaways* field, as check-mark bullets (same block as the Q&A, glossary and video pages).
5. **In this article**: jump links to the h2 sections (shown when there are 3 or more). Every h2/h3 gets an address (`#section-name`).
6. Cover image, then the article text.
7. After the text: **Frequently asked questions** (from the *FAQ* field), **Sources and further reading** (from the *Sources* field),
   **Written by / Reviewed by** box (shown when the author bio or reviewer is filled in), **Related articles** (only when the article is
   not part of a topic guide; topic guides already show "Keep exploring"), and a short care note.
8. Likes, comments, share and the existing buttons (unchanged).

## Rules worth knowing
- The FAQ block is **hidden for questions already written in the article text** (no double content). If the text has its own FAQ
  heading, the block is titled "More questions answered".
- Related articles: pinned ones first (*Pinned related articles* field, id or address), then shared tags, then same category.
  Articles with no connection are never shown. Drafts, noindex and old video rows are never shown.
- Fonts and sizes follow the global tokens in `globals.css`. The article body uses the same reading scale as the Q&A pages
  (16px text, 1.85 line height, same heading sizes). Word spacing and weight come from `--read-word-spacing` and `--read-weight`
  (Plus Jakarta Sans has a very narrow space, so paragraphs need a little extra). Set them to `0` and `400` to switch that off.

## Structured data (JSON-LD)
- `Article` or `BlogPosting` (author, reviewer, dates, word count, topic guide it belongs to, and `citation` for every source listed
  under "Sources and further reading"), `BreadcrumbList`, and `FAQPage` whenever the article has FAQ pairs (they are always on the
  page: in the FAQ block or already in the text).
- `speakable` points at the title and the quick answer box (`.speakable-answer`). It used to point at the first paragraph.
- Google no longer shows FAQ rich results (7 May 2026); the markup stays for other search engines and AI systems.

## AI files
- `llms.txt` and `llm-full.txt` now list **published, indexable articles only** (before, drafts could appear). `llm-full.txt` also
  carries category, reviewer, update date, key takeaways, sources and the FAQ answers.

## What editors fill in (Admin > Articles > the article form)
- **Quick Answer / TL;DR** (25 to 60 words works best). Left empty, the opening of the article is used.
- **Key takeaways**: 3 to 6 short factual points (up to 10, 240 characters each). Press Enter to add the next one.
- **Frequently asked questions**: question and answer rows (up to 12). Plain text.
- **Sources and further reading**: title and a full `https://` link (up to 10). A link without `https://` is refused when saving.
- Author bio, Reviewed by, Tags, **Pinned related articles** (article addresses, comma separated), Meta description, Focus keyword.
An article with none of these still works; it just shows fewer blocks. Saving cleans everything first: blank rows and repeats are
dropped, pasted HTML is removed from these text fields, and every edit now refreshes the article's **Updated** date.

## Database
- The two new article fields are `blogs.key_takeaways` (list of text) and `blogs.sources` (list of `{ title, url }`), both `jsonb`.
  Migration: `supabase/migrations/20261201000000_blog_takeaways_sources.sql`. It is safe to run more than once. **The live database
  already had these columns (checked 1 Dec 2026), so nothing needs running there**; run the file on any other copy of the database
  (staging, a fresh project) **before** deploying this code to it.
- `blogs.updated_at` already existed; the article API simply was not saving it. It is now (it is on the API's column allow-list).

## Where things live
| What | File |
|---|---|
| Heading ids, contents list, quick-answer fallback, FAQ de-duplication, related picking, save-time cleaning | `src/lib/articleExtras.ts` |
| Quick answer, takeaways, contents, FAQ, sources, author box, related, care note (server rendered) | `src/components/blog/ArticleParts.tsx`, `ArticleParts.module.css` |
| Editor rows for takeaways, FAQ and sources | `src/components/admin/ArticleListFields.tsx`, `ArticleListFields.module.css` |
| Saving articles (column allow-list, validation) | `src/app/api/blogs/route.ts` |
| Admin article form | `src/app/admin/blogs/page.tsx` |
| Article JSON-LD (Article, BreadcrumbList, FAQPage, speakable) | `src/lib/blogSeo.ts` |
| Page, metadata, related lookup, slots | `src/app/blog/[id]/page.tsx` |
| Header, breadcrumb, body, interactions, comments | `src/app/blog/[id]/BlogClient.tsx` |
| Article body typography (scoped to `.blog-article-content`) | `src/app/globals.css` (section "ARTICLE PAGE") |

## Not done
- An address that does not exist still answers with status 200 (the page says "not found" and is marked noindex).
- No readiness score for articles yet (the Q&A, glossary and video editors have one).
