const { test, expect } = require("@playwright/test");
const fs = require("fs");
const { writeOnCanvas, chooseDelivery, longPressRead } = require("./helpers");

async function skipSplash(page) {
  await page.locator("#btnSkipSplash").click({ timeout: 1000 }).catch(() => {});
  await expect(page.locator("#appSplash")).toHaveClass(/is-gone/);
}

async function openLoggedOut(page) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/index.html", { waitUntil: "domcontentloaded" });
  await skipSplash(page);
  await expect(page.locator("#authGate")).toBeVisible();
}

// 註冊家庭（預設先略過 Wi-Fi，測試離線與後續右上角連線流程）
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
  await expect(page.locator("#epaperContent")).toHaveText("");
}

// 透過右上角 Wi-Fi 設定按鈕快速連線
async function connectWifi(page, ssid = "客廳網路") {
  await page.locator("#appConnStatus").click();
  await expect(page.locator("#wifiPopover")).toBeVisible();
  await page.locator("#quickWifiSsid").fill(ssid);
  await page.locator("#quickWifiPass").fill("do-not-store-this");
  await page.locator("#btnQuickWifiConnect").click();
  await expect(page.locator("#appNotice")).toContainText("已寫入");
}

async function sendBody(page, text) {
  await writeOnCanvas(page, text);
  await chooseDelivery(page, "now");
  await page.locator("#btnSendBottom").click();
  await expect(page.locator("#appNotice")).toHaveText("已記在這台裝置。紙面要等按讀取才會更新。");
}

function sentCard(page, text) {
  return page.locator("#sentList .sent-card", { hasText: text });
}

async function openSent(page) {
  await page.getByRole("button", { name: "已發送", exact: true }).click();
}

async function expectStage(page, text, step) {
  await openSent(page);
  await expect(sentCard(page, text).locator(".flow .is-current")).toHaveAttribute("data-step", step);
}

async function storageDump(page) {
  return page.evaluate(() => {
    const out = {};
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      out[key] = localStorage.getItem(key);
    }
    return out;
  });
}

test("開場約 2.2 秒後結束，只出現在手機，未登入時進入註冊＋連 Wi-Fi 頁", async ({ page }) => {
  await page.goto("/index.html", { waitUntil: "domcontentloaded" });
  const splash = page.locator("#appSplash");
  await expect(splash).toBeVisible();
  const placement = await splash.evaluate((el) => ({
    inPhone: !!el.closest(".phone-frame"),
    inDevice: !!el.closest(".device-showcase")
  }));
  expect(placement.inPhone).toBe(true);
  expect(placement.inDevice).toBe(false);
  await expect(page.locator(".device-showcase .app-splash")).toHaveCount(0);
  await expect(splash).toHaveAttribute("data-ended-at", /.+/, { timeout: 4000 });
  const timing = await splash.evaluate((el) => Number(el.dataset.endedAt) - Number(el.dataset.startedAt));
  expect(timing).toBeGreaterThanOrEqual(1900);
  expect(timing).toBeLessThanOrEqual(2500);
  await expect(page.locator("#registerForm")).toBeVisible();
  await expect(page.locator("#registerWifiSsid")).toBeVisible();
  await expect(page.locator("#btnSendBottom")).toBeHidden();
  await expect(page.locator("#epaperContent")).toHaveText("");
});

test("略過會立刻結束開場", async ({ page }) => {
  await page.goto("/index.html", { waitUntil: "domcontentloaded" });
  await expect(page.locator("#appSplash")).toBeVisible();
  await page.getByRole("button", { name: "略過" }).click();
  await expect(page.locator("#appSplash")).toHaveClass(/is-gone/);
  const timing = await page.locator("#appSplash").evaluate((el) => Number(el.dataset.endedAt) - Number(el.dataset.startedAt));
  expect(timing).toBeLessThan(1200);
  await expect(page.getByText("這是本機示範帳號，資料只存在這個瀏覽器，沒有連到伺服器，也不能在別的手機自動登入。")).toBeVisible();
});

test("每次重新打開都會再播放開場", async ({ page }) => {
  await page.goto("/index.html", { waitUntil: "domcontentloaded" });
  await expect(page.locator("#appSplash")).toBeVisible();
  await page.getByRole("button", { name: "略過" }).click();
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.locator("#appSplash")).toBeVisible();
  await expect(page.locator("#appSplash")).not.toHaveClass(/is-gone/);
});

