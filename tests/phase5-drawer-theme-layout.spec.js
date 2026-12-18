const { test, expect } = require("@playwright/test");

async function registerFamily(page, { family, wifiSsid, wifiPass }) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/index.html", { waitUntil: "domcontentloaded" });
  await expect(page.locator("#registerForm")).toBeVisible();
  await page.locator("#registerName").fill(family);
  await page.locator("#registerWifiSsid").fill(wifiSsid);
  await page.locator("#registerWifiPass").fill(wifiPass);
  await page.locator("#btnRegisterWithWifi").click();
  await expect(page.locator("#appTabs")).toBeVisible();
}

test("全站套用 E-Care 暖紙深綠配色，留言卡預覽置頂且工具列置於下方", async ({ page }) => {
  await registerFamily(page, { family: "陳家", wifiSsid: "Home_2.4G", wifiPass: "12345678" });

  // 檢查暖紙背景色 (#F6EFE6) 與深森林綠主按鈕 (#1F4A3C)
  const bgColor = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bgColor).toBe("rgb(246, 239, 230)");

  const sendBtnBg = await page.locator("#btnSendBottom").evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(sendBtnBg).toBe("rgb(31, 74, 60)");

  // 檢查底部導覽分頁完整存在
  const navLabels = await page.locator("#appNav .nav-tab-item").allInnerTexts();
  expect(navLabels).toEqual(["留言卡", "已發送", "訊息抽屜", "目標", "設定"]);

  // 檢查預覽畫布在上方、工具列在下方
  const canvasBox = await page.locator("#paintCanvasFrame").boundingBox();
  const ribbonBox = await page.locator("#paintRibbon").boundingBox();
  expect(canvasBox).not.toBeNull();
  expect(ribbonBox).not.toBeNull();
  expect(canvasBox.y + canvasBox.height).toBeLessThanOrEqual(ribbonBox.y + 4);

  // 檢查刷新速度設定為 10 秒，且 NFC 位於機身背面可翻轉檢視
  const refreshMs = await page.evaluate(() => window.ecare.REFRESH_DURATION_MS);
  expect(refreshMs).toBe(10000);
  await page.locator("#btnFlipToBack").click();
  await expect(page.locator("#deviceBack")).toBeVisible();
  await expect(page.locator("#nfcBackZone")).toContainText("NFC 感應寫入區");
  await page.locator("#btnFlipToFront").click();
  await expect(page.locator("#deviceFront")).toBeVisible();
});

test("訊息抽屜可查看同帳號家庭成員紀錄、加入收藏夾並一鍵重發", async ({ page }) => {
  await registerFamily(page, { family: "林家", wifiSsid: "Lin_WiFi", wifiPass: "88888888" });

  // 切換至「訊息抽屜」
  await page.locator('#appNav .nav-tab-item[data-tab="tab-drawer"]').click();
  await expect(page.locator("#tab-drawer")).toHaveClass(/active/);

  // 家庭成員紀錄應顯示其他成員訊息，且可篩選
  await expect(page.locator("#drawerMembersList .drawer-card")).toHaveCount(3);
  await page.locator("#drawerMemberFilters button", { hasText: "大女兒 小雅" }).click();
  await expect(page.locator("#drawerMembersList .drawer-card")).toHaveCount(1);

  // 將大女兒小雅的訊息加入收藏夾
  await page.locator("#drawerMembersList .drawer-card").first().getByRole("button", { name: "☆ 收藏" }).click();
  await expect(page.locator("#drawerFavCount")).toHaveText("1");

  // 切換到「收藏夾」並重發到目前裝置
  await page.locator('#drawerSubtabs button[data-drawer-tab="favorites"]').click();
  await expect(page.locator("#drawerFavoritesList .drawer-card")).toHaveCount(1);
  await page.locator("#drawerFavoritesList .drawer-card").first().getByRole("button", { name: /重發到/ }).click();

  // 確認已成功重發成為裝置待讀訊息
  const snap = await page.evaluate(() => window.ecare.snapshot());
  expect(snap.messages.length).toBe(1);
  expect(snap.messages[0].body).toContain("今天記得多喝水");
});

test("手機版 RWD（390×844 與 360×780）零水平溢出且核心元素完整顯示", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await registerFamily(page, { family: "手機家", wifiSsid: "Mob_WiFi", wifiPass: "12345678" });

  for (const vp of [{ width: 390, height: 844 }, { width: 360, height: 780 }]) {
    await page.setViewportSize(vp);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);

    const canvasBox = await page.locator("#paintCanvasFrame").boundingBox();
    const ribbonBox = await page.locator("#paintRibbon").boundingBox();
    expect(canvasBox.width).toBeLessThanOrEqual(vp.width);
    expect(ribbonBox.width).toBeLessThanOrEqual(vp.width);
    expect(canvasBox.y + canvasBox.height).toBeLessThanOrEqual(ribbonBox.y + 4);
  }
});
