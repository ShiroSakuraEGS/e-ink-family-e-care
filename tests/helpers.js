const { expect } = require("@playwright/test");

// 小畫家留言卡：切到留言卡分頁，用文字工具在畫布上點一下並打字
async function writeOnCanvas(page, text) {
  await page.getByRole("button", { name: "留言卡", exact: true }).click();
  await page.locator('[data-paint-tool="text"]').click();
  // 捲回頂端，避免畫布被上方固定的工具列蓋住
  await page.locator(".phone-scroll-body").evaluate((el) => { el.scrollTop = 0; });
  const board = page.locator("#layoutBoard");
  const box = await board.boundingBox();
  await page.mouse.click(box.x + box.width * 0.25, box.y + box.height * 0.45);
  const field = page.locator("#layoutBoard .layout-text:focus");
  await expect(field).toHaveCount(1);
  await field.fill(text);
}

// 用文字工具點進畫布上第一個文字框並改寫內容
async function editFirstText(page, text) {
  await page.locator('[data-paint-tool="text"]').click();
  const node = page.locator('#layoutBoard .layout-el[data-type="text"]').first();
  await node.scrollIntoViewIfNeeded();
  await node.click();
  const field = page.locator("#layoutBoard .layout-text:focus");
  await expect(field).toHaveCount(1);
  await field.fill(text);
}

// 展開畫布下方的發送時間設定並選擇模式
async function chooseDelivery(page, mode) {
  const drawer = page.locator("#drawerSchedule");
  if (await drawer.isHidden()) await page.locator("#btnToggleSchedule").click();
  await page.locator(`#deliveryModeSelector button[data-delivery='${mode}']`).click();
}

async function longPressRead(page, holdMs = 900) {
  const button = page.locator("#btnDeviceRead");
  await button.scrollIntoViewIfNeeded();
  const box = await button.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(holdMs);
  await page.mouse.up();
}

module.exports = { writeOnCanvas, editFirstText, chooseDelivery, longPressRead };
