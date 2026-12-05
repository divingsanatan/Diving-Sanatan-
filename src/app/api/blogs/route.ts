import { wantsAdminView } from "@/utils/adminView";
import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/utils/supabaseServer";
import { slugify } from "@/utils/slugify";
import { invalidateServerCache } from "@/utils/serverCache";
import { requirePanel } from "@/utils/authSession";
import { revalidateArticles } from "@/lib/articleRevalidate";

import { cleanDate, cleanKeywords, cleanMediaList, cleanResources, cleanSources, cleanTakeaways, cleanUrlList, normalizeFaqPairs, showableMedia } from "@/lib/articleExtras";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const VALID_SUPABASE_BLOG_COLUMNS = new Set([
  "id", "slug", "title", "category", "author", "content", "date", "read_time",
  "image", "images", "videos", "section", "is_show_featured_page", "views",
  "approval_status", "content_type", "content_format", "meta_title",
  "meta_description", "focus_keyword", "canonical_url", "robots_directive",
  "author_bio", "reviewed_by", "faq_pairs", "tldr", "pillar_cluster",
  "og_image_override", "moderation_status", "video_embed_url",
  "video_transcript", "tags", "pinned_related_articles",
  "key_takeaways", "sources", "same_as", "secondary_keywords", "last_reviewed", "updated_at",
  // These columns exist in the database but were missing from this list, so they were silently dropped on every save
  "featured_image_alt", "schema_type", "resources"
]);

/** Cover image description: plain one-line text, at most 160 characters (the editor's limit). */
const cleanAlt = (v: unknown): string => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, 160) : "");

function sanitizeForSupabase(obj: Record<string, any>) {
  const sanitized: Record<string, any> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (VALID_SUPABASE_BLOG_COLUMNS.has(key) && value !== undefined) {
      sanitized[key] = value;
    }
  }
  return sanitized;
}

/**
 * GET Handler - Retrieves blog posts directly from Supabase database
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    const category = searchParams.get("category");
    const section = searchParams.get("section");
    // Drafts and pending articles are visible only to signed-in panel users.
    const adminView = wantsAdminView(req) ? "true" : "";

    const excludePillar = searchParams.get("exclude_pillar");

    const headers = {
      "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
    };

    if (id) {
      // 1. Query Supabase directly by ID (or fallback by slug for public single blog view)
      let query = supabaseServer.from("blogs").select("*").eq("id", id);
      if (adminView !== "true") {
        query = query.eq("approval_status", "published");
      }
      
      let { data, error } = await query.maybeSingle();

      if (!data) {
        // Fallback check by slug
        let slugQuery = supabaseServer.from("blogs").select("*").eq("slug", id);
        if (adminView !== "true") {
          slugQuery = slugQuery.eq("approval_status", "published");
        }
        const { data: slugData } = await slugQuery.maybeSingle();
        data = slugData;
      }

      if (error) {
        console.error("Supabase GET single blog error:", error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500, headers });
      }

      if (!data) {
        return NextResponse.json({ success: false, error: "Blog post not found" }, { status: 404, headers });
      }

      const formatted = {
        ...data,
        slug: data.slug || slugify(data.title) || data.id,
        readTime: data.read_time || data.readTime,
        // visitors only get pictures and videos that can be shown; the admin view keeps everything so bad links can be fixed
        images: adminView === "true" ? (Array.isArray(data.images) ? data.images : []) : showableMedia(data.images),
        videos: adminView === "true" ? (Array.isArray(data.videos) ? data.videos : []) : showableMedia(data.videos),
      };

      return NextResponse.json({ success: true, data: formatted }, { headers });
    }

    // List query directly from Supabase
    let query = supabaseServer.from("blogs").select("*");
    if (adminView !== "true") {
      query = query.eq("approval_status", "published");
    }
    if (category && category !== "all") {
      query = query.ilike("category", category);
    }
    if (section) {
      query = query.ilike("section", section);
    }

    const { data: blogs, error } = await query.order("date", { ascending: false });

    if (error) {
      console.error("Supabase GET blogs list error:", error);
      return NextResponse.json({ success: false, error: error.message }, { status: 500, headers });
    }

    let formattedBlogs = (blogs || []).map((blog: any) => ({
      ...blog,
      slug: blog.slug || slugify(blog.title) || blog.id,
      readTime: blog.read_time || blog.readTime,
      images: adminView === "true" ? (Array.isArray(blog.images) ? blog.images : []) : showableMedia(blog.images),
      videos: adminView === "true" ? (Array.isArray(blog.videos) ? blog.videos : []) : showableMedia(blog.videos),
    }));

    if (excludePillar === "true") {
      formattedBlogs = formattedBlogs.filter((blog: any) => {
        const cat = (blog.category || "").toLowerCase();
        const sec = (blog.section || "").toLowerCase();
        const ct = (blog.content_type || "").toLowerCase();
        return !cat.includes("pillar") && !sec.includes("pillar") && !ct.includes("pillar");
      });
    }

    return NextResponse.json({ success: true, data: formattedBlogs }, { headers });
  } catch (error: any) {
    console.error("GET BLOG ERROR:", error);
    return NextResponse.json({ success: false, error: String(error?.message || error) }, { status: 500 });
  }
}

/**
 * POST Handler - Creates a new blog post directly in Supabase database
 */
