"use client";

import React from "react";
import styles from "./ArticleListFields.module.css";
import type { ArticleSource, FaqPair } from "@/lib/articleExtras";

/**
 * Editors for the article form: key takeaways, sources and FAQ pairs.
 * Pressing Enter inside a row never saves the article (the whole form is one <form>); in the takeaways list
 * it adds the next row instead, which is what people expect from a list.
 */

const isHttp = (s: string) => /^https?:\/\/[^\s]+\.[^\s]+$/i.test(s.trim());
const noSubmitOnEnter = (e: React.KeyboardEvent) => {
  if (e.key === "Enter") e.preventDefault();
};

export function TakeawaysField({ items, onChange, max = 10 }: { items: string[]; onChange: (v: string[]) => void; max?: number }) {
  const set = (i: number, v: string) => onChange(items.map((x, j) => (j === i ? v : x)));
  const addRow = () => items.length < max && onChange([...items, ""]);
  return (
    <div className={styles.field}>
      <span className={styles.label}>Key takeaways</span>
      <span className={styles.hint}>3 to 6 short, factual points. They show under the quick answer and are easy for search and AI assistants to quote.</span>
      <div className={styles.rows}>
        {items.map((t, i) => (
          <div key={i} className={styles.row}>
            <input
              type="text" className="glass-input" value={t} maxLength={240}
              placeholder="A short, factual point" aria-label={`Key takeaway ${i + 1}`}
              onChange={(e) => set(i, e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (t.trim()) addRow(); } }}
            />
            <button type="button" className={styles.remove} aria-label={`Remove takeaway ${i + 1}`} onClick={() => onChange(items.filter((_, j) => j !== i))}>×</button>
          </div>
        ))}
      </div>
      <div className={styles.footer}>
        <button type="button" className={styles.add} disabled={items.length >= max} onClick={addRow}>+ Add takeaway</button>
        <span className={styles.count}>{items.filter((t) => t.trim()).length} of {max}</span>
      </div>
    </div>
  );
}

export function SourcesField({ items, onChange, max = 10 }: { items: ArticleSource[]; onChange: (v: ArticleSource[]) => void; max?: number }) {
  const set = (i: number, patch: Partial<ArticleSource>) => onChange(items.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const badLinks = items.filter((s) => s.url.trim() && !isHttp(s.url)).length;
  return (
    <div className={styles.field}>
      <span className={styles.label}>Sources and further reading</span>
      <span className={styles.hint}>Credible references: scriptures, books, respected websites. Pages that cite others earn more trust from search and AI assistants. Each needs a full link starting with https://</span>
      <div className={styles.rows}>
        {items.map((s, i) => (
          <div key={i} className={styles.row}>
            <input
              type="text" className={`glass-input ${styles.sourceTitle}`} value={s.title} maxLength={200}
              placeholder="Title (e.g. Bhagavad Gita 6.5)" aria-label={`Source ${i + 1} title`}
              onChange={(e) => set(i, { title: e.target.value })} onKeyDown={noSubmitOnEnter}
            />
            <input
              type="text" inputMode="url" className="glass-input" value={s.url} maxLength={600}
              placeholder="https://…" aria-label={`Source ${i + 1} link`}
              onChange={(e) => set(i, { url: e.target.value })} onKeyDown={noSubmitOnEnter}
            />
            <button type="button" className={styles.remove} aria-label={`Remove source ${i + 1}`} onClick={() => onChange(items.filter((_, j) => j !== i))}>×</button>
          </div>
        ))}
      </div>
      {badLinks > 0 && <p className={styles.warn} role="status">{badLinks === 1 ? "One link does not" : `${badLinks} links do not`} start with https:// yet, so saving will be refused until fixed.</p>}
      <div className={styles.footer}>
        <button type="button" className={styles.add} disabled={items.length >= max} onClick={() => onChange([...items, { title: "", url: "" }])}>+ Add source</button>
        <span className={styles.count}>{items.length} of {max}</span>
      </div>
    </div>
  );
}

export function FaqPairsField({ items, onChange, max = 12 }: { items: FaqPair[]; onChange: (v: FaqPair[]) => void; max?: number }) {
  const set = (i: number, patch: Partial<FaqPair>) => onChange(items.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  return (
    <div className={styles.field}>
      <span className={styles.label}>Frequently asked questions</span>
      <span className={styles.hint}>Real questions readers ask, with a clear answer of one to three sentences. They show in a FAQ block under the article and are included in the page&apos;s search markup. Questions already written in the article text are not shown twice.</span>
      <div className={styles.rows}>
        {items.map((f, i) => (
          <div key={i} className={`${styles.row} ${styles.faqRow}`}>
            <div className={styles.faqHead}>
              <input
                type="text" className="glass-input" value={f.question} maxLength={200}
                placeholder="Question, e.g. Is it safe for beginners?" aria-label={`FAQ ${i + 1} question`}
                onChange={(e) => set(i, { question: e.target.value })} onKeyDown={noSubmitOnEnter}
              />
              <button type="button" className={styles.remove} aria-label={`Remove FAQ ${i + 1}`} onClick={() => onChange(items.filter((_, j) => j !== i))}>×</button>
            </div>
            <textarea
              className={`glass-input ${styles.answer}`} rows={2} value={f.answer} maxLength={1500}
              placeholder="Answer" aria-label={`FAQ ${i + 1} answer`}
              onChange={(e) => set(i, { answer: e.target.value })}
            />
          </div>
        ))}
      </div>
      <div className={styles.footer}>
        <button type="button" className={styles.add} disabled={items.length >= max} onClick={() => onChange([...items, { question: "", answer: "" }])}>+ Add question</button>
        <span className={styles.count}>{items.length} of {max}</span>
      </div>
    </div>
  );
}
