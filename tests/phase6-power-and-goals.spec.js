const { test, expect } = require("@playwright/test");
const { writeOnCanvas } = require("./helpers");

async function registerFamily(page, family) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/index.html", { waitUntil: "domcontentloaded" });
  await page.locator("#btnSkipSplash").click({ timeout: 1000 }).catch(() => {});
  await expect(page.locator("#registerForm")).toBeVisible();
  await page.locator("#registerName").fill(family);
  await page.locator("#registerWifiSsid").fill("客廳網路");
  await page.locator("#registerWifiPass").fill("secret-pass");
  await page.locator("#btnRegisterWithWifi").click();
  await expect(page.locator("#appTabs")).toBeVisible();
  await expect(page.locator("#devicePowerCard")).toBeVisible();
}

test("電量卡可切換充足與偏低，刷新紙面會下降", async ({ page }) => {
  await registerFamily(page, "電量家");
  await expect(page.locator("#powerTitle")).toContainText("82%");
  await expect(page.locator("#powerDetail")).toContainText("約可再用");
  await expect(page.locator("#powerNote")).toContainText("350mAh");
  await expect(page.locator("#shellPowerText")).toHaveText("82%");

  await page.locator("[data-power-preset='low']").click();
  await expect(page.locator("#devicePowerCard")).toHaveClass(/is-low/);
  await expect(page.locator("#powerTitle")).toContainText("14%");
  await expect(page.locator("#powerDetail")).toContainText("Type-C");
  await expect(page.locator("#shellPowerText")).toHaveText("偏低 14%");

  await page.locator("[data-power-preset='charging']").click();
  await expect(page.locator("#devicePowerCard")).toHaveClass(/is-charging/);
  await expect(page.locator("#powerBadge")).toHaveText("充電中");

  await page.locator("[data-power-preset='healthy']").click();
  await expect(page.locator("#powerTitle")).toContainText("82%");
  await writeOnCanvas(page, "今天記得喝水");
  await page.locator("#btnSendBottom").click();
  await page.locator("#btnDeviceRead").click();
  await expect(page.locator("#appNotice")).toHaveText("客廳已讀取");
  await expect(page.locator("#powerTitle")).toContainText("79%");
  await expect(page.locator("#powerNote")).toContainText("已刷新 1 次");
  await expect(page.locator("#epaperContent")).toContainText("今天記得喝水");
});

test("週目標進度要記下做到了，進階版鼓勵圖卡可送到電子紙", async ({ page }) => {
  await registerFamily(page, "目標家");
  await page.locator('#appNav .nav-tab-item[data-tab="tab-goals"]').click();
  await expect(page.locator("#tab-goals")).toHaveClass(/active/);

  await page.locator("[data-goal-preset='water-week']").click();
  await expect(page.locator(".goal-card")).toContainText("每天喝一杯水");
  await expect(page.locator(".goal-card")).toContainText("0／7");
  await page.getByRole("button", { name: "記下做到了" }).click();
  await expect(page.locator(".goal-card")).toContainText("1／7");

  await page.locator("[data-plan='plus']").click();
  await expect(page.locator(".goal-card .goal-paper-caption")).toHaveText("進階版 · AI 鼓勵圖卡");
  await expect(page.locator(".goal-card .goal-paper")).toContainText("專屬鼓勵");
  await page.getByRole("button", { name: "送到電子紙" }).click();
  await expect(page.locator("#appNotice")).toContainText("進階版鼓勵圖卡");

  await page.locator("#btnDeviceRead").click();
  await expect(page.locator("#epaperContent")).toContainText("每天喝一杯水");
  await expect(page.locator("#epaperContent")).toContainText("專屬鼓勵");
  await expect(page.locator("#epaperContent")).toContainText("1 / 7");

  await page.locator("#btnDeviceRead").click();
  await expect(page.locator("#appNotice")).toHaveText("客廳已確定收到");
  await expect(page.locator(".goal-seen")).toContainText("尚未記入");
  await page.getByRole("button", { name: "把這次看到記入做到了" }).click();
  await expect(page.locator(".goal-card")).toContainText("2／7");

  const snap = await page.evaluate(() => window.ecare.snapshot());
  expect(snap.messages.some((item) => item.cardKind === "plus-goal" && item.goalId)).toBe(true);
});

test("簡報範例可整理成回饋卡並預覽到電子紙", async ({ page }) => {
  await registerFamily(page, "回饋家");
  await page.locator('#appNav .nav-tab-item[data-tab="tab-goals"]').click();
  await page.locator("#btnGoalDemo").click();
  await expect(page.locator(".goal-card")).toHaveCount(2);
  await expect(page.locator(".goal-card").nth(0)).toContainText("4／7");
  await expect(page.locator(".goal-card").nth(1)).toContainText("3／12");

  await page.locator("[data-plan='free']").click();
  await expect(page.locator("#goalDigestCaption")).toHaveText("回饋卡預覽 · 入門版");
  await expect(page.locator("#goalDigestPreview")).toContainText("本期回饋");
  await expect(page.locator("#goalDigestPreview")).not.toContainText("專屬鼓勵");

  await page.locator("#btnGoalDigest").click();
  await expect(page.locator("#appNotice")).toContainText("本期回饋卡");
  await page.locator("#btnDeviceRead").click();
  await expect(page.locator("#epaperContent")).toContainText("本期回饋");
  await expect(page.locator("#epaperContent")).toContainText("每天喝一杯水");
  await expect(page.locator("#epaperContent")).toContainText("出門散步");
});
