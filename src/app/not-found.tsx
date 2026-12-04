import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: { absolute: "Page not found | Diving Sanatan" },
  robots: { index: false, follow: false },
};

/** Shown, with a real 404 status, for any address that does not exist (including articles that were removed or never existed). */
export default function NotFound() {
  return (
    <main style={{ maxWidth: 640, margin: "0 auto", padding: "72px 24px 96px", textAlign: "center" }}>
      <p style={{ margin: 0, fontSize: "var(--fs-2xs)", fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", color: "#7c3aed" }}>Page not found</p>
      <h1 style={{ margin: "10px 0 14px", fontFamily: "var(--font-heading)", fontSize: "var(--fs-4xl)", fontWeight: 600, color: "#1e1b4b", lineHeight: 1.15 }}>
        We couldn’t find that page
      </h1>
      <p style={{ margin: "0 auto 28px", maxWidth: "52ch", fontSize: "var(--fs-base)", lineHeight: 1.7, color: "#475569" }}>
        It may have been moved, renamed or taken down. You can browse our guides and articles, or head back to the start and we will help you find what you are looking for.
      </p>
      <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
        <Link href="/blog" className="btn btn-primary">Browse all articles</Link>
        <Link href="/" className="btn btn-secondary">Back to home</Link>
      </div>
    </main>
  );
}
