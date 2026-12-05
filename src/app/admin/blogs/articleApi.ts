import type { Blog, Practitioner } from "@/types/database";
import { clearApiCache } from "@/utils/apiCache";

/** Talks to the article (blogs) API. The editor works on the same shape the API returns, so nothing is translated twice. */

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function call<T>(url: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !(init.body instanceof FormData)) headers.set("Content-Type", "application/json");
  const res = await fetch(url, { ...init, headers, credentials: "same-origin", cache: "no-store" });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.success === false) throw new ApiError(json.error || `Request failed (${res.status})`, res.status);
  return json as T;
}

export const STAFF_ROLES = ["super_admin", "admin", "subadmin"];

/** Is a staff member signed in? The server enforces permissions; this only decides what to show. */
export async function checkStaffSession(): Promise<{ ok: boolean; message: string }> {
  try {
    const res = await fetch("/api/auth/me", { credentials: "same-origin" });
    if (!res.ok) return { ok: false, message: "Your admin session has expired. Please sign in again to edit articles." };
    const j = await res.json();
    return STAFF_ROLES.includes(j?.data?.role) ? { ok: true, message: "" } : { ok: false, message: "Only administrators can edit articles." };
  } catch {
    return { ok: true, message: "" }; // network hiccup: the API still enforces permissions
  }
}

/** What the editor calls an article's state. Anything the stored status is not "published" is treated as hidden. */
export type ArticleStatus = string;

/** An article as the editor holds it: the stored article, with an explicit status that may be any stored state. */
export type ArticleDraft = Omit<Blog, "status"> & { status: ArticleStatus };
type StoredArticle = Omit<Blog, "status"> & { status?: string };

export const statusOf = (b: { approval_status?: string; status?: string }): ArticleStatus => {
  const s = b.status || b.approval_status || "published";
  return s === "published" ? "published" : s === "draft" ? "draft" : s;
};

export const isLive = (b: { approval_status?: string; status?: string }) => statusOf(b) === "published";

/** A new, empty article. New articles start as drafts so they can be scored before going live. */
export function blankArticle(): ArticleDraft {
  return {
    id: "", slug: "", title: "", category: "", author: "", content: "", date: new Date().toISOString().slice(0, 10), readTime: "", image: "",
    images: [], videos: [], section: null, is_show_featured_page: true,
    content_type: "normal", content_format: "html",
    meta_title: "", meta_description: "", focus_keyword: "", secondary_keywords: [], canonical_url: "", robots_directive: "index, follow",
    author_bio: "", reviewed_by: "", last_reviewed: null, schema_type: "Article",
    tldr: "", key_takeaways: [], faq_pairs: [], sources: [], resources: [], same_as: [],
    featured_image_alt: "", og_image_override: "", video_embed_url: "", video_transcript: "",
    tags: [], pillar_cluster: "", pinned_related_articles: [],
    status: "draft",
  };
}

/** A stored article made safe for the editor: every list exists, dates are plain, and the status is explicit. */
export function normalizeArticle(b: StoredArticle): ArticleDraft {
  const base = blankArticle();
  const list = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
  return {
    ...base,
    ...b,
    slug: b.slug || "",
    date: (b.date || base.date).slice(0, 10),
    images: list<string>(b.images),
    videos: list<string>(b.videos),
    tags: list<string>(b.tags),
    pinned_related_articles: list<string>(b.pinned_related_articles),
    key_takeaways: list<string>(b.key_takeaways),
    faq_pairs: list<{ question: string; answer: string }>(b.faq_pairs),
    sources: list<{ title: string; url: string }>(b.sources),
    resources: list<{ title: string; url: string; description: string }>(b.resources),
    same_as: list<string>(b.same_as),
    secondary_keywords: list<string>(b.secondary_keywords),
    last_reviewed: b.last_reviewed ? String(b.last_reviewed).slice(0, 10) : null,
    robots_directive: b.robots_directive || "index, follow",
    schema_type: b.schema_type || "Article",
    content_format: b.content_format || "html",
    content_type: b.content_type || "normal",
    status: statusOf(b),
  };
}

