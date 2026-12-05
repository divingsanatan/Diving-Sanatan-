"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useBlog } from "../BlogContext";
import SubscribeButton from "./SubscribeButton";
import { PlayIcon } from "./Icons";
import { formatDuration, thumbnailOf, videoPath, type VideoPost } from "@/lib/videoShared";
import styles from "./video.module.css";

const PAGE = 12;
type Fmt = "all" | "vertical" | "horizontal";

const fmtDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "";

function PosterCard({ v }: { v: VideoPost }) {
  const wide = v.format === "horizontal";
  return (
    <li className={`${styles.cardItem} ${wide ? styles.cardWideItem : ""}`}>
      <Link href={videoPath(v.slug)} className={styles.card} aria-label={`Watch: ${v.title}`}>
        <div className={`${styles.poster} ${wide ? styles.posterWide : ""}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={thumbnailOf(v)} alt="" className={styles.posterImg} loading="lazy" />
          <div className={styles.posterShade} />
          <div className={styles.posterTop}>
            {v.category && <span className={styles.posterCat}>{v.category}</span>}
            {v.durationSeconds ? <span className={styles.posterDur}>{formatDuration(v.durationSeconds)}</span> : null}
          </div>
          <span className={styles.posterPlay}><PlayIcon /></span>
          <div className={styles.posterBody}>
            <h3 className={styles.posterTitle}>{v.title}</h3>
          </div>
        </div>
      </Link>
      <p className={styles.cardMeta}>
        {v.authorName && <strong>{v.authorName}</strong>}
        {v.authorName && v.uploadDate && <span className={styles.metaDot} aria-hidden="true">·</span>}
        {v.uploadDate && <span>{fmtDate(v.uploadDate)}</span>}
      </p>
    </li>
  );
}

/**
 * The video hub. The videos arrive already loaded from the server (see page.tsx), so every title, link and
 * summary is in the page HTML for search engines. Nothing here depends on the browser's local storage.
 */
export default function VideoHubClient({ videos }: { videos: VideoPost[] }) {
  const { searchQuery } = useBlog();
  const [category, setCategory] = useState("all");
  const [fmt, setFmt] = useState<Fmt>("all");
  const [visible, setVisible] = useState(PAGE);

  const featured = useMemo(() => videos.find((v) => v.featured) || videos[0] || null, [videos]);
  const categories = useMemo(() => Array.from(new Set(videos.map((v) => v.category).filter(Boolean))), [videos]);
  const hasBoth = useMemo(() => videos.some((v) => v.format === "vertical") && videos.some((v) => v.format === "horizontal"), [videos]);

  const list = useMemo(() => {
    const q = (searchQuery || "").trim().toLowerCase();
    return videos
      .filter((v) => category === "all" || v.category === category)
      .filter((v) => fmt === "all" || v.format === fmt)
      .filter((v) => !q || `${v.title} ${v.description} ${v.category} ${v.authorName} ${v.shortAnswer}`.toLowerCase().includes(q));
  }, [videos, category, fmt, searchQuery]);

  const shown = list.slice(0, visible);

  return (
    <div className={styles.page}>
      <header className={styles.hero}>
        <span className={`${styles.orb} ${styles.orbA}`} aria-hidden="true" />
        <span className={`${styles.orb} ${styles.orbB}`} aria-hidden="true" />
        <div>
          <p className={styles.heroEyebrow}>🪔 Video Blogs</p>
          <h1 className={styles.heroTitle}>Watch. Breathe. <em>Awaken.</em></h1>
          <p className={styles.heroSub}>
            Short, powerful videos on Vedic wisdom, meditation and healing. Real practices for real life, made to watch in a minute and carry with you all day.
          </p>
          <div className={styles.heroCtas}>
            <SubscribeButton />
            {featured && (
              <Link href={videoPath(featured.slug)} className={styles.btnGhost}>▶ Watch now</Link>
            )}
          </div>
          {videos.length > 0 && (
            <ul className={styles.heroStats}>
              <li>{videos.length} {videos.length === 1 ? "video" : "videos"}</li>
              {categories.length > 0 && <li>{categories.length} {categories.length === 1 ? "topic" : "topics"}</li>}
              <li>Free on YouTube</li>
            </ul>
          )}
        </div>

        {featured && (
          <div className={styles.stage}>
            <span className={`${styles.floatChip} ${styles.chipA}`} aria-hidden="true">{featured.format === "vertical" ? "Shorts ▶" : "Watch ▶"}</span>
            {featured.category && <span className={`${styles.floatChip} ${styles.chipB}`} aria-hidden="true">{featured.category}</span>}
            <Link
              href={videoPath(featured.slug)}
              className={`${styles.phone} ${featured.format === "horizontal" ? styles.phoneWide : ""}`}
              aria-label={`Watch featured video: ${featured.title}`}
            >
              <span className={`${styles.screen} ${featured.format === "horizontal" ? styles.screenWide : ""}`} style={{ display: "block" }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={thumbnailOf(featured)} alt="" className={styles.screenImg} />
                <span className={styles.screenShade} />
                <span className={styles.playRing}><PlayIcon /></span>
                <span className={styles.screenCap} style={{ display: "block" }}>
                  {featured.category && <span className={styles.screenCat}>{featured.category}</span>}
                  <span className={styles.screenTitle} style={{ display: "-webkit-box" }}>{featured.title}</span>
                </span>
              </span>
            </Link>
          </div>
        )}
      </header>

      <section aria-labelledby="all-videos">
        <div className={styles.sectionHead}>
          <h2 id="all-videos" className={styles.sectionTitle}>All videos</h2>
          <p className={styles.count} aria-live="polite">{list.length} {list.length === 1 ? "video" : "videos"}</p>
        </div>

        {(categories.length > 0 || hasBoth) && (
          <div className={styles.filters} role="group" aria-label="Filter videos">
            <button type="button" className={`${styles.chip} ${category === "all" ? styles.chipOn : ""}`} aria-pressed={category === "all"} onClick={() => { setCategory("all"); setVisible(PAGE); }}>All topics</button>
            {categories.map((c) => (
              <button key={c} type="button" className={`${styles.chip} ${category === c ? styles.chipOn : ""}`} aria-pressed={category === c} onClick={() => { setCategory(c); setVisible(PAGE); }}>{c}</button>
            ))}
            {hasBoth && (
              <>
                <span className={styles.filterGap} aria-hidden="true" />
                {(["all", "vertical", "horizontal"] as Fmt[]).map((f) => (
                  <button key={f} type="button" className={`${styles.chip} ${fmt === f ? styles.chipOn : ""}`} aria-pressed={fmt === f} onClick={() => { setFmt(f); setVisible(PAGE); }}>
                    {f === "all" ? "Any format" : f === "vertical" ? "Shorts" : "Long videos"}
                  </button>
                ))}
              </>
            )}
          </div>
        )}

        {shown.length === 0 ? (
          <div className={styles.empty}>
            {videos.length === 0 ? "New videos are on the way. Subscribe on YouTube to see them first." : "No videos match your search."}
          </div>
        ) : (
          <ul className={styles.grid}>
            {shown.map((v) => (<PosterCard key={v.id} v={v} />))}
          </ul>
        )}

        {list.length > visible && (
          <div style={{ textAlign: "center", marginBottom: 28 }}>
            <button type="button" className={styles.btnLight} onClick={() => setVisible((n) => n + PAGE)}>Show more videos</button>
          </div>
        )}
      </section>

      <aside className={styles.band} aria-label="Subscribe on YouTube">
        <div className={styles.bandText}>
          <h2 className={styles.bandTitle}>Never miss a video</h2>
          <p className={styles.bandSub}>Subscribe to the Diving Sanatan channel on YouTube and watch every new video the moment it goes live. One tap, completely free.</p>
        </div>
        <SubscribeButton />
      </aside>

      <aside className={styles.cta}>
        <div>
          <h2 className={styles.ctaTitle}>Want guidance made for you?</h2>
          <p className={styles.ctaText}>Our practitioners offer personal sessions in healing, meditation and life guidance.</p>
        </div>
        <Link href="/explore-services" className={styles.btnLight}>Explore services</Link>
      </aside>
    </div>
  );
}
