import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { byTestId, loginAsOwner, OWNER, resetJournal, SAMPLE, watchForErrors } from "../fixtures/helpers";

test.describe("owner studio", () => {
  let errors: string[];
  test.beforeEach(async ({ page, request }) => {
    await resetJournal(request);
    errors = watchForErrors(page);
  });
  test.afterEach(() => {
    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("studio pages redirect to login when signed out", async ({ page }) => {
    for (const path of ["/admin", "/admin/new", `/admin/edit/${SAMPLE.newest.id}`]) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/admin\/login$/);
      await expect(byTestId(page, "admin-login-form")).toBeVisible();
    }
  });

  test("wrong credentials show an error and keep you out", async ({ page }) => {
    await page.goto("/admin/login");
    await byTestId(page, "admin-login-user-input").fill(OWNER.id);
    await byTestId(page, "admin-login-password-input").fill("wrong-password");
    await byTestId(page, "admin-login-submit-button").click();
    await expect(byTestId(page, "admin-login-error")).toBeVisible();
    await expect(page).toHaveURL(/\/admin\/login$/);
    await expect(byTestId(page, "admin-login-password-input")).toHaveValue("");
  });

  test("the password field is masked, with a show/hide toggle", async ({ page }) => {
    await page.goto("/admin/login");
    const field = byTestId(page, "admin-login-password-input");
    await field.fill("secret");
    await expect(field).toHaveAttribute("type", "password");
    await byTestId(page, "admin-login-password-toggle").click();
    await expect(field).toHaveAttribute("type", "text");
    await byTestId(page, "admin-login-password-toggle").click();
    await expect(field).toHaveAttribute("type", "password");
  });

  test("login returns to the page you asked for", async ({ page }) => {
    await page.goto("/admin/new");
    await byTestId(page, "admin-login-user-input").fill(OWNER.id);
    await byTestId(page, "admin-login-password-input").fill(OWNER.password);
    await byTestId(page, "admin-login-submit-button").click();
    await expect(byTestId(page, "admin-editor")).toBeVisible();
    await expect(page).toHaveURL(/\/admin\/new$/);
  });

  test("an essay the owner publishes is visible to every other reader", async ({ page, browser }) => {
    await loginAsOwner(page);
    await page.goto("/admin/new");
    await byTestId(page, "editor-title-input").fill("A Letter to Every Reader");
    await byTestId(page, "editor-category-philosophy").check();
    await byTestId(page, "editor-content-input").fill("Published once, read everywhere.");
    await byTestId(page, "editor-publish-button").click();
    await expect(byTestId(page, "admin-dashboard")).toBeVisible();

    // A completely separate visitor: new browser context, no cookies, no localStorage.
    const reader = await browser.newContext();
    const readerPage = await reader.newPage();
    await readerPage.goto("/");
    await expect(byTestId(readerPage, "hero-featured-article-link")).toContainText("A Letter to Every Reader");
    await readerPage.goto("/article/a-letter-to-every-reader");
    await expect(readerPage.getByRole("heading", { level: 1 })).toHaveText("A Letter to Every Reader");
    await reader.close();
  });

  test("owner ID and password never reach the browser; the session cookie is HttpOnly", async ({ page, context }) => {
    const scripts: string[] = [];
    page.on("response", async (response) => {
      if (response.request().resourceType() === "script") scripts.push(await response.text().catch(() => ""));
    });
    await page.goto("/");
    await page.goto("/admin/login");
    await loginAsOwner(page);
    expect(scripts.length).toBeGreaterThan(0);
    for (const code of scripts) {
      expect(code).not.toContain("quiet-shelves");
      expect(code).not.toContain("f986285117fb9429d520d25672f3d7ab11d0033a172aed82703e599ea97ccae5");
    }
    const session = (await context.cookies()).find((cookie) => cookie.name === "roshii_session");
    expect(session?.httpOnly).toBe(true);
    expect(session?.sameSite).toBe("Strict");
    expect(await page.evaluate(() => document.cookie)).not.toContain("roshii_session");
  });

  test("the studio API refuses visitors without a session", async ({ request }) => {
    expect((await request.get("/api/journal/admin/articles")).status()).toBe(401);
    const forged = await request.post("/api/journal/admin/articles", { data: { title: "Hack" }, headers: { Cookie: `roshii_session=${"a".repeat(64)}` } });
    expect(forged.status()).toBe(401);
    expect((await request.post("/api/journal/session", { data: { id: "roshii", password: "guess" } })).status()).toBe(401);
    const publicList = await (await request.get("/api/journal/articles")).json();
    expect(publicList.articles).toHaveLength(SAMPLE.publishedCount);
  });

  test("dashboard shows stats; sign out ends the session", async ({ page }) => {
    await loginAsOwner(page);
    const stats = page.locator(".stat-card strong");
    await expect(stats.nth(0)).toHaveText(String(SAMPLE.publishedCount));
    await expect(stats.nth(1)).toHaveText(String(SAMPLE.totalCount - SAMPLE.publishedCount));
    await expect(stats.nth(2)).toHaveText(String(SAMPLE.totalCount));
    await expect(page.locator("[data-testid^='admin-article-row-']")).toHaveCount(SAMPLE.totalCount);

    await page.reload(); // session survives a reload
    await expect(byTestId(page, "admin-dashboard")).toBeVisible();

    await byTestId(page, "admin-logout-button").click();
    await expect(page).toHaveURL(/\/admin\/login$/);
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/login$/);
  });

  test("write and publish a new essay with the toolbar; readers can find it", async ({ page }) => {
    await loginAsOwner(page);
    await byTestId(page, "admin-dashboard-new-post-btn").click();
    await expect(byTestId(page, "admin-editor")).toBeVisible();

    // Publishing an empty essay is blocked with clear messages.
    await byTestId(page, "editor-publish-button").click();
    await expect(byTestId(page, "editor-error-summary")).toContainText("title");

    await byTestId(page, "editor-title-input").fill("Playwright Proves a Point");
    await expect(byTestId(page, "editor-slug-input")).toHaveValue("playwright-proves-a-point");
    await expect(byTestId(page, "editor-preview-title")).toHaveText("Playwright Proves a Point");
    await byTestId(page, "editor-subtitle-input").fill("A test essay written by a robot.");
    await byTestId(page, "editor-category-science").check();
    await byTestId(page, "editor-tags-input").fill("testing, robots");
    await byTestId(page, "editor-date-input").fill("2026-12-10");

    const content = byTestId(page, "editor-content-input");
    await content.fill("Evidence beats opinion.");
    await content.evaluate((el: HTMLTextAreaElement) => el.setSelectionRange(0, 8));
    await byTestId(page, "editor-format-bold").click();
    await expect(content).toHaveValue("**Evidence** beats opinion.");
    await content.press("End");
    await content.pressSequentially("\n\nA section");
    await byTestId(page, "editor-format-h2").click();
    await expect(content).toHaveValue("**Evidence** beats opinion.\n\n## A section");
    await expect(byTestId(page, "editor-word-count")).toContainText("5 words");
    await expect(byTestId(page, "editor-preview").locator("strong")).toHaveText("Evidence");

    await byTestId(page, "editor-publish-button").click();
    await expect(byTestId(page, "admin-dashboard")).toBeVisible();
    await expect(page.locator(".stat-card strong").nth(0)).toHaveText(String(SAMPLE.publishedCount + 1));

    await page.goto("/");
    await expect(byTestId(page, "hero-featured-article-link")).toContainText("Playwright Proves a Point");
    await byTestId(page, "hero-featured-article-link").click();
    await expect(page).toHaveURL(/\/article\/playwright-proves-a-point$/);
    await expect(page.locator(".rich-text h2")).toHaveText("A section");
    await expect(page.locator(".article-tags")).toContainText("#testing");
    await expect(byTestId(page, "article-sample-label")).toHaveCount(0);
  });

  test("a saved draft stays private until published", async ({ page }) => {
    await loginAsOwner(page);
    await page.goto("/admin/new");
    await byTestId(page, "editor-title-input").fill("Secret Draft Essay");
    await byTestId(page, "editor-save-draft-button").click();
    await expect(byTestId(page, "admin-dashboard")).toBeVisible();

    const row = page.locator("[data-testid^='admin-article-row-']", { hasText: "Secret Draft Essay" });
    await expect(row.locator(".status-pill")).toHaveText("Draft");

    await page.goto("/search");
    await byTestId(page, "search-input").fill("Secret Draft");
    await expect(byTestId(page, "empty-state")).toBeVisible();

    await page.goto("/admin");
    await row.locator("[data-testid^='admin-toggle-publish-']").click();
    await expect(row.locator(".status-pill")).toHaveText("Published");
    // Publishing from the list skips the editor's checks, but the essay still renders.
    await page.goto("/article/secret-draft-essay");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Secret Draft Essay");
  });

  test("edit an existing essay and keep its link", async ({ page }) => {
    await loginAsOwner(page);
    await byTestId(page, `admin-edit-${SAMPLE.telescope.id}`).click();
    await expect(byTestId(page, "editor-title-input")).toHaveValue(SAMPLE.telescope.title);
    await expect(byTestId(page, "editor-slug-input")).toHaveValue(SAMPLE.telescope.slug);
    await byTestId(page, "editor-title-input").fill("What the Telescope Taught Me");
    await expect(byTestId(page, "editor-slug-input")).toHaveValue(SAMPLE.telescope.slug); // slug does not follow edits
    await byTestId(page, "editor-publish-button").click();
    await expect(byTestId(page, "admin-dashboard")).toBeVisible();

    await page.goto(`/article/${SAMPLE.telescope.slug}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("What the Telescope Taught Me");
  });

  test("editing a missing essay shows a friendly message", async ({ page }) => {
    await loginAsOwner(page);
    await page.goto("/admin/edit/does-not-exist");
    await expect(byTestId(page, "admin-editor-missing")).toBeVisible();
  });

  test("delete asks for confirmation and removes bookmarks too", async ({ page }) => {
    await page.goto(`/article/${SAMPLE.ramanujan.slug}`);
    await byTestId(page, "article-bookmark-toggle").click();
    await expect(byTestId(page, "nav-bookmarks-button")).toContainText("1");

    await loginAsOwner(page);
    await byTestId(page, `admin-delete-${SAMPLE.ramanujan.id}`).click();
    await expect(byTestId(page, "delete-confirm-dialog")).toContainText(SAMPLE.ramanujan.title);
    await byTestId(page, "delete-cancel-button").click();
    await expect(byTestId(page, `admin-article-row-${SAMPLE.ramanujan.id}`)).toBeVisible();

    await byTestId(page, `admin-delete-${SAMPLE.ramanujan.id}`).click();
    await byTestId(page, "delete-confirm-button").click();
    await expect(byTestId(page, `admin-article-row-${SAMPLE.ramanujan.id}`)).toHaveCount(0);
    await expect(byTestId(page, "nav-bookmarks-button")).toContainText("0");

    await page.goto(`/article/${SAMPLE.ramanujan.slug}`);
    await expect(byTestId(page, "empty-state")).toBeVisible();
  });

  test("export a backup, then restore it after deleting everything", async ({ page }) => {
    await loginAsOwner(page);
    const downloadPromise = page.waitForEvent("download");
    await byTestId(page, "admin-backup-export-btn").click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/^roshiis-journal-backup-\d{4}-\d{2}-\d{2}\.json$/);
    const backupPath = test.info().outputPath("backup.json");
    await download.saveAs(backupPath);
    const backup = JSON.parse(await readFile(backupPath, "utf8"));
    expect(backup.app).toBe("roshiis-journal");
    expect(backup.articles).toHaveLength(SAMPLE.totalCount);

    // Empty the archive.
    for (let i = 0; i < SAMPLE.totalCount; i += 1) {
      await page.locator("[data-testid^='admin-delete-']").first().click();
      await byTestId(page, "delete-confirm-button").click();
    }
    await expect(byTestId(page, "empty-state")).toContainText("archive is empty");
    await page.reload();
    await expect(byTestId(page, "empty-state")).toContainText("archive is empty"); // stays empty, no samples come back

    // A wrong file is rejected without touching the archive.
    await byTestId(page, "admin-backup-import-input").setInputFiles({
      name: "nope.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify({ hello: "world" })),
    });
    await expect(byTestId(page, "admin-backup-notice")).toContainText("not a Roshii's Journal backup");

    await byTestId(page, "admin-backup-import-input").setInputFiles(backupPath);
    await expect(byTestId(page, "admin-backup-notice")).toHaveText("Backup restored.");
    await expect(page.locator("[data-testid^='admin-article-row-']")).toHaveCount(SAMPLE.totalCount);
  });
});