test("減少動態時開場沒有位移動畫，並在約 0.4 秒內結束", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/index.html", { waitUntil: "domcontentloaded" });
  const mark = page.locator("#appSplash .logo-mark i").first();
  const style = await mark.evaluate((el) => {
    const computed = getComputedStyle(el);
    return { opacity: computed.opacity, animationName: computed.animationName };
  });
  expect(style.opacity).toBe("1");
  expect(style.animationName).toBe("none");
  await expect(page.locator("#appSplash")).toHaveAttribute("data-ended-at", /.+/, { timeout: 2000 });
  const timing = await page.locator("#appSplash").evaluate((el) => Number(el.dataset.endedAt) - Number(el.dataset.startedAt));
  expect(timing).toBeGreaterThanOrEqual(300);
  expect(timing).toBeLessThanOrEqual(800);
});

test("未登入時不能使用留言卡與已發送，讀取也不會帶出資料", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    localStorage.setItem("ecare_aother1_messages_v1", JSON.stringify([{
      id: "secret1",
      title: "別人的標題",
      body: "別人的悄悄話",
      sentAt: "2026-11-29T01:00:00.000Z",
      readAt: null,
      displayedAt: null,
      confirmedAt: null,
      fontId: "noto-sans",
      fontSize: 26,
      fontWeight: 400,
      color: "#111827"
    }]));
    localStorage.setItem("ecare_messages_v1", JSON.stringify([{
      id: "legacy1",
      body: "舊鍵不該在未登入時出現",
      sentAt: "2026-11-29T01:00:00.000Z"
    }]));
  });
  await page.goto("/index.html", { waitUntil: "domcontentloaded" });
  await skipSplash(page);
  await expect(page.locator("#btnSendBottom")).toBeHidden();
  await expect(page.locator("#sentList")).toBeHidden();
  await expect(page.locator("#epaperContent")).toHaveText("");
  await expect(page.locator(".device-shell")).toBeVisible();
  await page.locator("#btnDeviceRead").click();
  await expect(page.locator("#epaperContent")).toHaveText("");
  await expect(page.locator("#epaperContent")).not.toContainText("別人的悄悄話");
  await expect(page.locator("#epaperContent")).not.toContainText("舊鍵不該在未登入時出現");
  expect(await page.evaluate(() => window.ecare.pressRead())).toBe("locked");
  const visible = await page.locator("body").innerText();
  expect(visible).not.toContain("家屬");
  expect(visible).not.toMatch(/Family/);
  await expect(page.getByText("情境驗收")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "上一則" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "下一則" })).toHaveCount(0);
});

test("註冊、登出、再登入，以及兩個家庭的資料分開", async ({ page }) => {
  await openLoggedOut(page);
  await register(page, "王家");
  await sendBody(page, "甲的話");
  await connectWifi(page);
  await page.locator("#btnDeviceRead").click();
  await expect(page.locator("#epaperContent")).toContainText("甲的話");

  // 透過留言卡建立排程
  await writeOnCanvas(page, "甲的排程");
  await chooseDelivery(page, "repeat");
  await page.locator("#scheduleRepeatTime").fill("23:10");
  await page.locator("#btnSendBottom").click();

  await openSent(page);
  await sentCard(page, "甲的話").getByRole("button", { name: "收入常用" }).click();
  await logout(page);

  await register(page, "李家");
  await expect(page.locator("#epaperContent")).not.toContainText("甲的話");
  await expect(page.locator("#appConnText")).toHaveText("未連上 Wi-Fi");
  await openSent(page);
  await expect(page.locator("#sentList")).not.toContainText("甲的話");
  await page.locator("#sentFilters button[data-folder='scheduled']").click();
  await expect(page.locator("#sentList")).not.toContainText("甲的排程");
  await sendBody(page, "乙的話");
  await logout(page);

  await page.locator("#btnShowLogin").click();
  await page.locator("#loginName").fill("沒有這家");
  await page.getByRole("button", { name: "進入這個家庭" }).click();
  await expect(page.locator("#authNotice")).toHaveText("這個瀏覽器裡沒有這個家庭，請先註冊。");
  await page.getByRole("button", { name: "王家", exact: true }).click();
  await expect(page.locator("#roomTitle")).toHaveText("王家");
  await expect(page.locator("#epaperContent")).toContainText("甲的話");
  await expect(page.locator("#appConnText")).toContainText("已連上");
  await openSent(page);
  await expect(page.locator("#sentList")).toContainText("甲的話");
  await expect(page.locator("#sentList")).not.toContainText("乙的話");
  await page.getByRole("button", { name: "常用", exact: true }).click();
  await expect(page.locator("#sentList")).toContainText("甲的話");
  await page.locator("#sentFilters button[data-folder='scheduled']").click();
  await expect(page.locator("#sentList")).toContainText("甲的排程");

  await logout(page);
  await page.locator("#btnShowLogin").click();
  await page.getByRole("button", { name: "李家", exact: true }).click();
  await expect(page.locator("#epaperContent")).not.toContainText("甲的話");
  await openSent(page);
  await expect(page.locator("#sentList")).toContainText("乙的話");
  await expect(page.locator("#sentList")).not.toContainText("甲的話");

  const dump = await storageDump(page);
  const blob = JSON.stringify(dump);
  expect(blob.toLowerCase()).not.toContain("password");
  expect(blob).not.toContain("wifiPass");
  expect(blob).not.toContain("passwd");
  expect(blob).not.toContain("do-not-store-this");
  expect(dump.ecare_accounts_v1).toContain("王家");
  expect(dump.ecare_accounts_v1).toContain("李家");
  expect(dump.ecare_messages_v1).toBeUndefined();

  await logout(page);
  await page.locator("#btnShowRegister").click();
  await page.locator("#registerName").fill("王家");
  await page.locator("#btnRegisterSkipWifi").click();
  await expect(page.locator("#authNotice")).toContainText("已經有這個家庭名稱");
});

