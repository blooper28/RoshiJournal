import { expect, type APIRequestContext, type Page } from "@playwright/test";

/** Prototype owner login; override with E2E_OWNER_ID / E2E_OWNER_PASSWORD if VITE_OWNER_* is set. */
export const OWNER = {
  id: process.env.E2E_OWNER_ID ?? "roshii",
  password: process.env.E2E_OWNER_PASSWORD ?? "quiet-shelves",
};

export const SAMPLE = {
  newest: { id: "sample-art-of-not-knowing", slug: "the-art-of-not-knowing", title: "The Art of Not Knowing" },
  telescope: { id: "sample-telescope-patience", slug: "what-the-telescope-taught-patience", title: "What the Telescope Taught Patience" },
  ramanujan: { id: "sample-ramanujan-notebooks", slug: "ramanujans-notebooks", title: "Ramanujan's Notebooks" },
  draft: { id: "sample-notes-on-sleep", slug: "notes-toward-an-essay-on-sleep", title: "Notes Toward an Essay on Sleep" },
  publishedCount: 6,
  totalCount: 7,
};

/** Start each test from the sample essays: wipes the local dev store (only `yarn dev`/`yarn preview` have this route). */
export async function resetJournal(request: APIRequestContext) {
  const response = await request.post("/api/journal/__dev/reset");
  expect(response.status(), "run the suite against `yarn dev` (port 3000)").toBe(204);
}

export const byTestId = (page: Page, id: string) => page.getByTestId(id);

/** Fail the test on any uncaught page error or console error. */
export function watchForErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    // Chrome logs every 4xx response; a 401 is the expected answer to a wrong password or a signed-out check.
    if (message.type() === "error" && !/status of 401/.test(message.text())) errors.push(`console: ${message.text()}`);
  });
  return errors;
}

export async function loginAsOwner(page: Page) {
  await page.goto("/admin/login");
  await byTestId(page, "admin-login-user-input").fill(OWNER.id);
  await byTestId(page, "admin-login-password-input").fill(OWNER.password);
  await byTestId(page, "admin-login-submit-button").click();
  await expect(byTestId(page, "admin-dashboard")).toBeVisible();
}

/** Open the mobile menu first when the desktop nav is hidden. */
export async function openNavIfCollapsed(page: Page) {
  const menu = byTestId(page, "mobile-menu-open");
  if (await menu.isVisible()) await menu.click();
}
