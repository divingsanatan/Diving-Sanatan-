"use client";

import React, { useMemo, useRef, useState } from "react";
import { ArrowLeft, ExternalLink, ImagePlus, Plus, Save, Sparkles, Trash2, Upload, X } from "lucide-react";
import RichTextEditor from "@/components/ui/RichTextEditor";
import CategorySelect from "@/components/admin/CategorySelect";
import { ImageCropperModal } from "@/components/ui/ImageCropperModal";
import { SITE_URL, stripHtml, truncate, wordCount } from "@/lib/shopShared";
import { leadingWords } from "@/lib/glossaryShared";
import { scoreTone } from "@/lib/faqShared";
import { blogJsonLd, blogUrl, type BlogRow } from "@/lib/blogSeo";
import { articleSlug, cleanMediaList, cleanResources, cleanSources, cleanUrlList, mediaUrlProblem, pickRelated } from "@/lib/articleExtras";
import {
  blanksForArticle, defaultArticleFocusKeyword, effectiveMetaDescription, effectiveMetaTitle, internalLinkCount, isNoindex, scoreArticle,
} from "@/lib/articleScore";
import type { Practitioner } from "@/types/database";
import { uploadFile, type ArticleDraft } from "./articleApi";
import { Checklist, FaqRows, ImageProbe, LineList, Meter, ResourceRows, SourceRows } from "./EditorParts";
import shop from "../shop/adminShop.module.css";
// Score pills, big score cards, chips, pickers and code blocks are shared with the glossary and video editors.
import styles from "../glossary/adminGlossary.module.css";

type Tab = "article" | "content" | "seo" | "ai" | "links" | "preview";

const parseList = (text: string) => Array.from(new Set(text.split(",").map((t) => t.trim()).filter(Boolean)));
const toneClass = (n: number) => styles[scoreTone(n)];
const readTimeFor = (html: string) => `${Math.max(1, Math.ceil(wordCount(html) / 200))} Min Read`;
const snapshot = (d: ArticleDraft, sec: string, tags: string) => JSON.stringify({ ...d, secondary_keywords: parseList(sec), tags: parseList(tags) });

const SECTIONS = [
  { value: "", label: "None (regular feed)" },
  { value: "recommended", label: "Recommended Blogs" },
  { value: "practice", label: "“Practice with us” carousel" },
  { value: "discuss", label: "“Discuss with us” carousel" },
];

