import { ArrowLeft, ArrowRight } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { ArticleCard } from "@/components/ArticleCard";
import { EmptyState, JournalShell, LoadingState } from "@/components/JournalShell";
import { getCategory, publishedArticles, useJournal } from "@/lib/journal";

export default function Category() {
  const { categorySlug } = useParams(); const category = getCategory(categorySlug); const { articles, loading } = useJournal();
  if (!category) return <JournalShell><EmptyState title="This shelf is still being built" description="The category you requested does not exist." action={<Link to="/" className="button button-dark">Return home</Link>} /></JournalShell>;
  const items = publishedArticles(articles).filter((article) => article.categories.includes(category.slug));
  return <JournalShell><main className="page-pad category-page" data-testid={`category-page-${category.slug}`}><Link to="/" className="back-link" data-testid="category-back-link"><ArrowLeft size={15} /> All writing</Link><header className="category-hero" style={{ "--category-accent": category.accent } as React.CSSProperties}><span className="kicker">{category.eyebrow}</span><h1>{category.name}</h1><p>{category.description}</p><div className="category-rule" /></header>{loading ? <LoadingState /> : items.length ? <section className="category-results"><div className="section-label"><span>{items.length} {items.length === 1 ? "essay" : "essays"}</span><span>Arranged by most recent</span></div><div className="category-article-list">{items.map((article) => <ArticleCard article={article} featured key={article.id} />)}</div></section> : <EmptyState title="A blank page, for now" description="No published essays live in this category yet. Return soon — the shelf is waiting." action={<Link to="/" className="text-link">Browse latest writing <ArrowRight size={15} /></Link>} />}</main></JournalShell>;
}