test("舊的不分帳號資料只會遷進第一個進入的家庭", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    localStorage.setItem("ecare_messages_v1", JSON.stringify([{
      id: "old1",
      title: "舊標題",
      body: "舊的一句話",
      author: "",
      color: "#111827",
      fontId: "noto-sans",
      fontSize: 26,
      fontWeight: 400,
      sentAt: "2026-11-28T02:00:00.000Z",
      readAt: null,
      folder: null
    }]));
    localStorage.setItem("ecare_schedules_v1", JSON.stringify([{
      id: "old-sch",
      time: "08:30",
      title: "",
      body: "舊的排程",
      color: "#111827",
      fontId: "noto-sans",
      fontSize: 26,
      fontWeight: 400,
      lastFiredDate: null
    }]));
    localStorage.setItem("ecare_device_v1", JSON.stringify({
      wifiConnected: false,
      wifiSsid: "",
      wifiPass: "should-not-survive",
      password: "should-not-survive",
      lastDisplayedMessageId: null,
      pendingMessageId: null,
      alertedMessageId: null
    }));
  });
  await page.goto("/index.html", { waitUntil: "domcontentloaded" });
  await skipSplash(page);
  await expect(page.locator("#epaperContent")).not.toContainText("舊的一句話");
  await register(page, "第一家");
  await openSent(page);
  await expect(page.locator("#sentList")).toContainText("舊的一句話");
  await page.getByRole("button", { name: "設定", exact: true }).click();
  await expect(page.locator("#migrationNote")).toHaveText("已把這個瀏覽器裡原先的本機訊息移到這個家庭。");
  let dump = await storageDump(page);
  expect(dump.ecare_messages_v1).toBeUndefined();
  expect(dump.ecare_schedules_v1).toBeUndefined();
  expect(dump.ecare_device_v1).toBeUndefined();
  expect(JSON.stringify(dump)).not.toContain("should-not-survive");
  const firstId = await page.evaluate(() => window.ecare.snapshot().accountId);
  expect(dump[`ecare_${firstId}_messages_v1`]).toContain("舊的一句話");

  await logout(page);
  await register(page, "第二家");
  await openSent(page);
  await expect(page.locator("#sentList")).not.toContainText("舊的一句話");
  await page.locator("#sentFilters button[data-folder='scheduled']").click();
  await expect(page.locator("#sentList")).not.toContainText("舊的排程");
  await page.getByRole("button", { name: "設定", exact: true }).click();
  await expect(page.locator("#migrationNote")).toBeHidden();
  dump = await storageDump(page);
  expect(dump.ecare_messages_v1).toBeUndefined();
  expect(dump[`ecare_${firstId}_messages_v1`]).toContain("舊的一句話");
});

