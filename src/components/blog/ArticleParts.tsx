import Link from "next/link";
import glossary from "@/app/blog/glossary/glossary.module.css";
import styles from "./ArticleParts.module.css";
import { stripHtml } from "@/lib/shopShared";
import { blogPath } from "@/lib/blogSeo";
import { longDate, resourceKind, type ArticleResource, type ArticleSource, type FaqPair, type TocItem } from "@/lib/articleExtras";

/**
 * Server-rendered pieces of the article page. They are passed into the article component as slots, so the
 * text is in the HTML that search engines and AI assistants receive (not drawn later in the browser).
 */

/** The short answer at the top. `speakable-answer` is the address the structured data names for voice assistants. */
export function ArticleQuickAnswer({ text }: { text: string }) {
  if (!text) return null;
  return (
    <section className={`${glossary.answer} speakable-answer`} aria-label="Quick answer">
      <p className={glossary.answerLabel}>Quick answer</p>
      <p className={glossary.answerText}>{text}</p>
    </section>
  );
}

/** Key takeaways: the same block and look as the Q&A, glossary and video pages. */
export function ArticleTakeaways({ items }: { items: string[] }) {
  if (!items.length) return null;
  return (
    <section className={glossary.section} aria-labelledby="article-takeaways-title">
      <h2 id="article-takeaways-title" className={glossary.h2}>Key takeaways</h2>
      <ul className={glossary.takeaways}>
        {items.map((t, i) => (<li key={i}>{t}</li>))}
      </ul>
    </section>
  );
}

/** Supporting resources: the links and downloads the editor added. Nothing is shown when there are none. */
export function ArticleResources({ items }: { items: ArticleResource[] }) {
  if (!items.length) return null;
  return (
    <section className={glossary.section} aria-labelledby="article-resources-title">
      <h2 id="article-resources-title" className={glossary.h2}>Supporting resources</h2>
      <ul className={styles.resourceList}>
        {items.map((r, i) => {
          const kind = resourceKind(r.url);
          const external = /^https?:\/\//i.test(r.url);
          return (
            <li key={i} className={styles.resourceItem}>
              <div className={styles.resourceText}>
                <p className={styles.resourceTitle}><span className={styles.resourceKind}>{kind.label}</span>{r.title}</p>
                {r.description && <p className={`${styles.resourceDesc} ${styles.reading}`}>{r.description}</p>}
              </div>
              <a className={styles.resourceBtn} href={r.url} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})} aria-label={`${kind.action} ${r.title}`}>
                {kind.action}
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** "In this article": jump links to the h2 sections. Only shown when there are enough sections to be worth it. */
export function ArticleToc({ items }: { items: TocItem[] }) {
  if (items.length < 3) return null;
  return (
    <nav className={styles.toc} aria-labelledby="article-toc-title">
      <p id="article-toc-title" className={styles.tocTitle}>In this article</p>
      <ol className={`${styles.tocList} ${items.length > 6 ? styles.tocTwoCol : ""}`}>
        {items.map((i) => (
          <li key={i.id}><a href={`#${i.id}`}>{i.text}</a></li>
        ))}
      </ol>
    </nav>
  );
}

export interface RelatedArticle {
  id: string;
  slug?: string;
  title: string;
  snippet: string;
}

interface AfterBodyProps {
  faqs: FaqPair[];
  /** Heading of the FAQ block (changed when the article text already has its own FAQ heading). */
  faqTitle?: string;
  sources: ArticleSource[];
  author: string;
  authorBio?: string;
  reviewedBy?: string;
  lastReviewed?: string | null;
  related: RelatedArticle[];
}

/** Everything that comes after the article text: FAQ, who wrote and checked it, a short care note, related reading. */
export function ArticleAfterBody({ faqs, faqTitle = "Frequently asked questions", sources, author, authorBio, reviewedBy, lastReviewed, related }: AfterBodyProps) {
  const name = (author || "").trim();
  const bio = (authorBio || "").trim();
  const reviewer = (reviewedBy || "").trim();
  const showAuthor = Boolean(bio || reviewer);
  return (
    <>
      {faqs.length > 0 && (
        <section className={glossary.section} aria-labelledby="article-faq-title">
          <h2 id="article-faq-title" className={glossary.h2}>{faqTitle}</h2>
          <div className={glossary.faq}>
            {faqs.map((f) => (
              <details key={f.question}>
                <summary>{f.question.trim()}</summary>
                <div>
                  {stripHtml(f.answer)
                    .split(/\n{2,}/)
                    .map((para, i) => (
                      <p key={i} style={{ margin: i ? "0.8em 0 0" : 0, maxWidth: "none" }}>{para.trim()}</p>
                    ))}
                </div>
              </details>
            ))}
          </div>
        </section>
      )}

      {sources.length > 0 && (
        <section className={glossary.section} aria-labelledby="article-sources-title">
          <h2 id="article-sources-title" className={glossary.h2}>Sources and further reading</h2>
          <ol className={glossary.sources}>
            {sources.map((src, i) => (
              <li key={i}><a href={src.url} target="_blank" rel="noopener noreferrer">{src.title}</a></li>
            ))}
          </ol>
        </section>
      )}

      {showAuthor && (
        <aside className={styles.author} aria-label="About the author">
          <span className={styles.avatar} aria-hidden="true">{(name || "D").charAt(0).toUpperCase()}</span>
          <div>
            <p className={styles.authorLabel}>Written by</p>
            <p className={styles.authorName}>{name ? <Link href="/gurus">{name}</Link> : "Diving Sanatan Team"}</p>
            {bio && <p className={`${styles.authorBio} ${styles.reading}`}>{bio}</p>}
            {reviewer && <p className={styles.reviewer}>Reviewed by <strong>{reviewer}</strong>{longDate(lastReviewed) ? ` on ${longDate(lastReviewed)}` : ""}</p>}
          </div>
        </aside>
      )}

      {related.length > 0 && (
        <section className={glossary.section} aria-labelledby="article-related-title">
          <h2 id="article-related-title" className={glossary.h2}>Related articles</h2>
          <div className={glossary.relatedGrid}>
            {related.map((r) => (
              <Link key={r.id} href={blogPath(r)} className={glossary.relatedCard}>
                <span className={glossary.relatedName}>{r.title}</span>
                {r.snippet && <p className={glossary.relatedText}>{r.snippet}</p>}
              </Link>
            ))}
          </div>
        </section>
      )}

      <p className={styles.disclaimer}>
        This article is shared for general wellbeing information. It is not a substitute for professional medical advice, diagnosis or treatment.
        If you are unwell or in distress, please speak with a qualified professional.
      </p>
    </>
  );
}