export async function POST(req: NextRequest) {
  const auth = requirePanel(req);
  if (!auth.ok) return auth.response;
  const role = auth.user.role; // verified session role (never trust the request body)
  try {
    const body = await req.json();
    const {
      title, slug, category, author, content, date, readTime, image, images, videos, section, is_show_featured_page, role: _clientRole, approval_status,
      meta_title, meta_description, focus_keyword, canonical_url, robots_directive,
      author_bio, reviewed_by, last_reviewed, tldr, key_takeaways, sources, resources, same_as, secondary_keywords, content_type, content_format, schema_type, faq_pairs,
      featured_image_alt, og_image_override, video_embed_url, video_transcript, tags, pillar_cluster, pinned_related_articles, status
    } = body;
    
    if (!title || !category || !author || !content || !date || !readTime) {
      return NextResponse.json({ success: false, error: "Missing required blog fields" }, { status: 400 });
    }
    const cleanedSources = cleanSources(sources);
    const cleanedSameAs = cleanUrlList(same_as);
    const cleanedResources = cleanResources(resources);
    const cleanedImages = cleanMediaList(images, "picture");
    const cleanedVideos = cleanMediaList(videos, "video", 10);
    const listErrors = [...cleanedSources.errors, ...cleanedSameAs.errors, ...cleanedResources.errors, ...cleanedImages.errors, ...cleanedVideos.errors];
    if (listErrors.length) {
      return NextResponse.json({ success: false, error: listErrors.join(" ") }, { status: 400 });
    }

    const finalSlug = slug ? slugify(slug) : slugify(title);
    const nowISO = new Date().toISOString();
    const blogId = `bl-${Math.random().toString(36).substring(2, 9)}`;
    
    const newBlogDb = {
      id: blogId,
      slug: finalSlug,
      title,
      category,
      author,
      content,
      date,
      read_time: readTime,
      image: image || "",
      images: cleanedImages.urls,
      videos: cleanedVideos.urls,
      section: section || null,
      is_show_featured_page: is_show_featured_page !== undefined ? is_show_featured_page : true,
      // a draft stays a draft; only a super admin can choose other states (before, new articles were always published)
      approval_status: role === "super_admin" ? (approval_status || status || "published") : (status === "draft" ? "draft" : "published"),
      meta_title: meta_title || title,
      meta_description: meta_description || (content ? content.replace(/<[^>]*>/g, " ").substring(0, 160) : ""),
      focus_keyword: focus_keyword || "",
      canonical_url: canonical_url || `https://divingsanatan.online/blog/${finalSlug}`,
      robots_directive: robots_directive || "index, follow",
      author_bio: author_bio || "",
      reviewed_by: reviewed_by || "",
      tldr: tldr || "",
      key_takeaways: cleanTakeaways(key_takeaways),
      sources: cleanedSources.sources,
      resources: cleanedResources.resources,
      same_as: cleanedSameAs.urls,
      secondary_keywords: cleanKeywords(secondary_keywords),
      last_reviewed: cleanDate(last_reviewed),
      content_type: content_type || "normal",
      content_format: content_format || "plain_text",
      schema_type: schema_type || "Article",
      faq_pairs: normalizeFaqPairs(faq_pairs),
      featured_image_alt: cleanAlt(featured_image_alt) || title,
      og_image_override: og_image_override || image || "",
      video_embed_url: video_embed_url || "",
      video_transcript: video_transcript || "",
      tags: Array.isArray(tags) ? tags : [],
      pillar_cluster: pillar_cluster || "",
      pinned_related_articles: Array.isArray(pinned_related_articles) ? pinned_related_articles : [],
      updated_at: nowISO,
    };

    const sanitizedDb = sanitizeForSupabase(newBlogDb);
    
    const { data, error } = await supabaseServer
      .from("blogs")
      .insert([sanitizedDb])
      .select()
      .single();

    if (error) {
      console.error("Supabase insert error for blogs:", error);
      return NextResponse.json({
        success: false,
        error: `Database insertion failed: ${error.message}`
      }, { status: 500 });
    }

    // Sync into pillar_guides table in Supabase if category/section is pillar
    const isPillar = 
      category?.toLowerCase().includes("pillar") ||
      section?.toLowerCase().includes("pillar") ||
      Boolean(pillar_cluster?.trim());

    if (isPillar) {
      const pillarGuideItem = {
        id: blogId,
        slug: finalSlug,
        title: title.trim(),
        description: (content ? content.replace(/<[^>]*>/g, " ").substring(0, 160) : "").trim(),
        category: category || "Pillar Guide",
        readTime: readTime || "1 Articles",
        image: image || "",
        articles: [
          {
            title: title.trim(),
            link: `/blog/${finalSlug}`,
            readTime: readTime || "5 Min Read"
          }
        ]
      };

      try {
        await supabaseServer.from("pillar_guides").upsert([pillarGuideItem]);
      } catch {
        // Ignore if table does not exist
      }
    }

    invalidateServerCache("blog");
    invalidateServerCache("pillar");
    revalidateArticles([data.slug, finalSlug]);

    const mapped = {
      ...data,
      slug: data.slug || finalSlug,
      readTime: data.read_time || readTime,
    };

    return NextResponse.json({ success: true, data: mapped }, { status: 201 });
  } catch (error: any) {
    console.error("POST BLOG ERROR:", error);
    return NextResponse.json({ success: false, error: error.message || "Failed to create blog" }, { status: 500 });
  }
}

