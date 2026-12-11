// Run: cd frontend && yarn test:unit
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  ARTICLES_KEY,
  DEFAULT_OWNER_HASH,
  credentialsMatch,
  handleJournalApi,
  hashOwnerCredentials,
  memoryStore,
  SESSION_COOKIE,
  type JournalEnv,
} from "./journal-api.ts";

const BASE = "https://journal.example";

function client(env: JournalEnv = {}) {
  const store = memoryStore();
  let cookie = "";
  const call = async (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) => {
    const response = await handleJournalApi(
      new Request(`${BASE}/api/journal${path}`, {
        method,
        headers: { ...(body !== undefined ? { "Content-Type": "application/json" } : {}), ...(cookie ? { Cookie: cookie } : {}), ...headers },
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
      store,
      env,
    );
    const setCookie = response.headers.get("Set-Cookie");
    if (setCookie) cookie = setCookie.split(";")[0].endsWith("=") ? "" : setCookie.split(";")[0];
    const data = (await response.json()) as Record<string, any>;
    return { status: response.status, data, setCookie, headers: response.headers };
  };
  const login = () => call("POST", "/session", { id: "roshii", password: "quiet-shelves" });
  return { store, call, login, getCookie: () => cookie, setCookie: (value: string) => (cookie = value) };
}

const essay = (overrides: Record<string, unknown> = {}) => ({
  title: "Server Essay",
  subtitle: "Saved on the server",
  slug: "",
  content: "Shared with every reader.",
  categories: ["science"],
  tags: ["server"],
  featuredImage: "",
  publishedAt: "2026-12-12",
  published: true,
  ...overrides,
});

describe("owner credentials", () => {
  it("only a hash of the default login is in the code, and it matches roshii / quiet-shelves", async () => {
    assert.equal(await hashOwnerCredentials("roshii", "quiet-shelves"), DEFAULT_OWNER_HASH);
    assert.ok(await credentialsMatch(" Roshii ", "quiet-shelves"));
    assert.ok(!(await credentialsMatch("roshii", "Quiet-shelves")));
    assert.ok(!(await credentialsMatch("someone", "quiet-shelves")));
    assert.ok(!(await credentialsMatch("", "")));
  });
  it("OWNER_ID / OWNER_PASSWORD env vars replace the default", async () => {
    const env = { OWNER_ID: "editor", OWNER_PASSWORD: "new-secret" };
    assert.ok(await credentialsMatch("editor", "new-secret", env));
    assert.ok(!(await credentialsMatch("roshii", "quiet-shelves", env)));
  });
});

describe("public essays", () => {
  it("seeds the sample essays once and lists only published ones", async () => {
    const { call, store } = client();
    const { status, data, headers } = await call("GET", "/articles");
    assert.equal(status, 200);
    assert.equal(data.articles.length, 6);
    assert.ok(data.articles.every((a: { published: boolean }) => a.published));
    assert.equal(headers.get("Cache-Control"), "no-store");
    assert.equal(JSON.parse(store.data.get(ARTICLES_KEY)!).length, 7);
  });
  it("also answers on the Netlify function path", async () => {
    const store = memoryStore();
    const response = await handleJournalApi(new Request(`${BASE}/.netlify/functions/journal/articles`), store);
    assert.equal(response.status, 200);
  });
  it("rejects writes to the public list and unknown routes", async () => {
    const { call } = client();
    assert.equal((await call("POST", "/articles", {})).status, 405);
    assert.equal((await call("GET", "/nope")).status, 404);
  });
});

describe("sessions", () => {
  it("wrong credentials are refused without a cookie", async () => {
    const { call } = client();
    const result = await call("POST", "/session", { id: "roshii", password: "nope" });
    assert.equal(result.status, 401);
    assert.equal(result.setCookie, null);
  });
  it("a correct login sets an HttpOnly, SameSite=Strict, Secure session cookie", async () => {
    const { login, call } = client();
    const result = await login();
    assert.equal(result.status, 200);
    assert.match(result.setCookie!, new RegExp(`^${SESSION_COOKIE}=[a-f0-9]{64}; Path=/; HttpOnly; SameSite=Strict; Max-Age=604800; Secure$`));
    assert.deepEqual((await call("GET", "/session")).data, { owner: true });
  });
  it("sign-out ends the session on the server", async () => {
    const { login, call, getCookie, setCookie } = client();
    await login();
    const stolen = getCookie();
    const out = await call("DELETE", "/session");
    assert.match(out.setCookie!, /Max-Age=0/);
    setCookie(stolen); // even a copied cookie no longer works
    assert.equal((await call("GET", "/admin/articles")).status, 401);
  });
  it("expired or forged sessions are refused", async () => {
    const { call, store, setCookie } = client();
    const id = "a".repeat(64);
    await store.put(`session:${id}`, JSON.stringify({ expires: Date.now() - 1 }));
    setCookie(`${SESSION_COOKIE}=${id}`);
    assert.equal((await call("GET", "/admin/articles")).status, 401);
    assert.equal(store.data.has(`session:${id}`), false);
    setCookie(`${SESSION_COOKIE}=not-hex`);
    assert.deepEqual((await call("GET", "/session")).data, { owner: false });
  });
});

describe("owner studio API", () => {
  it("requires a session for every admin route", async () => {
    const { call } = client();
    assert.equal((await call("GET", "/admin/articles")).status, 401);
    assert.equal((await call("POST", "/admin/articles", essay())).status, 401);
    assert.equal((await call("DELETE", "/admin/articles/sample-on-boredom")).status, 401);
  });
  it("lists drafts to the owner", async () => {
    const { login, call } = client();
    await login();
    assert.equal((await call("GET", "/admin/articles")).data.articles.length, 7);
  });
  it("publishes a new essay that every reader can then see", async () => {
    const owner = client();
    await owner.login();
    const created = await owner.call("POST", "/admin/articles", essay());
    assert.equal(created.status, 201);
    assert.equal(created.data.article.slug, "server-essay");
    // A different visitor (no cookie) sharing the same storage:
    const reader = await handleJournalApi(new Request(`${BASE}/api/journal/articles`), owner.store);
    const titles = ((await reader.json()) as { articles: { title: string }[] }).articles.map((a) => a.title);
    assert.ok(titles.includes("Server Essay"));
  });
  it("keeps drafts private", async () => {
    const owner = client();
    await owner.login();
    await owner.call("POST", "/admin/articles", essay({ title: "Private Draft", published: false, categories: [], content: "" }));
    const reader = client();
    reader.store.data.set(ARTICLES_KEY, owner.store.data.get(ARTICLES_KEY)!);
    assert.ok(!(await reader.call("GET", "/articles")).data.articles.some((a: { title: string }) => a.title === "Private Draft"));
  });
  it("validates essays on the server", async () => {
    const { login, call } = client();
    await login();
    const result = await call("POST", "/admin/articles", essay({ title: "", categories: [], content: "", featuredImage: "javascript:alert(1)" }));
    assert.equal(result.status, 400);
    assert.match(result.data.error, /title/);
    assert.match(result.data.error, /image/);
  });
  it("updates, toggles and deletes", async () => {
    const { login, call } = client();
    await login();
    const put = await call("PUT", "/admin/articles/sample-on-boredom", essay({ title: "Boredom Revisited", slug: "on-boredom-briefly" }));
    assert.equal(put.status, 200);
    assert.equal(put.data.article.slug, "on-boredom-briefly");
    const patch = await call("PATCH", "/admin/articles/sample-on-boredom", { published: false });
    assert.equal(patch.data.article.published, false);
    assert.equal((await call("PATCH", "/admin/articles/sample-on-boredom", { published: "yes" })).status, 400);
    const del = await call("DELETE", "/admin/articles/sample-on-boredom"); // no body, like the browser sends
    assert.equal(del.data.articles.length, 6);
    assert.equal((await call("DELETE", "/admin/articles/sample-on-boredom")).status, 404);
    assert.equal((await call("PUT", "/admin/articles/missing", essay())).status, 404);
  });
  it("imports a backup and refuses files that are not backups", async () => {
    const { login, call } = client();
    await login();
    const all = (await call("GET", "/admin/articles")).data.articles;
    assert.equal((await call("POST", "/admin/import", { hello: "world" })).status, 400);
    const restored = await call("POST", "/admin/import", { app: "roshiis-journal", version: 1, articles: all.slice(0, 2), bookmarks: [] });
    assert.equal(restored.status, 200);
    assert.equal(restored.data.articles.length, 2);
  });
  it("blocks cross-site and non-JSON mutations (CSRF)", async () => {
    const { login, call } = client();
    await login();
    assert.equal((await call("POST", "/admin/articles", essay(), { Origin: "https://evil.example" })).status, 403);
    assert.equal((await call("POST", "/admin/articles", essay(), { "Content-Type": "text/plain" })).status, 415);
    assert.equal((await call("DELETE", "/admin/articles/sample-on-boredom", undefined, { Origin: "https://evil.example" })).status, 403);
    assert.equal((await call("POST", "/admin/articles", essay(), { Origin: BASE })).status, 201);
  });
  it("refuses oversized bodies", async () => {
    const { login, call } = client();
    await login();
    const big = await call("POST", "/admin/articles", essay({ content: "x".repeat(8 * 1024 * 1024 + 1) }));
    assert.equal(big.status, 413);
  });
});
