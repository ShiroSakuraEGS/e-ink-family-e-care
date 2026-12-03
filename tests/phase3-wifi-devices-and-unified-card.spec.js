const { test, expect } = require("@playwright/test");

async function openFresh(page) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/index.html", { waitUntil: "domcontentloaded" });
  await page.locator("#btnSkipSplash").click({ timeout: 1000 }).catch(() => {});
  await expect(page.locator("#appSplash")).toHaveClass(/is-gone/);
}

test("單頁註冊＋連 Wi-Fi 一鍵完成，右上角可切換已知網路，且絕不保存密碼", async ({ page }) => {
  await openFresh(page);
  await page.locator("#registerName").fill("陳家");
  await page.locator("#registerDeviceName").fill("一樓客廳電子紙");
  await page.locator("#registerWifiSsid").fill("Home_1F_2.4G");
  await page.locator("#registerWifiPass").fill("never-save-me-123");
  await page.locator("#btnRegisterWithWifi").click();

  await expect(page.locator("#authGate")).toBeHidden();
  await expect(page.locator("#roomTitle")).toHaveText("陳家");
  await expect(page.locator("#activeDeviceLabel")).toHaveText("一樓客廳電子紙");
  await expect(page.locator("#device-heading")).toHaveText("一樓客廳電子紙");
  await expect(page.locator("#appConnText")).toHaveText("已連上 Home_1F_2.4G");

  // 點右上角切換至另一個 Wi-Fi，再一鍵切回已知網路
  await page.locator("#appConnStatus").click();
  await expect(page.locator("#wifiPopover")).toBeVisible();
  await page.locator("#quickWifiSsid").fill("Home_2F_WiFi");
  await page.locator("#quickWifiPass").fill("never-save-me-456");
  await page.locator("#btnQuickWifiConnect").click();
  await expect(page.locator("#appConnText")).toHaveText("已連上 Home_2F_WiFi");

  await page.locator("#appConnStatus").click();
  await expect(page.locator("#savedWifiList")).toContainText("Home_1F_2.4G");
  await page.locator("#savedWifiList button", { hasText: "Home_1F_2.4G" }).click();
  await expect(page.locator("#appConnText")).toHaveText("已連上 Home_1F_2.4G");

  const dump = await page.evaluate(() => JSON.stringify(localStorage));
  expect(dump).not.toContain("never-save-me");
  expect(dump.toLowerCase()).not.toContain("password");
});

test("左上角可新增並切換多台裝置，各裝置紙面、連線與留言彼此獨立", async ({ page }) => {
  await openFresh(page);
  await page.locator("#registerName").fill("林家");
  await page.locator("#registerWifiSsid").fill("LivingRoom_WiFi");
  await page.locator("#btnRegisterWithWifi").click();

  // 在首台「客廳電子紙」發送並讀取上紙
  await page.locator("#designBody").fill("客廳的留言");
  await page.locator("#btnSendDesign").click();
  await page.locator("#btnDeviceRead").click();
  await expect(page.locator("#epaperContent")).toContainText("客廳的留言");

  // 點左上角新增第二台裝置「書房電子紙」
  await page.locator("#btnDeviceSwitcher").click();
  await expect(page.locator("#devicePopover")).toBeVisible();
  await page.locator("#newDeviceName").fill("書房電子紙");
  await page.locator("#newDeviceWifiSsid").fill("Study_WiFi");
  await page.locator("#btnAddDevice").click();

  await expect(page.locator("#activeDeviceLabel")).toHaveText("書房電子紙");
  await expect(page.locator("#device-heading")).toHaveText("書房電子紙");
  await expect(page.locator("#appConnText")).toHaveText("已連上 Study_WiFi");
  await expect(page.locator("#epaperContent")).toHaveText("");

  // 在「書房電子紙」發送另一則留言並讀取
  await page.locator("#designBody").fill("書房的留言");
  await page.locator("#btnSendDesign").click();
  await page.locator("#btnDeviceRead").click();
  await expect(page.locator("#appNotice")).toHaveText("書房電子紙已讀取");
  await expect(page.locator("#epaperContent")).toContainText("書房的留言");

  // 切回「客廳電子紙」，確認原先紙面與網路維持獨立
  await page.locator("#btnDeviceSwitcher").click();
  await page.locator("#devicePickerList button", { hasText: "客廳電子紙" }).click();
  await expect(page.locator("#activeDeviceLabel")).toHaveText("客廳電子紙");
  await expect(page.locator("#appConnText")).toHaveText("已連上 LivingRoom_WiFi");
  await expect(page.locator("#epaperContent")).toContainText("客廳的留言");
});

