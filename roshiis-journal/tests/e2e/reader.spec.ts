import { expect, test } from "@playwright/test";
import { byTestId, resetJournal, SAMPLE, watchForErrors } from "../fixtures/helpers";

// Every test gets a fresh browser context (empty localStorage) and a freshly reset journal (sample essays).

test.describe("reader journey", () => {
  let errors: string[];
  test.beforeEach(async ({ page, request }) => {
    await resetJournal(request);
    errors = watchForErrors(page);
  });
  test.afterEach(() => {
    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("home shows the hero, featured essay, five shelves and latest essays", async ({ page }) => {
    await page.goto("/");
    await expect(byTestId(page, "home-page")).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("unhurried");
    await expect(byTestId(page, "hero-featured-article-link")).toContainText(SAMPLE.newest.title);
    await expect(page.locator("[data-testid^='home-category-']")).toHaveCount(5);
    await expect(page.locator(".latest-section [data-testid^='article-card-']")).toHaveCount(4);
    await expect(page).toHaveTitle(/Roshii's Journal/);
  });

  test("drafts never appear to readers", async ({ page }) => {
    await page.goto("/search");
    await expect(byTestId(page, `article-card-${SAMPLE.draft.id}`)).toHaveCount(0);
    await page.goto(`/article/${SAMPLE.draft.slug}`);
    await expect(byTestId(page, "empty-state")).toContainText("could not be found");
  });

  test("category page lists only that shelf", async ({ page }) => {
    await page.goto("/");
    await byTestId(page, "home-category-people").click();
    await expect(page).toHaveURL(/\/category\/people$/);
    await expect(byTestId(page, "category-page-people")).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Remarkable Lives");
    await expect(byTestId(page, `article-card-${SAMPLE.ramanujan.id}`)).toBeVisible();
    await expect(byTestId(page, `article-card-${SAMPLE.telescope.id}`)).toHaveCount(0);
  });

  test("unknown category shows a friendly empty state", async ({ page }) => {
    await page.goto("/category/astrology");
    await expect(byTestId(page, "empty-state")).toContainText("still being built");
  });

  test("article page: content, table of contents, reading tools and navigation", async ({ page }) => {
    await page.goto(`/article/${SAMPLE.newest.slug}`);
    await expect(byTestId(page, "article-page")).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(SAMPLE.newest.title);
    await expect(byTestId(page, "article-sample-label")).toBeVisible();

    const toc = byTestId(page, "article-toc-container");
    await expect(toc.getByRole("link", { name: "A sentence worth practising" })).toBeVisible();
    await toc.getByRole("link", { name: "A sentence worth practising" }).click();
    await expect(page.locator("#a-sentence-worth-practising")).toBeInViewport();

    const body = page.locator(".article-body");
    await expect(body).toHaveCSS("font-size", "19px");
    await byTestId(page, "article-font-size-increase").click();
    await expect(body).toHaveCSS("font-size", "20px");
    for (let i = 0; i < 10; i += 1) await byTestId(page, "article-font-size-decrease").click();
    await expect(body).toHaveCSS("font-size", "16px");

    await expect(byTestId(page, "article-next-link")).toHaveCount(0); // newest essay has no "next"
    await byTestId(page, "article-previous-link").click();
    await expect(page).toHaveURL(new RegExp(`/article/${SAMPLE.telescope.slug}$`));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(SAMPLE.telescope.title);
    expect(await page.evaluate(() => window.scrollY)).toBeLessThan(5);
  });

  test("reading progress bar grows as you scroll", async ({ page }) => {
    await page.goto(`/article/${SAMPLE.ramanujan.slug}`);
    const bar = byTestId(page, "article-reading-progress-bar");
    await expect
      .poll(async () => {
        await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
        return bar.evaluate((el) => parseFloat((el as HTMLElement).style.width));
      })
      .toBeGreaterThan(95);
  });

  test("bookmarks persist across reloads and show on the bookmarks page", async ({ page }) => {
    await page.goto(`/article/${SAMPLE.telescope.slug}`);
    await byTestId(page, "article-bookmark-toggle").click();
    await expect(byTestId(page, "article-bookmark-toggle")).toHaveText(/Saved to bookmarks/);
    await expect(byTestId(page, "nav-bookmarks-button")).toContainText("1");

    await page.reload();
    await expect(byTestId(page, "nav-bookmarks-button")).toContainText("1");
    await byTestId(page, "nav-bookmarks-button").click();
    await expect(byTestId(page, "bookmarks-page")).toBeVisible();
    await expect(byTestId(page, `article-card-${SAMPLE.telescope.id}`)).toBeVisible();

    await byTestId(page, `article-bookmark-${SAMPLE.telescope.id}`).click();
    await expect(byTestId(page, "empty-state")).toContainText("Nothing saved yet");
    await expect(byTestId(page, "nav-bookmarks-button")).toContainText("0");
  });

  test("search filters by text, category and sort order", async ({ page }) => {
    await page.goto("/search");
    const cards = page.locator(".search-grid [data-testid^='article-card-']");
    await expect(cards).toHaveCount(SAMPLE.publishedCount);

    await byTestId(page, "search-input").fill("ramanujan");
    await expect(cards).toHaveCount(1);
    await expect(byTestId(page, `article-card-${SAMPLE.ramanujan.id}`)).toBeVisible();

    await byTestId(page, "search-clear-button").click();
    await byTestId(page, "search-filter-behaviour").click();
    await expect(cards).toHaveCount(3);

    await byTestId(page, "search-filter-all").click();
    await byTestId(page, "search-sort-select").selectOption("alphabetical");
    await expect(cards.first().locator("h3")).toHaveText("On Boredom, Briefly");
    await byTestId(page, "search-sort-select").selectOption("oldest");
    await expect(cards.first().locator("h3")).toHaveText("On Boredom, Briefly");
    await byTestId(page, "search-sort-select").selectOption("latest");
    await expect(cards.first().locator("h3")).toHaveText(SAMPLE.newest.title);

    await byTestId(page, "search-input").fill("zzzz no such essay");
    await expect(byTestId(page, "empty-state")).toContainText("No essays found");
  });

  test("dark theme on the first visit; switching to light is remembered", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveClass(/dark/);
    await expect(page.locator(".journal-app")).toHaveCSS("background-color", "rgb(20, 18, 16)");
    await byTestId(page, "nav-theme-toggle-button").click();
    await expect(page.locator("html")).not.toHaveClass(/dark/);
    await page.reload();
    await expect(page.locator("html")).not.toHaveClass(/dark/);
    await expect(page.locator(".journal-app")).toHaveCSS("background-color", "rgb(251, 249, 244)");
    await byTestId(page, "nav-theme-toggle-button").click();
    await page.reload();
    await expect(page.locator("html")).toHaveClass(/dark/);
  });


  test("about page and 404 page render", async ({ page }) => {
    await page.goto("/");
    await byTestId(page, "footer-about-link").click();
    await expect(byTestId(page, "about-page")).toBeVisible();
    await page.goto("/this/page/does/not/exist");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("The page wandered off.");
  });

  test("survives corrupted localStorage", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => {
      localStorage.setItem("roshii.cache.v2", "{not json");
      localStorage.setItem("roshii.bookmarks.v1", "42");
      localStorage.setItem("roshii.theme", "purple");
    });
    await page.reload();
    await expect(byTestId(page, "hero-featured-article-link")).toContainText(SAMPLE.newest.title);
    await expect(byTestId(page, "nav-bookmarks-button")).toContainText("0");
  });
});
