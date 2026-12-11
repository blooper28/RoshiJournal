/**
 * Pure journal logic: types, categories, formatting, sorting, slugs, backups, editor
 * formatting. No React, no browser APIs, no imports — so it runs under `node --test`
 * (see journal-core.test.ts) as well as in the app. React state lives in journal.tsx.
 */

export type CategorySlug = "philosophy" | "science" | "religion" | "behaviour" | "people";

export interface Category {
  slug: CategorySlug;
  name: string;
  eyebrow: string;
  description: string;
  accent: string;
}

export interface Article {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  /** Lightweight markdown: ##/### headings, > quotes, lists, **bold**, *italic*, [links](url), --- */
  content: string;
  categories: CategorySlug[];
  tags: string[];
  /** Absolute URL, site path (/covers/x.svg) or a data: URL from an upload. */
  featuredImage: string;
  /** Calendar date, YYYY-MM-DD. */
  publishedAt: string;
  published: boolean;
  /** Ships with the app for demonstration. */
  sample?: boolean;
  updatedAt?: string;
}

/** What the editor submits; id/sample/updatedAt are filled in by the store. */
export type ArticleDraft = Omit<Article, "id" | "sample" | "updatedAt">;

export interface Backup {
  app: "roshiis-journal";
  version: 1;
  exportedAt: string;
  articles: Article[];
  bookmarks: string[];
}

export const categories: Category[] = [
  {
    slug: "philosophy",
    name: "Philosophy",
    eyebrow: "On thinking about thinking",
    description: "Old questions about meaning, freedom, and how to live, asked again in plain language.",
    accent: "#a36a3b",
  },
  {
    slug: "science",
    name: "Science",
    eyebrow: "The patient art of finding out",
    description: "How we come to know things: experiments, instruments, and the humility of evidence.",
    accent: "#4f7a6a",
  },
  {
    slug: "religion",
    name: "Religion & Belief",
    eyebrow: "What people hold sacred",
    description: "Faith, ritual, and doubt, approached with curiosity rather than verdicts.",
    accent: "#7a5c8e",
  },
  {
    slug: "behaviour",
    name: "Human Behaviour",
    eyebrow: "The quiet machinery of habit",
    description: "Attention, memory, and the small forces that steer an ordinary day.",
    accent: "#9a5b4c",
  },
  {
    slug: "people",
    name: "Remarkable Lives",
    eyebrow: "Portraits in persistence",
    description: "People whose work or character rearranged what others thought was possible.",
    accent: "#5a6f8f",
  },
];

const CATEGORY_SLUGS = new Set<string>(categories.map((category) => category.slug));

export function isCategorySlug(value: unknown): value is CategorySlug {
  return typeof value === "string" && CATEGORY_SLUGS.has(value);
}

export function getCategory(slug: string | undefined | null): Category | undefined {
  return slug ? categories.find((category) => category.slug === slug) : undefined;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isIsoDate(value: unknown): value is string {
  if (typeof value !== "string" || !DATE_RE.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/** "2026-03-14" -> "14 March 2026". Formatted in UTC so the day never shifts by timezone. */
export function formatDate(iso: string): string {
  const day = iso?.slice(0, 10);
  if (!isIsoDate(day)) return "";
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${day}T00:00:00Z`),
  );
}

/** Today's calendar date in the reader's own timezone, as YYYY-MM-DD. */
export function localTodayIso(now: Date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export const WORDS_PER_MINUTE = 220;

export function countWords(content: string): number {
  const plain = content
    .replace(/\[(.*?)\]\((.*?)\)/g, "$1")
    .replace(/[#>*_`-]/g, " ")
    .trim();
  return plain ? plain.split(/\s+/).length : 0;
}

export function getReadingTime(content: string): number {
  return Math.max(1, Math.ceil(countWords(content) / WORDS_PER_MINUTE));
}

/** Published essays, newest first (ties broken by title so order is stable). */
export function publishedArticles(articles: Article[]): Article[] {
  return articles
    .filter((article) => article.published)
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt) || a.title.localeCompare(b.title));
}

/** Every essay for the owner's studio: drafts first, then newest first. */
export function studioOrder(articles: Article[]): Article[] {
  return [...articles].sort(
    (a, b) => Number(a.published) - Number(b.published) || b.publishedAt.localeCompare(a.publishedAt),
  );
}

export function slugify(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/g, "");
}

/** A slug no other article uses: "my-essay", then "my-essay-2", "my-essay-3"… */
export function uniqueSlug(wanted: string, articles: Article[], excludeId?: string): string {
  const base = slugify(wanted) || "untitled-essay";
  const taken = new Set(articles.filter((article) => article.id !== excludeId).map((article) => article.slug));
  if (!taken.has(base)) return base;
  let counter = 2;
  while (taken.has(`${base}-${counter}`)) counter += 1;
  return `${base}-${counter}`;
}

