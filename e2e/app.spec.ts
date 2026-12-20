/** The whole journey against the backend with stand-in models (e2e/start-backend.sh). */
import { expect, test, type Page } from "@playwright/test";

const BACKEND = process.env.BACKEND_URL ?? "http://127.0.0.1:8790";
const shot = (page: Page, name: string) => page.screenshot({ path: `e2e/screenshots/${name}.png` });

test.describe.configure({ mode: "serial" });
let page: Page;
const problems: string[] = [];

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage();
  page.on("pageerror", (error) => problems.push(`page error: ${error.message}`));
  page.on("console", (message) => {
    // A summary that does not exist yet and a refused wrong address are expected.
    if (message.type() === "error" && !/Failed to load resource|net::ERR/.test(message.text())) problems.push(message.text());
  });
});
test.afterAll(async () => page.close());
test.afterEach(() => expect(problems, "browser errors").toEqual([]));

const nav = (name: string) => page.getByRole("navigation", { name: "Main" }).getByRole("link", { name, exact: true }).click();

test("connect: a wrong address is explained, the right one opens the workspace", async () => {
  await page.goto("/knowledge");
  await expect(page).toHaveURL(/\/connect$/);
  await shot(page, "01-connect");
  await page.getByLabel("Backend API URL").fill("http://127.0.0.1:1");
  await page.getByRole("button", { name: "Connect to server" }).click();
  await expect(page.getByText("Cannot reach the server")).toBeVisible();
  await page.getByLabel("Backend API URL").fill(BACKEND + "/");
  await page.getByRole("button", { name: "Connect to server" }).click();
  await expect(page).toHaveURL(/\/knowledge$/); // back to where the user was going
  // "Degraded" when the backend project's video model is stopped, "Connected" when it is running.
  await expect(page.getByText(/^(Connected|Degraded)$/)).toBeVisible();
});

test("overview shows real counts", async () => {
  await nav("Overview");
  const tile = (label: string) => page.getByRole("main").getByRole("link").filter({ hasText: label }).first();
  await expect(tile("Videos")).toContainText("3");
  await expect(tile("Knowledge collections")).toContainText("2");
  await expect(tile("Ready for chat")).toContainText("3");
  await shot(page, "02-overview");
});

test("create a Knowledge, upload, and wait until it is ready", async () => {
  await nav("Knowledge");
  await shot(page, "03-knowledge");
  await page.getByRole("button", { name: "Create Knowledge" }).first().click();
  await page.getByLabel("Name").fill("Loading bay");
  await page.getByLabel("Description (optional)").fill("Dock doors");
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Loading bay" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Chat with this Knowledge" })).toBeDisabled();
  await page.getByRole("button", { name: "Upload videos" }).first().click();
  await page.locator('input[type="file"]').setInputFiles(["e2e/.seed/upload-me.mp4"]);
  await page.getByLabel("Camera ID (optional, for new files)").fill("dock-1");
  await page.getByRole("button", { name: "Upload 1 video(s)" }).click();
  await expect(page.getByText("Uploaded; processing on the server")).toBeVisible();
  await expect(page.getByText("Ready for chat", { exact: true }).last()).toBeVisible({ timeout: 45_000 });
  await expect(page.getByRole("button", { name: "Chat with this Knowledge" })).toBeEnabled();
  await shot(page, "04-knowledge-detail");
});

test("video explorer: summary, clips, timeline, tracks", async () => {
  await nav("Video Explorer");
  await page.getByRole("link", { name: /shop\.mp4/ }).click();
  await expect(page.getByText("Written by AI from short descriptions")).toBeVisible();
  const video = page.locator("video");
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.readyState)).toBeGreaterThan(0);
  await page.getByRole("button", { name: /▶ 0:10/ }).first().click();
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(9);
  await page.getByRole("slider", { name: "Timeline" }).press("ArrowRight");
  await shot(page, "05-explorer");
  await page.getByRole("tab", { name: "Objects & Tracks" }).click();
  await expect(page.getByText("not a count of distinct objects")).toBeVisible();
  await expect(page.getByRole("cell", { name: "Truck" })).toBeVisible();
});