/** The body sent to the API: trimmed, with blank list rows removed (the server cleans it again). */
export function toPayload(d: ArticleDraft): Record<string, unknown> {
  const t = (s?: string) => (s || "").trim();
  return {
    ...(d.id ? { id: d.id } : {}),
    slug: t(d.slug),
    title: t(d.title),
    category: t(d.category),
    author: t(d.author),
    content: d.content || "",
    date: d.date,
    readTime: t(d.readTime),
    image: t(d.image),
    images: (d.images || []).filter(Boolean),
    videos: (d.videos || []).filter(Boolean),
    section: d.section || null,
    is_show_featured_page: d.is_show_featured_page !== false,
    content_type: d.content_type || "normal",
    content_format: d.content_format || "html",
    meta_title: t(d.meta_title),
    meta_description: t(d.meta_description),
    focus_keyword: t(d.focus_keyword),
    secondary_keywords: (d.secondary_keywords || []).map(t).filter(Boolean),
    canonical_url: t(d.canonical_url),
    robots_directive: d.robots_directive || "index, follow",
    author_bio: t(d.author_bio),
    reviewed_by: t(d.reviewed_by),
    last_reviewed: d.last_reviewed || null,
    schema_type: d.schema_type || "Article",
    tldr: t(d.tldr),
    key_takeaways: (d.key_takeaways || []).map(t).filter(Boolean),
    faq_pairs: (d.faq_pairs || []).map((f) => ({ question: t(f.question), answer: t(f.answer) })).filter((f) => f.question || f.answer),
    sources: (d.sources || []).map((s) => ({ title: t(s.title), url: t(s.url) })).filter((s) => s.title || s.url),
    resources: (d.resources || []).map((r) => ({ title: t(r.title), url: t(r.url), description: t(r.description) })).filter((r) => r.title || r.url || r.description),
    same_as: (d.same_as || []).map(t).filter(Boolean),
    featured_image_alt: t(d.featured_image_alt),
    og_image_override: t(d.og_image_override),
    video_embed_url: t(d.video_embed_url),
    video_transcript: d.video_transcript || "",
    tags: (d.tags || []).map(t).filter(Boolean),
    pillar_cluster: t(d.pillar_cluster),
    pinned_related_articles: (d.pinned_related_articles || []).map(t).filter(Boolean),
    status: d.status || "draft",
  };
}

const refresh = () => {
  clearApiCache("/api/blogs");
  clearApiCache("/api/pillar-guides");
};

export const listArticles = () =>
  call<{ data: Blog[] }>(`/api/blogs?admin_view=true&_t=${Date.now()}`).then((r) => (r.data || []).map(normalizeArticle));

export const listPractitioners = () => call<{ data: Practitioner[] }>("/api/practitioners").then((r) => r.data || []).catch(() => [] as Practitioner[]);

export const createArticle = async (d: ArticleDraft) => {
  const r = await call<{ data: Blog }>("/api/blogs", { method: "POST", body: JSON.stringify(toPayload(d)) });
  refresh();
  return normalizeArticle(r.data);
};

export const updateArticle = async (d: ArticleDraft) => {
  const r = await call<{ data: Blog; redirectCreated?: boolean }>("/api/blogs", { method: "PUT", body: JSON.stringify(toPayload(d)) });
  refresh();
  return { article: normalizeArticle(r.data), redirectCreated: !!r.redirectCreated };
};

/** Switch an article between draft and live without touching anything else. */
export const setArticleStatus = async (id: string, status: "draft" | "published") => {
  await call("/api/blogs", { method: "PUT", body: JSON.stringify({ id, status }) });
  refresh();
};

export const deleteArticle = async (id: string) => {
  await call(`/api/blogs?id=${encodeURIComponent(id)}`, { method: "DELETE" });
  refresh();
};

export const fillBlanks = async () => {
  const r = await call<{ updated: number; total: number }>("/api/blogs/bulk-seo", { method: "POST", body: "{}" });
  refresh();
  return r;
};

/** Upload a picture or video; returns its public address. */
export async function uploadFile(file: File | Blob, name = "upload"): Promise<string> {
  const form = new FormData();
  form.append("file", file, (file as File).name || name);
  const res = await fetch("/api/upload", { method: "POST", body: form, credentials: "same-origin" });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.url) throw new ApiError(json.error || "Upload failed", res.status);
  return json.url as string;
}