export function parseTags(input: string): string[] {
  const seen = new Set<string>();
  for (const raw of input.split(",")) {
    const tag = raw.trim().replace(/^#/, "").toLowerCase().replace(/\s+/g, "-");
    if (tag) seen.add(tag);
  }
  return [...seen].slice(0, 12);
}

export function toggleInList(list: string[], id: string): string[] {
  return list.includes(id) ? list.filter((item) => item !== id) : [...list, id];
}

/** Only these URL forms are rendered as links/images; blocks javascript: and similar. */
export function isSafeUrl(url: string, { allowDataImages = false } = {}): boolean {
  const value = url.trim();
  if (!value) return false;
  if (value.startsWith("/") && !value.startsWith("//")) return true;
  if (value.startsWith("#")) return true;
  if (allowDataImages && /^data:image\/(png|jpe?g|gif|webp|svg\+xml);base64,/i.test(value)) return true;
  return /^(https?:|mailto:)/i.test(value);
}

export const DEFAULT_COVER = "/covers/default.svg";

/** Site-relative paths ("/covers/x.svg") resolve against the build base; other URLs pass through. */
export function assetUrl(url: string, base = "/"): string {
  if (!url.startsWith("/") || url.startsWith("//")) return url;
  return (base.endsWith("/") ? base : `${base}/`) + url.slice(1);
}

export interface DraftErrors {
  title?: string;
  categories?: string;
  content?: string;
  publishedAt?: string;
  featuredImage?: string;
}

/** Drafts only need a title; publishing needs the full essay. */
export function validateDraft(draft: Omit<ArticleDraft, "published">, mode: "draft" | "publish"): DraftErrors {
  const errors: DraftErrors = {};
  if (!draft.title.trim()) errors.title = "Give the essay a title.";
  if (!isIsoDate(draft.publishedAt)) errors.publishedAt = "Choose a valid date.";
  if (draft.featuredImage && !isSafeUrl(draft.featuredImage, { allowDataImages: true }))
    errors.featuredImage = "Use an https:// image link or upload an image.";
  if (mode === "publish") {
    if (draft.categories.length === 0) errors.categories = "Choose at least one category.";
    if (!draft.content.trim()) errors.content = "Write the essay before publishing.";
  }
  return errors;
}

export function newId(): string {
  const cryptoApi = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (cryptoApi?.randomUUID) return cryptoApi.randomUUID();
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Insert a new article or replace an existing one; keeps slugs unique. */
export function upsertArticle(
  articles: Article[],
  draft: ArticleDraft,
  id?: string,
  now: Date = new Date(),
): { articles: Article[]; article: Article } {
  const existing = id ? articles.find((article) => article.id === id) : undefined;
  const articleId = existing?.id ?? newId();
  const article: Article = {
    ...draft,
    id: articleId,
    title: draft.title.trim(),
    subtitle: draft.subtitle.trim(),
    content: draft.content.replace(/\r\n/g, "\n"),
    slug: uniqueSlug(draft.slug || draft.title, articles, articleId),
    featuredImage: draft.featuredImage.trim() || DEFAULT_COVER,
    categories: draft.categories.filter(isCategorySlug),
    sample: existing?.sample,
    updatedAt: now.toISOString(),
  };
  if (article.sample === undefined) delete article.sample;
  const next = existing ? articles.map((item) => (item.id === articleId ? article : item)) : [article, ...articles];
  return { articles: next, article };
}

// ---------- Backups ----------

export function createBackup(articles: Article[], bookmarks: string[], now: Date = new Date()): Backup {
  return { app: "roshiis-journal", version: 1, exportedAt: now.toISOString(), articles, bookmarks };
}

export function backupFileName(now: Date = new Date()): string {
  return `roshiis-journal-backup-${localTodayIso(now)}.json`;
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

/** Validate one untrusted article object; returns null if it can't be salvaged. */
export function normalizeArticle(value: unknown): Article | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const id = asString(raw.id).trim();
  const title = asString(raw.title).trim();
  if (!id || !title) return null;
  const cats = Array.isArray(raw.categories) ? raw.categories.filter(isCategorySlug) : [];
  const image = asString(raw.featuredImage).trim();
  const article: Article = {
    id,
    title,
    slug: slugify(asString(raw.slug) || title) || slugify(id) || "untitled-essay",
    subtitle: asString(raw.subtitle),
    content: asString(raw.content),
    categories: cats.length ? [...new Set(cats)] : ["philosophy"],
    tags: Array.isArray(raw.tags) ? raw.tags.filter((tag): tag is string => typeof tag === "string").slice(0, 12) : [],
    featuredImage: image && isSafeUrl(image, { allowDataImages: true }) ? image : DEFAULT_COVER,
    publishedAt: isIsoDate(asString(raw.publishedAt).slice(0, 10)) ? asString(raw.publishedAt).slice(0, 10) : "1970-01-01",
    published: raw.published === true,
  };
  if (raw.sample === true) article.sample = true;
  if (typeof raw.updatedAt === "string") article.updatedAt = raw.updatedAt;
  return article;
}

/**
 * Parse an exported backup (or a bare array of articles). Throws on anything that
 * isn't one, so a wrong file never wipes the archive. Duplicate ids/slugs are fixed.
 */
export function parseBackup(data: unknown): { articles: Article[]; bookmarks: string[] } {
  const record = data && typeof data === "object" && !Array.isArray(data) ? (data as Record<string, unknown>) : null;
  const rawArticles = Array.isArray(data) ? data : record?.articles;
  if (!Array.isArray(rawArticles)) throw new Error("This file is not a Roshii's Journal backup.");
  if (record && record.app !== undefined && record.app !== "roshiis-journal")
    throw new Error("This backup belongs to a different app.");

  const articles: Article[] = [];
  const ids = new Set<string>();
  for (const item of rawArticles) {
    const article = normalizeArticle(item);
    if (!article || ids.has(article.id)) continue;
    ids.add(article.id);
    article.slug = uniqueSlug(article.slug, articles, article.id);
    articles.push(article);
  }
  if (rawArticles.length > 0 && articles.length === 0) throw new Error("The backup contains no readable essays.");

  const rawBookmarks = Array.isArray(record?.bookmarks) ? (record.bookmarks as unknown[]) : [];
  const bookmarks = [...new Set(rawBookmarks.filter((id): id is string => typeof id === "string" && ids.has(id)))];
  return { articles, bookmarks };
}

// Owner sign-in is checked only on the server (server/journal-api.ts); no credentials live here.

// ---------- Editor toolbar ----------

export type FormatKind = "h2" | "h3" | "bold" | "italic" | "quote" | "bullet" | "number" | "link" | "rule";

export interface TextEdit {
  text: string;
  selectionStart: number;
  selectionEnd: number;
}

const WRAPS: Partial<Record<FormatKind, [string, string, string]>> = {
  bold: ["**", "**", "bold text"],
  italic: ["*", "*", "italic text"],
};

const LINE_PREFIX: Partial<Record<FormatKind, (index: number) => string>> = {
  h2: () => "## ",
  h3: () => "### ",
  quote: () => "> ",
  bullet: () => "- ",
  number: (index) => `${index + 1}. `,
};

/** Apply a toolbar action to the textarea's text and selection (pure, unit-tested). */
export function applyFormat(text: string, start: number, end: number, kind: FormatKind): TextEdit {
  const from = Math.max(0, Math.min(start, end, text.length));
  const to = Math.min(text.length, Math.max(start, end));
  const selected = text.slice(from, to);

  const wrap = WRAPS[kind];
  if (wrap) {
    const [open, close, placeholder] = wrap;
    const inner = selected || placeholder;
    const next = text.slice(0, from) + open + inner + close + text.slice(to);
    return { text: next, selectionStart: from + open.length, selectionEnd: from + open.length + inner.length };
  }

  if (kind === "link") {
    const label = selected || "link text";
    const inserted = `[${label}](https://)`;
    const next = text.slice(0, from) + inserted + text.slice(to);
    const urlStart = from + label.length + 3;
    return { text: next, selectionStart: urlStart, selectionEnd: urlStart + "https://".length };
  }

  if (kind === "rule") {
    const before = text.slice(0, from);
    const lead = before === "" || before.endsWith("\n\n") ? "" : before.endsWith("\n") ? "\n" : "\n\n";
    const inserted = `${lead}---\n\n`;
    const next = before + inserted + text.slice(to);
    const caret = from + inserted.length;
    return { text: next, selectionStart: caret, selectionEnd: caret };
  }

  const prefix = LINE_PREFIX[kind];
  if (!prefix) return { text, selectionStart: from, selectionEnd: to };
  const lineStart = text.lastIndexOf("\n", from - 1) + 1;
  const nextBreak = text.indexOf("\n", to);
  const lineEnd = nextBreak === -1 ? text.length : nextBreak;
  const strip = /^(#{2,3} |> |[-*] |\d+\. )/;
  const lines = text.slice(lineStart, lineEnd).split("\n");
  const formatted = lines.map((line, index) => prefix(index) + line.replace(strip, "")).join("\n");
  const next = text.slice(0, lineStart) + formatted + text.slice(lineEnd);
  return { text: next, selectionStart: lineStart, selectionEnd: lineStart + formatted.length };
}
