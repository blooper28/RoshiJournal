// The journal's public API: provider, hook, and re-exported helpers (oxlint may warn on
// react/only-export-components here; that warning is expected for this module).
//
// Essays live on the server (/api/journal, see server/journal-api.ts) so every reader sees what the
// owner publishes. Bookmarks and the reading theme stay in each reader's own browser.
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { ApiError, apiDelete, apiGet, apiPatch, apiPost, apiPut } from "./api";
import { assetUrl, backupFileName, createBackup, parseBackup, publishedArticles, toggleInList, type Article, type ArticleDraft } from "./journal-core";
import { sampleArticles } from "./journal-data";

export const imageSrc = (url: string) => assetUrl(url, import.meta.env.BASE_URL);

export {
  categories,
  formatDate,
  getCategory,
  getReadingTime,
  publishedArticles,
  type Article,
  type ArticleDraft,
  type Category,
  type CategorySlug,
} from "./journal-core";

/** localStorage keys (per reader). */
export const STORAGE_KEYS = {
  cache: "roshii.cache.v2",
  bookmarks: "roshii.bookmarks.v1",
  theme: "roshii.theme",
} as const;

export type Theme = "light" | "dark";
/** loading: first visit, nothing to show yet · ready: live essays · offline: server unreachable (cached or sample essays). */
export type JournalStatus = "loading" | "ready" | "offline";

interface JournalContextValue {
  articles: Article[];
  bookmarks: string[];
  theme: Theme;
  isAdmin: boolean;
  /** True until the server has said whether this browser holds an owner session. */
  sessionPending: boolean;
  status: JournalStatus;
  loading: boolean;
  toggleTheme: () => void;
  toggleBookmark: (id: string) => void;
  login: (user: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;
  saveArticle: (draft: ArticleDraft, id?: string) => Promise<Article>;
  deleteArticle: (id: string) => Promise<void>;
  setPublished: (id: string, published: boolean) => Promise<void>;
  exportBackup: () => void;
  importBackup: (file: File) => Promise<void>;
}

const JournalContext = createContext<JournalContextValue | null>(null);

const KEYS = {
  session: ["journal", "session"],
  public: ["journal", "articles", "public"],
  owner: ["journal", "articles", "owner"],
} as const;

const OFFLINE_MESSAGE = "The owner studio needs the journal server. Deploy to Netlify or Cloudflare, or run `yarn dev` locally.";

/** A readable message from any API failure. */
export function errorMessage(error: unknown, fallback = "Something went wrong. Please try again."): string {
  if (error instanceof ApiError) {
    const body = error.body as { error?: unknown } | null;
    if (body && typeof body.error === "string") return body.error;
    if (error.status === 404 || error.status >= 502) return OFFLINE_MESSAGE;
    return fallback;
  }
  if (error instanceof TypeError) return OFFLINE_MESSAGE; // network failure
  return error instanceof Error ? error.message : fallback;
}

function readStored<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    return raw === null ? null : (JSON.parse(raw) as T);
  } catch {
    return null;
  }
}

function writeStored(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* storage full or unavailable: the journal still works, it just won't remember */
  }
}

function loadCachedArticles(): Article[] | null {
  const stored = readStored<unknown>(STORAGE_KEYS.cache);
  if (stored === null) return null;
  try {
    return publishedArticles(parseBackup(stored).articles);
  } catch {
    return null;
  }
}

function loadBookmarks(): string[] {
  const stored = readStored<unknown>(STORAGE_KEYS.bookmarks);
  return Array.isArray(stored) ? stored.filter((id): id is string => typeof id === "string") : [];
}

