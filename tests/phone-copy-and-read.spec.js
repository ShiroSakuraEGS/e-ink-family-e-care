const { test, expect } = require("@playwright/test");
const fs = require("fs");

test("頁面不再出現禁用詞，註冊連上 Wi-Fi 後送出留言卡並讀取成功", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/index.html");
  await page.locator("#btnSkipSplash").click({ timeout: 1000 }).catch(() => {});
  await expect(page.locator("#appSplash")).toHaveClass(/is-gone/);

  await expect(page.locator("#app-heading")).toHaveText("手機這一側");
  await expect(page.locator("nav.app-bottom-bar")).toHaveAttribute("aria-label", "E-CARE 手機功能");

  const visible = await page.locator("body").innerText();
  expect(visible).not.toContain("家屬");
  const aria = await page.locator("[aria-label]").evaluateAll((els) => els.map((el) => el.getAttribute("aria-label") || "").join("\n"));
  expect(aria).not.toMatch(/家屬|Family/);
  await expect(page).toHaveTitle(/E-CARE/);
  expect(await page.title()).not.toMatch(/家屬|Family/);

  // 第一次進入直接註冊並連上 Wi-Fi
  await page.locator("#registerName").fill("文案檢查");
  await page.locator("#registerWifiSsid").fill("客廳網路");
  await page.locator("#registerWifiPass").fill("secret-pass");
  await page.locator("#btnRegisterWithWifi").click();
  await expect(page.locator("#authGate")).toBeHidden();
  await expect(page.locator("#appConnText")).toHaveText("已連上 客廳網路");

  // 於留言卡送出一句話
  await page.getByRole("button", { name: "留言卡" }).click();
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
