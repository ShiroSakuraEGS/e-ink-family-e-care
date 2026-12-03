const { test, expect } = require("@playwright/test");
const fs = require("fs");

const INK = ["#111827", "#C62828", "#E6C200", "#FBF9F5"];
const BANNED = ["王小明", "王大明", "小明", "媽媽", "爸爸", "爺爺", "奶奶", "示範故事", "記得吃藥", "早安"];

async function skipSplash(page) {
  await page.locator("#btnSkipSplash").click({ timeout: 1000 }).catch(() => {});
  await expect(page.locator("#appSplash")).toHaveClass(/is-gone/);
}

async function openHome(page) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/index.html", { waitUntil: "domcontentloaded" });
  await skipSplash(page);
}

async function register(page, name) {
  await page.locator("#btnShowRegister").click();
  await page.locator("#registerName").fill(name);
  await page.locator("#btnRegisterSkipWifi").click();
  await expect(page.locator("#authGate")).toBeHidden();
  await expect(page.locator("#roomTitle")).toHaveText(name);
}

async function logout(page) {
  await page.getByRole("button", { name: "設定", exact: true }).click();
  await page.getByRole("button", { name: "登出" }).click();
  await expect(page.locator("#authGate")).toBeVisible();
}

async function connectWifi(page) {
  await page.locator("#appConnStatus").click();
  await page.locator("#quickWifiSsid").fill("客廳網路");
  await page.locator("#quickWifiPass").fill("do-not-store-this");
  await page.locator("#btnQuickWifiConnect").click();
  await expect(page.locator("#appNotice")).toContainText("已寫入");
}

async function showLayout(page) {
  await page.getByRole("button", { name: "留言卡" }).click();
  await page.getByRole("tab", { name: "排版設計" }).click();
  await expect(page.locator("#layoutStudio")).toBeVisible();
  await expect(page.locator("#layoutTimebar")).toHaveText("發送後顯示時間");
}

async function layoutState(page) {
  return page.evaluate(() => window.ecare.layoutSnapshot());
}

async function editText(page, id, value) {
  const field = page.locator(`#layoutBoard .layout-el[data-id="${id}"] .layout-text`);
  await field.scrollIntoViewIfNeeded();
  await field.click();
  const ready = await field.evaluate((el) => document.activeElement === el && !el.readOnly);
  if (!ready) await field.click();
  await expect(field).toBeEditable();
  await field.fill(value);
  await expect.poll(async () => {
    const state = await layoutState(page);
    return state.elements.find((item) => item.id === id)?.text;
  }).toBe(value);
}

async function dragBox(page, locator, dx, dy) {
  await locator.scrollIntoViewIfNeeded();
  const point = await locator.evaluate((el) => {
    const rect = el.getBoundingClientRect();
    const spots = [
      [rect.left + rect.width / 2, rect.top + rect.height / 2],
      [rect.left + 14, rect.top + 14],
      [rect.right - 18, rect.top + 14]
    ];
    for (const [x, y] of spots) {
      const hit = document.elementFromPoint(x, y);
      if (hit && (hit === el || el.contains(hit))) return { x, y };
    }
    return null;
  });
  expect(point).toBeTruthy();
  await page.mouse.move(point.x, point.y);
  await page.mouse.down();
  await page.mouse.move(point.x + dx, point.y + dy, { steps: 12 });
  await page.mouse.up();
}

