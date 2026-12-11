import { expect, test } from "@playwright/test";
import { byTestId, resetJournal, watchForErrors } from "../fixtures/helpers";

test.use({ viewport: { width: 390, height: 844 } });

test("mobile menu opens, navigates and closes", async ({ page, request }) => {
  await resetJournal(request);
  const errors = watchForErrors(page);
  await page.goto("/");
  await expect(byTestId(page, "main-navigation")).toBeHidden();
  await byTestId(page, "mobile-menu-open").click();
  await expect(byTestId(page, "main-navigation")).toBeVisible();
  await byTestId(page, "nav-category-link-science").click();
  await expect(page).toHaveURL(/\/category\/science$/);
  await expect(byTestId(page, "main-navigation")).toBeHidden();

  await byTestId(page, "mobile-menu-open").click();
  await byTestId(page, "mobile-nav-close").click();
  await expect(byTestId(page, "main-navigation")).toBeHidden();

  // No horizontal overflow on the key pages.
  for (const path of ["/", "/search", "/article/the-art-of-not-knowing", "/about"]) {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, `horizontal overflow on ${path}`).toBeLessThanOrEqual(1);
  }
  expect(errors, errors.join("\n")).toEqual([]);
});