/**
 * PUT Handler - Updates a blog post directly in Supabase database
 */
export async function PUT(req: NextRequest) {
  const auth = requirePanel(req);
  if (!auth.ok) return auth.response;
  const role = auth.user.role; // verified session role (never trust the request body)
  try {
    const body = await req.json();
    const {
      id, slug, title, category, author, content, date, readTime, image, images, videos, section, is_show_featured_page, role: _clientRole, approval_status,
      meta_title, meta_description, focus_keyword, canonical_url, robots_directive,
      author_bio, reviewed_by, last_reviewed, tldr, key_takeaways, sources, resources, same_as, secondary_keywords, content_type, content_format, schema_type, faq_pairs,
      featured_image_alt, og_image_override, video_embed_url, video_transcript, tags, pillar_cluster, pinned_related_articles, status
    } = body;
    
    if (!id) {
      return NextResponse.json({ success: false, error: "Blog ID is required" }, { status: 400 });
    }
    
    const nowISO = new Date().toISOString();
    const updates: any = { updated_at: nowISO };

    if (slug !== undefined) {
      const cleanSlug = slugify(slug);
      if (cleanSlug) updates.slug = cleanSlug; // an empty address is never saved
    }
    if (title !== undefined) updates.title = title;
    if (category !== undefined) updates.category = category;
    if (author !== undefined) updates.author = author;
    if (content !== undefined) updates.content = content;
    if (date !== undefined) updates.date = date;
    if (readTime !== undefined) updates.read_time = readTime;
    if (image !== undefined) updates.image = image;
    if (images !== undefined) {
      const cleanedImages = cleanMediaList(images, "picture");
      if (cleanedImages.errors.length) {
        return NextResponse.json({ success: false, error: cleanedImages.errors.join(" ") }, { status: 400 });
      }
      updates.images = cleanedImages.urls;
    }
    if (videos !== undefined) {
      const cleanedVideos = cleanMediaList(videos, "video", 10);
      if (cleanedVideos.errors.length) {
        return NextResponse.json({ success: false, error: cleanedVideos.errors.join(" ") }, { status: 400 });
      }
      updates.videos = cleanedVideos.urls;
    }
    if (section !== undefined) updates.section = section;
    if (is_show_featured_page !== undefined) updates.is_show_featured_page = is_show_featured_page;

    if (meta_title !== undefined) updates.meta_title = meta_title;
    if (meta_description !== undefined) updates.meta_description = meta_description;
    if (focus_keyword !== undefined) updates.focus_keyword = focus_keyword;
    if (canonical_url !== undefined) updates.canonical_url = canonical_url;
    if (robots_directive !== undefined) updates.robots_directive = robots_directive;
    if (author_bio !== undefined) updates.author_bio = author_bio;
    if (reviewed_by !== undefined) updates.reviewed_by = reviewed_by;
    if (tldr !== undefined) updates.tldr = tldr;
    if (key_takeaways !== undefined) updates.key_takeaways = cleanTakeaways(key_takeaways);
    if (sources !== undefined) {
      const cleanedSources = cleanSources(sources);
      if (cleanedSources.errors.length) {
        return NextResponse.json({ success: false, error: cleanedSources.errors.join(" ") }, { status: 400 });
      }
      updates.sources = cleanedSources.sources;
    }
    if (resources !== undefined) {
      const cleanedResources = cleanResources(resources);
      if (cleanedResources.errors.length) {
        return NextResponse.json({ success: false, error: cleanedResources.errors.join(" ") }, { status: 400 });
      }
      updates.resources = cleanedResources.resources;
    }
    if (same_as !== undefined) {
      const cleanedSameAs = cleanUrlList(same_as);
      if (cleanedSameAs.errors.length) {
        return NextResponse.json({ success: false, error: cleanedSameAs.errors.join(" ") }, { status: 400 });
      }
      updates.same_as = cleanedSameAs.urls;
    }
    if (secondary_keywords !== undefined) updates.secondary_keywords = cleanKeywords(secondary_keywords);
    if (last_reviewed !== undefined) updates.last_reviewed = cleanDate(last_reviewed);
    if (content_type !== undefined) updates.content_type = content_type;
    if (content_format !== undefined) updates.content_format = content_format;
    if (schema_type !== undefined) updates.schema_type = schema_type;
    if (faq_pairs !== undefined) updates.faq_pairs = normalizeFaqPairs(faq_pairs);
    if (featured_image_alt !== undefined) updates.featured_image_alt = cleanAlt(featured_image_alt);
    if (og_image_override !== undefined) updates.og_image_override = og_image_override;
    if (video_embed_url !== undefined) updates.video_embed_url = video_embed_url;
    if (video_transcript !== undefined) updates.video_transcript = video_transcript;
    if (tags !== undefined) updates.tags = Array.isArray(tags) ? tags : [];
    if (pillar_cluster !== undefined) updates.pillar_cluster = pillar_cluster;
    if (pinned_related_articles !== undefined) updates.pinned_related_articles = Array.isArray(pinned_related_articles) ? pinned_related_articles : [];
    
    if (role === "super_admin" && approval_status) {
      updates.approval_status = approval_status;
    } else if (approval_status) {
      updates.approval_status = approval_status;
    } else if (status) {
      updates.approval_status = status;
    } else if (role !== "super_admin") {
      updates.approval_status = "published";
    }
    
    const sanitizedUpdates = sanitizeForSupabase(updates);

    // the address before this edit, so a changed address of a live article can keep its old links working
    const { data: existing } = await supabaseServer.from("blogs").select("id, slug, approval_status").eq("id", id).maybeSingle();

    const { data, error } = await supabaseServer
      .from("blogs")
      .update(sanitizedUpdates)
      .eq("id", id)
      .select()
      .single();

    if (error) {
      console.error("Supabase update error for blog:", error);
      return NextResponse.json({
        success: false,
        error: `Database update failed: ${error.message}`
      }, { status: 500 });
    }

    if (!data) {
      return NextResponse.json({
        success: false,
        error: `No blog found with ID: ${id}`
      }, { status: 404 });
    }

    // Sync into pillar_guides table in Supabase if category/section is pillar
    const isPillar = 
      data.category?.toLowerCase().includes("pillar") ||
      data.section?.toLowerCase().includes("pillar") ||
      Boolean(data.pillar_cluster?.trim());

    if (isPillar) {
      const pillarGuideItem = {
        id: data.id,
        slug: data.slug || data.id,
        title: data.title,
        description: data.content ? data.content.replace(/<[^>]*>/g, " ").substring(0, 160) : "",
        category: data.category || "Pillar Guide",
        readTime: data.read_time || "1 Articles",
        image: data.image || "",
        articles: [
          {
            title: data.title,
            link: `/blog/${data.slug || data.id}`,
            readTime: data.read_time || "5 Min Read"
          }
        ]
      };

      try {
        await supabaseServer.from("pillar_guides").upsert([pillarGuideItem]);
      } catch {
        // Ignore
      }
    }

    const mapped = {
      ...data,
      slug: data.slug || updates.slug,
      readTime: data.read_time || readTime,
    };
    
    // Address changed on a live article: send the old address to the new one (301), like videos, Q&A and the glossary do
    const oldSlug = existing ? existing.slug || existing.id : null;
    const newSlug = data.slug || data.id;
    const slugChanged = !!oldSlug && oldSlug !== newSlug;
    if (slugChanged) {
      try {
        await supabaseServer.from("redirects").delete().eq("source_path", `/blog/${newSlug}`);
        if (existing?.approval_status === "published") {
          await supabaseServer
            .from("redirects")
            .upsert({ source_path: `/blog/${oldSlug}`, target_path: `/blog/${newSlug}`, status_code: 301 }, { onConflict: "source_path" });
        }
      } catch {
        // the article is saved either way; the redirect is a bonus
      }
    }

    invalidateServerCache("blog");
    invalidateServerCache("pillar");
    revalidateArticles([data.slug, updates.slug, id, oldSlug]);
    return NextResponse.json({ success: true, data: mapped, redirectCreated: slugChanged && existing?.approval_status === "published" });
  } catch (error: any) {
    console.error("PUT BLOG ERROR:", error);
    return NextResponse.json({ success: false, error: error.message || "Failed to update blog" }, { status: 500 });
  }
}