test("文字留言是預設，模式可切換，立即發送仍可送出上紙", async ({ page }) => {
  await openHome(page);
  await register(page, "快速家");
  await expect(page.getByRole("tab", { name: "文字留言" })).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#quickStudio")).toBeVisible();
  await expect(page.locator("#layoutStudio")).toBeHidden();
  await expect(page.locator("#designBody")).toBeVisible();

  await showLayout(page);
  await expect(page.locator("#designBody")).toBeHidden();
  await page.getByRole("tab", { name: "文字留言" }).click();
  await expect(page.locator("#designBody")).toBeVisible();
  await page.locator("#designBody").fill("快速的一句");
  await page.getByRole("tab", { name: "排版設計" }).click();
  await page.getByRole("tab", { name: "文字留言" }).click();
  await expect(page.locator("#designBody")).toHaveValue("快速的一句");

  await connectWifi(page);
  await page.getByRole("button", { name: "留言卡" }).click();
  await page.locator("#btnSendDesign").click();
  await expect(page.locator("#appNotice")).toHaveText("已記在這台裝置。紙面要等按讀取才會更新。");
  await expect(page.locator("#epaperContent")).not.toContainText("快速的一句");
  await page.locator("#btnDeviceRead").click();
  await expect(page.locator("#appNotice")).toHaveText("客廳已讀取");
  await expect(page.locator("#epaperContent .epd-body")).toContainText("快速的一句");
  await expect(page.locator("#epaperContent .epd-time")).toBeVisible();
  await expect(page.locator("#epaperContent .epd-layout")).toHaveCount(0);
  const stored = await page.evaluate(() => window.ecare.snapshot().messages[0]);
  expect(stored.kind).toBe("quick");
  expect(stored.layout).toBeNull();
});

test("可新增文字框、四色圖示與形狀，並用滑鼠拖放與縮放", async ({ page }) => {
  await openHome(page);
  await register(page, "拖放家");
  await showLayout(page);
  await page.getByRole("button", { name: "文字框" }).click();
  let state = await layoutState(page);
  const text = state.elements.find((item) => item.type === "text");
  await editText(page, text.id, "拖過來的字");
  await page.locator("#designTitle").click();
  const textBefore = await layoutState(page);
  await dragBox(page, page.locator(`#layoutBoard .layout-el[data-id="${text.id}"]`), 70, 40);

  await page.getByRole("button", { name: "放置花朵" }).click();
  const icon = (await layoutState(page)).elements.find((item) => item.type === "icon");
  const iconBefore = await layoutState(page);
  await dragBox(page, page.locator(`#layoutBoard .layout-el[data-id="${icon.id}"]`), 50, 30);

  await page.locator("#btnAddRect").click();
  const rect = (await layoutState(page)).elements.find((item) => item.type === "rect");
  const widthBefore = rect.w;
  const resize = page.locator(`#layoutBoard .layout-el[data-id="${rect.id}"] .layout-resize`);
  await expect(resize).toBeVisible();
  await dragBox(page, resize, 36, 20);
  const widthAfter = (await layoutState(page)).elements.find((item) => item.id === rect.id).w;
  expect(widthAfter).toBeGreaterThan(widthBefore + 8);
  const rectBefore = await layoutState(page);
  await dragBox(page, page.locator(`#layoutBoard .layout-el[data-id="${rect.id}"]`), -50, 24);

  await page.getByRole("button", { name: "圓角矩形" }).click();
  await page.getByRole("button", { name: "圓／橢圓" }).click();
  await page.locator("#btnAddLine").click();
  state = await layoutState(page);
  expect(state.elements.map((item) => item.type)).toEqual(["text", "icon", "rect", "roundRect", "ellipse", "line"]);
  const movedText = state.elements.find((item) => item.id === text.id);
  const movedIcon = state.elements.find((item) => item.id === icon.id);
  const movedRect = state.elements.find((item) => item.id === rect.id);
  expect(movedText.x).toBeGreaterThan(textBefore.elements.find((item) => item.id === text.id).x + 15);
  expect(movedText.y).toBeGreaterThan(textBefore.elements.find((item) => item.id === text.id).y + 8);
  expect(movedIcon.x).toBeGreaterThan(iconBefore.elements.find((item) => item.id === icon.id).x + 10);
  expect(movedRect.x).toBeLessThan(rectBefore.elements.find((item) => item.id === rect.id).x - 8);
  expect(movedText.text).toBe("拖過來的字");

  const order = (await layoutState(page)).elements.map((item) => item.id);
  await page.locator(`#layoutBoard .layout-el[data-id="${order[0]}"]`).click();
  await page.getByRole("button", { name: "上移一層" }).click();
  const raised = (await layoutState(page)).elements.map((item) => item.id);
  expect(raised[1]).toBe(order[0]);
  await page.getByRole("button", { name: "下移一層" }).click();
  const lowered = (await layoutState(page)).elements.map((item) => item.id);
  expect(lowered[0]).toBe(order[0]);
});

