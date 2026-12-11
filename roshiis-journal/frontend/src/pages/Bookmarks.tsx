import { Link } from "react-router-dom";
import { ArticleCard } from "@/components/ArticleCard";
import { EmptyState, JournalShell, LoadingState } from "@/components/JournalShell";
import { useJournal } from "@/lib/journal";

export default function Bookmarks() { const { articles, bookmarks, loading } = useJournal(); const saved = articles.filter((article) => bookmarks.includes(article.id) && article.published); return <JournalShell><main className="page-pad bookmarks-page" data-testid="bookmarks-page"><header className="search-heading"><span className="kicker">Your private shelf</span><h1>Saved for later.</h1><p>Essays you have marked to return to, kept only in this browser.</p></header>{loading ? <LoadingState /> : saved.length ? <div className="article-grid">{saved.map((article) => <ArticleCard article={article} key={article.id} />)}</div> : <EmptyState title="Nothing saved yet" description="When an essay asks for a second reading, save it here." action={<Link to="/search" className="button button-dark">Explore essays</Link>} />}</main></JournalShell>; }
