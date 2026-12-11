// Run: cd frontend && yarn test:unit   (node --test, native TypeScript stripping; Node >= 22.18)
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  applyFormat,
  assetUrl,
  categories,
  countWords,
  createBackup,
  formatDate,
  getCategory,
  getReadingTime,
  isIsoDate,
  isSafeUrl,
  localTodayIso,
  normalizeArticle,
  parseBackup,
  parseTags,
  publishedArticles,
  slugify,
  studioOrder,
  toggleInList,
  uniqueSlug,
  upsertArticle,
  validateDraft,
  type Article,
  type ArticleDraft,
} from "./journal-core.ts";
import { sampleArticles } from "./journal-data.ts";

const make = (overrides: Partial<Article> = {}): Article => ({
  id: "a1",
  slug: "first",
  title: "First",
  subtitle: "",
  content: "Hello world",
  categories: ["philosophy"],
  tags: [],
  featuredImage: "/covers/default.svg",
  publishedAt: "2026-01-01",
  published: true,
  ...overrides,
});

const draft = (overrides: Partial<ArticleDraft> = {}): ArticleDraft => ({
  slug: "",
  title: "A New Essay",
  subtitle: "Sub",
  content: "Body text",
  categories: ["science"],
  tags: [],
  featuredImage: "",
  publishedAt: "2026-12-01",
  published: true,
  ...overrides,
});