test("觸控可以拖放文字框", async ({ page }) => {
  await openHome(page);
  await register(page, "觸控家");
  await showLayout(page);
  await page.getByRole("button", { name: "文字框" }).click();
  const before = await layoutState(page);
  const id = before.elements[0].id;
  const node = page.locator(`#layoutBoard .layout-el[data-id="${id}"]`);
  await node.scrollIntoViewIfNeeded();
  const box = await node.boundingBox();
  const startX = box.x + box.width / 2;
  const startY = box.y + box.height / 2;
  const client = await page.context().newCDPSession(page);
  await client.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 1 });
  await client.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: startX, y: startY, id: 1 }]
  });
  for (const step of [0.35, 0.7, 1]) {
    await client.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: startX + 80 * step, y: startY + 36 * step, id: 1 }]
    });
  }
  await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  const after = await layoutState(page);
  expect(after.elements[0].x).toBeGreaterThan(before.elements[0].x + 15);
  expect(after.elements[0].y).toBeGreaterThan(before.elements[0].y + 8);
});

test("字型沿用既有清單，字級、對齊與用色只有黑紅白黃", async ({ page }) => {
  await openHome(page);
  await register(page, "用色家");
  await showLayout(page);
  const quickFonts = await page.locator("#fontFamily option").allTextContents();
  const layoutFonts = await page.locator("#layoutFont option").allTextContents();
  expect(layoutFonts).toEqual(quickFonts);
  expect(layoutFonts.join(" ")).toContain("清松手寫體");
  expect(layoutFonts.join(" ")).toContain("辰宇落雁體");

  const colors = await page.locator("#layoutStudio [data-color]").evaluateAll((els) => els.map((el) => el.dataset.color.toUpperCase()));
  expect(colors.length).toBeGreaterThan(0);
  colors.forEach((color) => expect(INK).toContain(color));

  await page.getByRole("button", { name: "文字框" }).click();
  const id = (await layoutState(page)).elements[0].id;
  await page.locator(`#layoutBoard .layout-el[data-id="${id}"]`).click();
  await page.locator("#layoutTextColor").getByRole("button", { name: "緋紅" }).click();
  await page.locator("#layoutAlign").getByRole("button", { name: "置中", exact: true }).click();
  await page.locator("#layoutSize").getByRole("button", { name: "64", exact: true }).click();
  await page.locator("#layoutFont").selectOption("noto-serif");
  const text = (await layoutState(page)).elements[0];
  expect(text.color).toBe("#C62828");
  expect(text.align).toBe("center");
  expect(text.fontSize).toBe(64);
  expect(text.fontId).toBe("noto-serif");
});

test("復原與重做至少 20 步，撤銷掉的文字不會出現在紙面", async ({ page }) => {
  test.setTimeout(60000);
  await openHome(page);
  await register(page, "復原家");
  await showLayout(page);
  await expect(page.locator("#btnLayoutUndo")).toBeDisabled();
  await page.getByRole("button", { name: "文字框" }).click();
  const id = (await layoutState(page)).elements[0].id;
  await editText(page, id, "會留下");
  await page.locator("#designTitle").click();
  await page.getByRole("button", { name: "放置花朵" }).click();
  expect((await layoutState(page)).elements.some((item) => item.type === "icon")).toBe(true);
  await page.getByRole("button", { name: "復原" }).click();
  let state = await layoutState(page);
  expect(state.elements.some((item) => item.type === "icon")).toBe(false);
  expect(state.elements.find((item) => item.type === "text").text).toBe("會留下");
  await page.getByRole("button", { name: "重做" }).click();
  expect((await layoutState(page)).elements.some((item) => item.iconId === "flower")).toBe(true);
  await page.getByRole("button", { name: "復原" }).click();

  await page.locator("#btnSendLayout").click();
  await connectWifi(page);
  await page.locator("#btnDeviceRead").click();
  await expect(page.locator("#epaperContent")).toContainText("會留下");
  await expect(page.locator("#epaperContent img")).toHaveCount(0);

  await showLayout(page);
  for (let i = 0; i < 21; i += 1) {
    await page.getByRole("button", { name: "文字框" }).click();
  }
  expect((await layoutState(page)).undoSteps).toBeGreaterThanOrEqual(20);
  const full = (await layoutState(page)).elements.length;
  for (let i = 0; i < 20; i += 1) {
    await page.getByRole("button", { name: "復原" }).click();
  }
  expect((await layoutState(page)).elements.length).toBe(full - 20);
  await page.getByRole("button", { name: "重做" }).click();
  expect((await layoutState(page)).elements.length).toBe(full - 19);
});

