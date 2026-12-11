import { BookOpen, Bookmark, Menu, Moon, Search, Sun, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { categories, useJournal } from "@/lib/journal";

export function JournalHeader() {
  const [open, setOpen] = useState(false); const { theme, toggleTheme, bookmarks } = useJournal(); const location = useLocation();
  useEffect(() => { if (!location.hash) window.scrollTo({ top: 0, left: 0, behavior: "instant" }); }, [location.pathname, location.hash]);
  return <header className="site-header" data-testid="site-header"><div className="header-inner">
    <Link to="/" className="brand" data-testid="header-brand-logo"><span className="brand-seal">R</span><span><strong>Roshii's</strong><em>Journal</em></span></Link>
    <nav className={`main-nav ${open ? "is-open" : ""}`} data-testid="main-navigation"><div className="mobile-nav-top"><span>Navigate</span><button className="icon-button" onClick={() => setOpen(false)} data-testid="mobile-nav-close"><X size={18} /></button></div>{categories.map((category) => <NavLink key={category.slug} to={`/category/${category.slug}`} onClick={() => setOpen(false)} className={({ isActive }) => isActive ? "active" : ""} data-testid={`nav-category-link-${category.slug}`}>{category.name}</NavLink>)}<NavLink to="/search" onClick={() => setOpen(false)} className={({ isActive }) => isActive ? "active" : ""} data-testid="nav-search-link">Search</NavLink></nav>
    <div className="header-actions"><Link to="/search" className="header-action" aria-label="Search" data-testid="nav-search-button"><Search size={17} /></Link><Link to="/bookmarks" className="header-action bookmark-count" aria-label="Bookmarks" data-testid="nav-bookmarks-button"><Bookmark size={17} /><span>{bookmarks.length}</span></Link><button className="header-action" onClick={toggleTheme} aria-label="Toggle theme" data-testid="nav-theme-toggle-button">{theme === "light" ? <Moon size={17} /> : <Sun size={17} />}</button><Link to={location.pathname.startsWith("/admin") ? "/" : "/admin/login"} className="admin-link" data-testid="nav-admin-login-button">{location.pathname.startsWith("/admin") ? "Read journal" : "Owner"}</Link><button className="mobile-menu-button" onClick={() => setOpen(true)} data-testid="mobile-menu-open"><Menu size={20} /></button></div>
  </div></header>;
}

export function JournalFooter() { return <footer className="site-footer" data-testid="site-footer"><div className="footer-top"><div className="footer-brand"><span className="brand-seal">R</span><div><strong>Roshii's Journal</strong><p>A private shelf of public questions.</p></div></div><div className="footer-note"><span className="kicker">Volume 01 · Independent publication</span><p>Thoughts on ideas, people, and the quiet machinery of being alive.</p></div></div><div className="footer-bottom"><span>© 2026 Roshii's Journal</span><div><Link to="/about" data-testid="footer-about-link">About</Link><Link to="/search" data-testid="footer-search-link">Explore all writing</Link><a href="mailto:hello@roshiisjournal.example" data-testid="footer-email-link">Write to Roshii</a></div></div></footer>; }

export function JournalShell({ children }: { children: React.ReactNode }) { return <div className="journal-app"><JournalHeader />{children}<JournalFooter /></div>; }

export function SectionHeading({ eyebrow, title, description, action }: { eyebrow: string; title: string; description?: string; action?: React.ReactNode }) { return <div className="section-heading"><div><span className="kicker">{eyebrow}</span><h2>{title}</h2>{description && <p>{description}</p>}</div>{action}</div>; }

export function LoadingState({ label = "Opening the archive…" }: { label?: string }) { return <div className="empty-state loading-state" role="status" aria-live="polite" data-testid="loading-state"><BookOpen size={26} /><p>{label}</p></div>; }

export function EmptyState({ title, description, action }: { title: string; description: string; action?: React.ReactNode }) { return <div className="empty-state" data-testid="empty-state"><BookOpen size={26} /><h3>{title}</h3><p>{description}</p>{action}</div>; }