/** Dark on a reader's first visit; their own choice afterwards. */
function loadTheme(): Theme {
  try {
    return window.localStorage.getItem(STORAGE_KEYS.theme) === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

export function JournalProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [cached] = useState<Article[] | null>(loadCachedArticles);
  const [rawBookmarks, setRawBookmarks] = useState<string[]>(loadBookmarks);
  const [theme, setTheme] = useState<Theme>(loadTheme);

  const session = useQuery({
    queryKey: KEYS.session,
    queryFn: () => apiGet<{ owner: boolean }>("/journal/session"),
    retry: false,
    staleTime: 5 * 60_000,
  });
  const isAdmin = session.data?.owner === true;

  const publicQuery = useQuery({
    queryKey: KEYS.public,
    queryFn: async () => (await apiGet<{ articles: Article[] }>("/journal/articles")).articles,
    retry: 1,
  });

  const ownerQuery = useQuery({
    queryKey: KEYS.owner,
    queryFn: async () => (await apiGet<{ articles: Article[] }>("/journal/admin/articles")).articles,
    enabled: isAdmin,
    retry: false,
  });

  // A 401 on the owner list means the session ended elsewhere (sign-out, expiry).
  useEffect(() => {
    if (ownerQuery.error instanceof ApiError && ownerQuery.error.status === 401) queryClient.setQueryData(KEYS.session, { owner: false });
  }, [ownerQuery.error, queryClient]);

  useEffect(() => {
    if (publicQuery.data) writeStored(STORAGE_KEYS.cache, JSON.stringify(publicQuery.data));
  }, [publicQuery.data]);
  useEffect(() => writeStored(STORAGE_KEYS.bookmarks, JSON.stringify(rawBookmarks)), [rawBookmarks]);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    writeStored(STORAGE_KEYS.theme, theme);
  }, [theme]);

  const publicArticles = publicQuery.data ?? cached ?? (publicQuery.isError ? publishedArticles(sampleArticles) : []);
  const articles = isAdmin && ownerQuery.data ? ownerQuery.data : publicArticles;
  const status: JournalStatus = publicQuery.data ? "ready" : publicQuery.isError ? "offline" : cached ? "ready" : "loading";
  const loading = status === "loading" || (isAdmin && ownerQuery.isPending);

  // Show only bookmarks that still point at an essay (once the list is known).
  const bookmarks = useMemo(() => {
    if (loading) return rawBookmarks;
    const ids = new Set(articles.map((article) => article.id));
    return rawBookmarks.filter((id) => ids.has(id));
  }, [articles, loading, rawBookmarks]);

  const applyOwnerList = useCallback(
    (list: Article[]) => {
      queryClient.setQueryData(KEYS.owner, list);
      queryClient.setQueryData(KEYS.public, publishedArticles(list));
    },
    [queryClient],
  );

  const ownerCall = useCallback(
    async <T,>(request: () => Promise<T>): Promise<T> => {
      try {
        return await request();
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) queryClient.setQueryData(KEYS.session, { owner: false });
        throw new Error(errorMessage(error), { cause: error });
      }
    },
    [queryClient],
  );

  const toggleTheme = useCallback(() => setTheme((current) => (current === "light" ? "dark" : "light")), []);
  const toggleBookmark = useCallback((id: string) => setRawBookmarks((current) => toggleInList(current, id)), []);

  const login = useCallback(
    async (user: string, password: string) => {
      try {
        await apiPost<{ owner: boolean }>("/journal/session", { id: user, password });
        queryClient.setQueryData(KEYS.session, { owner: true });
        return { ok: true };
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return { ok: false, error: "That owner ID or password is not recognised." };
        return { ok: false, error: errorMessage(error) };
      }
    },
    [queryClient],
  );

  const logout = useCallback(async () => {
    try {
      await apiDelete("/journal/session");
    } finally {
      queryClient.setQueryData(KEYS.session, { owner: false });
      queryClient.removeQueries({ queryKey: KEYS.owner });
    }
  }, [queryClient]);

  const saveArticle = useCallback(
    async (draft: ArticleDraft, id?: string) => {
      const result = await ownerCall(() =>
        id
          ? apiPut<{ article: Article; articles: Article[] }>(`/journal/admin/articles/${encodeURIComponent(id)}`, draft)
          : apiPost<{ article: Article; articles: Article[] }>("/journal/admin/articles", draft),
      );
      applyOwnerList(result.articles);
      return result.article;
    },
    [applyOwnerList, ownerCall],
  );

  const deleteArticle = useCallback(
    async (id: string) => {
      const result = await ownerCall(() => apiDelete<{ articles: Article[] }>(`/journal/admin/articles/${encodeURIComponent(id)}`));
      applyOwnerList(result.articles);
      setRawBookmarks((current) => current.filter((item) => item !== id));
    },
    [applyOwnerList, ownerCall],
  );

  const setPublished = useCallback(
    async (id: string, published: boolean) => {
      const result = await ownerCall(() => apiPatch<{ articles: Article[] }>(`/journal/admin/articles/${encodeURIComponent(id)}`, { published }));
      applyOwnerList(result.articles);
    },
    [applyOwnerList, ownerCall],
  );

  const exportBackup = useCallback(() => {
    const blob = new Blob([JSON.stringify(createBackup(articles, rawBookmarks), null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = backupFileName();
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, [articles, rawBookmarks]);

  const importBackup = useCallback(
    async (file: File) => {
      let data: unknown;
      try {
        data = JSON.parse(await file.text());
      } catch {
        throw new Error("That backup could not be read.");
      }
      parseBackup(data); // fail fast in the browser with the same checks the server runs
      const body = Array.isArray(data) ? { articles: data } : data;
      const result = await ownerCall(() => apiPost<{ articles: Article[] }>("/journal/admin/import", body));
      applyOwnerList(result.articles);
    },
    [applyOwnerList, ownerCall],
  );

  const value = useMemo<JournalContextValue>(
    () => ({
      articles,
      bookmarks,
      theme,
      isAdmin,
      sessionPending: session.isPending,
      status,
      loading,
      toggleTheme,
      toggleBookmark,
      login,
      logout,
      saveArticle,
      deleteArticle,
      setPublished,
      exportBackup,
      importBackup,
    }),
    [articles, bookmarks, theme, isAdmin, session.isPending, status, loading, toggleTheme, toggleBookmark, login, logout, saveArticle, deleteArticle, setPublished, exportBackup, importBackup],
  );

  return <JournalContext.Provider value={value}>{children}</JournalContext.Provider>;
}

export function useJournal(): JournalContextValue {
  const context = useContext(JournalContext);
  if (!context) throw new Error("useJournal must be used inside <JournalProvider>.");
  return context;
}
