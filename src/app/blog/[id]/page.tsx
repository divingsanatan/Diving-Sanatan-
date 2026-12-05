/* eslint-disable @typescript-eslint/no-explicit-any */
import { cache } from "react";
import { notFound } from "next/navigation";
import BlogDetailsPage from "./BlogClient";
import { Metadata } from "next";
import { supabaseServer } from "@/utils/supabaseServer";
import { getDb } from "@/utils/db";
import { slugify } from "@/utils/slugify";
import { jsonLdString } from "@/lib/shopServer";
import { blogDescription, blogImageUrl, blogIsNoindex, blogJsonLd, blogUrl, cleanSnippet, type BlogRow } from "@/lib/blogSeo";
import { addHeadingIds, cleanTakeaways, displayResources, displaySources, extractToc, showableMedia, faqsNotInBody, hasFaqHeading, pickRelated, quickAnswerFor } from "@/lib/articleExtras";
import { getTrailFor } from "@/lib/topicsServer";
import { TopicBadge, TopicTrail } from "@/components/blog/TopicTrail";
import { ArticleAfterBody, ArticleQuickAnswer, ArticleResources, ArticleTakeaways, ArticleToc, type RelatedArticle } from "@/components/blog/ArticleParts";

// Articles are now built on the server (so search and AI crawlers receive the full text),
// and refreshed at most once a minute.
export const revalidate = 60;
export const dynamicParams = true;

// Prebuild the published articles; new ones are built on first visit and refreshed every minute.
export async function generateStaticParams() {
  try {
    const { data } = await supabaseServer.from("blogs").select("id, slug").eq("approval_status", "published").limit(200);
    return (data || []).map((b: { id: string; slug?: string }) => ({ id: b.slug || b.id }));
  } catch {
    return [];
  }
}

interface PageProps {
  params: Promise<{ id: string }>;
}

/** Find a published article by id or address, in the same shape the blog API returns. Shared by the page and its metadata. */
const loadBlog = cache(async (id: string): Promise<(BlogRow & Record<string, any>) | null> => {
  let blog: any = null;
  // Did the database answer? "Answered, and there is no such article" is a real 404; "could not reach the database" is not.
  let dbFailed = false;
  try {
    const { data: match, error } = await supabaseServer
      .from("blogs")
      .select("*")
      .eq("approval_status", "published")
      .or(`id.eq.${id},slug.eq.${id}`);
    if (error) throw error;
    if (match && match.length > 0) {
      blog = match[0];
    } else {
      const { data: allBlogs, error: listError } = await supabaseServer.from("blogs").select("*").eq("approval_status", "published");
      if (listError) throw listError;
      blog = (allBlogs || []).find((b: any) => b.id === id || b.slug === id || slugify(b.slug || b.title || "") === id) || null;
    }
  } catch (err) {
    dbFailed = true;
    console.error("loadBlog failed:", err);
  }
  if (!blog) {
    const localDb = getDb();
    blog = localDb.blogs?.find((b: any) => b.id === id || b.slug === id || slugify(b.slug || b.title || "") === id) || null;
  }
  if (!blog) {
    // A temporary database problem must never turn into a cached 404 for a good article: fail this request instead
    // (the last good copy of the page keeps being served), and only a confirmed "not found" returns null.
    if (dbFailed) throw new Error("Article lookup failed: the database could not be reached.");
    return null;
  }
  return {
    ...blog,
    slug: blog.slug || slugify(blog.title) || blog.id,
    readTime: blog.read_time || blog.readTime,
    images: showableMedia(blog.images),
    videos: showableMedia(blog.videos),
  };
});

/**
 * Up to three related articles: the editor's pinned ones first, then shared tags, then the same category.
 * Falls back to the local data file when the database cannot be reached, like loadBlog does.
 */