test("五個空白模板沒有預填人名、句子或圖示", async ({ page }) => {
  await openHome(page);
  await register(page, "模板家");
  await showLayout(page);
  const names = ["置中大字", "左文右圖", "提醒卡", "邊框問候卡", "上下兩段"];
  for (const name of names) {
    await page.getByRole("button", { name, exact: true }).click();
    await expect(page.locator("#appNotice")).toHaveText("已套用空白模板。可以用復原回到套用之前。");
    const state = await layoutState(page);
    expect(state.elements.length).toBeGreaterThan(0);
    expect(state.elements.some((item) => item.type === "icon")).toBe(false);
    const texts = state.elements.filter((item) => item.type === "text");
    expect(texts.length).toBeGreaterThan(0);
    texts.forEach((item) => {
      expect(item.text).toBe("");
      BANNED.forEach((word) => expect(item.text).not.toContain(word));
    });
    const visible = await page.locator("#layoutBoard").innerText();
    BANNED.forEach((word) => expect(visible).not.toContain(word));
  }
});

test("沒有文字或圖示時不能送出，只有形狀也不行", async ({ page }) => {
  await openHome(page);
  await register(page, "空稿家");
  await showLayout(page);
  await page.locator("#btnSendLayout").click();
  await expect(page.locator("#appNotice")).toHaveText("請先放上文字或四色圖示，再送到客廳。");
  expect((await page.evaluate(() => window.ecare.snapshot().messages)).length).toBe(0);

  await page.locator("#btnAddRect").click();
  await page.locator("#btnAddLine").click();
  await page.locator("#btnSendLayout").click();
  await expect(page.locator("#appNotice")).toHaveText("請先放上文字或四色圖示，再送到客廳。");
  expect((await page.evaluate(() => window.ecare.snapshot().messages)).length).toBe(0);
  await page.getByRole("button", { name: "已發送", exact: true }).click();
  await expect(page.locator("#sentList")).not.toContainText("排版卡");
});

test("時間列佔位不可編輯，排版內容不能蓋住它", async ({ page }) => {
  await openHome(page);
  await register(page, "時間家");
  await showLayout(page);
  const timebar = page.locator("#layoutTimebar");
  await expect(timebar).toHaveText("發送後顯示時間");
  await expect(timebar).not.toHaveAttribute("contenteditable", "true");
  await page.getByRole("button", { name: "文字框" }).click();
  const id = (await layoutState(page)).elements[0].id;
  const node = page.locator(`#layoutBoard .layout-el[data-id="${id}"]`);
  await dragBox(page, node, 0, -280);
  const timeBox = await timebar.boundingBox();
  const elBox = await node.boundingBox();
  expect(elBox.y).toBeGreaterThanOrEqual(timeBox.y + timeBox.height - 1);

  await editText(page, id, "不要壓到時間");
  await page.getByRole("button", { name: "放置關心" }).click();
  await connectWifi(page);
  await showLayout(page);
  await page.locator("#btnSendLayout").click();
  await page.locator("#btnDeviceRead").click();
  await expect(page.locator("#epaperContent .epd-time")).toBeVisible();
  await expect(page.locator("#epaperContent .epd-time")).not.toHaveText("發送後顯示時間");
  const paperTime = await page.locator("#epaperContent .epd-time").boundingBox();
  const paperBits = await page.locator("#epaperContent .epd-layout .layout-el").all();
  expect(paperBits.length).toBeGreaterThan(0);
  for (const bit of paperBits) {
    const box = await bit.boundingBox();
    expect(box.y).toBeGreaterThanOrEqual(paperTime.y + paperTime.height - 1);
  }
});