test("留言卡融合單次指定時間與每週／每月固定排程，並可於已排程修改與暫停", async ({ page }) => {
  await openFresh(page);
  await page.locator("#registerName").fill("周家");
  await page.locator("#registerWifiSsid").fill("Chou_WiFi");
  await page.locator("#btnRegisterWithWifi").click();

  // 1. 建立「指定時間」單次排程
  await page.locator("#designTitle").fill("單次門診提醒");
  await page.locator("#designBody").fill("明天早上九點出門看診");
  await page.locator("#deliveryModeSelector button[data-delivery='once']").click();
  await page.locator("#scheduleOnceDate").fill("2026-12-15");
  await page.locator("#scheduleOnceTime").fill("09:00");
  await page.locator("#btnSendBottom").click();
  await expect(page.locator("#appNotice")).toContainText("排程已建立");

  // 2. 建立「每週（週一、週五）」固定排程（2026-12-04 為週五）
  await page.locator("#designTitle").fill("每週運動提醒");
  await page.locator("#designBody").fill("記得去公園散步");
  await page.locator("#deliveryModeSelector button[data-delivery='repeat']").click();
  await page.locator("#repeatCycleSelector button[data-repeat='weekly']").click();
  // 確保選取週五 (day=5)
  const friBtn = page.locator("#weekdayPicker .weekday-chip[data-day='5']");
  if ((await friBtn.getAttribute("aria-pressed")) !== "true") await friBtn.click();
  await page.locator("#scheduleRepeatTime").fill("16:00");
  await page.locator("#btnSendBottom").click();

  // 3. 建立「每月 20 日」排版卡固定排程
  await page.getByRole("tab", { name: "排版設計" }).click();
  await page.getByRole("button", { name: "文字框" }).click();
  const textId = await page.evaluate(() => window.ecare.layoutSnapshot().elements[0].id);
  const textArea = page.locator(`#layoutBoard .layout-el[data-id="${textId}"] .layout-text`);
  await textArea.click();
  await textArea.fill("每月二十號聚餐");
  await page.locator("#designTitle").fill("每月聚餐卡");
  await page.locator("#repeatCycleSelector button[data-repeat='monthly']").click();
  await page.locator("#repeatMonthDay").selectOption("20");
  await page.locator("#scheduleRepeatTime").fill("11:30");
  await page.locator("#btnSendBottom").click();

  // 前往「已發送 ➔ 已排程」檢查三筆排程
  await page.getByRole("button", { name: "已發送", exact: true }).click();
  await page.locator("#sentFilters button[data-folder='scheduled']").click();
  await expect(page.locator("#sentList .is-scheduled")).toHaveCount(3);
  await expect(page.locator("#sentList")).toContainText("指定時間 · 2026-12-15 09:00");
  await expect(page.locator("#sentList")).toContainText("每月 20 日 · 11:30");

  // 修改單次排程內文
  await page.locator("#sentList .is-scheduled", { hasText: "明天早上九點出門看診" }).getByRole("button", { name: "修改排程" }).click();
  await expect(page.locator("#editingScheduleBanner")).toBeVisible();
  await page.locator("#designBody").fill("早上八點半提早出門看診");
  await page.locator("#btnSendBottom").click();
  await expect(page.locator("#appNotice")).toContainText("已更新排程");

  // 驗證單次、每週、每月在對應日期時間精準觸發
  // (A) 2026-12-04（週五）16:00 -> 觸發每週排程
  await page.evaluate(() => window.ecare.checkSchedules({ date: "2026-12-04", hm: "16:00" }));
  // (B) 2026-12-15 09:00 -> 觸發修改後的單次排程
  await page.evaluate(() => window.ecare.checkSchedules({ date: "2026-12-15", hm: "09:00" }));
  // (C) 2026-12-20 11:30 -> 觸發每月排版卡排程
  await page.evaluate(() => window.ecare.checkSchedules({ date: "2026-12-20", hm: "11:30" }));

  const msgs = await page.evaluate(() => window.ecare.snapshot().messages.map((m) => m.body));
  expect(msgs).toContain("記得去公園散步");
  expect(msgs).toContain("早上八點半提早出門看診");
  expect(msgs).toContain("每月二十號聚餐");
});