describe("categories", () => {
  it("has five unique shelves with names and accents", () => {
    assert.equal(categories.length, 5);
    assert.equal(new Set(categories.map((c) => c.slug)).size, 5);
    for (const c of categories) assert.ok(c.name && c.description && /^#[0-9a-f]{6}$/i.test(c.accent));
  });
  it("looks categories up by slug", () => {
    assert.equal(getCategory("science")?.name, "Science");
    assert.equal(getCategory("nope"), undefined);
    assert.equal(getCategory(undefined), undefined);
  });
});

describe("dates", () => {
  it("formats ISO dates without timezone drift", () => {
    assert.equal(formatDate("2026-03-01"), "1 March 2026");
    assert.equal(formatDate("2026-12-31T23:59:59Z"), "31 December 2026");
  });
  it("returns an empty string for bad input", () => {
    assert.equal(formatDate("not a date"), "");
    assert.equal(formatDate("2026-02-30"), "");
  });
  it("validates calendar dates", () => {
    assert.ok(isIsoDate("2024-02-29"));
    assert.ok(!isIsoDate("2025-02-29"));
    assert.ok(!isIsoDate("2025-1-01"));
  });
  it("uses the local calendar day for today", () => {
    assert.equal(localTodayIso(new Date(2026, 0, 5, 23, 30)), "2026-01-05");
  });
});

describe("reading time", () => {
  it("counts words, ignoring markdown punctuation", () => {
    assert.equal(countWords("## Heading\n\n**bold** and [a link](https://x.y)"), 5);
    assert.equal(countWords("   "), 0);
  });
  it("is at least one minute and rounds up", () => {
    assert.equal(getReadingTime(""), 1);
    assert.equal(getReadingTime(Array(221).fill("word").join(" ")), 2);
  });
});

describe("ordering", () => {
  const items = [
    make({ id: "old", publishedAt: "2025-01-01", title: "Old" }),
    make({ id: "draft", published: false, publishedAt: "2027-01-01" }),
    make({ id: "newB", publishedAt: "2026-06-01", title: "B" }),
    make({ id: "newA", publishedAt: "2026-06-01", title: "A" }),
  ];
  it("lists only published essays, newest first, ties by title", () => {
    assert.deepEqual(publishedArticles(items).map((a) => a.id), ["newA", "newB", "old"]);
  });
  it("does not mutate the input", () => {
    const copy = [...items];
    publishedArticles(items);
    studioOrder(items);
    assert.deepEqual(items, copy);
  });
  it("puts drafts first in the studio", () => {
    assert.equal(studioOrder(items)[0].id, "draft");
  });
});

describe("slugs", () => {
  it("slugifies titles", () => {
    assert.equal(slugify("Ramanujan's Notebooks"), "ramanujans-notebooks");
    assert.equal(slugify("  Café & Crème — Notes!  "), "cafe-creme-notes");
    assert.equal(slugify("!!!"), "");
  });
  it("makes slugs unique, ignoring the article being edited", () => {
    const list = [make({ id: "1", slug: "essay" }), make({ id: "2", slug: "essay-2" })];
    assert.equal(uniqueSlug("Essay", list), "essay-3");
    assert.equal(uniqueSlug("Essay", list, "1"), "essay");
    assert.equal(uniqueSlug("", []), "untitled-essay");
  });
});

describe("small helpers", () => {
  it("resolves site images against the build base", () => {
    assert.equal(assetUrl("/covers/a.svg"), "/covers/a.svg");
    assert.equal(assetUrl("/covers/a.svg", "./"), "./covers/a.svg");
    assert.equal(assetUrl("/covers/a.svg", "/journal"), "/journal/covers/a.svg");
    assert.equal(assetUrl("https://x.y/a.png", "./"), "https://x.y/a.png");
    assert.equal(assetUrl("data:image/png;base64,AA", "./"), "data:image/png;base64,AA");
  });
  it("parses tags", () => {
    assert.deepEqual(parseTags(" #Habit, attention span ,habit,, "), ["habit", "attention-span"]);
  });
  it("toggles ids in a list", () => {
    assert.deepEqual(toggleInList(["a"], "b"), ["a", "b"]);
    assert.deepEqual(toggleInList(["a", "b"], "a"), ["b"]);
  });
  it("only allows safe URLs", () => {
    assert.ok(isSafeUrl("https://example.com"));
    assert.ok(isSafeUrl("/covers/x.svg"));
    assert.ok(isSafeUrl("mailto:a@b.c"));
    assert.ok(!isSafeUrl("javascript:alert(1)"));
    assert.ok(!isSafeUrl("//evil.example"));
    assert.ok(!isSafeUrl("data:image/png;base64,AAAA"));
    assert.ok(isSafeUrl("data:image/png;base64,AAAA", { allowDataImages: true }));
    assert.ok(!isSafeUrl("data:text/html;base64,AAAA", { allowDataImages: true }));
  });
});

describe("validateDraft", () => {
  it("lets a draft through with only a title", () => {
    assert.deepEqual(validateDraft(draft({ categories: [], content: "" }), "draft"), {});
  });
  it("requires title, category and content to publish", () => {
    const errors = validateDraft(draft({ title: " ", categories: [], content: "" }), "publish");
    assert.ok(errors.title && errors.categories && errors.content);
  });
  it("rejects bad dates and unsafe images", () => {
    const errors = validateDraft(draft({ publishedAt: "2026-13-01", featuredImage: "javascript:x" }), "draft");
    assert.ok(errors.publishedAt && errors.featuredImage);
  });
});

describe("upsertArticle", () => {
  it("creates a new article at the top with a unique slug and default cover", () => {
    const list = [make({ id: "x", slug: "a-new-essay" })];
    const { articles, article } = upsertArticle(list, draft());
    assert.equal(articles.length, 2);
    assert.equal(articles[0].id, article.id);
    assert.equal(article.slug, "a-new-essay-2");
    assert.equal(article.featuredImage, "/covers/default.svg");
    assert.ok(article.updatedAt);
  });
  it("updates in place, keeping id and sample flag", () => {
    const list = [make({ id: "s", slug: "first", sample: true }), make({ id: "t", slug: "second" })];
    const { articles, article } = upsertArticle(list, draft({ title: "Renamed", slug: "first" }), "s");
    assert.equal(articles.length, 2);
    assert.equal(articles[0].title, "Renamed");
    assert.equal(article.slug, "first");
    assert.equal(article.sample, true);
  });
});

describe("backups", () => {
  it("round-trips through createBackup/parseBackup", () => {
    const articles = [make(), make({ id: "a2", slug: "second" })];
    const backup = JSON.parse(JSON.stringify(createBackup(articles, ["a2", "ghost"])));
    assert.equal(backup.app, "roshiis-journal");
    const parsed = parseBackup(backup);
    assert.deepEqual(parsed.articles, articles);
    assert.deepEqual(parsed.bookmarks, ["a2"]);
  });
  it("accepts a bare array of articles", () => {
    assert.equal(parseBackup([make()]).articles.length, 1);
  });
  it("accepts an empty archive", () => {
    assert.deepEqual(parseBackup({ articles: [], bookmarks: [] }), { articles: [], bookmarks: [] });
  });
  it("rejects files that are not backups", () => {
    assert.throws(() => parseBackup({ hello: "world" }), /not a Roshii's Journal backup/);
    assert.throws(() => parseBackup(null));
    assert.throws(() => parseBackup({ app: "other", articles: [] }), /different app/);
    assert.throws(() => parseBackup({ articles: [{ nope: true }] }), /no readable essays/);
  });
  it("repairs duplicates and unsafe fields", () => {
    const parsed = parseBackup({
      articles: [
        make({ id: "1", slug: "same" }),
        make({ id: "1", slug: "dupe-id" }),
        { ...make({ id: "2", slug: "same" }), featuredImage: "javascript:alert(1)", categories: ["bogus"], publishedAt: "yesterday" },
      ],
    });
    assert.deepEqual(parsed.articles.map((a) => a.slug), ["same", "same-2"]);
    assert.equal(parsed.articles[1].featuredImage, "/covers/default.svg");
    assert.deepEqual(parsed.articles[1].categories, ["philosophy"]);
    assert.equal(parsed.articles[1].publishedAt, "1970-01-01");
  });
  it("normalizeArticle drops objects without id or title", () => {
    assert.equal(normalizeArticle({ id: "x" }), null);
    assert.equal(normalizeArticle("string"), null);
  });
});

describe("applyFormat (editor toolbar)", () => {
  it("wraps the selection in bold", () => {
    const r = applyFormat("say hello now", 4, 9, "bold");
    assert.equal(r.text, "say **hello** now");
    assert.equal(r.text.slice(r.selectionStart, r.selectionEnd), "hello");
  });
  it("inserts placeholder italic text with nothing selected", () => {
    const r = applyFormat("", 0, 0, "italic");
    assert.equal(r.text, "*italic text*");
    assert.equal(r.text.slice(r.selectionStart, r.selectionEnd), "italic text");
  });
  it("turns lines into a heading, replacing an existing prefix", () => {
    assert.equal(applyFormat("intro\n### Title\nnext", 8, 8, "h2").text, "intro\n## Title\nnext");
  });
  it("numbers every selected line", () => {
    assert.equal(applyFormat("a\nb\nc", 0, 5, "number").text, "1. a\n2. b\n3. c");
  });
  it("creates a link and selects the URL", () => {
    const r = applyFormat("see docs", 4, 8, "link");
    assert.equal(r.text, "see [docs](https://)");
    assert.equal(r.text.slice(r.selectionStart, r.selectionEnd), "https://");
  });
  it("inserts a divider on its own paragraph", () => {
    assert.equal(applyFormat("one", 3, 3, "rule").text, "one\n\n---\n\n");
  });
});

describe("sample essays", () => {
  it("have unique ids and slugs, valid categories, dates and local covers", () => {
    assert.equal(new Set(sampleArticles.map((a) => a.id)).size, sampleArticles.length);
    assert.equal(new Set(sampleArticles.map((a) => a.slug)).size, sampleArticles.length);
    for (const a of sampleArticles) {
      assert.ok(a.categories.length > 0 && a.categories.every((c) => getCategory(c)), a.id);
      assert.ok(isIsoDate(a.publishedAt), a.id);
      assert.match(a.featuredImage, /^\/covers\/[a-z-]+\.svg$/);
      assert.equal(a.slug, slugify(a.slug), a.id);
      assert.ok(a.sample);
    }
  });
  it("cover every category with at least one published essay", () => {
    const published = publishedArticles(sampleArticles);
    for (const c of categories) assert.ok(published.some((a) => a.categories.includes(c.slug)), c.slug);
  });
  it("survive their own backup validation unchanged", () => {
    assert.deepEqual(parseBackup(sampleArticles).articles, sampleArticles);
  });
});