test("排版卡送出後走三步流程，讀取才上紙，並只用四色畫出", async ({ page }) => {
  await openHome(page);
  await register(page, "流程家");
  await connectWifi(page);
  await showLayout(page);
  await page.locator("#designTitle").fill("只留在手機");
  await page.getByRole("button", { name: "文字框" }).click();
  const textId = (await layoutState(page)).elements[0].id;
  await editText(page, textId, "紙上的排版");
  await page.locator(`#layoutBoard .layout-el[data-id="${textId}"]`).click();
  await page.locator("#layoutTextColor").getByRole("button", { name: "緋紅" }).click();
  await page.getByRole("button", { name: "放置花朵" }).click();
  await page.locator("#btnAddRect").click();
  await page.locator("#btnSendLayout").click();
  await expect(page.locator("#appNotice")).toHaveText("已記在這台裝置。紙面要等按讀取才會更新。");
  await expect(page.locator("#epaperContent")).not.toContainText("紙上的排版");

  await page.getByRole("button", { name: "已發送", exact: true }).click();
  const card = page.locator("#sentList .sent-card", { hasText: "紙上的排版" });
  await expect(card.locator(".layout-tag")).toHaveText("排版卡");
  await expect(card.locator(".flow .is-current")).toHaveAttribute("data-step", "sent");
  await expect(card).toContainText("只留在手機");
  await expect(page.locator("#statSent")).toHaveText("1");

  await page.locator("#btnDeviceRead").click();
  await expect(page.locator("#appNotice")).toHaveText("客廳已讀取");
  await expect(page.locator("#epaperContent .layout-text")).toHaveText("紙上的排版");
  await expect(page.locator("#epaperContent img[alt='花朵']")).toBeVisible();
  await expect(card.locator(".flow .is-current")).toHaveAttribute("data-step", "displayed");

  await page.locator("#btnDeviceRead").click();
  await expect(page.locator("#appNotice")).toHaveText("客廳已確定收到");
  await expect(card.locator(".flow .is-current")).toHaveAttribute("data-step", "confirmed");
});

test("已發送的排版卡可以載回編輯器再改再發", async ({ page }) => {
  await openHome(page);
  await register(page, "重載家");
  await connectWifi(page);
  await showLayout(page);
  await page.getByRole("button", { name: "文字框" }).click();
  const firstId = (await layoutState(page)).elements[0].id;
  await editText(page, firstId, "第一版句子");
  await page.locator("#btnSendLayout").click();
  await page.locator("#btnDeviceRead").click();
  await expect(page.locator("#epaperContent")).toContainText("第一版句子");

  await page.getByRole("button", { name: "已發送", exact: true }).click();
  await page.locator("#sentList .sent-card", { hasText: "第一版句子" }).getByRole("button", { name: "載入排版" }).click();
  await expect(page.locator("#layoutStudio")).toBeVisible();
  await expect(page.locator("#appNotice")).toHaveText("已把這張排版卡載回編輯區。可以改完再送出。");
  const loadedId = (await layoutState(page)).elements.find((item) => item.type === "text").id;
  await editText(page, loadedId, "第二版句子");
  await page.locator("#btnSendLayout").click();
  await page.locator("#btnDeviceRead").click();
  await expect(page.locator("#epaperContent")).toContainText("第二版句子");
});

test("頁面、說明與程式沒有禁用品牌字樣", async ({ page }) => {
  const files = [
    "index.html",
    "app.js",
    "style.css",
    "README.md",
    "family-e-care/index.html",
    "family-e-care/app.js",
    "family-e-care/style.css",
    "family-e-care/README.md"
  ];
  files.forEach((name) => {
    const source = fs.readFileSync(name, "utf8");
    expect(source).not.toMatch(/canva(?!s)/i);
  });
  await openHome(page);
  const visible = await page.locator("body").innerText();
  expect(visible).not.toMatch(/canva(?!s)/i);
  expect(visible).not.toContain("家屬");
  expect(visible).not.toMatch(/Family/);
  await expect(page).toHaveTitle(/E-CARE/);
});
