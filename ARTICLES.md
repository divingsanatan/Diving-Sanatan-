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
7. After the text: **Supporting resources** (the links and downloads added in the editor, each with a PDF / Link label and an Open or Download button),
   then **Frequently asked questions** (from the *FAQ* field), **Sources and further reading** (from the *Sources* field),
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

## Admin: Admin > Articles
The admin works like Video Blogs and Questions & Answers: a **full-page list** and a **full-page tabbed editor** (there is no pop-up form any more).
(The address is still `/admin/blogs`, so bookmarks and staff permissions keep working; only the name changed from "Blogs" to "Articles".)

**List**: search, filter by status and category, sort (newest, oldest, **weakest first**), SEO / GEO / AEO / overall score per article, averages
for the live articles with the "biggest opportunities", Publish / Unpublish, View, Rewrite (SEO assistant), Delete, and **Fill empty basics for all**.
Categories are managed under Content Categories (shared with videos, Q&A and the glossary), so the old Categories tab is gone.

**Editor tabs** (the bar at the top shows the live SEO / GEO / AEO scores and "Unsaved changes"):
1. **Article**: title, page address (made from the title; a live article's old address is redirected automatically when it changes), category,
   status (Draft or Published; new articles start as Draft), author (a practitioner or someone else), publish date, reading time, featured
   section, cover image (upload and crop 16:9) with alt text, gallery images, videos, **supporting resources** (title, link, one-line description).
2. **Content**: the article text, with a live count of words, section headings and links to other pages on the site.
3. **SEO**: Google preview, focus keyword and related search phrases, SEO title and meta description (with length meters and Suggest buttons),
   canonical address, social image, markup type, noindex, and the SEO checklist.
4. **AI & answers**: Quick answer (TL;DR), Key takeaways, FAQ, Sources, entity links (Wikipedia / Wikidata), author bio, Reviewed by and
   Last reviewed, plus the GEO and AEO checklists and **Fill empty basics**.
5. **Related**: tags, topic cluster, pinned related articles (search, or auto-suggest similar ones).
6. **Preview & schema**: the generated structured data, validator links, and what an AI assistant reads from `llms.txt`.

Saving cleans everything first: blank rows and repeats are dropped, pasted HTML is removed from these text fields, a source or reference
link without `https://` is refused with a message, and every edit refreshes the article's **Updated** date and the public page at once.

## Pictures, videos and supporting resources (what saving checks)
- **Gallery pictures and videos must be real files**, not web pages. A link copied from a stock-photo page (for example `pixabay.com/photos/...`,
  `pexels.com/photo/...`, `unsplash.com/photos/...`) is refused on save with a message that says what to do: use the **Upload** button, or paste the
  direct file address. Repeats are dropped. In the editor a gallery row also shows an amber note when its address does not load as a picture.
  Articles that already have such links keep working: visitors simply do not see the empty box, and the admin still shows the link so it can be fixed.
- **Supporting resources** are saved in the `resources` column as `[{title, url, description}]` (up to 10). Each needs a link starting with `https://`
  (or a path on this site); a row with a title but no link is refused with a message, a completely empty row is dropped. For a PDF, paste the link
  to the file (for example a shared Google Drive link). `.pdf`, `.docx`, `.xlsx`... links get a **Download** button, other links get **Open**.
- **Cover image description (alt text)** is saved in `featured_image_alt` (up to 160 characters) and used on the page; if empty, the title is used.
- Uploading a video file no longer switches the article into the old "video layout". Articles keep their normal layout (key takeaways, resources,
  FAQ, author box); only older rows marked as videos use the video layout, which now shows the article's own key takeaways and resources too.
- The API only saves columns on its allow-list (`VALID_SUPABASE_BLOG_COLUMNS` in `src/app/api/blogs/route.ts`). **A new column must be added to
  that list as well as to the database**, otherwise it is silently dropped on save (this is why the cover alt text was never saved).

## Scores (Admin list and editor)
Same method as Q&A, glossary and video: three pillars of weighted checks that each add up to 100, blended 40 / 35 / 25 into an overall score.
- **SEO**: SEO title and meta description lengths, focus keyword (in title, description, address, first 100 words), 600+ words, 3+ section
  headings, 2+ links to other pages on the site, cover image and alt text, tags, clean address, live and not noindex.
- **GEO** (AI citations): quick answer of 30 to 70 words that names its subject and leads with the point, 3+ key takeaways, 2+ valid sources,
  an entity link, a named reviewer within 12 months, author bio, 2+ FAQ, 800+ words, published or updated within 12 months.
- **AEO** (answers and voice): quick answer of 40 to 60 words that can be read aloud, a question-style title or heading, takeaways list, 3+ sections
  for jump links, 2+ FAQ, 2+ pinned related articles or 3+ tags, 300+ words.
**Fill empty basics** (one article in the editor, or all articles from the list) fills ONLY empty fields: quick answer, focus keyword, SEO
title, meta description and cover alt text. It never changes what is already written and does not change the "Updated" date.

## Addresses that do not exist (404)
`/blog/<name>` for an article that does not exist (or is a draft) now returns a **real 404 status** with a friendly page, not "200 OK".
- The page itself cannot do this (the site-wide loading screen makes pages stream, so the "200" is sent before the page knows), so the
  check lives in `src/middleware.ts`, which already looks up redirects. It keeps the list of published article addresses for up to a minute.
- It is deliberately cautious: it only judges `/blog/<one name>` (never `/blog/glossary`, `quora-qa`, `video-transcripts`, `topics`, `pillar`,
  `case-studies`), it re-checks the database before declaring something missing, and **any doubt** (database error, timeout, 1,000 or more
  published articles) lets the request through to the normal page. A database outage gives a temporary error (500), never a 404 that a
  search engine would remember.
- A brand-new article can show 404 for up to about 10 seconds after it is published if its address was requested just before.
- Every other unknown address on the site now gets the same branded 404 page (`src/app/not-found.tsx`).
- Old addresses of renamed articles are redirected (301) before this check runs, via the same redirects table the other content types use.

## Database
- The new article fields are `blogs.key_takeaways` (list of text), `blogs.sources` (list of `{ title, url }`), `blogs.same_as` (entity links),
  `blogs.secondary_keywords` (related search phrases), all `jsonb`, and `blogs.last_reviewed` (a date).
  Migration: `supabase/migrations/20261201000000_blog_takeaways_sources.sql`. It is safe to run more than once. **The live database
  already had these columns (checked 1 Dec 2026), so nothing needs running there**; run the file on any other copy of the database
  (staging, a fresh project) **before** deploying this code to it.
- New articles were always published, even when saved as a draft. A draft now stays a draft (only a super admin can pick other states).
- `blogs.updated_at` already existed; the article API simply was not saving it. It is now (it is on the API's column allow-list).

## Where things live
| What | File |
|---|---|
| Heading ids, contents list, quick-answer fallback, FAQ de-duplication, related picking, save-time cleaning | `src/lib/articleExtras.ts` |
| Quick answer, takeaways, contents, FAQ, sources, author box, related, care note (server rendered) | `src/components/blog/ArticleParts.tsx`, `ArticleParts.module.css` |
| Editor rows for takeaways, FAQ and sources | `src/components/admin/ArticleListFields.tsx`, `ArticleListFields.module.css` |
| Saving articles (column allow-list, validation, redirect on address change) | `src/app/api/blogs/route.ts` |
| Fill empty basics for all articles | `src/app/api/blogs/bulk-seo/route.ts` |
| SEO / GEO / AEO score, fill-blanks logic | `src/lib/articleScore.ts` |
| Immediate refresh of public pages after an edit | `src/lib/articleRevalidate.ts` |
| Admin list page | `src/app/admin/blogs/page.tsx` |
| Admin editor (tabs), its small parts and its API calls | `src/app/admin/blogs/ArticleEditor.tsx`, `EditorParts.tsx`, `articleApi.ts` |
| Real 404 for missing articles | `src/middleware.ts`, `src/app/not-found.tsx`, `src/app/blog/[id]/not-found.tsx` |
| Article JSON-LD (Article, BreadcrumbList, FAQPage, speakable) | `src/lib/blogSeo.ts` |
| Page, metadata, related lookup, slots | `src/app/blog/[id]/page.tsx` |
| Header, breadcrumb, body, interactions, comments | `src/app/blog/[id]/BlogClient.tsx` |
| Article body typography (scoped to `.blog-article-content`) | `src/app/globals.css` (section "ARTICLE PAGE") |

## Not done
- A one-off check that sends an alert when many live articles fall below a score (the list already shows the weakest first).
