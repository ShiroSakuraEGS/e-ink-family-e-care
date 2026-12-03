const { test, expect } = require("@playwright/test");

async function openAndRegister(page, name = "小畫家家") {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/index.html", { waitUntil: "domcontentloaded" });
  await page.locator("#btnSkipSplash").click({ timeout: 1000 }).catch(() => {});
  await expect(page.locator("#appSplash")).toHaveClass(/is-gone/);
  await page.locator("#registerName").fill(name);
  await page.locator("#registerWifiSsid").fill("客廳網路");
  await page.locator("#btnRegisterWithWifi").click();
  await expect(page.locator("#authGate")).toBeHidden();
}

async function boardBox(page) {
  const board = page.locator("#layoutBoard");
  await board.scrollIntoViewIfNeeded();
  return board.boundingBox();
}

test("小畫家：文字工具點畫布直接打字，套用色塊與字級，連同署名送上紙", async ({ page }) => {
  await openAndRegister(page);
  // 舊的繁雜表單元素都不在了
  await expect(page.locator("#designBody")).toHaveCount(0);
  await expect(page.locator("#designTitle")).toHaveCount(0);

  await page.locator('[data-paint-tool="text"]').click();
  const box = await boardBox(page);
  await page.mouse.click(box.x + box.width * 0.3, box.y + box.height * 0.4);
  const field = page.locator("#layoutBoard .layout-text").first();
  await expect(field).toBeFocused();
  await field.fill("記得喝水");

  // 選取中套用紅色與更大字級
  await page.locator('#paintPalette [data-color="#C62828"]').click();
  await page.locator("#paintSizeInput").fill("80");
  await page.locator("#paintSizeInput").press("Enter");
  const el = await page.evaluate(() => window.ecare.layoutSnapshot().elements[0]);
  expect(el.text).toBe("記得喝水");
  expect(el.color).toBe("#C62828");
  expect(el.fontSize).toBe(80);

  await page.locator("#btnToggleAuthor").click();
  await page.locator("#designAuthor").fill("小華");
  await expect(page.locator("#layoutAuthorPreview")).toHaveText("— 小華");

  await page.locator("#btnSendBottom").click();
  await expect(page.locator("#appNotice")).toContainText("已記在這台裝置");
  await page.locator("#btnDeviceRead").click();
  await expect(page.locator("#epaperContent")).toContainText("記得喝水");
  await expect(page.locator("#epaperContent")).toContainText("— 小華");
});

test("小畫家：畫筆手繪可送出，橡皮擦可擦掉筆跡並能復原", async ({ page }) => {
  await openAndRegister(page, "畫筆家");
  await page.locator('[data-paint-tool="brush"]').click();
  await page.locator('#paintPalette [data-color="#C62828"]').click();
  const box = await boardBox(page);
  await page.mouse.move(box.x + 60, box.y + 60);
  await page.mouse.down();
  await page.mouse.move(box.x + 160, box.y + 120, { steps: 10 });
  await page.mouse.move(box.x + 240, box.y + 70, { steps: 10 });
  await page.mouse.up();
  let state = await page.evaluate(() => window.ecare.layoutSnapshot());
  expect(state.elements.length).toBe(1);
  expect(state.elements[0].type).toBe("path");
  expect(state.elements[0].stroke).toBe("#C62828");
  expect(state.elements[0].points.length).toBeGreaterThan(5);

  await page.locator('[data-paint-tool="eraser"]').click();
  await page.mouse.move(box.x + 150, box.y + 110);
  await page.mouse.down();
  await page.mouse.move(box.x + 170, box.y + 125, { steps: 4 });
  await page.mouse.up();
  state = await page.evaluate(() => window.ecare.layoutSnapshot());
  expect(state.elements.length).toBe(0);

  await page.locator("#btnLayoutUndo").click();
  state = await page.evaluate(() => window.ecare.layoutSnapshot());
  expect(state.elements.length).toBe(1);

  await page.locator("#btnSendBottom").click();
  await page.locator("#btnDeviceRead").click();
  await expect(page.locator("#epaperContent .layout-el[data-type='path'] polyline")).toHaveCount(1);
});

test("小畫家：形狀與貼圖從小浮層加入，模板可套用", async ({ page }) => {
  await openAndRegister(page, "形狀家");
  await expect(page.locator("#pop-shapes")).toBeHidden();
  await page.locator("#btnPopShapes").click();
  await expect(page.locator("#pop-shapes")).toBeVisible();
  await page.locator("#btnAddEllipse").click();
  await expect(page.locator("#pop-shapes")).toBeHidden();

  await page.locator("#btnPopStickers").click();
  await page.getByRole("button", { name: "放置花朵" }).click();
  const types = (await page.evaluate(() => window.ecare.layoutSnapshot().elements)).map((e) => e.type);
  expect(types).toEqual(["ellipse", "icon"]);

  await page.locator("#btnPopTemplates").click();
  await page.locator('#layoutTemplates [data-template="center"]').click();
  const after = await page.evaluate(() => window.ecare.layoutSnapshot().elements);
  expect(after.length).toBe(1);
  expect(after[0].type).toBe("text");
});