test("chat streams an answer whose citations open the clip", async () => {
  await nav("Knowledge Chat");
  await page.getByRole("button", { name: "New chat" }).first().click();
  await page.getByRole("dialog").getByText("Road cameras").click();
  await page.getByRole("button", { name: "Attach" }).click();
  await page.getByLabel("Your question").fill("Which vehicles are on the road?");
  await page.getByLabel("Your question").press("Enter");
  await expect(page.getByRole("button", { name: /^Source 1:/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Stop" })).toBeHidden();
  await shot(page, "06-chat");
  await page.getByRole("button", { name: /^Source 1:/ }).click();
  await expect(page.getByRole("dialog").locator("video")).toBeVisible();
  await expect.poll(() => page.getByRole("dialog").locator("video").evaluate((v: HTMLVideoElement) => v.readyState)).toBeGreaterThan(0);
  await page.keyboard.press("Escape");
  await page.reload(); // the conversation and its sources come back from the server
  await expect(page.getByRole("button", { name: /^Source 2:/ })).toBeVisible();
});

test("video search lists nearest matches with playable clips", async () => {
  await nav("Video Search");
  await page.getByLabel("Search query").fill("red truck");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(page.getByText("Nearest matches")).toBeVisible();
  await page.getByRole("button", { name: "Play clip" }).first().click();
  await expect.poll(() => page.getByRole("dialog").locator("video").evaluate((v: HTMLVideoElement) => v.readyState)).toBeGreaterThan(0);
  await shot(page, "07-search");
  await page.keyboard.press("Escape");
});

test("an event is reviewed and the list updates", async () => {
  await nav("Investigations");
  await expect(page.getByText("Do not use it for alerting")).toBeVisible();
  await shot(page, "08-events");
  await page.getByRole("link", { name: "Road accident" }).first().click();
  await page.getByLabel("Review note").fill("Checked on screen");
  await page.getByRole("button", { name: "Reject" }).click();
  await expect(page.getByText("Rejected", { exact: true })).toBeVisible();
  await shot(page, "09-event-detail");
  await page.getByRole("link", { name: "Back to all events" }).click();
  await expect(page.getByRole("table").getByText("Rejected")).toBeVisible();
});

test("an accident is found, corrected, confirmed and printed", async () => {
  await nav("Accidents");
  await page.getByLabel("Ask about accidents").fill("accidents with a vehicle");
  await page.getByRole("button", { name: "Ask" }).click();
  await expect(page.getByText("Understood as")).toBeVisible();
  await page.getByRole("button", { name: "Clear question" }).click();
  await shot(page, "10-accidents");
  await page.getByRole("link", { name: /Possible collision/ }).first().click();
  await expect(page.getByRole("heading", { name: "What is uncertain" })).toBeVisible();
  await page.getByRole("button", { name: "Edit details" }).click();
  await page.getByRole("dialog").getByLabel("Weather").selectOption("rain");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByText("Reviewer", { exact: true })).toHaveCount(1); // only the changed field
  await page.getByRole("button", { name: "Confirm accident" }).click();
  await expect(page.getByText("Confirmed", { exact: true })).toBeVisible();
  await shot(page, "11-accident-detail");
  await page.getByRole("button", { name: "Tracked road users" }).click();
  await expect.poll(() => page.locator("video").evaluate((v: HTMLVideoElement) => v.readyState)).toBeGreaterThan(0);
  const [printed] = await Promise.all([page.waitForEvent("popup"), page.getByRole("button", { name: "Print report" }).click()]);
  await expect(printed.getByRole("heading", { name: "What is uncertain" })).toBeVisible();
  // The keyframes are signed links: they must load in the printable page without any header.
  await expect.poll(() => printed.locator("img").evaluateAll((all) => all.length === 3 && all.every((i) => (i as HTMLImageElement).naturalWidth > 0))).toBe(true);
  await printed.screenshot({ path: "e2e/screenshots/12-report.png" });
  await printed.close();
});

test("reports download, processing reruns, settings show health", async () => {
  await nav("Reports");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "JSON" }).first().click()]);
  expect(download.suggestedFilename()).toMatch(/^accident-.*\.json$/);
  await shot(page, "13-reports");
  await nav("Processing Jobs");
  await page.getByLabel("Rerun a stage of shop.mp4").selectOption("summarise");
  await expect(page.getByRole("dialog")).toContainText("Text summary");
  await page.getByRole("button", { name: "Rerun", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await shot(page, "14-processing");
  await nav("Settings");
  await expect(page.getByText("CORS_ORIGINS")).toBeVisible();
  await shot(page, "15-settings");
});

test("deleting warns what is lost, and a narrow screen still works", async () => {
  await nav("Knowledge");
  await page.getByRole("link", { name: "Loading bay", exact: true }).click();
  await page.getByRole("button", { name: "Remove" }).click();
  await expect(page.getByRole("dialog")).toContainText("permanently deleted");
  await page.getByRole("button", { name: "Delete permanently" }).click();
  await expect(page.getByText("No videos in this Knowledge")).toBeVisible();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByRole("button", { name: "Delete permanently" })).toBeDisabled();
  await page.getByLabel(/Type “Loading bay”/).fill("Loading bay");
  await page.getByRole("button", { name: "Delete permanently" }).click();
  await expect(page).toHaveURL(/\/knowledge$/);
  await page.setViewportSize({ width: 800, height: 1000 });
  await nav("Overview");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  const menu = (await page.getByRole("navigation", { name: "Main" }).boundingBox())!;
  expect(menu.height).toBeLessThan(60); // one row, not a column over the page
  await shot(page, "16-narrow");
});
