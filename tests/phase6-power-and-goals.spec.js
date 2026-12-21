const { test, expect } = require("@playwright/test");
const { writeOnCanvas, longPressRead } = require("./helpers");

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

async function openPowerDemo(page) {
  const more = page.locator("#powerMore");
  if (!(await more.evaluate((el) => el.open))) {
    await more.locator("summary").click();
  }
  await expect(more).toHaveJSProperty("open", true);
}

test("電量卡可切換充足與偏低，刷新紙面會下降", async ({ page }) => {
  await registerFamily(page, "電量家");
  await expect(page.locator("#powerTitle")).toHaveText("客廳電子紙 · 電量 82%");
  await expect(page.locator("#powerBadge")).toHaveText("充足");
  await expect(page.locator("#powerDetail")).toBeHidden();
  await expect(page.locator("#powerNote")).toBeHidden();
  await expect(page.locator("#powerMore")).toHaveJSProperty("open", false);
  const powerVisible = await page.locator("#devicePowerCard").innerText();
  expect(powerVisible).toContain("客廳電子紙 · 電量 82%");
  expect(powerVisible).toContain("充足");
  expect(powerVisible).not.toContain("約可再用");
  expect(powerVisible).not.toContain("350mAh");
  expect(powerVisible).not.toContain("深度睡眠中");
  await expect(page.locator("#shellPowerText")).toHaveText("82%");

  await openPowerDemo(page);
  await page.locator("[data-power-preset='low']").click();
  await expect(page.locator("#devicePowerCard")).toHaveClass(/is-low/);
  await expect(page.locator("#powerTitle")).toHaveText("客廳電子紙 · 電量偏低 14%");
  await expect(page.locator("#powerBadge")).toHaveText("偏低");
  await expect(page.locator("#powerDetail")).toBeHidden();
  await expect(page.locator("#shellPowerText")).toHaveText("偏低 14%");

  await page.locator("[data-power-preset='charging']").click();
  await expect(page.locator("#devicePowerCard")).toHaveClass(/is-charging/);
  await expect(page.locator("#powerTitle")).toContainText("充電中");
  await expect(page.locator("#powerBadge")).toHaveText("充電中");

  await page.locator("[data-power-preset='healthy']").click();
  await expect(page.locator("#powerTitle")).toHaveText("客廳電子紙 · 電量 82%");
  await writeOnCanvas(page, "今天記得喝水");
  await page.locator("#btnSendBottom").click();
  await page.locator("#btnDeviceRead").click();
  await expect(page.locator("#appNotice")).toHaveText("客廳已讀取");
  await expect(page.locator("#powerTitle")).toContainText("79%");
  await openPowerDemo(page);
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

  await longPressRead(page);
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
  await expect(page.locator(".goal-card")).toHaveCount(1);
  await expect(page.locator(".goal-card").nth(0)).toContainText("4／7");

  await page.locator("[data-plan='free']").click();
  await expect(page.locator("#goalDigestCaption")).toHaveText("回饋卡預覽 · 入門版");
  await expect(page.locator("#goalDigestPreview")).toContainText("本期回饋");
  await expect(page.locator("#goalDigestPreview")).not.toContainText("專屬鼓勵");

  await page.locator("#btnGoalDigest").click();
  await expect(page.locator("#appNotice")).toContainText("本期回饋卡");
  await page.locator("#btnDeviceRead").click();
  await expect(page.locator("#epaperContent")).toContainText("本期回饋");
  await expect(page.locator("#epaperContent")).toContainText("每天喝一杯水");
});

test("同一台裝置只能有一個目標，已有目標時改為修改", async ({ page }) => {
  await registerFamily(page, "單一目標家");
  await page.locator('#appNav .nav-tab-item[data-tab="tab-goals"]').click();
  await page.locator("#goalTitle").fill("每天飯後散步十五分鐘並且記得喝水");
  await page.locator("#goalTarget").fill("21");
  await page.locator("#btnGoalSubmit").click();
  await expect(page.locator(".goal-card")).toHaveCount(1);
  await expect(page.locator(".goal-card")).toContainText("每天飯後散步十五分鐘並且記得喝水");
  await expect(page.locator(".goal-card")).toContainText("0／21");
  await expect(page.locator("#goalFormHeading")).toHaveText("修改目前目標");

  await page.locator("[data-goal-preset='pill-week']").click();
  await expect(page.locator("#appNotice")).toContainText("已經有一個目標");
  await expect(page.locator(".goal-card")).toHaveCount(1);
  await expect(page.locator(".goal-card")).toContainText("每天飯後散步十五分鐘並且記得喝水");

  await page.locator("#goalTitle").fill("改成按時量血壓");
  await page.locator("#goalTarget").fill("14");
  await page.locator("#btnGoalSubmit").click();
  await expect(page.locator("#appNotice")).toContainText("已更新目標");
  await expect(page.locator(".goal-card")).toHaveCount(1);
  await expect(page.locator(".goal-card")).toContainText("改成按時量血壓");
  await expect(page.locator(".goal-card")).toContainText("0／14");
});

