# SEO, AEO and GEO checks (21 Nov 2026)

Checked on a local copy of the built site with sample data: titles, canonical links, robots rules, headings,
structured data, text present in the server HTML, redirects, noindex headers and the sitemap.

## Fixed in code
- Service pages (/services/<id>) used to send visitors straight to the booking page. They are now real pages
  (details, benefits, process, real reviews, Book button) with Service markup. Ratings come only from real review rows.
- Practitioner list and profile pages, and the services lists, are now built on the server with titles, canonical links
  and structured data. Every service and profile has a plain link to it.
- Blog articles are built on the server with Article markup; titles no longer get the brand name twice.
- Site-wide Organization and WebSite markup now use one brand name ("Diving Sanatan") and link the YouTube channel.
- robots.txt: one clear list of private areas for all crawlers, search and AI bots (incl. OAI-SearchBot, Claude-SearchBot,
  Perplexity-User, Applebot), and the sitemap address.
- Private pages (admin, api, profile, cart, checkout, booking, search, order pages, topic previews) get noindex on the page
  and in the response header.
- Sitemap: only published pages, real edit dates (no "today" on every page), no duplicates, no /booking, practitioners added,
  articles listed at the same address they name as canonical.
- /services/explore (a copy of /explore-services) now redirects there. Explore-services has a main heading.
- Canonical links added to home, about, contact, services, reviews, privacy, gurus.
- Search descriptions are always cleaned to plain text (no tags, markdown, emoji).

## Fixed in the database
- 3 blog meta descriptions held raw HTML and markdown. Cleaned. Two over-long or broken page titles shortened.

## Removed completely (22 Nov 2026)
- Case studies and comparison pages: pages, API, menu and footer links, types and the unused media carousel.
  Old addresses (/blog/case-studies, /blog/comparison, /comparisons) permanently redirect to /blog.

## Article fixes (database)
- The main Tantra article was pasted with markdown marks and had no real headings. It now has 14 section headings, 16
  sub-headings and proper lists; every word was checked to be unchanged. The original is kept in the table blog_content_backups.
- TL;DRs written for the three articles that had none. Empty headings, stray editor comments and a self-link were cleaned.

## Still open
- Service records look like sample data. Replace with real details when you work on the services pages.
- Vercel: www.divingsanatan.online is added and redirects (308) to the main address. It starts working once the DNS record
  below is added at Namecheap.

## Deleting old files from the repo (they are no longer used)
src/app/blog/case-studies/  src/app/blog/comparison/  src/app/api/comparisons/  src/components/ui/MediaCarousel.tsx
supabase/migrations/20260625000000_comparison_pages.sql  src/app/blog/BlogListingClient.tsx  src/app/blog/pillar/PillarListingClient.tsx

## One category list for all content (25 Nov 2026)
- Articles, video blogs, questions and glossary terms now share ONE category list: Admin > Content Categories (add, rename, delete).
  Renaming moves every piece of content to the new name; a category still in use cannot be deleted.
- Services keep their own list (Admin > Service Categories).
- The editors for questions, videos and glossary terms now pick from the shared list (no free typing).
- Sidebar fix: the Glossary, Questions and Videos items were stacking their icon above the text. Fixed.

## FAQ merged into Questions & Answers in the admin too (25 Nov 2026)
- Admin has one section: Questions & Answers. The FAQ menu item and screens are gone; /admin/faq goes to it.
- Checked before removing: all 8 FAQs already exist as published questions, none had an "in-depth explanation", none had
  drafts or reviews, so nothing was lost. The old faqs table is kept as a backup.
- The Q&A admin gained what the FAQ admin had and it lacked: a sort menu (newest, recently updated, oldest, weakest score) and a Reviewed column.
- Old public addresses /blog/faq and /blog/faq/<name> permanently redirect to /blog/quora-qa and /blog/quora-qa/<name>.

## Video page, admin freshness and private data (26 Nov 2026)
- Video page: the player is always exactly 9:16 (Shorts) or 16:9, on desktop and phone, with a black background; headings and lists use
  the same fonts and weights as the rest of the site; share buttons are centred; transcript rows line up; "Open on YouTube" removed.
- Admin lists (practitioners, services, service categories, articles, shared categories) are no longer kept by the web host's shared cache,
  so a save shows on the next load. Editors for videos and questions show "All changes saved".
- Visitors now get published items only: the public practitioner list no longer includes email addresses, internal account ids or
  unapproved profiles, and ?admin_view=true only works for a signed-in panel user (it used to expose drafts to anyone).

## Articles aligned with the other blogs (30 Nov 2026)
- Article pages now have a quick answer, an "In this article" list, a visible FAQ, an author / reviewer box, related articles, a care
  note and an "Updated" date, all in the server HTML. Details and rules: ARTICLES.md.
- Article markup: FAQPage whenever FAQ pairs exist, speakable now points at the quick answer, breadcrumb on the page matches the markup.
- llms.txt and llm-full.txt: articles are now filtered to published, indexable ones (drafts could be listed before).
- Article body and header follow the same type scale as the Q&A pages and the global fonts.
- Articles now also have **Key takeaways** and **Sources and further reading** (editable in Admin > Articles, with the FAQ rows and the
  pinned-related field that had no input before). Sources are added to the Article markup as `citation` and both lists go into llm-full.txt.
- The article API now saves `updated_at`, so the visible "Updated" date and the sitemap's last-modified date follow real edits.
- The shared Q&A / glossary stylesheet got the same reading spacing and weight as the video and article pages (see TYPOGRAPHY.md), so all
  four page types read the same.
- **Articles admin** now follows the Video / Q&A flow (full-page list and tabbed editor, no pop-up) with SEO / GEO / AEO scores, "fill empty
  basics", entity links, related phrases and a last-reviewed date. "Blogs" is renamed "Articles" across the admin. See ARTICLES.md.
- **Missing article addresses** return a real 404 (before: "200 OK" with a not-found message). A renamed live article keeps its old address
  working with a 301 redirect. New articles saved as drafts stay drafts (before: always published).

