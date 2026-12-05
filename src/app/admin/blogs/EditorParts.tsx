"use client";

import React, { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { Check } from "@/lib/faqShared";
import shop from "../shop/adminShop.module.css";

/** Small building blocks of the article editor. Same look as the Video and Q&A editors (shared admin styles). */

export function Checklist({ checks }: { checks: Check[] }) {
  return (
    <ul className={shop.checks}>
      {checks.map((c) => (
        <li key={c.id}>
          <span className={c.pass ? shop.dotPass : shop.dotFail} aria-hidden="true">{c.pass ? "✓" : "!"}</span>
          <span>
            {c.label}
            <span style={{ position: "absolute", left: -9999 }}>{c.pass ? " passed" : " needs attention"}</span>
            {!c.pass && <span className={shop.checkHint}>{c.hint}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function Meter({ value, min, max }: { value: number; min: number; max: number }) {
  const pct = Math.min(100, Math.round((value / max) * 100));
  const color = value === 0 ? "#cbd5e1" : value < min ? "#d97706" : value <= max ? "#16a34a" : "#e11d48";
  return (
    <div className={shop.meter} aria-hidden="true">
      <div className={shop.meterFill} style={{ width: `${pct}%`, background: color }} />
    </div>
  );
}

const noSubmitOnEnter = (e: React.KeyboardEvent) => {
  if (e.key === "Enter") e.preventDefault(); // Enter must never save the whole article
};

/** A list of one-line texts (key takeaways, reference links). Enter in a row adds the next one. */
export function LineList({
  label, hint, items, max, maxLength, placeholder, addLabel = "Add", onChange,
}: {
  label: string; hint: string; items: string[]; max: number; maxLength: number; placeholder: string; addLabel?: string;
  onChange: (next: string[]) => void;
}) {
  const addRow = () => items.length < max && onChange([...items, ""]);
  return (
    <div className={shop.field}>
      <h3 className={shop.sectionHead}>{label}</h3>
      <span className={shop.hint}>{hint}</span>
      {items.map((t, i) => (
        <div key={i} className={shop.listRow}>
          <input
            className={shop.input} value={t} maxLength={maxLength} placeholder={placeholder} aria-label={`${label} ${i + 1}`}
            onChange={(e) => onChange(items.map((x, j) => (j === i ? e.target.value : x)))}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (t.trim()) addRow(); } }}
          />
          <button type="button" className={`${shop.btn} ${shop.danger} ${shop.small}`} aria-label={`Remove ${label.toLowerCase()} ${i + 1}`} onClick={() => onChange(items.filter((_, j) => j !== i))}><Trash2 size={14} /></button>
        </div>
      ))}
      <div><button type="button" className={`${shop.btn} ${shop.secondary} ${shop.small}`} disabled={items.length >= max} onClick={addRow}><Plus size={14} /> {addLabel}</button></div>
    </div>
  );
}

/** Title + link rows for the cited sources. */
export function SourceRows({ items, max = 10, onChange }: { items: { title: string; url: string }[]; max?: number; onChange: (next: { title: string; url: string }[]) => void }) {
  const set = (i: number, patch: Partial<{ title: string; url: string }>) => onChange(items.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const bad = items.filter((s) => s.url.trim() && !/^https?:\/\/[^\s]+\.[^\s]+$/i.test(s.url.trim())).length;
  return (
    <div className={shop.field}>
      <h3 className={shop.sectionHead}>Sources and further reading</h3>
      <span className={shop.hint}>The scripture, book or study you mention. Shown under the article and added to its search markup. AI engines trust and cite pages that cite others. Each needs a full link starting with https://</span>
      {items.map((s, i) => (
        <div key={i} className={shop.listRow}>
          <input className={shop.input} style={{ maxWidth: 260 }} value={s.title} maxLength={200} placeholder="Title (e.g. Bhagavad Gita 6.5)" aria-label={`Source ${i + 1} title`} onChange={(e) => set(i, { title: e.target.value })} onKeyDown={noSubmitOnEnter} />
          <input className={shop.input} value={s.url} maxLength={600} placeholder="https://…" aria-label={`Source ${i + 1} link`} onChange={(e) => set(i, { url: e.target.value })} onKeyDown={noSubmitOnEnter} />
          <button type="button" className={`${shop.btn} ${shop.danger} ${shop.small}`} aria-label={`Remove source ${i + 1}`} onClick={() => onChange(items.filter((_, j) => j !== i))}><Trash2 size={14} /></button>
        </div>
      ))}
      {bad > 0 && <span className={shop.hint} style={{ color: "#b45309" }} role="status">{bad === 1 ? "One link does not" : `${bad} links do not`} start with https:// yet, so saving will be refused until fixed.</span>}
      <div><button type="button" className={`${shop.btn} ${shop.secondary} ${shop.small}`} disabled={items.length >= max} onClick={() => onChange([...items, { title: "", url: "" }])}><Plus size={14} /> Add source</button></div>
    </div>
  );
}

type Resource = { title: string; url: string; description: string };

/** Title + link + short description rows for the supporting resources (downloads and links shown under the article). */
export function ResourceRows({ items, max = 10, onChange }: { items: Resource[]; max?: number; onChange: (next: Resource[]) => void }) {
  const set = (i: number, patch: Partial<Resource>) => onChange(items.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const bad = items.filter((r) => r.url.trim() && !/^(https?:\/\/[^\s]+\.[^\s]+|\/(?!\/)[^\s]*)$/i.test(r.url.trim())).length;
  const missing = items.filter((r) => !r.url.trim() && (r.title.trim() || r.description.trim())).length;
  return (
    <div className={shop.field}>
      <h3 className={shop.sectionHead}>Supporting resources (optional)</h3>
      <span className={shop.hint}>Guides, checklists or pages readers can open or download, shown in a “Supporting resources” block under the article. Each needs a title and a link starting with https:// (for a PDF, paste the link to the file, for example a shared Google Drive link).</span>
      {items.map((r, i) => (
        <div key={i} style={{ display: "grid", gap: 6, padding: "10px 12px", borderRadius: 10, background: "rgba(124,58,237,0.04)", border: "1px solid rgba(124,58,237,0.1)" }}>
          <div className={shop.listRow}>
            <input className={shop.input} style={{ maxWidth: 260 }} value={r.title} maxLength={160} placeholder="Title (e.g. Root chakra practice guide)" aria-label={`Resource ${i + 1} title`} onChange={(e) => set(i, { title: e.target.value })} onKeyDown={noSubmitOnEnter} />
            <input className={shop.input} value={r.url} maxLength={600} placeholder="https://…" aria-label={`Resource ${i + 1} link`} onChange={(e) => set(i, { url: e.target.value })} onKeyDown={noSubmitOnEnter} />
            <button type="button" className={`${shop.btn} ${shop.danger} ${shop.small}`} aria-label={`Remove resource ${i + 1}`} onClick={() => onChange(items.filter((_, j) => j !== i))}><Trash2 size={14} /></button>
          </div>
          <input className={shop.input} value={r.description} maxLength={240} placeholder="One short line saying what it is (optional)" aria-label={`Resource ${i + 1} description`} onChange={(e) => set(i, { description: e.target.value })} onKeyDown={noSubmitOnEnter} />
        </div>
      ))}
      {bad > 0 && <span className={shop.hint} style={{ color: "#b45309" }} role="status">{bad === 1 ? "One link does not" : `${bad} links do not`} start with https:// yet, so saving will be refused until fixed.</span>}
      {missing > 0 && <span className={shop.hint} style={{ color: "#b45309" }} role="status">{missing === 1 ? "One resource has" : `${missing} resources have`} no link yet, so saving will be refused until a link is added or the row is removed.</span>}
      <div><button type="button" className={`${shop.btn} ${shop.secondary} ${shop.small}`} disabled={items.length >= max} onClick={() => onChange([...items, { title: "", url: "", description: "" }])}><Plus size={14} /> Add resource</button></div>
    </div>
  );
}

/** A small preview of a picture address. When the address does not load as a picture (for example a web page link), it says so. */
export function ImageProbe({ src }: { src: string }) {
  const [failedSrc, setFailedSrc] = useState("");
  if (!src.trim()) return null;
  if (failedSrc === src) return <span className={shop.hint} style={{ color: "#b45309", margin: 0 }} role="status">Could not load a picture from this address</span>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" width={40} height={40} style={{ objectFit: "cover", borderRadius: 6 }} onError={() => setFailedSrc(src)} />;
}

/** Question + answer rows for the FAQ. */
export function FaqRows({ items, max = 12, onChange }: { items: { question: string; answer: string }[]; max?: number; onChange: (next: { question: string; answer: string }[]) => void }) {
  const set = (i: number, patch: Partial<{ question: string; answer: string }>) => onChange(items.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  return (
    <div className={shop.field}>
      <h3 className={shop.sectionHead}>Frequently asked questions</h3>
      <span className={shop.hint}>Real questions readers ask, each with a clear answer of one to three sentences. They show in a FAQ block under the article and in its search markup. Questions already written in the article text are not shown twice.</span>
      {items.map((f, i) => (
        <div key={i} style={{ display: "grid", gap: 6, padding: "10px 12px", borderRadius: 10, background: "rgba(124,58,237,0.04)", border: "1px solid rgba(124,58,237,0.1)" }}>
          <div className={shop.listRow}>
            <input className={shop.input} value={f.question} maxLength={200} placeholder="Question, e.g. Is it safe for beginners?" aria-label={`FAQ ${i + 1} question`} onChange={(e) => set(i, { question: e.target.value })} onKeyDown={noSubmitOnEnter} />
            <button type="button" className={`${shop.btn} ${shop.danger} ${shop.small}`} aria-label={`Remove FAQ ${i + 1}`} onClick={() => onChange(items.filter((_, j) => j !== i))}><Trash2 size={14} /></button>
          </div>
          <textarea className={shop.textarea} rows={2} value={f.answer} maxLength={1500} placeholder="Answer" aria-label={`FAQ ${i + 1} answer`} onChange={(e) => set(i, { answer: e.target.value })} />
        </div>
      ))}
      <div><button type="button" className={`${shop.btn} ${shop.secondary} ${shop.small}`} disabled={items.length >= max} onClick={() => onChange([...items, { question: "", answer: "" }])}><Plus size={14} /> Add question</button></div>
    </div>
  );
}