test("自訂天數目標從建立當日起算，超出範圍不會建立", async ({ page }) => {
  await registerFamily(page, "自訂天數家");
  await page.locator('#appNav .nav-tab-item[data-tab="tab-goals"]').click();
  await page.locator("#goalTitle").fill("這十四天每天做伸展操並且記得量血壓");
  await page.locator("#goalPeriodSwitch [data-goal-period='custom']").click();
  await expect(page.locator("#goalCustomDaysRow")).toBeVisible();
  await page.locator("#goalCustomDays").fill("14");
  await page.locator("#goalTarget").fill("10");
  await page.locator("#btnGoalSubmit").click();
  await expect(page.locator(".goal-card")).toContainText("自訂 14 天");
  await expect(page.locator(".goal-card")).toContainText("這十四天每天做伸展操並且記得量血壓");
  await expect(page.locator(".goal-card")).toContainText("0／10");
  await expect(page.locator(".goal-card .goal-paper")).toContainText("這十四天每天做伸展操並且記得量血壓");

  const snap = await page.evaluate(() => window.ecare.snapshot());
  expect(snap.visibleGoals).toHaveLength(1);
  expect(snap.visibleGoals[0].period).toBe("custom");
  expect(snap.visibleGoals[0].customDays).toBe(14);
  expect(snap.visibleGoals[0].target).toBe(10);
});

test("目標內容超過上限或次數超出範圍時不會建立", async ({ page }) => {
  await registerFamily(page, "範圍家");
  await page.locator('#appNav .nav-tab-item[data-tab="tab-goals"]').click();
  const sixty = "每天飯後在客廳走十五分鐘並且記得喝水也要按時量血壓還要做伸展操最後把窗戶關好再休息一下下下";
  await page.locator("#goalTitle").fill(sixty);
  await expect(page.locator("#goalTitle")).toHaveJSProperty("maxLength", 60);
  expect((await page.locator("#goalTitle").inputValue()).length).toBeLessThanOrEqual(60);
  await page.locator("#goalTarget").fill("100");
  await page.locator("#btnGoalSubmit").click();
  await expect(page.locator("#appNotice")).toContainText("完成次數請填 1～99");
  await expect(page.locator(".goal-card")).toHaveCount(0);

  await page.locator("#goalTarget").fill("7");
  await page.locator("#goalPeriodSwitch [data-goal-period='custom']").click();
  await page.locator("#goalCustomDays").fill("91");
  await page.locator("#btnGoalSubmit").click();
  await expect(page.locator("#appNotice")).toContainText("自訂天數請填 1～90");
  await expect(page.locator(".goal-card")).toHaveCount(0);
});

test("舊資料若有多個目標，只顯示最新一個且不刪除其餘資料", async ({ page }) => {
  await registerFamily(page, "舊目標家");
  await page.evaluate(() => {
    const snap = window.ecare.snapshot();
    const key = `ecare_${snap.accountId}_goals_v1`;
    const deviceId = snap.activeDeviceId;
    localStorage.setItem(key, JSON.stringify([
      {
        id: "goal-old",
        deviceId,
        title: "舊的喝水目標",
        period: "week",
        target: 7,
        iconId: "water",
        logs: [],
        createdAt: "2026-12-01T00:00:00.000Z"
      },
      {
        id: "goal-new",
        deviceId,
        title: "最新的散步目標",
        period: "month",
        target: 12,
        iconId: "walk",
        logs: [],
        createdAt: "2026-12-20T00:00:00.000Z"
      }
    ]));
  });
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.locator("#btnSkipSplash").click({ timeout: 1000 }).catch(() => {});
  await page.locator('#appNav .nav-tab-item[data-tab="tab-goals"]').click();
  await expect(page.locator(".goal-card")).toHaveCount(1);
  await expect(page.locator(".goal-card")).toContainText("最新的散步目標");
  await expect(page.locator(".goal-card")).not.toContainText("舊的喝水目標");
  const snap = await page.evaluate(() => window.ecare.snapshot());
  expect(snap.goals).toHaveLength(2);
  expect(snap.visibleGoals).toHaveLength(1);
  expect(snap.visibleGoals[0].id).toBe("goal-new");
});
