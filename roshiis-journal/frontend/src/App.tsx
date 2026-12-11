import { Routes, Route } from "react-router-dom";
import Home from "@/pages/Home";
import Category from "@/pages/Category";
import Article from "@/pages/Article";
import Search from "@/pages/Search";
import Bookmarks from "@/pages/Bookmarks";
import About from "@/pages/About";
import AdminLogin from "@/pages/AdminLogin";
import AdminDashboard from "@/pages/AdminDashboard";
import AdminEditor from "@/pages/AdminEditor";
import NotFound from "@/pages/NotFound";
import { JournalProvider } from "@/lib/journal";

// One <Route> per page in src/pages; BrowserRouter already wraps this in main.tsx.
export default function App() {
  return <JournalProvider><Routes>
    <Route path="/" element={<Home />} />
    <Route path="/category/:categorySlug" element={<Category />} />
    <Route path="/article/:slug" element={<Article />} />
    <Route path="/search" element={<Search />} />
    <Route path="/bookmarks" element={<Bookmarks />} />
    <Route path="/about" element={<About />} />
    <Route path="/admin/login" element={<AdminLogin />} />
    <Route path="/admin" element={<AdminDashboard />} />
    <Route path="/admin/new" element={<AdminEditor />} />
    <Route path="/admin/edit/:id" element={<AdminEditor />} />
    <Route path="*" element={<NotFound />} />
  </Routes></JournalProvider>;
}
