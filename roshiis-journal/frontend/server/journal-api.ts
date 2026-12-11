/**
 * The journal's server API, shared by every host:
 *   - Netlify:     netlify/functions/journal.mts        (Netlify Blobs)
 *   - Cloudflare:  functions/api/journal/[[path]].ts    (Workers KV)
 *   - Local dev:   vite.config.ts middleware            (a JSON file)
 *
 * It speaks only Web-standard Request/Response and a tiny key-value interface, so it runs
 * unchanged on Node and on Workers. No framework, no imports beyond the journal's own logic.
 *
 * Routes (all under /api/journal):
 *   GET    /articles                 published essays (public)
 *   GET    /session                  { owner: boolean }
 *   POST   /session                  sign in with { id, password } → httpOnly session cookie
 *   DELETE /session                  sign out
 *   GET    /admin/articles           every essay, drafts included          (owner)
 *   POST   /admin/articles           create                                (owner)
 *   PUT    /admin/articles/:id       replace                               (owner)
 *   PATCH  /admin/articles/:id       { published } only                    (owner)
 *   DELETE /admin/articles/:id       delete                                (owner)
 *   POST   /admin/import             replace the archive with a backup     (owner)
 */
import {
  isCategorySlug,
  parseBackup,
  upsertArticle,
  validateDraft,
  type Article,
  type ArticleDraft,
} from "../src/lib/journal-core.ts";
import { sampleArticles } from "../src/lib/journal-data.ts";

export interface JournalStore {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { ttlSeconds?: number }): Promise<void>;
  delete(key: string): Promise<void>;
}

/** Optional overrides, set as (secret) environment variables on the host. */
export interface JournalEnv {
  OWNER_ID?: string;
  OWNER_PASSWORD?: string;
}

const PREFIXES = ["/api/journal", "/.netlify/functions/journal"];
export const ARTICLES_KEY = "articles:v1";
export const SESSION_COOKIE = "roshii_session";
const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;
const MAX_BODY_BYTES = 8 * 1024 * 1024;

// ---------- Owner credentials: only a salted PBKDF2 hash lives in the code ----------

const SALT = "roshiis-journal:owner:v1";
const ITERATIONS = 100_000; // Workers' PBKDF2 maximum
/** PBKDF2-SHA256 of "<owner id, lower-case>\n<password>" for the default owner login. */
export const DEFAULT_OWNER_HASH = "f986285117fb9429d520d25672f3d7ab11d0033a172aed82703e599ea97ccae5";

const encoder = new TextEncoder();

const toHex = (buffer: ArrayBuffer) => [...new Uint8Array(buffer)].map((byte) => byte.toString(16).padStart(2, "0")).join("");

export async function hashOwnerCredentials(id: string, password: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", encoder.encode(`${id.trim().toLowerCase()}\n${password}`), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: encoder.encode(SALT), iterations: ITERATIONS }, key, 256);
  return toHex(bits);
}

/** Compare without leaking how many characters matched. */
function safeEqual(a: string, b: string): boolean {
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i += 1) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

export async function credentialsMatch(id: string, password: string, env: JournalEnv = {}): Promise<boolean> {
  if (typeof id !== "string" || typeof password !== "string" || !id.trim() || !password) return false;
  const expected = env.OWNER_ID && env.OWNER_PASSWORD ? await hashOwnerCredentials(env.OWNER_ID, env.OWNER_PASSWORD) : DEFAULT_OWNER_HASH;
  return safeEqual(await hashOwnerCredentials(id, password), expected);
}

// ---------- HTTP helpers ----------

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers },
  });
}

function routeOf(url: URL): string | null {
  for (const prefix of PREFIXES) {
    const at = url.pathname.indexOf(prefix);
    if (at !== -1) return url.pathname.slice(at + prefix.length).replace(/\/+$/, "") || "/";
  }
  return null;
}

function readCookie(request: Request, name: string): string | null {
  for (const part of (request.headers.get("Cookie") ?? "").split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return rest.join("=");
  }
  return null;
}

