const { test, expect } = require("@playwright/test");
const fs = require("fs");

test("頁面不再出現家屬，讀取成功後提示改為客廳已讀取", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/index.html");
  const skip = page.getByRole("button", { name: "略過" });
  if (await skip.isVisible()) await skip.click();
  await expect(page.locator("#appSplash")).toHaveClass(/is-gone/);

  await expect(page.locator("#app-heading")).toHaveText("手機這一側");
  await expect(page.locator("nav.app-bottom-bar")).toHaveAttribute("aria-label", "E-CARE 手機功能");

  const visible = await page.locator("body").innerText();
  expect(visible).not.toContain("家屬");
  const aria = await page.locator("[aria-label]").evaluateAll((els) => els.map((el) => el.getAttribute("aria-label") || "").join("\n"));
  expect(aria).not.toMatch(/家屬|Family/);
  await expect(page).toHaveTitle(/E-CARE/);
  expect(await page.title()).not.toMatch(/家屬|Family/);

  await page.locator("#registerName").fill("文案檢查");
  await page.getByRole("button", { name: "建立這個家庭" }).click();
  await expect(page.locator("#authGate")).toBeHidden();

  await page.getByRole("button", { name: "設定" }).click();
  await page.locator("#cfgWifiSsid").fill("客廳網路");
  await page.getByRole("button", { name: "模擬貼近寫入" }).click();
  await expect(page.locator("#appNotice")).toContainText("已寫入");

  await page.getByRole("button", { name: "關懷卡" }).click();
  await page.locator("#designBody").fill("今天記得喝水");
  await page.locator("#btnSendDesign").click();
  await expect(page.locator("#appNotice")).toHaveText("已記在這台裝置。紙面要等按讀取才會更新。");

  await page.locator("#btnDeviceRead").click();
  await expect(page.locator("#appNotice")).toHaveText("客廳已讀取");
  await expect(page.locator("#appNotice")).toBeVisible();
  await expect(page.locator("#diTitle")).toHaveText("客廳已讀取");
  await expect(page.locator("#epaperContent")).toContainText("今天記得喝水");
  await expect(page.locator("#ledLabel")).toHaveText("待命");

  const artifactDir = "/opt/cursor/artifacts";
  if (fs.existsSync(artifactDir)) {
    await page.locator(".phone-frame").screenshot({ path: `${artifactDir}/phone-after-read.png` });
    await page.screenshot({ path: `${artifactDir}/workspace-after-read.png` });
  }
});