test("已發送、已顯示、已確定收到會依序前進", async ({ page }) => {
  await openLoggedOut(page);
  await register(page, "狀態家");
  await sendBody(page, "今天記得喝水");
  await expect(page.locator("#epaperContent")).not.toContainText("今天記得喝水");
  await expectStage(page, "今天記得喝水", "sent");
  await expect(page.locator("#statSent")).toHaveText("1");
  await expect(page.locator("#statDisplayed")).toHaveText("0");

  await page.locator("#btnDeviceRead").click();
  await expect(page.locator("#appNotice")).toContainText("尚未連上 Wi-Fi");
  await expectStage(page, "今天記得喝水", "sent");
  await expect(page.locator("#epaperContent")).not.toContainText("今天記得喝水");

  await connectWifi(page);
  await page.locator("#btnDeviceRead").click();
  await expect(page.locator("#appNotice")).toHaveText("客廳已讀取");
  await expect(page.locator("#diTitle")).toHaveText("客廳已讀取");
  await expect(page.locator("#epaperContent")).toContainText("今天記得喝水");
  await expect(page.locator("#epaperContent .epd-time")).toBeVisible();
  await expect(page.locator("#ledLabel")).toHaveText("待命");
  await expectStage(page, "今天記得喝水", "displayed");
  await expect(page.locator("#statDisplayed")).toHaveText("1");
  await expect(page.locator("#statConfirmed")).toHaveText("0");

  const beforePaper = (await page.locator("#epaperContent").innerText()).replace(/\s+/g, "");
  await page.locator("#btnDeviceRead").click();
  await expect(page.locator("#appNotice")).toHaveText("沒有下一則。紙面維持原樣。");
  await expectStage(page, "今天記得喝水", "displayed");
  await longPressRead(page);
  await expect(page.locator("#appNotice")).toHaveText("客廳已確定收到");
  await expect(page.locator("#diTitle")).toHaveText("客廳已確定收到");
  const afterPaper = (await page.locator("#epaperContent").innerText()).replace(/\s+/g, "");
  expect(afterPaper).toBe(beforePaper);
  expect(afterPaper).toContain("今天記得喝水");
  await expectStage(page, "今天記得喝水", "confirmed");
  await expect(page.locator("#statConfirmed")).toHaveText("1");
  const stored = await page.evaluate(() => window.ecare.snapshot().messages.find((item) => item.body === "今天記得喝水"));
  expect(stored.displayedAt).toBeTruthy();
  expect(stored.confirmedAt).toBeTruthy();
  expect(stored.readAt).toBeTruthy();

  const dump = await storageDump(page);
  expect(JSON.stringify(dump)).not.toContain("do-not-store-this");
});

test("已顯示後若有新訊息，按讀取不會把舊則標成已確定收到", async ({ page }) => {
  await openLoggedOut(page);
  await register(page, "先後家");
  await connectWifi(page);
  await sendBody(page, "先送的甲");
  await page.locator("#btnDeviceRead").click();
  await expect(page.locator("#appNotice")).toHaveText("客廳已讀取");
  await expectStage(page, "先送的甲", "displayed");

  await sendBody(page, "後送的乙");
  await expectStage(page, "先送的甲", "displayed");
  await expectStage(page, "後送的乙", "sent");
  await page.locator("#btnDeviceRead").click();
  await expect(page.locator("#appNotice")).toHaveText("客廳已讀取");
  await expect(page.locator("#epaperContent")).toContainText("後送的乙");
  await expect(page.locator("#epaperContent")).not.toContainText("先送的甲");
  await expectStage(page, "後送的乙", "displayed");
  await expectStage(page, "先送的甲", "displayed");
  const snap = await page.evaluate(() => window.ecare.snapshot().messages);
  const first = snap.find((item) => item.body === "先送的甲");
  const second = snap.find((item) => item.body === "後送的乙");
  expect(first.confirmedAt).toBeFalsy();
  expect(first.displayedAt).toBeTruthy();
  expect(second.displayedAt).toBeTruthy();
  expect(second.confirmedAt).toBeFalsy();
});

test("連續兩則未讀時，點一下依送出順序先顯示較早那一則", async ({ page }) => {
  await openLoggedOut(page);
  await register(page, "順序家");
  await connectWifi(page);
  await sendBody(page, "先送的甲");
  await sendBody(page, "後送的乙");
  await page.locator("#btnDeviceRead").click();
  await expect(page.locator("#epaperContent")).toContainText("先送的甲");
  await expect(page.locator("#epaperContent")).not.toContainText("後送的乙");
  await expectStage(page, "先送的甲", "displayed");
  await expectStage(page, "後送的乙", "sent");
  await page.locator("#btnDeviceRead").click();
  await expect(page.locator("#epaperContent")).toContainText("後送的乙");
  await expectStage(page, "後送的乙", "displayed");
  await expectStage(page, "先送的甲", "displayed");
});

