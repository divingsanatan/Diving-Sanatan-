"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { ExternalLink, Pencil, Plus, Sparkles, Tags, Trash2, Wand2 } from "lucide-react";
import { truncate } from "@/lib/shopShared";
import { scoreTone } from "@/lib/faqShared";
import { scoreArticle } from "@/lib/articleScore";
import type { Blog, Practitioner } from "@/types/database";
import {
  ApiError,
  type ArticleDraft,
  blankArticle,
  checkStaffSession,
  createArticle,
  deleteArticle,
  fillBlanks,
  isLive,
  listArticles,
  listPractitioners,
  setArticleStatus,
  statusOf,
  updateArticle,
} from "./articleApi";
import ArticleEditor from "./ArticleEditor";
import shop from "../shop/adminShop.module.css";
import styles from "../glossary/adminGlossary.module.css";

/**
 * Articles admin: a full-page list with SEO / GEO / AEO scores and a full-page tabbed editor
 * (same flow as Video Blogs and Questions & Answers; there is no pop-up form).
 */

type StatusFilter = "all" | "published" | "draft";
type Sort = "weakest" | "newest" | "oldest";
const PAGE_SIZE = 20;
const tone = (n: number) => styles[scoreTone(n)];

export default function AdminArticlesPage() {
  const [articles, setArticles] = useState<ArticleDraft[]>([]);
  const [practitioners, setPractitioners] = useState<Practitioner[]>([]);
  const [loading, setLoading] = useState(true);
  const [authIssue, setAuthIssue] = useState("");
  const [loadError, setLoadError] = useState("");
  const [editing, setEditing] = useState<ArticleDraft | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [saving, setSaving] = useState(false);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [category, setCategory] = useState("all");
  const [sort, setSort] = useState<Sort>("newest");
  const [page, setPage] = useState(1);
  const [filling, setFilling] = useState(false);
  const [rewriting, setRewriting] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; err?: boolean } | null>(null);

  // One timer at a time: a message must not be dismissed early by the timer of an earlier message
  const toastTimer = useRef<number | null>(null);
  const notify = (msg: string, err = false) => {
    setToast({ msg, err });
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), err ? 6500 : 3800);
  };
  const handleError = (e: unknown, fallback: string) => {
    if (e instanceof ApiError && (e.status === 401 || e.status === 403 || e.status === 503)) setAuthIssue(e.message);
    else notify(e instanceof Error ? e.message : fallback, true);
  };
  const reload = async () => setArticles((await listArticles()) as ArticleDraft[]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([listArticles(), listPractitioners(), checkStaffSession()])
      .then(([a, p, sess]) => {
        if (cancelled) return;
        setArticles(a as ArticleDraft[]);
        setPractitioners(p);
        if (!sess.ok) setAuthIssue(sess.message);
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        if (e instanceof ApiError && (e.status === 401 || e.status === 403 || e.status === 503)) setAuthIssue(e.message);
        else setLoadError(e instanceof Error ? e.message : "Could not load the articles.");
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  const scored = useMemo(() => articles.map((a) => ({ a, s: scoreArticle(a) })), [articles]);
  const categories = useMemo(() => Array.from(new Set(articles.map((a) => a.category).filter(Boolean))).sort(), [articles]);

  const stats = useMemo(() => {
    const live = scored.filter((x) => isLive(x.a));
    const avg = (get: (s: ReturnType<typeof scoreArticle>) => number) => (live.length ? Math.round(live.reduce((n, x) => n + get(x.s), 0) / live.length) : 0);
    const gaps = new Map<string, number>();
    for (const x of live) for (const p of [x.s.seo, x.s.geo, x.s.aeo]) for (const c of p.checks) if (!c.pass) gaps.set(c.label, (gaps.get(c.label) || 0) + 1);
    return {
      published: live.length,
      drafts: articles.length - live.length,
      overall: avg((s) => s.overall), seo: avg((s) => s.seo.score), geo: avg((s) => s.geo.score), aeo: avg((s) => s.aeo.score),
      topGaps: Array.from(gaps.entries()).sort((a, b) => b[1] - a[1]).slice(0, 6),
    };
  }, [scored, articles.length]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = scored
      .filter((x) => status === "all" || (status === "published" ? isLive(x.a) : !isLive(x.a)))
      .filter((x) => category === "all" || x.a.category === category)
      .filter((x) => !q || `${x.a.title} ${x.a.slug} ${x.a.category} ${x.a.author}`.toLowerCase().includes(q));
    if (sort === "weakest") list.sort((a, b) => a.s.overall - b.s.overall);
    else if (sort === "oldest") list.sort((a, b) => (a.a.date || "").localeCompare(b.a.date || ""));
    else list.sort((a, b) => (b.a.date || "").localeCompare(a.a.date || ""));
    return list;
  }, [scored, query, status, category, sort]);

  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const pageRows = rows.slice((Math.min(page, pages) - 1) * PAGE_SIZE, Math.min(page, pages) * PAGE_SIZE);

  const openEditor = (a: ArticleDraft) => {
    setFormKey((k) => k + 1);
    setEditing(a);
  };

  const save = async (draft: ArticleDraft) => {
    setSaving(true);
    try {
      if (draft.id) {
        const r = await updateArticle(draft);
        await reload();
        setEditing(r.article as ArticleDraft);
        notify(r.redirectCreated ? "Saved. A 301 redirect from the old address was created." : "Article saved.");
      } else {
        const created = await createArticle(draft);
        await reload();
        setEditing(created as ArticleDraft);
        notify("Article created.");
      }
    } catch (e) {
      handleError(e, "Could not save the article.");
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (a: ArticleDraft) => {
    const next = isLive(a) ? "draft" : "published";
    try {
      await setArticleStatus(a.id, next);
      setArticles((l) => l.map((x) => (x.id === a.id ? { ...x, status: next, approval_status: next as Blog["approval_status"] } : x)));
      notify(next === "published" ? "Article published." : "Article moved to drafts.");
    } catch (e) {
      handleError(e, "Could not change the status.");
    }
  };

  const remove = async (a: ArticleDraft) => {
    if (!window.confirm(`Delete “${truncate(a.title, 60)}” permanently? This cannot be undone.\n\nTip: set it to Draft instead to hide it.`)) return;
    try {
      await deleteArticle(a.id);
      setArticles((l) => l.filter((x) => x.id !== a.id));
      notify("Article deleted.");
    } catch (e) {
      handleError(e, "Could not delete the article.");
    }
  };

  const runFill = async () => {
    if (!window.confirm("Fill in the EMPTY basics for every article?\n\nThis adds a quick answer, SEO title, meta description, focus keyword and cover image text ONLY where they are blank. Anything you have already written is never changed.")) return;
    setFilling(true);
    try {
      const r = await fillBlanks();
      await reload();
      notify(`Done. ${r.updated} of ${r.total} articles were updated.`);
    } catch (e) {
      handleError(e, "Could not fill the blanks.");
    } finally {
      setFilling(false);
    }
  };

  const suggestRewrite = async (a: ArticleDraft) => {
    setRewriting(a.id);
    try {
      const res = await fetch("/api/seo/rewrite", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ blogId: a.id }) });
      const json = await res.json().catch(() => ({}));
      if (json.success) notify("Rewrite suggestion generated. View and approve it in the SEO Command Center.");
      else notify(json.error || "Failed to generate a rewrite suggestion.", true);
    } catch (e) {
      notify(e instanceof Error ? e.message : "Failed to call the rewrite service.", true);
    } finally {
      setRewriting(null);
    }
  };

  /* ------------------------------- editor ------------------------------- */
  if (editing) {
    return (
      <div className={shop.wrap}>
        {authIssue && <AuthBanner message={authIssue} />}
        <ArticleEditor
          key={formKey}
          initial={editing}
          allArticles={articles}
          practitioners={practitioners}
          saving={saving}
          onSave={save}
          onError={(m) => notify(m, true)}
          onBack={(dirty) => {
            if (dirty && !window.confirm("You have unsaved changes. Leave without saving?")) return;
            setEditing(null);
          }}
        />
        {toast && <div className={`${shop.toast} ${toast.err ? shop.toastErr : ""}`} role="status">{toast.msg}</div>}
      </div>
    );
  }

  /* ------------------------------- list ------------------------------- */
  return (
    <div className={shop.wrap}>
      {authIssue && <AuthBanner message={authIssue} />}
      {loadError && <div className={`${shop.banner} ${shop.bannerErr}`}><span>{loadError}</span></div>}

      <div className={shop.topbar}>
        <div>
          <h2 className={shop.h2}>Articles</h2>
          <p className={shop.sub}>Guides and articles, each with its own page. Improve SEO, AI search (GEO) and answer-engine (AEO) readiness article by article.</p>
        </div>
        <div className={shop.actions}>
          <a href="/blog" target="_blank" rel="noopener noreferrer" className={`${shop.btn} ${shop.secondary}`}><ExternalLink size={15} /> View page</a>
          <a href="/admin/content-categories" className={`${shop.btn} ${shop.secondary}`}><Tags size={15} /> Categories</a>
          <button className={`${shop.btn} ${shop.secondary}`} onClick={() => void runFill()} disabled={filling || !!authIssue || articles.length === 0}><Sparkles size={15} /> {filling ? "Working…" : "Fill empty basics for all"}</button>
          <button className={`${shop.btn} ${shop.primary}`} onClick={() => openEditor(blankArticle() as ArticleDraft)} disabled={!!authIssue}><Plus size={16} /> Add article</button>
        </div>
      </div>

      {stats.published > 0 && (
        <>
          <div className={styles.bigScores}>
            <div className={styles.bigScore}><div className={`${styles.num} ${tone(stats.overall)}`} style={{ background: "none" }}>{stats.overall}</div><div className={styles.lbl}><strong>Overall readiness</strong><br />{stats.published} live · {stats.drafts} draft{stats.drafts === 1 ? "" : "s"}</div></div>
            <div className={styles.bigScore}><div className={`${styles.num} ${tone(stats.seo)}`} style={{ background: "none" }}>{stats.seo}</div><div className={styles.lbl}><strong>Average SEO</strong><br />Google search</div></div>
            <div className={styles.bigScore}><div className={`${styles.num} ${tone(stats.geo)}`} style={{ background: "none" }}>{stats.geo}</div><div className={styles.lbl}><strong>Average GEO</strong><br />AI citations</div></div>
            <div className={styles.bigScore}><div className={`${styles.num} ${tone(stats.aeo)}`} style={{ background: "none" }}>{stats.aeo}</div><div className={styles.lbl}><strong>Average AEO</strong><br />Answers &amp; voice</div></div>
          </div>
          {stats.topGaps.length > 0 && (
            <div className={shop.panel}>
              <h3 className={shop.sectionHead}>Biggest opportunities across your live articles</h3>
              <ul className={styles.gaps}>{stats.topGaps.map(([label, n]) => (<li key={label}><span>{label}</span><strong>{n} of {stats.published}</strong></li>))}</ul>
            </div>
          )}
        </>
      )}

      <div className={shop.filters}>
        <input className={shop.input} placeholder="Search articles" aria-label="Search articles" value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} />
        <select className={shop.select} style={{ maxWidth: 160 }} aria-label="Status" value={status} onChange={(e) => { setStatus(e.target.value as StatusFilter); setPage(1); }}>
          <option value="all">All statuses</option><option value="published">Live</option><option value="draft">Draft</option>
        </select>
        <select className={shop.select} style={{ maxWidth: 200 }} aria-label="Category" value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }}>
          <option value="all">All categories</option>
          {categories.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select className={shop.select} style={{ maxWidth: 180 }} aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
          <option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="weakest">Weakest first</option>
        </select>
      </div>

      <div className={shop.tableCard}>
        {loading ? (
          <div className={shop.empty}>Loading articles…</div>
        ) : pageRows.length === 0 ? (
          <div className={shop.empty}>{articles.length === 0 ? "No articles yet. Use “Add article” to write your first one." : "No articles match your filters."}</div>
        ) : (
          <table className={`${shop.table} ${shop.tableWide}`}>
            <thead><tr><th>Article</th><th>Author</th><th>Status</th><th>SEO</th><th>GEO</th><th>AEO</th><th>Overall</th><th>Actions</th></tr></thead>
            <tbody>
              {pageRows.map(({ a, s }) => (
                <tr key={a.id}>
                  <td>
                    <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                      {a.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={a.image} alt="" style={{ objectFit: "cover", borderRadius: 6, height: 44, width: 78, flex: "none", background: "#ede9fe" }} />
                      ) : (
                        <div aria-hidden="true" style={{ borderRadius: 6, height: 44, width: 78, flex: "none", background: "#ede9fe" }} />
                      )}
                      <div>
                        <div className={shop.prodName}>{truncate(a.title, 80)}</div>
                        <div className={shop.prodSlug}>{a.category ? `${a.category} · ` : ""}{a.readTime ? `${a.readTime} · ` : ""}/blog/{a.slug || a.id}</div>
                      </div>
                    </div>
                  </td>
                  <td>{truncate(a.author || "", 28)}</td>
                  <td><span className={`${shop.status} ${isLive(a) ? shop.st_published : shop.st_draft}`}>{isLive(a) ? "live" : statusOf(a) === "draft" ? "draft" : statusOf(a)}</span></td>
                  <td><span className={`${styles.pillScore} ${tone(s.seo.score)}`}>{s.seo.score}</span></td>
                  <td><span className={`${styles.pillScore} ${tone(s.geo.score)}`}>{s.geo.score}</span></td>
                  <td><span className={`${styles.pillScore} ${tone(s.aeo.score)}`}>{s.aeo.score}</span></td>
                  <td><span className={`${styles.pillScore} ${tone(s.overall)}`}>{s.overall}</span></td>
                  <td>
                    <div className={shop.actionsNoWrap}>
                      <button className={`${shop.btn} ${shop.secondary} ${shop.small}`} onClick={() => openEditor(a)} aria-label={`Edit ${truncate(a.title, 40)}`}><Pencil size={14} /> Edit</button>
                      <button className={`${shop.btn} ${shop.secondary} ${shop.small}`} onClick={() => void toggleStatus(a)}>{isLive(a) ? "Unpublish" : "Publish"}</button>
                      <button className={`${shop.btn} ${shop.secondary} ${shop.small}`} onClick={() => void suggestRewrite(a)} disabled={rewriting === a.id || !!authIssue} title="Ask the SEO assistant to suggest an E-E-A-T improved rewrite" aria-label={`Suggest a rewrite of ${truncate(a.title, 40)}`}><Wand2 size={14} /> {rewriting === a.id ? "…" : "Rewrite"}</button>
                      {isLive(a) && <a className={`${shop.btn} ${shop.secondary} ${shop.small}`} href={`/blog/${a.slug || a.id}`} target="_blank" rel="noopener noreferrer" aria-label={`View ${truncate(a.title, 40)}`}><ExternalLink size={14} /></a>}
                      <button className={`${shop.btn} ${shop.danger} ${shop.small}`} onClick={() => void remove(a)} aria-label={`Delete ${truncate(a.title, 40)}`}><Trash2 size={14} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {pages > 1 && (
        <div className={styles.pager}>
          <span>{rows.length} articles · page {Math.min(page, pages)} of {pages}</span>
          <span className={shop.actions}>
            <button className={`${shop.btn} ${shop.secondary} ${shop.small}`} disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</button>
            <button className={`${shop.btn} ${shop.secondary} ${shop.small}`} disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>Next</button>
          </span>
        </div>
      )}

      {toast && <div className={`${shop.toast} ${toast.err ? shop.toastErr : ""}`} role="status">{toast.msg}</div>}
    </div>
  );
}

function AuthBanner({ message }: { message: string }) {
  return (
    <div className={shop.banner} role="alert">
      <span>{message}</span>
      <a href="/admin/login?logout=1" className={`${shop.btn} ${shop.secondary} ${shop.small}`}>Sign in again</a>
    </div>
  );
}
