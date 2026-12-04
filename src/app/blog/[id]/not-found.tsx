import Link from "next/link";

/** Shown (with a real 404 status) when an article address does not exist, instead of the bare default page. */
export default function ArticleNotFound() {
  return (
    <main style={{ maxWidth: 640, margin: "0 auto", padding: "72px 24px 96px", textAlign: "center" }}>
      <p style={{ margin: 0, fontSize: "var(--fs-2xs)", fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", color: "#7c3aed" }}>Article not found</p>
      <h1 style={{ margin: "10px 0 14px", fontFamily: "var(--font-heading)", fontSize: "var(--fs-4xl)", fontWeight: 600, color: "#1e1b4b", lineHeight: 1.15 }}>
        We couldn’t find that article
      </h1>
      <p style={{ margin: "0 auto 28px", maxWidth: "52ch", fontSize: "var(--fs-base)", lineHeight: 1.7, color: "#475569" }}>
        It may have been moved, renamed or taken down. You can browse all our guides and articles, or ask us what is on your mind and we will point you to the right place.
      </p>
      <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
        <Link href="/blog" className="btn btn-primary">Browse all articles</Link>
        <Link href="/blog/quora-qa" className="btn btn-secondary">Questions &amp; answers</Link>
      </div>
    </main>
  );
}