function sessionCookie(request: Request, value: string, maxAge: number): string {
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return `${SESSION_COOKIE}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`;
}

/** Changes must be same-origin, and those with a body must be JSON: blocks cross-site form posts (CSRF). */
function assertSafeMutation(request: Request): void {
  const origin = request.headers.get("Origin");
  if (origin && origin !== new URL(request.url).origin) throw new HttpError(403, "Cross-site requests are not allowed.");
  const hasBody = request.method !== "DELETE";
  if (hasBody && !(request.headers.get("Content-Type") ?? "").includes("application/json")) throw new HttpError(415, "Send JSON.");
}

async function readJson(request: Request): Promise<Record<string, unknown>> {
  const length = Number(request.headers.get("Content-Length") ?? 0);
  if (length > MAX_BODY_BYTES) throw new HttpError(413, "That is too large to save. Use a smaller image.");
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) throw new HttpError(413, "That is too large to save. Use a smaller image.");
  try {
    const value: unknown = JSON.parse(text || "{}");
    if (value && typeof value === "object" && !Array.isArray(value)) return value as Record<string, unknown>;
  } catch {
    /* fall through */
  }
  throw new HttpError(400, "The request body is not valid JSON.");
}

// ---------- Storage ----------

async function loadArticles(store: JournalStore): Promise<Article[]> {
  const raw = await store.get(ARTICLES_KEY);
  if (raw === null) {
    await saveArticles(store, sampleArticles);
    return sampleArticles;
  }
  try {
    return parseBackup(JSON.parse(raw)).articles;
  } catch {
    throw new HttpError(500, "The saved archive could not be read.");
  }
}

async function saveArticles(store: JournalStore, articles: Article[]): Promise<void> {
  await store.put(ARTICLES_KEY, JSON.stringify(articles));
}

const SESSION_ID = /^[a-f0-9]{64}$/;

async function hasSession(request: Request, store: JournalStore): Promise<boolean> {
  const id = readCookie(request, SESSION_COOKIE);
  if (!id || !SESSION_ID.test(id)) return false;
  const raw = await store.get(`session:${id}`);
  if (!raw) return false;
  try {
    const { expires } = JSON.parse(raw) as { expires: number };
    if (typeof expires === "number" && expires > Date.now()) return true;
  } catch {
    /* treat as expired */
  }
  await store.delete(`session:${id}`);
  return false;
}

async function createSession(store: JournalStore): Promise<string> {
  const id = toHex(crypto.getRandomValues(new Uint8Array(32)).buffer as ArrayBuffer);
  await store.put(`session:${id}`, JSON.stringify({ expires: Date.now() + SESSION_TTL_SECONDS * 1000 }), { ttlSeconds: SESSION_TTL_SECONDS });
  return id;
}

// ---------- Essays from untrusted input ----------

const str = (value: unknown) => (typeof value === "string" ? value : "");

function draftFromBody(body: Record<string, unknown>): ArticleDraft {
  const tags = Array.isArray(body.tags) ? body.tags.filter((tag): tag is string => typeof tag === "string").map((tag) => tag.trim()).filter(Boolean).slice(0, 12) : [];
  const draft: ArticleDraft = {
    title: str(body.title),
    subtitle: str(body.subtitle),
    slug: str(body.slug),
    content: str(body.content),
    categories: Array.isArray(body.categories) ? [...new Set(body.categories.filter(isCategorySlug))] : [],
    tags,
    featuredImage: str(body.featuredImage),
    publishedAt: str(body.publishedAt),
    published: body.published === true,
  };
  const errors = validateDraft(draft, draft.published ? "publish" : "draft");
  const messages = Object.values(errors);
  if (messages.length) throw new HttpError(400, messages.join(" "));
  return draft;
}

// ---------- Router ----------