export default function ArticleEditor({
  initial, allArticles, practitioners, saving, onSave, onBack, onError,
}: {
  initial: ArticleDraft;
  allArticles: ArticleDraft[];
  practitioners: Practitioner[];
  saving: boolean;
  onSave: (draft: ArticleDraft) => void;
  onBack: (dirty: boolean) => void;
  onError: (message: string) => void;
}) {
  const isNew = !initial.id;
  // A new article starts with the first practitioner as author, like the old form did
  const start = useMemo<ArticleDraft>(() => (isNew && !initial.author && practitioners.length ? { ...initial, author: practitioners[0].name } : initial), [initial, isNew, practitioners]);

  const [draft, setDraft] = useState<ArticleDraft>(start);
  const [secText, setSecText] = useState(start.secondary_keywords?.join(", ") || "");
  const [tagsText, setTagsText] = useState(start.tags?.join(", ") || "");
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [readTouched, setReadTouched] = useState(false);
  const [tab, setTab] = useState<Tab>("article");
  const [relFilter, setRelFilter] = useState("");
  const [initialJson, setInitialJson] = useState(() => snapshot(start, start.secondary_keywords?.join(", ") || "", start.tags?.join(", ") || ""));
  const [authorType, setAuthorType] = useState<"practitioner" | "custom">(() =>
    !start.author ? (practitioners.length ? "practitioner" : "custom") : practitioners.some((p) => p.name === start.author) ? "practitioner" : "custom");
  const [crop, setCrop] = useState<{ src: string; type: "cover" | "gallery"; idx: number | null } | null>(null);
  const [uploading, setUploading] = useState(false);
  const coverInput = useRef<HTMLInputElement>(null);

  // After a save the parent hands us the stored article: adopt it as the new baseline (keeps the current tab)
  const [prevInitial, setPrevInitial] = useState(initial);
  if (initial !== prevInitial) {
    setPrevInitial(initial);
    setDraft(initial);
    setSecText(initial.secondary_keywords?.join(", ") || "");
    setTagsText(initial.tags?.join(", ") || "");
    setInitialJson(snapshot(initial, initial.secondary_keywords?.join(", ") || "", initial.tags?.join(", ") || ""));
  }

  const eff: ArticleDraft = useMemo(() => ({ ...draft, secondary_keywords: parseList(secText), tags: parseList(tagsText) }), [draft, secText, tagsText]);
  const dirty = JSON.stringify(eff) !== initialJson;
  const scores = useMemo(() => scoreArticle(eff), [eff]);
  const update = (patch: Partial<ArticleDraft>) => setDraft((d) => ({ ...d, ...patch }));

  const onTitle = (title: string) => update({ title, ...(slugTouched ? {} : { slug: articleSlug(title) }) });
  const onContent = (content: string) => update({ content, ...(readTouched ? {} : { readTime: readTimeFor(content) }) });

  const pickedPractitioner = practitioners.find((p) => p.name === draft.author);
  const words = wordCount(eff.content || "");
  const h2Count = (eff.content.match(/<h2\b/gi) || []).length;
  const links = internalLinkCount(eff.content || "");
  const tldrWords = eff.tldr?.trim() ? eff.tldr.trim().split(/\s+/).length : 0;
  const titleLen = (eff.meta_title || "").trim().length;
  const descLen = (eff.meta_description || "").trim().length;
  const liveUrl = blogUrl({ id: initial.id || "new", slug: eff.slug || "your-article" });
  const slugChangeWarning = !isNew && initial.status === "published" && (initial.slug || "") !== (draft.slug || "");
  const noindex = isNoindex(eff);

  const jsonLd = useMemo(() => {
    if (!eff.title.trim()) return "";
    try { return JSON.stringify(blogJsonLd({ ...eff, id: eff.id || "new", slug: eff.slug || "your-article" } as unknown as BlogRow), null, 2); } catch { return ""; }
  }, [eff]);

  const live = allArticles.filter((a) => a.id !== initial.id && (a.status || a.approval_status || "published") === "published");
  const relatedChosen = (eff.pinned_related_articles || []).map((s) => allArticles.find((a) => (a.slug || a.id) === s || a.id === s)).filter((a): a is ArticleDraft => !!a);
  const relatedOptions = live
    .filter((a) => !(eff.pinned_related_articles || []).includes(a.slug || a.id))
    .filter((a) => !relFilter || a.title.toLowerCase().includes(relFilter.toLowerCase()))
    .slice(0, 40);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!eff.title.trim()) { setTab("article"); onError("Please enter the title."); return; }
    if (!eff.category.trim()) { setTab("article"); onError("Please choose a category."); return; }
    if (!eff.author.trim()) { setTab("article"); onError("Please choose or enter the author."); return; }
    if (!stripHtml(eff.content).trim()) { setTab("content"); onError("Please write the article text."); return; }
    if (!eff.date) { setTab("article"); onError("Please set the publish date."); return; }
    const src = cleanSources(eff.sources);
    const ref = cleanUrlList(eff.same_as);
    const problems = [...src.errors, ...ref.errors];
    if (problems.length) { setTab("ai"); onError(problems.join(" ")); return; }
    const mediaProblems = [
      ...cleanMediaList(eff.images, "picture").errors,
      ...cleanMediaList(eff.videos, "video", 10).errors,
      ...cleanResources(eff.resources).errors,
    ];
    if (mediaProblems.length) { setTab("article"); onError(mediaProblems.join(" ")); return; }
    onSave({ ...eff, slug: (eff.slug || "").trim() || articleSlug(eff.title), readTime: (eff.readTime || "").trim() || readTimeFor(eff.content) });
  };

  const fillBasics = () => {
    const patch = blanksForArticle(eff);
    if (Object.keys(patch).length === 0) { onError("Nothing is empty: the quick answer, keyword, SEO title, description and image text are all filled in."); return; }
    update(patch as Partial<ArticleDraft>);
  };

  // ---- pictures and videos (same flow as before: pick a file, crop pictures, upload, keep the address) ----
  const pickImage = (e: React.ChangeEvent<HTMLInputElement>, type: "cover" | "gallery", idx: number | null) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setCrop({ src: reader.result as string, type, idx });
    reader.readAsDataURL(file);
  };
  const onCropped = async (file: File) => {
    const c = crop;
    setCrop(null);
    if (!c) return;
    setUploading(true);
    try {
      const url = await uploadFile(file);
      if (c.type === "cover") update({ image: url });
      else if (c.idx !== null) update({ images: (draft.images || []).map((x, i) => (i === c.idx ? url : x)) });
    } catch (err) {
      onError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  };
  const pickVideo = async (e: React.ChangeEvent<HTMLInputElement>, idx: number) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadFile(file);
      update({ videos: (draft.videos || []).map((x, i) => (i === idx ? url : x)) });
    } catch (err) {
      onError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const TABS: { id: Tab; label: string; badge?: string }[] = [
    { id: "article", label: "Article" },
    { id: "content", label: "Content" },
    { id: "seo", label: "SEO", badge: String(scores.seo.score) },
    { id: "ai", label: "AI & answers", badge: `${scores.geo.score}/${scores.aeo.score}` },
    { id: "links", label: "Related", badge: String(eff.pinned_related_articles?.length || 0) },
    { id: "preview", label: "Preview & schema" },
  ];

  return (
    <form onSubmit={submit} className={shop.wrap}>
      <div className={shop.editorBar}>
        <div className={shop.editorTitle}>
          <button type="button" className={`${shop.btn} ${shop.secondary} ${shop.small}`} onClick={() => onBack(dirty)}><ArrowLeft size={14} /> Articles</button>
          <span>{isNew ? "New article" : truncate(eff.title || "Edit article", 60)}</span>
          {dirty && <span className={shop.dirty}>● Unsaved changes</span>}
          {!dirty && !isNew && <span className={shop.hint} role="status">✓ All changes saved</span>}
        </div>
        <div className={shop.editorBtns}>
          <div className={styles.scores} aria-label="Scores">
            <span className={`${styles.pillScore} ${toneClass(scores.seo.score)}`}>SEO <small>{scores.seo.score}</small></span>
            <span className={`${styles.pillScore} ${toneClass(scores.geo.score)}`}>GEO <small>{scores.geo.score}</small></span>
            <span className={`${styles.pillScore} ${toneClass(scores.aeo.score)}`}>AEO <small>{scores.aeo.score}</small></span>
          </div>
          {!isNew && initial.status === "published" && (
            <a href={`/blog/${initial.slug || initial.id}`} target="_blank" rel="noopener noreferrer" className={`${shop.btn} ${shop.secondary}`}><ExternalLink size={15} /> View live</a>
          )}
          <button type="submit" className={`${shop.btn} ${shop.primary}`} disabled={saving || uploading}><Save size={15} /> {saving ? "Saving…" : isNew ? "Create article" : "Save changes"}</button>
        </div>
      </div>

      <div className={shop.tabs} role="tablist">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={`${shop.tab} ${tab === t.id ? shop.tabOn : ""}`} onClick={() => setTab(t.id)}>
            {t.label}{t.badge ? ` · ${t.badge}` : ""}
          </button>
        ))}
      </div>

      {/* ------------------------------ ARTICLE ------------------------------ */}
      {tab === "article" && (
        <div className={shop.panel}>
          <div className={shop.field}>
            <label className={shop.label} htmlFor="a-title">Title *</label>
            <input id="a-title" className={shop.input} value={draft.title} maxLength={160} placeholder="e.g. Root Chakra Grounding: A Practical Daily Guide" onChange={(e) => onTitle(e.target.value)} />
          </div>

          <div className={shop.field}>
            <label className={shop.label} htmlFor="a-slug">Page address</label>
            <div className={shop.listRow}>
              <span className={shop.hint} style={{ whiteSpace: "nowrap" }}>{SITE_URL.replace(/^https?:\/\//, "")}/blog/</span>
              <input
                id="a-slug" className={shop.input} value={draft.slug || ""} maxLength={80} placeholder="made-from-the-title"
                onChange={(e) => { setSlugTouched(true); update({ slug: e.target.value.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "") }); }}
                onBlur={() => update({ slug: articleSlug(draft.slug || "") })}
              />
            </div>
            {slugChangeWarning
              ? <span className={shop.hint} style={{ color: "#b45309" }}>This article is live. Changing its address is safe: the old address is redirected to the new one (301) when you save.</span>
              : <span className={shop.hint}>Made from the title. Short, keyword-rich addresses work best (60 characters or less).</span>}
          </div>

          <div className={shop.row2}>
            <div className={shop.field}>
              <label className={shop.label} htmlFor="a-cat">Category *</label>
              <CategorySelect id="a-cat" value={draft.category} onChange={(category) => update({ category })} />
              <span className={shop.hint}>Manage the list under Content Categories.</span>
            </div>
            <div className={shop.field}>
              <label className={shop.label} htmlFor="a-status">Status</label>
              <select id="a-status" className={shop.select} value={draft.status} onChange={(e) => update({ status: e.target.value })}>
                <option value="draft">Draft (hidden)</option>
                <option value="published">Published (live)</option>
                {draft.status !== "draft" && draft.status !== "published" && <option value={draft.status}>{draft.status} (unchanged)</option>}
              </select>
            </div>
          </div>

          <div className={shop.row2}>
            <div className={shop.field}>
              <span className={shop.label}>Author *</span>
              <div className={shop.listRow} role="radiogroup" aria-label="Author type">
                {(["practitioner", "custom"] as const).map((t) => (
                  <label key={t} className={shop.check}>
                    <input type="radio" name="author-type" checked={authorType === t} onChange={() => {
                      setAuthorType(t);
                      if (t === "practitioner" && practitioners.length && !practitioners.some((p) => p.name === draft.author)) update({ author: practitioners[0].name });
                    }} />
                    <span>{t === "practitioner" ? "A practitioner" : "Someone else"}</span>
                  </label>
                ))}
              </div>
              {authorType === "practitioner" && practitioners.length > 0 ? (
                <select className={shop.select} aria-label="Practitioner" value={draft.author} onChange={(e) => update({ author: e.target.value })}>
                  {practitioners.map((p) => <option key={p.id} value={p.name}>{p.name}</option>)}
                </select>
              ) : (
                <input className={shop.input} aria-label="Author name" value={draft.author} maxLength={100} placeholder="Author’s name" onChange={(e) => update({ author: e.target.value })} />
              )}
            </div>
            <div className={shop.field}>
              <label className={shop.label} htmlFor="a-date">Publish date *</label>
              <input id="a-date" type="date" className={shop.input} value={draft.date} onChange={(e) => update({ date: e.target.value })} />
            </div>
          </div>

          <div className={shop.row2}>
            <div className={shop.field}>
              <label className={shop.label} htmlFor="a-rt">Reading time</label>
              <input id="a-rt" className={shop.input} value={draft.readTime} placeholder="Worked out from the text, e.g. 5 Min Read" onChange={(e) => { setReadTouched(true); update({ readTime: e.target.value }); }} />
              <span className={shop.hint}>Updates by itself as you write (200 words a minute) until you type here.</span>
            </div>
            <div className={shop.field}>
              <label className={shop.label} htmlFor="a-section">Featured section (homepage placement)</label>
              <select id="a-section" className={shop.select} value={draft.section || ""} onChange={(e) => update({ section: e.target.value || null })}>
                {SECTIONS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
            </div>
          </div>

          <div className={shop.field}>
            <label className={shop.label} htmlFor="a-img">Cover image</label>
            <div className={shop.listRow}>
              <input id="a-img" className={shop.input} value={draft.image} placeholder="Paste an image address, or upload one" onChange={(e) => update({ image: e.target.value })} />
              <button type="button" className={`${shop.btn} ${shop.secondary}`} onClick={() => coverInput.current?.click()} disabled={uploading}><Upload size={14} /> {uploading ? "Uploading…" : "Upload & crop"}</button>
              <input ref={coverInput} type="file" accept="image/*" hidden aria-label="Choose cover image" onChange={(e) => pickImage(e, "cover", null)} />
            </div>
            {draft.image && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={draft.image} alt="Cover preview" style={{ maxWidth: 320, borderRadius: 10, border: "1px solid rgba(0,0,0,0.08)" }} />
            )}
            <span className={shop.hint}>Cropped to 16:9. Shown on the article, in lists and when the page is shared.</span>
          </div>

          <div className={shop.field}>
            <label className={shop.label} htmlFor="a-alt">Cover image description (alt text)</label>
            <input id="a-alt" className={shop.input} value={draft.featured_image_alt || ""} maxLength={160} placeholder="Describe what the picture shows, for screen readers and image search" onChange={(e) => update({ featured_image_alt: e.target.value })} />
          </div>

          <label className={shop.check}>
            <input type="checkbox" checked={draft.is_show_featured_page !== false} onChange={(e) => update({ is_show_featured_page: e.target.checked })} />
            <span>Show the cover image at the top of the article page<span className={shop.hint} style={{ display: "block" }}>Turn off for articles where the picture should only appear in lists.</span></span>
          </label>

          <div className={shop.field}>
            <h3 className={shop.sectionHead}>Gallery images (optional)</h3>
            <span className={shop.hint}>Extra pictures shown under the article. Use the Upload button, or paste the direct address of a picture file (a page link from a stock-photo site will not show).</span>
            {(draft.images || []).map((u, i) => (
              <React.Fragment key={i}>
                <div className={shop.listRow}>
                  <ImageProbe src={u} />
                  <input className={shop.input} value={u} placeholder="Image address" aria-label={`Gallery image ${i + 1}`} onChange={(e) => update({ images: (draft.images || []).map((x, j) => (j === i ? e.target.value : x)) })} />
                  <label className={`${shop.btn} ${shop.secondary} ${shop.small}`} style={{ cursor: "pointer" }}>
                    <ImagePlus size={14} /> Upload
                    <input type="file" accept="image/*" hidden aria-label={`Upload gallery image ${i + 1}`} onChange={(e) => pickImage(e, "gallery", i)} />
                  </label>
                  <button type="button" className={`${shop.btn} ${shop.danger} ${shop.small}`} aria-label={`Remove gallery image ${i + 1}`} onClick={() => update({ images: (draft.images || []).filter((_, j) => j !== i) })}><Trash2 size={14} /></button>
                </div>
                {mediaUrlProblem(u, "picture") && <span className={shop.hint} style={{ color: "#b45309" }} role="status">{mediaUrlProblem(u, "picture")}</span>}
              </React.Fragment>
            ))}
            <div><button type="button" className={`${shop.btn} ${shop.secondary} ${shop.small}`} onClick={() => update({ images: [...(draft.images || []), ""] })}><Plus size={14} /> Add image</button></div>
          </div>

          <div className={shop.field}>
            <h3 className={shop.sectionHead}>Videos (optional)</h3>
            <span className={shop.hint}>Uploaded video files shown with the article. For YouTube videos use Video Blogs instead.</span>
            {(draft.videos || []).map((u, i) => (
              <React.Fragment key={i}>
                <div className={shop.listRow}>
                  <input className={shop.input} value={u} placeholder="Video address" aria-label={`Video ${i + 1}`} onChange={(e) => update({ videos: (draft.videos || []).map((x, j) => (j === i ? e.target.value : x)) })} />
                  <label className={`${shop.btn} ${shop.secondary} ${shop.small}`} style={{ cursor: "pointer" }}>
                    <Upload size={14} /> Upload
                    <input type="file" accept="video/*" hidden aria-label={`Upload video ${i + 1}`} onChange={(e) => pickVideo(e, i)} />
                  </label>
                  <button type="button" className={`${shop.btn} ${shop.danger} ${shop.small}`} aria-label={`Remove video ${i + 1}`} onClick={() => update({ videos: (draft.videos || []).filter((_, j) => j !== i) })}><Trash2 size={14} /></button>
                </div>
                {mediaUrlProblem(u, "video") && <span className={shop.hint} style={{ color: "#b45309" }} role="status">{mediaUrlProblem(u, "video")}</span>}
              </React.Fragment>
            ))}
            <div><button type="button" className={`${shop.btn} ${shop.secondary} ${shop.small}`} onClick={() => update({ videos: [...(draft.videos || []), ""] })}><Plus size={14} /> Add video</button></div>
          </div>

          <ResourceRows items={draft.resources || []} onChange={(resources) => update({ resources })} />

          {(draft.video_embed_url || draft.video_transcript) && (
            <details>
              <summary className={shop.label} style={{ cursor: "pointer" }}>Older video fields (kept as they were)</summary>
              <div className={shop.field} style={{ marginTop: 8 }}>
                <label className={shop.label} htmlFor="a-vemb">Embedded video address</label>
                <input id="a-vemb" className={shop.input} value={draft.video_embed_url || ""} onChange={(e) => update({ video_embed_url: e.target.value })} />
                <label className={shop.label} htmlFor="a-vtr">Video transcript</label>
                <textarea id="a-vtr" className={shop.textarea} rows={6} value={draft.video_transcript || ""} onChange={(e) => update({ video_transcript: e.target.value })} />
              </div>
            </details>
          )}
        </div>
      )}

      {/* ------------------------------ CONTENT ------------------------------ */}
      {tab === "content" && (
        <div className={shop.panel}>
          <div className={shop.field}>
            <span className={shop.label}>Article text *</span>
            <RichTextEditor value={draft.content} onChange={onContent} placeholder="Write the article. Use Heading 2 for the main sections: they become the “In this article” jump links." minHeight="420px" />
            <span className={shop.hint}>
              {words} words · {h2Count} section headings · {links} links to other pages on this site · {eff.readTime || "reading time pending"}.
              Aim for 600+ words, 3 or more headings and 2 or more links to related pages.
            </span>
          </div>
        </div>
      )}

      {/* ------------------------------ SEO ------------------------------ */}
      {tab === "seo" && (
        <div className={shop.panel}>
          <div>
            <h3 className={shop.sectionHead}>Google preview</h3>
            <div className={shop.serp} style={{ marginTop: 8 }}>
              <div className={shop.serpUrl}>{liveUrl.replace(/^https?:\/\//, "").split("/").join(" › ")}</div>
              <h4 className={shop.serpTitle}>{truncate(effectiveMetaTitle(eff), 60)}</h4>
              <p className={shop.serpDesc}>{truncate(effectiveMetaDescription(eff), 160)}</p>
            </div>
          </div>

          <div className={shop.row2}>
            <div className={shop.field}>
              <label className={shop.label} htmlFor="s-kw">Focus keyword</label>
              <div className={shop.listRow}>
                <input id="s-kw" className={shop.input} value={draft.focus_keyword || ""} maxLength={80} placeholder="e.g. root chakra grounding" onChange={(e) => update({ focus_keyword: e.target.value })} />
                <button type="button" className={`${shop.btn} ${shop.secondary} ${shop.small}`} onClick={() => update({ focus_keyword: defaultArticleFocusKeyword(eff.title) })} disabled={!draft.title}>Suggest</button>
              </div>
              <span className={shop.hint}>The main phrase people search for.</span>
            </div>
            <div className={shop.field}>
              <label className={shop.label} htmlFor="s-sec">Related search phrases</label>
              <input id="s-sec" className={shop.input} value={secText} onChange={(e) => setSecText(e.target.value)} placeholder="muladhara chakra, grounding meditation" />
              <span className={shop.hint}>Other ways people search, separated by commas.</span>
            </div>
          </div>

          <div className={shop.field}>
            <div className={shop.listRow} style={{ justifyContent: "space-between" }}>
              <label className={shop.label} htmlFor="s-title">SEO title</label>
              <button type="button" className={`${shop.btn} ${shop.secondary} ${shop.small}`} onClick={() => update({ meta_title: blanksForArticle({ ...eff, meta_title: "" }).meta_title || "" })} disabled={!draft.title}>Suggest</button>
            </div>
            <input id="s-title" className={shop.input} value={draft.meta_title || ""} maxLength={120} placeholder={effectiveMetaTitle({ ...eff, meta_title: "" })} onChange={(e) => update({ meta_title: e.target.value })} />
            <Meter value={titleLen} min={30} max={60} />
            <div className={shop.counter}><span>Best between 30 and 60 characters</span><span>{titleLen}/60</span></div>
          </div>

          <div className={shop.field}>
            <div className={shop.listRow} style={{ justifyContent: "space-between" }}>
              <label className={shop.label} htmlFor="s-desc">Meta description</label>
              <button type="button" className={`${shop.btn} ${shop.secondary} ${shop.small}`} onClick={() => update({ meta_description: truncate((eff.tldr || stripHtml(eff.content)).replace(/\s+/g, " ").trim(), 155) })} disabled={!eff.tldr && !stripHtml(eff.content)}>Suggest</button>
            </div>
            <textarea id="s-desc" className={shop.textarea} rows={3} value={draft.meta_description || ""} maxLength={320} placeholder="A short, persuasive summary that makes people click." onChange={(e) => update({ meta_description: e.target.value })} />
            <Meter value={descLen} min={70} max={160} />
            <div className={shop.counter}><span>Best between 70 and 160 characters</span><span>{descLen}/160</span></div>
          </div>

          <div className={shop.row2}>
            <div className={shop.field}>
              <label className={shop.label} htmlFor="s-canon">Canonical URL (optional)</label>
              <input id="s-canon" className={shop.input} value={draft.canonical_url || ""} placeholder={liveUrl} onChange={(e) => update({ canonical_url: e.target.value })} />
              <span className={shop.hint}>Leave empty unless this page duplicates another page.</span>
            </div>
            <div className={shop.field}>
              <label className={shop.label} htmlFor="s-og">Social sharing image (optional)</label>
              <input id="s-og" className={shop.input} value={draft.og_image_override || ""} placeholder="https://…" onChange={(e) => update({ og_image_override: e.target.value })} />
              <span className={shop.hint}>Shown when the page is shared. Empty = the cover image.</span>
            </div>
          </div>

          <div className={shop.row2}>
            <div className={shop.field}>
              <label className={shop.label} htmlFor="s-schema">Markup type</label>
              <select id="s-schema" className={shop.select} value={draft.schema_type || "Article"} onChange={(e) => update({ schema_type: e.target.value as ArticleDraft["schema_type"] })}>
                <option value="Article">Article</option>
                <option value="BlogPosting">Blog posting</option>
                {draft.schema_type && draft.schema_type !== "Article" && draft.schema_type !== "BlogPosting" && <option value={draft.schema_type}>{draft.schema_type} (unchanged)</option>}
              </select>
              <span className={shop.hint}>FAQ markup is added automatically whenever the article has FAQ questions.</span>
            </div>
            <div className={shop.field}>
              <span className={shop.label}>Search engines</span>
              <label className={shop.check}>
                <input type="checkbox" checked={noindex} onChange={(e) => update({ robots_directive: e.target.checked ? "noindex, follow" : "index, follow" })} />
                <span>
                  Hide from search engines (noindex)
                  <span className={shop.hint} style={{ display: "block" }}>The page stays visible to visitors but is removed from Google, your sitemap and AI files.</span>
                </span>
              </label>
            </div>
          </div>

          <div>
            <h3 className={shop.sectionHead} style={{ marginBottom: 10 }}>SEO checklist</h3>
            <Checklist checks={scores.seo.checks} />
          </div>
        </div>
      )}

      {/* ------------------------------ AI & ANSWERS ------------------------------ */}
      {tab === "ai" && (
        <div className={shop.panel}>
          <div className={styles.bigScores}>
            <div className={styles.bigScore}><div className={`${styles.num} ${toneClass(scores.geo.score)}`} style={{ background: "none" }}>{scores.geo.score}</div><div className={styles.lbl}><strong>GEO score</strong><br />Cited by ChatGPT, Gemini, Perplexity &amp; Google AI Overviews</div></div>
            <div className={styles.bigScore}><div className={`${styles.num} ${toneClass(scores.aeo.score)}`} style={{ background: "none" }}>{scores.aeo.score}</div><div className={styles.lbl}><strong>AEO score</strong><br />Featured snippets, “People also ask”, voice answers</div></div>
            <div className={styles.bigScore}><div className={`${styles.num} ${toneClass(scores.seo.score)}`} style={{ background: "none" }}>{scores.seo.score}</div><div className={styles.lbl}><strong>SEO score</strong><br />Classic search ranking</div></div>
            <div className={styles.bigScore}><div className={`${styles.num} ${toneClass(scores.overall)}`} style={{ background: "none" }}>{scores.overall}</div><div className={styles.lbl}><strong>Overall readiness</strong><br />Weighted blend</div></div>
          </div>

          <div><button type="button" className={`${shop.btn} ${shop.secondary}`} onClick={fillBasics}><Sparkles size={14} /> Fill empty basics</button>
            <span className={shop.hint} style={{ marginLeft: 10 }}>Fills only what is empty (quick answer, keyword, SEO title, description, image text). Never changes what you wrote.</span></div>

          <div className={shop.field}>
            <div className={shop.listRow} style={{ justifyContent: "space-between" }}>
              <label className={shop.label} htmlFor="a-tldr">Quick answer (TL;DR). The line AI and Google will quote</label>
              <button type="button" className={`${shop.btn} ${shop.secondary} ${shop.small}`} onClick={() => update({ tldr: leadingWords(stripHtml(eff.content).replace(/\s+/g, " ").trim(), 55) })} disabled={!stripHtml(eff.content).trim()}><Sparkles size={13} /> Suggest</button>
            </div>
            <textarea id="a-tldr" className={shop.textarea} rows={3} value={draft.tldr || ""} maxLength={700} placeholder="One clear, self-contained answer of 40–60 words that makes sense without reading the article." onChange={(e) => update({ tldr: e.target.value })} />
            <Meter value={tldrWords} min={40} max={60} />
            <div className={shop.counter}><span>Aim for 40–60 words. State the point first. Avoid “In this article…” and starting with “It” or “This”.</span><span>{tldrWords} words</span></div>
          </div>

          <LineList label="Key takeaways" hint="3 to 6 short, factual points. Shown under the quick answer; easy for AI systems to quote." items={draft.key_takeaways || []} max={10} maxLength={240} placeholder="A short, factual point" onChange={(key_takeaways) => update({ key_takeaways })} />
          <FaqRows items={draft.faq_pairs || []} onChange={(faq_pairs) => update({ faq_pairs })} />
          <SourceRows items={draft.sources || []} onChange={(sources) => update({ sources })} />
          <LineList label="Reference links (entity links)" hint="Link the main subject of the article to its Wikipedia or Wikidata page so AI systems know exactly what it is about." items={draft.same_as || []} max={8} maxLength={600} placeholder="https://en.wikipedia.org/wiki/…" addLabel="Add reference link" onChange={(same_as) => update({ same_as })} />

          <div className={shop.field}>
            <label className={shop.label} htmlFor="r-bio">Author bio and credentials</label>
            <textarea id="r-bio" className={shop.textarea} rows={2} value={draft.author_bio || ""} maxLength={400} placeholder="Who wrote it and why they can be trusted on this topic" onChange={(e) => update({ author_bio: e.target.value })} />
            {pickedPractitioner?.bio && !draft.author_bio?.trim() && (
              <div><button type="button" className={`${shop.btn} ${shop.secondary} ${shop.small}`} onClick={() => update({ author_bio: truncate(pickedPractitioner.bio.replace(/\s+/g, " ").trim(), 300) })}>Use {pickedPractitioner.name}’s profile bio</button></div>
            )}
          </div>

          <div className={shop.row2}>
            <div className={shop.field}>
              <label className={shop.label} htmlFor="r-by">Reviewed by (expert name)</label>
              <input id="r-by" className={shop.input} value={draft.reviewed_by || ""} maxLength={100} placeholder="Expert’s full name and title" onChange={(e) => update({ reviewed_by: e.target.value })} />
            </div>
            <div className={shop.field}>
              <label className={shop.label} htmlFor="r-date">Last reviewed</label>
              <div className={shop.listRow}>
                <input id="r-date" type="date" className={shop.input} value={draft.last_reviewed || ""} onChange={(e) => update({ last_reviewed: e.target.value || null })} />
                <button type="button" className={`${shop.btn} ${shop.secondary} ${shop.small}`} onClick={() => update({ last_reviewed: new Date().toISOString().slice(0, 10) })}>Today</button>
              </div>
            </div>
          </div>

          <div className={shop.row2}>
            <div>
              <h3 className={shop.sectionHead} style={{ marginBottom: 10 }}>GEO checklist (AI citations)</h3>
              <Checklist checks={scores.geo.checks} />
            </div>
            <div>
              <h3 className={shop.sectionHead} style={{ marginBottom: 10 }}>AEO checklist (answers &amp; voice)</h3>
              <Checklist checks={scores.aeo.checks} />
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------ RELATED ------------------------------ */}
      {tab === "links" && (
        <div className={shop.panel}>
          <div className={shop.field}>
            <label className={shop.label} htmlFor="l-tags">Tags</label>
            <input id="l-tags" className={shop.input} value={tagsText} onChange={(e) => setTagsText(e.target.value)} placeholder="root chakra, grounding, muladhara" />
            <span className={shop.hint}>Separated by commas. 3 or more tags connect this article to related ones.</span>
          </div>

          <div className={shop.field}>
            <label className={shop.label} htmlFor="l-pillar">Topic cluster (optional)</label>
            <input id="l-pillar" className={shop.input} value={draft.pillar_cluster || ""} onChange={(e) => update({ pillar_cluster: e.target.value })} placeholder="Name of the pillar guide this article belongs to" />
          </div>

          <div>
            <h3 className={shop.sectionHead}>Related articles (internal links)</h3>
            <p className={shop.hint}>Pin 2 or more other published articles. They show first under “Related articles”; if you pin none, related ones are picked from shared tags and category.</p>
          </div>
          <div className={styles.chips}>
            {relatedChosen.map((a) => (
              <span key={a.id} className={styles.chip}>
                {truncate(a.title, 50)}
                <button type="button" aria-label={`Remove ${a.title}`} onClick={() => update({ pinned_related_articles: (draft.pinned_related_articles || []).filter((s) => s !== (a.slug || a.id) && s !== a.id) })}><X size={13} /></button>
              </span>
            ))}
            {relatedChosen.length === 0 && <span className={shop.hint}>None pinned yet.</span>}
          </div>
          <div className={shop.listRow}>
            <input className={shop.input} placeholder="Search articles to add…" aria-label="Search articles to pin" value={relFilter} onChange={(e) => setRelFilter(e.target.value)} />
            <button type="button" className={`${shop.btn} ${shop.secondary}`} disabled={!draft.title} onClick={() => {
              const cands = live.map((a) => ({ id: a.id, slug: a.slug || a.id, title: a.title, category: a.category, tags: a.tags || [], date: a.date }));
              const picks = pickRelated({ id: initial.id, slug: eff.slug, category: eff.category, tags: eff.tags }, cands, 4).filter((p) => !(draft.pinned_related_articles || []).includes(p.slug));
              update({ pinned_related_articles: [...(draft.pinned_related_articles || []), ...picks.map((p) => p.slug)].slice(0, 12) });
            }}><Sparkles size={14} /> Auto-suggest similar articles</button>
          </div>
          <div className={styles.pickList} role="listbox" aria-label="Articles you can pin">
            {relatedOptions.map((a) => (
              <button key={a.id} type="button" className={styles.pickItem} onClick={() => update({ pinned_related_articles: [...(draft.pinned_related_articles || []), a.slug || a.id].slice(0, 12) })}>+ {a.title}</button>
            ))}
            {relatedOptions.length === 0 && <div className={shop.hint} style={{ padding: 12 }}>No matching published articles.</div>}
          </div>
        </div>
      )}

      {/* ------------------------------ PREVIEW ------------------------------ */}
      {tab === "preview" && (
        <div className={shop.panel}>
          <div>
            <h3 className={shop.sectionHead}>Structured data (what search engines and AI read)</h3>
            <p className={shop.hint}>
              Generated automatically from this article: the article itself (author, reviewer, dates, topic), the sources you cite, the page path (breadcrumbs),
              FAQ markup when there are FAQ questions, and the quick answer marked for voice assistants.
            </p>
          </div>
          {jsonLd ? <pre className={styles.pre} aria-label="JSON-LD preview">{jsonLd}</pre> : <p className={shop.hint}>Enter the title first.</p>}
          <div>
            <h3 className={shop.sectionHead}>Check it</h3>
            <p className={shop.hint}>After the article is live, validate the markup:</p>
            <div className={shop.listRow} style={{ flexWrap: "wrap", marginTop: 8 }}>
              <a className={`${shop.btn} ${shop.secondary}`} href={`https://validator.schema.org/#url=${encodeURIComponent(liveUrl)}`} target="_blank" rel="noopener noreferrer"><ExternalLink size={14} /> Schema validator</a>
              <a className={`${shop.btn} ${shop.secondary}`} href={`https://search.google.com/test/rich-results?url=${encodeURIComponent(liveUrl)}`} target="_blank" rel="noopener noreferrer"><ExternalLink size={14} /> Google Rich Results Test</a>
            </div>
          </div>
          <div>
            <h3 className={shop.sectionHead}>What an AI assistant reads from your llms.txt</h3>
            <pre className={styles.pre} aria-label="AI view">{`- [${eff.title || "Article"}](${SITE_URL}/blog/${eff.slug || "your-article"}): ${truncate((eff.tldr || stripHtml(eff.content)).replace(/\s+/g, " ").trim(), 140)}`}</pre>
          </div>
        </div>
      )}

      {crop && (
        <ImageCropperModal
          imageSrc={crop.src}
          aspectRatio={crop.type === "cover" ? "16:9" : "1:1"}
          title={crop.type === "cover" ? "Crop Cover Image (16:9)" : "Crop Gallery Image (1:1)"}
          onCropComplete={onCropped}
          onCancel={() => setCrop(null)}
        />
      )}
    </form>
  );
}
