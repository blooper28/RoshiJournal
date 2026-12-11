import { ArrowUpRight, Bookmark } from "lucide-react";
import { Link } from "react-router-dom";
import { formatDate, getCategory, getReadingTime, imageSrc, type Article, useJournal } from "@/lib/journal";

export function ArticleCard({ article, featured = false }: { article: Article; featured?: boolean }) {
  const category = getCategory(article.categories[0]);
  const { bookmarks, toggleBookmark } = useJournal();
  return (
    <article className={featured ? "article-card article-card-featured" : "article-card"} data-testid={`article-card-${article.id}`}>
      <Link to={`/article/${article.slug}`} className="article-card-image-link" data-testid={`article-link-${article.id}`}>
        <img src={imageSrc(article.featuredImage)} alt="" className="article-card-image" />
      </Link>
      <div className="article-card-body">
        <div className="article-meta-row"><span className="kicker" style={{ color: category?.accent }}>{category?.name}</span><span>{formatDate(article.publishedAt)} · {getReadingTime(article.content)} min read</span></div>
        <Link to={`/article/${article.slug}`} data-testid={`article-title-link-${article.id}`}><h3 className="article-card-title">{article.title}</h3></Link>
        <p className="article-card-subtitle">{article.subtitle}</p>
        <div className="article-card-footer"><Link to={`/article/${article.slug}`} className="text-link" data-testid={`article-read-link-${article.id}`}>Read essay <ArrowUpRight size={15} /></Link><button className={`icon-button ${bookmarks.includes(article.id) ? "is-active" : ""}`} onClick={() => toggleBookmark(article.id)} aria-label="Bookmark article" data-testid={`article-bookmark-${article.id}`}><Bookmark size={17} fill={bookmarks.includes(article.id) ? "currentColor" : "none"} /></button></div>
      </div>
    </article>
  );
}