test("長按讀取是已確定收到，放開後不會再觸發點一下", async ({ page }) => {
  await openLoggedOut(page);
  await register(page, "長按家");
  await connectWifi(page);
  await sendBody(page, "先看這則");
  await sendBody(page, "下一則還在等");
  await page.locator("#btnDeviceRead").click();
  await expect(page.locator("#epaperContent")).toContainText("先看這則");
  await longPressRead(page);
  await expect(page.locator("#appNotice")).toHaveText("客廳已確定收到");
  await expect(page.locator("#epaperContent")).toContainText("先看這則");
  await expect(page.locator("#epaperContent")).not.toContainText("下一則還在等");
  await expectStage(page, "先看這則", "confirmed");
  await expectStage(page, "下一則還在等", "sent");
  const stored = await page.evaluate(() => window.ecare.snapshot().messages.find((item) => item.body === "先看這則"));
  expect(stored.confirmedAt).toBeTruthy();
});

test("未連線時不能從已顯示推進到已確定收到", async ({ page }) => {
  await openLoggedOut(page);
  await register(page, "離線家");
  await connectWifi(page);
  await sendBody(page, "先上看看");
  await page.locator("#btnDeviceRead").click();
  await expectStage(page, "先上看看", "displayed");

  // 從右上角 Wi-Fi 面板直接中斷連線
  await page.locator("#appConnStatus").click();
  await page.locator("#btnQuickWifiDisconnect").click();
  await longPressRead(page);
  await expect(page.locator("#appNotice")).toContainText("尚未連上 Wi-Fi");
  await expectStage(page, "先上看看", "displayed");
  const item = await page.evaluate(() => window.ecare.snapshot().messages[0]);
  expect(item.confirmedAt).toBeFalsy();
});

test("排程先停在已排程，到點寫入訊息後才變成已發送", async ({ page }) => {
  await openLoggedOut(page);
  await register(page, "排程家");
  const slot = await page.evaluate(() => {
    const now = window.ecare.taipeiParts();
    let [hour, minute] = now.hm.split(":").map(Number);
    minute += 7;
    if (minute >= 60) {
      minute -= 60;
      hour = (hour + 1) % 24;
    }
    return {
      date: now.date,
      hm: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`
    };
  });
  await writeOnCanvas(page, "到點的話");
  await chooseDelivery(page, "repeat");
  await page.locator("#repeatCycleSelector button[data-repeat='daily']").click();
  await page.locator("#scheduleRepeatTime").fill(slot.hm);
  await page.locator("#btnSendBottom").click();

  await openSent(page);
  const pending = page.locator("#sentList .is-scheduled", { hasText: "到點的話" });
  await expect(pending).toContainText("還沒送出，只是已排程");
  await expect(pending.locator(".flow .is-current")).toHaveAttribute("data-step", "scheduled");
  await expect(page.locator("#statScheduled")).toHaveText("1");
  await expect(page.locator("#sentList .sent-card:not(.is-scheduled)", { hasText: "到點的話" })).toHaveCount(0);

  await page.evaluate((now) => window.ecare.checkSchedules(now), slot);
  await expect(page.locator("#sentList .sent-card:not(.is-scheduled)", { hasText: "到點的話" }).locator(".flow .is-current")).toHaveAttribute("data-step", "sent");
  await expect(page.locator("#sentList .sent-card:not(.is-scheduled)", { hasText: "到點的話" }).locator("[data-step='scheduled']")).toHaveClass(/is-done/);
  await expect(page.locator("#sentList .is-scheduled", { hasText: "到點的話" })).toHaveCount(0);
  await expect(page.locator("#epaperContent")).not.toContainText("到點的話");
});

test("清除全部家庭不會動到無關的本機資料", async ({ page }) => {
  await openLoggedOut(page);
  await register(page, "暫時家");
  await sendBody(page, "即將清掉");
  await page.evaluate(() => localStorage.setItem("unrelated_keep", "yes"));
  await page.getByRole("button", { name: "設定", exact: true }).click();
  page.on("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "清除這個瀏覽器裡的全部家庭" }).click();
  await expect(page.locator("#authGate")).toBeVisible();
  await expect(page.locator("#epaperContent")).toHaveText("");
  const dump = await storageDump(page);
  expect(dump.unrelated_keep).toBe("yes");
  expect(Object.keys(dump).some((key) => key.startsWith("ecare_"))).toBe(false);
});

test("根目錄與 family-e-care 的頁面檔案一致", async () => {
  ["index.html", "app.js", "style.css"].forEach((name) => {
    const root = fs.readFileSync(name, "utf8");
    const copy = fs.readFileSync(`family-e-care/${name}`, "utf8");
    expect(copy).toBe(root);
  });
});