const loadRelated = cache(async (blog: BlogRow & Record<string, any>): Promise<RelatedArticle[]> => {
  let rows: any[] = [];
  try {
    const { data } = await supabaseServer
      .from("blogs")
      .select("id, slug, title, category, tags, tldr, meta_description, date, content_type, robots_directive")
      .eq("approval_status", "published")
      .neq("id", blog.id)
      .limit(80);
    rows = data || [];
  } catch {
    rows = [];
  }
  if (!rows.length) {
    rows = ((getDb().blogs as any[]) || []).filter((b) => b.id !== blog.id && (b.approval_status || "published") === "published");
  }
  const candidates = rows
    .filter((b) => b.title && b.content_type !== "video" && !blogIsNoindex(b))
    .map((b) => ({ ...b, slug: b.slug || slugify(b.title) || b.id }));
  return pickRelated(
    { id: blog.id, slug: blog.slug, category: blog.category, tags: blog.tags, pinned: blog.pinned_related_articles },
    candidates
  ).map((b: any) => ({ id: b.id, slug: b.slug, title: b.title, snippet: cleanSnippet(b.tldr || b.meta_description || "", 130) }));
});

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  try {
    const blog = await loadBlog(id);
    if (!blog) {
      return {
        title: { absolute: "Article Not Found | Diving Sanatan" },
        description: "The requested spiritual wellness article could not be resolved from our database.",
        robots: { index: false, follow: false },
      };
    }
    const description = blogDescription(blog);
    const rawTitle = (blog.meta_title || "").trim() || `${blog.title} | ${blog.category}`;
    // the site template adds " | Diving Sanatan"; do not add it twice
    const title = /diving sanatan/i.test(rawTitle) ? { absolute: rawTitle } : rawTitle;
    const image = blogImageUrl(blog);
    return {
      title,
      description,
      alternates: { canonical: (blog.canonical_url || "").trim() || blogUrl(blog) },
      robots: blogIsNoindex(blog) ? { index: false, follow: true } : { index: true, follow: true },
      keywords: [blog.focus_keyword, ...(Array.isArray(blog.secondary_keywords) ? blog.secondary_keywords : []), blog.category, ...(blog.tags || []), "Diving Sanatan", blog.author || "Diving Sanatan Team"].filter(Boolean) as string[],
      openGraph: {
        title: blog.meta_title || blog.title,
        description,
        type: "article",
        url: blogUrl(blog),
        siteName: "Diving Sanatan",
        authors: [blog.author || "Diving Sanatan Team"],
        ...(image ? { images: [{ url: image, alt: blog.featured_image_alt || blog.title }] } : {}),
        ...(blog.date ? { publishedTime: new Date(blog.date).toISOString() } : {}),
        ...(blog.updated_at ? { modifiedTime: new Date(blog.updated_at).toISOString() } : {}),
      },
      twitter: { card: image ? "summary_large_image" : "summary", title: blog.meta_title || blog.title, description, ...(image ? { images: [image] } : {}) },
    };
  } catch (err) {
    console.error("Failed to generate dynamic blog metadata:", err);
    return {
      title: { absolute: "Spiritual Healing Wisdom Blog | Diving Sanatan" },
      description: "Read insightful guides on holistic therapy, energy medicine, chakra healing, and natural healing methods.",
    };
  }
}

export default async function Page({ params }: PageProps) {
  const { id } = await params;
  const blog = await loadBlog(id);
  if (!blog) notFound(); // a real 404 status, so search engines drop the address

  const trail = await getTrailFor("blog", blog.slug || id);
  const ld = blogJsonLd(blog, trail ? { slug: trail.topic.slug, title: trail.topic.title } : null);

  // Server-built parts of the article (they are in the HTML crawlers receive). See ARTICLES.md.
  const quickAnswer = quickAnswerFor(blog.tldr, blog.content);
  const takeaways = cleanTakeaways(blog.key_takeaways);
  const sources = displaySources(blog.sources);
  const resources = displayResources(blog.resources);
  const toc = extractToc(addHeadingIds(blog.content || ""));
  const faqs = faqsNotInBody(blog.faq_pairs, blog.content);
  // Articles that belong to a topic guide already get "more on this topic" from the trail below.
  const related = trail ? [] : await loadRelated(blog);

  return (
    <>
      <TopicBadge trail={trail} />
      <BlogDetailsPage
        initialBlog={blog as any}
        slots={{
          quickAnswer: <ArticleQuickAnswer text={quickAnswer} />,
          takeaways: <ArticleTakeaways items={takeaways} />,
          toc: <ArticleToc items={toc} />,
          resources: <ArticleResources items={resources} />,
          afterBody: (
            <ArticleAfterBody faqs={faqs} faqTitle={hasFaqHeading(blog.content) ? "More questions answered" : undefined} sources={sources} author={blog.author || ""} authorBio={blog.author_bio} reviewedBy={blog.reviewed_by} lastReviewed={blog.last_reviewed} related={related} />
          ),
        }}
      />
      <TopicTrail trail={trail} currentTitle={blog.title} currentUrl={blogUrl(blog)} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(ld) }} />
    </>
  );
}

