import { ArrowLeft, ArrowRight, Bookmark, Check, Link as LinkIcon, Minus, Plus, Share2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArticleCard } from "@/components/ArticleCard";
import { EmptyState, JournalShell, LoadingState } from "@/components/JournalShell";
import { formatDate, getCategory, getReadingTime, imageSrc, publishedArticles, useJournal } from "@/lib/journal";
import { RichText } from "@/components/RichText";

export default function Article() {
  const { slug } = useParams(); const { articles, bookmarks, toggleBookmark, loading } = useJournal(); const article = articles.find((item) => item.slug === slug && item.published); const [fontSize, setFontSize] = useState(19); const [copied, setCopied] = useState(false); const [progress, setProgress] = useState(0);
  const headings = useMemo(() => (article?.content ?? "").split("\n").filter((line) => line.startsWith("## ") || line.startsWith("### ")).map((line) => ({ text: line.replace(/^###? /, ""), id: line.replace(/^###? /, "").toLowerCase().replace(/[^a-z0-9]+/g, "-"), level: line.startsWith("###") ? 3 : 2 })), [article?.content]);
  useEffect(() => { const onScroll = () => { const max = document.documentElement.scrollHeight - window.innerHeight; setProgress(max > 0 ? Math.min(100, Math.max(0, (window.scrollY / max) * 100)) : 0); }; window.addEventListener("scroll", onScroll, { passive: true }); onScroll(); return () => window.removeEventListener("scroll", onScroll); }, []);
  if (!article && loading) return <JournalShell><main className="page-pad article-page"><LoadingState label="Opening the essay…" /></main></JournalShell>;
  if (!article) return <JournalShell><EmptyState title="This essay could not be found" description="It may be a draft, or the link may have changed." action={<Link to="/" className="button button-dark">Return home</Link>} /></JournalShell>;
  const category = getCategory(article.categories[0]); const all = publishedArticles(articles); const index = all.findIndex((item) => item.id === article.id); const previous = all[index + 1]; const next = all[index - 1]; const related = all.filter((item) => item.id !== article.id && item.categories.some((cat) => article.categories.includes(cat))).slice(0, 2);
  const copyLink = async () => {
    let didCopy = false;
    try {
      if (navigator.clipboard) await navigator.clipboard.writeText(window.location.href);
      didCopy = Boolean(navigator.clipboard);
    } catch {
      const fallback = document.createElement("textarea");
      fallback.value = window.location.href;
      fallback.setAttribute("readonly", "true");
      fallback.style.position = "fixed";
      fallback.style.opacity = "0";
      document.body.appendChild(fallback);
      fallback.select();
      try { didCopy = document.execCommand("copy"); } catch { didCopy = false; }
      fallback.remove();
    }
    setCopied(didCopy);
    window.setTimeout(() => setCopied(false), 1800);
  };
  return <JournalShell><main className="article-page" data-testid="article-page"><div className="reading-progress-track"><div className="reading-progress-bar" style={{ width: `${progress}%` }} data-testid="article-reading-progress-bar" /></div><div className="page-pad article-top"><Link to={`/category/${article.categories[0]}`} className="back-link" data-testid="article-back-link"><ArrowLeft size={15} /> {category?.name}</Link><div className="article-kicker-row"><span className="kicker" style={{ color: category?.accent }}>{category?.name}</span>{article.sample && <span data-testid="article-sample-label">Sample essay · for demonstration</span>}</div><h1>{article.title}</h1><p className="article-subtitle">{article.subtitle}</p><div className="article-byline"><span>By <strong>Roshii</strong></span><span>{formatDate(article.publishedAt)}</span><span>{getReadingTime(article.content)} min read</span></div></div><div className="article-hero-image page-pad"><img src={imageSrc(article.featuredImage)} alt="" /><span>From the journal archive · {category?.name}</span></div><div className="article-layout page-pad"><aside className="article-sidebar"><div className="reading-tools"><span className="kicker">Reading tools</span><div className="font-control"><button onClick={() => setFontSize((value) => Math.max(16, value - 1))} aria-label="Decrease text size" data-testid="article-font-size-decrease"><Minus size={14} /></button><span>Aa</span><button onClick={() => setFontSize((value) => Math.min(24, value + 1))} aria-label="Increase text size" data-testid="article-font-size-increase"><Plus size={14} /></button></div><button className={`tool-button ${bookmarks.includes(article.id) ? "is-active" : ""}`} onClick={() => toggleBookmark(article.id)} data-testid="article-bookmark-toggle"><Bookmark size={15} fill={bookmarks.includes(article.id) ? "currentColor" : "none"} /> {bookmarks.includes(article.id) ? "Saved to bookmarks" : "Save for later"}</button><button className="tool-button" onClick={copyLink} data-testid="article-share-copy-button">{copied ? <Check size={15} /> : <Share2 size={15} />} {copied ? "Link copied" : "Share essay"}</button></div>{headings.length > 0 && <div className="toc" data-testid="article-toc-container"><span className="kicker">In this essay</span>{headings.map((heading) => <a className={heading.level === 3 ? "toc-sub" : ""} href={`#${heading.id}`} key={heading.id} onClick={(event) => { event.preventDefault(); document.getElementById(heading.id)?.scrollIntoView({ behavior: "smooth", block: "start" }); }}>{heading.text}</a>)}</div>}</aside><article className="article-body" style={{ fontSize: `${fontSize}px` }}><RichText content={article.content} /><div className="article-tags">{article.tags.map((tag) => <span key={tag}>#{tag}</span>)}</div><div className="article-share-line"><span>Did this idea stay with you?</span><button className="text-link" onClick={copyLink} data-testid="article-copy-link-button"><LinkIcon size={14} /> {copied ? "Link copied" : "Copy article link"}</button></div></article></div><div className="article-pagination page-pad">{previous ? <Link to={`/article/${previous.slug}`} className="article-nav prev" data-testid="article-previous-link"><span><ArrowLeft size={15} /> Previous essay</span><strong>{previous.title}</strong></Link> : <span />}{next ? <Link to={`/article/${next.slug}`} className="article-nav next" data-testid="article-next-link"><span>Next essay <ArrowRight size={15} /></span><strong>{next.title}</strong></Link> : <span />}</div>{related.length > 0 && <section className="related-section page-pad"><div className="section-label"><span className="kicker">Continue reading</span></div><div className="article-grid">{related.map((item) => <ArticleCard article={item} key={item.id} />)}</div></section>}</main></JournalShell>;
}