export async function handleJournalApi(request: Request, store: JournalStore, env: JournalEnv = {}): Promise<Response> {
  const url = new URL(request.url);
  const route = routeOf(url);
  if (route === null) return json({ error: "Not found." }, 404);
  const method = request.method.toUpperCase();
  try {
    if (route === "/articles") {
      if (method !== "GET") throw new HttpError(405, "Method not allowed.");
      const articles = (await loadArticles(store)).filter((article) => article.published);
      return json({ articles });
    }

    if (route === "/session") {
      if (method === "GET") return json({ owner: await hasSession(request, store) });
      if (method === "POST") {
        assertSafeMutation(request);
        const body = await readJson(request);
        if (!(await credentialsMatch(str(body.id), str(body.password), env)))
          return json({ error: "That owner ID or password is not recognised." }, 401);
        const id = await createSession(store);
        return json({ owner: true }, 200, { "Set-Cookie": sessionCookie(request, id, SESSION_TTL_SECONDS) });
      }
      if (method === "DELETE") {
        const id = readCookie(request, SESSION_COOKIE);
        if (id && SESSION_ID.test(id)) await store.delete(`session:${id}`);
        return json({ owner: false }, 200, { "Set-Cookie": sessionCookie(request, "", 0) });
      }
      throw new HttpError(405, "Method not allowed.");
    }

    if (route.startsWith("/admin/")) {
      if (!(await hasSession(request, store))) throw new HttpError(401, "Please sign in again.");
      if (method !== "GET") assertSafeMutation(request);

      if (route === "/admin/articles") {
        if (method === "GET") return json({ articles: await loadArticles(store) });
        if (method === "POST") {
          const draft = draftFromBody(await readJson(request));
          const result = upsertArticle(await loadArticles(store), draft);
          await saveArticles(store, result.articles);
          return json(result, 201);
        }
        throw new HttpError(405, "Method not allowed.");
      }

      const match = /^\/admin\/articles\/([^/]+)$/.exec(route);
      if (match) {
        const id = decodeURIComponent(match[1]);
        const articles = await loadArticles(store);
        const existing = articles.find((article) => article.id === id);
        if (!existing) throw new HttpError(404, "That essay no longer exists.");
        if (method === "PUT") {
          const result = upsertArticle(articles, draftFromBody(await readJson(request)), id);
          await saveArticles(store, result.articles);
          return json(result);
        }
        if (method === "PATCH") {
          const body = await readJson(request);
          if (typeof body.published !== "boolean") throw new HttpError(400, "Send { published: true | false }.");
          const article: Article = { ...existing, published: body.published, updatedAt: new Date().toISOString() };
          const next = articles.map((item) => (item.id === id ? article : item));
          await saveArticles(store, next);
          return json({ article, articles: next });
        }
        if (method === "DELETE") {
          const next = articles.filter((article) => article.id !== id);
          await saveArticles(store, next);
          return json({ articles: next });
        }
        throw new HttpError(405, "Method not allowed.");
      }

      if (route === "/admin/import") {
        if (method !== "POST") throw new HttpError(405, "Method not allowed.");
        let restored: Article[];
        try {
          restored = parseBackup(await readJson(request)).articles;
        } catch (error) {
          if (error instanceof HttpError) throw error;
          throw new HttpError(400, error instanceof Error ? error.message : "That backup could not be read.");
        }
        await saveArticles(store, restored);
        return json({ articles: restored });
      }
    }

    return json({ error: "Not found." }, 404);
  } catch (error) {
    if (error instanceof HttpError) return json({ error: error.message }, error.status);
    console.error("journal api error", error);
    return json({ error: "Something went wrong on the server." }, 500);
  }
}

/** In-memory store for tests and local experiments. */
export function memoryStore(initial: Record<string, string> = {}): JournalStore & { data: Map<string, string> } {
  const data = new Map(Object.entries(initial));
  return {
    data,
    get: async (key) => data.get(key) ?? null,
    put: async (key, value) => {
      data.set(key, value);
    },
    delete: async (key) => {
      data.delete(key);
    },
  };
}