/**
 * DELETE Handler - Removes a blog post directly from Supabase database matched strictly by ID
 */
export async function DELETE(req: NextRequest) {
  const auth = requirePanel(req);
  if (!auth.ok) return auth.response;
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    
    if (!id) {
      return NextResponse.json({ success: false, error: "Blog ID is required" }, { status: 400 });
    }

    // Delete by ID or slug
    let { data, error } = await supabaseServer
      .from("blogs")
      .delete()
      .eq("id", id)
      .select();

    if (!data || data.length === 0) {
      const slugRes = await supabaseServer
        .from("blogs")
        .delete()
        .eq("slug", id)
        .select();
      if (!slugRes.error && slugRes.data && slugRes.data.length > 0) {
        error = null;
      }
    }

    if (error) {
      console.error("Supabase delete error for blog:", error);
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    // Cascade remove from Supabase pillar_guides table if present
    try {
      await supabaseServer.from("pillar_guides").delete().eq("id", id);
      await supabaseServer.from("pillar_guides").delete().eq("slug", id);
    } catch {
      // Ignore
    }

    invalidateServerCache("blog");
    invalidateServerCache("pillar");
    revalidateArticles([id]);
    return NextResponse.json({ success: true, message: "Blog post removed successfully from database" });
  } catch (error: any) {
    console.error("DELETE BLOG ERROR:", error);
    return NextResponse.json({ success: false, error: error.message || "Failed to remove blog" }, { status: 500 });
  }
}
