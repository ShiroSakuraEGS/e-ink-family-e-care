// E-CARE 網頁原型。收訊、紙面、多裝置與排程都在瀏覽器裡模擬，沒有雲端。

const STORAGE_KEYS = {
  ACCOUNTS: "ecare_accounts_v1",
  SESSION: "ecare_session_v1",
  MIGRATED: "ecare_legacy_migrated_v1",
  LEGACY_MESSAGES: "ecare_messages_v1",
  LEGACY_SCHEDULES: "ecare_schedules_v1",
  LEGACY_DEVICE: "ecare_device_v1"
};

const POLL_INTERVAL_SECONDS = 180;
const REFRESH_DURATION_MS = 10000;
const DEFAULT_DEVICE_NAME = "客廳電子紙";
const WEEKDAY_NAMES = { 1: "一", 2: "二", 3: "三", 4: "四", 5: "五", 6: "六", 7: "日" };
const BATTERY_FULL_DAYS = 40;
const BATTERY_REFRESH_DRAIN = 3;
const BATTERY_DEFAULT_PERCENT = 82;
const BATTERY_LOW = 20;
const BATTERY_CRITICAL = 8;
const GOAL_TITLE_MAX = 60;
const GOAL_TARGET_MAX = 99;
const GOAL_CUSTOM_DAYS_MIN = 1;
const GOAL_CUSTOM_DAYS_MAX = 90;
const READ_LONG_PRESS_MS = 800;

const GOAL_PRESETS = [
  { key: "water-week", title: "每天喝一杯水", period: "week", target: 7, iconId: "water" },
  { key: "pill-week", title: "按時服藥", period: "week", target: 7, iconId: "pill" },
  { key: "walk-month", title: "出門散步", period: "month", target: 12, iconId: "walk" },
  { key: "clinic-month", title: "回診準備", period: "month", target: 1, iconId: "clinic" }
];

const PLUS_LINES = [
  "你一直在好好照顧自己，這張卡是專屬於你的鼓勵。",
  "慢慢來就很好。每完成一次，離目標就更近一點。",
  "今天的一小步，會累積成這個月的安心。",
  "謝謝你願意為自己做這件事。"
];

const PAPER = {
  black: "#111827",
  red: "#C62828",
  yellow: "#E6C200",
  white: "#FBF9F5"
};

const MELODY = [
  { freq: 392.0, dur: 0.2 },
  { freq: 523.25, dur: 0.2 },
  { freq: 659.25, dur: 0.25 },
  { freq: 587.33, dur: 0.2 },
  { freq: 523.25, dur: 0.25 }
];

const FONTS = [
  { id: "noto-sans", label: "Noto Sans TC", css: '"Noto Sans TC", sans-serif', weights: [400, 700], weightLabels: { 400: "常規", 700: "粗體" }, note: "" },
  { id: "noto-serif", label: "Noto Serif TC", css: '"Noto Serif TC", serif', weights: [400, 700], weightLabels: { 400: "常規", 700: "粗體" }, note: "" },
  { id: "wenkai", label: "霞鶩文楷 TC", css: '"LXGW WenKai TC", "Noto Sans TC", serif', weights: [400, 700], weightLabels: { 400: "常規", 700: "較粗" }, note: "較粗使用 Medium，不是獨立粗體檔。" },
  { id: "jason-1", label: "清松手寫體 1（圓潤）", css: '"JasonHandwriting1", "Noto Sans TC", cursive', weights: [400], weightLabels: { 400: "常規" }, note: "這款只有一個字重。" },
  { id: "jason-2", label: "清松手寫體 2（秀氣）", css: '"JasonHandwriting2", "Noto Sans TC", cursive', weights: [400], weightLabels: { 400: "常規" }, note: "這款只有一個字重。" },
  { id: "jason-5", label: "清松手寫體 5（行楷）", css: '"JasonHandwriting5", "Noto Sans TC", cursive', weights: [400], weightLabels: { 400: "常規" }, note: "這款只有一個字重。" },
  { id: "chenyu", label: "辰宇落雁體", css: '"ChenYuluoyan 2.0", "Noto Sans TC", cursive', weights: [400], weightLabels: { 400: "常規" }, note: "上游只提供細體，所以沒有粗體。" },
  { id: "atkinson", label: "Atkinson Hyperlegible", css: '"Atkinson Hyperlegible", "Noto Sans TC", sans-serif', weights: [400, 700], weightLabels: { 400: "常規", 700: "粗體" }, note: "中文會改用 Noto Sans TC。" }
];

const ICONS = [
  { id: "flower", label: "花朵", token: "〔花朵〕" },
  { id: "pill", label: "藥品", token: "〔藥品〕" },
  { id: "clinic", label: "門診", token: "〔門診〕" },
  { id: "tea", label: "茶", token: "〔茶〕" },
  { id: "elder", label: "長輩", token: "〔長輩〕" },
  { id: "meal", label: "用餐", token: "〔用餐〕" },
  { id: "water", label: "喝水", token: "〔喝水〕" },
  { id: "walk", label: "散步", token: "〔散步〕" },
  { id: "fruit", label: "水果", token: "〔水果〕" },
  { id: "heart", label: "關心", token: "〔關心〕" }
];

const BOARD_W = 600;
const BOARD_H = 376;
const TIME_BAR = 72;
const LAYOUT_HISTORY = 40;
const LAYOUT_SIZES = [20, 28, 36, 40, 48, 64, 80];
const INK_LIST = [
  { color: PAPER.black, label: "墨黑" },
  { color: PAPER.red, label: "緋紅" },
  { color: PAPER.yellow, label: "黃色" },
  { color: PAPER.white, label: "紙白" }
];

// 清除早期舊版前綴之用
const LEGACY_PREFIX = ["fa", "mily_ecare_"].join("");

// 建立預設單台電子紙裝置資料結構（絕不包含密碼欄位）
function defaultDevice(overrides = {}) {
  return {
    deviceId: overrides.deviceId || newDeviceId(),
    name: normalizeName(overrides.name) || DEFAULT_DEVICE_NAME,
    wifiConnected: !!overrides.wifiConnected,
    wifiSsid: typeof overrides.wifiSsid === "string" ? overrides.wifiSsid : "",
    lastDisplayedMessageId: overrides.lastDisplayedMessageId || null,
    pendingMessageId: overrides.pendingMessageId || null,
    alertedMessageId: overrides.alertedMessageId || null,
    batteryPercent: overrides.batteryPercent == null ? BATTERY_DEFAULT_PERCENT : overrides.batteryPercent,
    batteryCharging: !!overrides.batteryCharging,
    batteryRefreshCount: Number(overrides.batteryRefreshCount) || 0
  };
}

let accounts = [];
let session = null;
let devices = [];
let device = defaultDevice({ deviceId: "dev_default" });
let savedWifiSsids = [];
let messages = [];
let schedules = [];
let goals = [];
let care = { plan: "free", digestEnabled: false, lastDigestWeekByDevice: {} };
let goalDraftPeriod = "week";
let goalDraftIcon = "water";
let goalEditingId = null;
let chargeTick = 0;
let goalComposeTimer = null;
let readPressTimer = null;
let readLongFired = false;
let readPointerActive = false;
let readClickSuppress = false;

let draft = {
  title: "",
  body: "",
  author: "",
  color: PAPER.black,
  fontId: "noto-sans",
  fontSize: 36,
  fontWeight: 400
};

// 留言卡編輯與發送時機狀態
let cardMode = "layout";
let deliveryMode = "now";        // "now" | "once" | "repeat"
let repeatCycle = "daily";       // "daily" | "weekly" | "monthly"
let selectedWeekdays = [1];      // 1(週一) ~ 7(週日)
let editingScheduleId = null;    // 若正在修改排程則記錄其 id

let layoutElements = [];
let layoutPast = [];
let layoutFuture = [];
let layoutSelectedId = null;
let layoutPointer = null;
let layoutTextBefore = null;
let layoutRendering = false;
let sentFilter = "all";
let drawerSubTab = "members";      // "members" | "favorites"
let drawerMemberFilter = "all";    // "all" | 成員名稱
let drawerSampleFavIds = [];       // 從其他家庭成員範例紀錄收藏的 ID
let pollRemaining = POLL_INTERVAL_SECONDS;
let melodyCount = 0;
let refreshing = false;
let audioCtx = null;
let iconImages = {};
const devMode = new URLSearchParams(location.search).get("dev") === "1";

// 計算台北時間與對應曆法資訊（星期幾、當月幾號、當月總天數）
function enrichDateParts(dateStr, hm, stamp) {
  const [yStr, mStr, dStr] = String(dateStr || "2026-01-01").split("-");
  const y = Number(yStr) || 2026;
  const m = Number(mStr) || 1;
  const d = Number(dStr) || 1;
  const utc = new Date(Date.UTC(y, m - 1, d));
  const isoWeekday = utc.getUTCDay() === 0 ? 7 : utc.getUTCDay();
  const lastDayOfMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return {
    date: dateStr,
    hm,
    stamp: stamp || `${dateStr}　${hm}`,
    isoWeekday,
    dayNum: d,
    lastDayOfMonth
  };
}

function taipeiParts(date = new Date()) {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Taipei",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  });
  const map = {};
  fmt.formatToParts(date).forEach((part) => { map[part.type] = part.value; });
  const hour = map.hour === "24" ? "00" : map.hour;
  const dateStr = `${map.year}-${map.month}-${map.day}`;
  const hm = `${hour}:${map.minute}`;
  return enrichDateParts(dateStr, hm, `${dateStr}　${hm}`);
}

function normalizeNowInput(raw) {
  if (raw && raw.date && raw.hm) {
    return enrichDateParts(raw.date, raw.hm, raw.stamp);
  }
  return taipeiParts();
}

function fontById(id) {
  return FONTS.find((font) => font.id === id) || FONTS[0];
}

function cssFamily(font) {
  return font.css.split(",")[0].replace(/"/g, "").trim();
}

function withoutEmoji(text) {
  return String(text || "").replace(/\p{Extended_Pictographic}/gu, "").replace(/[\uFE0F\u200D]/g, "");
}

function parseJson(raw, fallback) {
  try { return JSON.parse(raw); } catch (err) { return fallback; }
}

function storageKeys() {
  const keys = [];
  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i);
    if (key) keys.push(key);
  }
  return keys;
}

function normalizeName(name) {
  return String(name || "").replace(/\s+/g, " ").trim();
}

function newAccountId() {
  return `a${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

function newDeviceId() {
  return `d_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function newId() {
  return `m_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

// 各家庭本機儲存鍵值
function accountMessagesKey(accountId) { return `ecare_${accountId}_messages_v1`; }
function accountSchedulesKey(accountId) { return `ecare_${accountId}_schedules_v1`; }
function accountDevicesKey(accountId) { return `ecare_${accountId}_devices_v1`; }
function accountLegacySingleDeviceKey(accountId) { return `ecare_${accountId}_device_v1`; }
function accountWifiListKey(accountId) { return `ecare_${accountId}_wifi_ssids_v1`; }
function accountLayoutDraftKey(accountId) { return `ecare_${accountId}_layout_draft_v1`; }
function accountDrawerFavKey(accountId) { return `ecare_${accountId}_drawer_favs_v1`; }
function accountGoalsKey(accountId) { return `ecare_${accountId}_goals_v1`; }
function accountCareKey(accountId) { return `ecare_${accountId}_care_v1`; }

// 同家庭帳號下其他家庭成員寄過的示範紀錄（不影響「已發送」計數，隨時可重發或加入收藏夾）
const FAMILY_MEMBER_SAMPLES = [
  {
    id: "fam_sample_1",
    isSample: true,
    author: "大女兒 小雅",
    deviceName: "客廳電子紙",
    sentAt: "2026-12-06T09:30:00+08:00",
    kind: "quick",
    title: "記得喝水",
    body: "媽媽，今天記得多喝水，晚上 7 點視訊見！〔喝水〕〔關心〕",
    color: PAPER.black,
    fontId: "noto-sans",
    fontSize: 40,
    fontWeight: 700
  },
  {
    id: "fam_sample_2",
    isSample: true,
    author: "二兒子 阿明",
    deviceName: "客廳電子紙",
    sentAt: "2026-12-05T20:15:00+08:00",
    kind: "quick",
    title: "明日回診提醒",
    body: "爸媽晚安！明天早上九點我開車帶你們去回診，健保卡、慢性處方箋和藥袋先放在玄關桌上，明天慢慢準備就好不用急喔。〔門診〕〔藥品〕",
    color: PAPER.red,
    fontId: "noto-sans",
    fontSize: 34,
    fontWeight: 700
  },
  {
    id: "fam_sample_3",
    isSample: true,
    author: "小孫子 樂樂",
    deviceName: "客廳電子紙",
    sentAt: "2026-12-04T18:05:00+08:00",
    kind: "quick",
    title: "週末回家吃飯",
    body: "阿公阿嬤，我這週六中午回家陪你們吃飯散步，好想吃阿嬤煮的菜！〔用餐〕〔散步〕〔關心〕",
    color: PAPER.black,
    fontId: "wenkai",
    fontSize: 38,
    fontWeight: 700
  }
];

// 過濾並移除任何機密欄位，確保不落地儲存密碼
function stripSecrets(item) {
  if (!item || typeof item !== "object") return item;
  delete item.password;
  delete item.pass;
  delete item.passwd;
  delete item.wifiPass;
  delete item.secret;
  return item;
}

function sanitizeDevice(raw, fallbackName = DEFAULT_DEVICE_NAME) {
  const cleaned = stripSecrets({ ...(raw || {}) });
  return {
    deviceId: String(cleaned.deviceId || newDeviceId()),
    name: normalizeName(cleaned.name) || fallbackName,
    wifiConnected: !!cleaned.wifiConnected,
    wifiSsid: typeof cleaned.wifiSsid === "string" ? cleaned.wifiSsid : "",
    lastDisplayedMessageId: cleaned.lastDisplayedMessageId || null,
    pendingMessageId: cleaned.pendingMessageId || null,
    alertedMessageId: cleaned.alertedMessageId || null,
    batteryPercent: readBatteryPercent(cleaned.batteryPercent),
    batteryCharging: !!cleaned.batteryCharging,
    batteryRefreshCount: clampNum(cleaned.batteryRefreshCount || 0, 0, 9999)
  };
}

function readBatteryPercent(value) {
  if (value == null || value === "") return BATTERY_DEFAULT_PERCENT;
  return clampNum(Math.round(Number(value)), 0, 100);
}

function sanitizeSchedule(raw, fallbackDeviceId) {
  const cleaned = stripSecrets({ ...(raw || {}) });
  const scheduleType = ["once", "daily", "weekly", "monthly"].includes(cleaned.scheduleType)
    ? cleaned.scheduleType
    : "daily";
  const font = fontById(cleaned.fontId);
  const weight = font.weights.includes(Number(cleaned.fontWeight)) ? Number(cleaned.fontWeight) : font.weights[0];
  const kind = cleaned.kind === "layout" ? "layout" : "quick";
  const layout = kind === "layout" && cleaned.layout ? exportLayout(cleaned.layout) : null;
  const weekdays = Array.isArray(cleaned.weekdays)
    ? cleaned.weekdays.map(Number).filter((d) => d >= 1 && d <= 7)
    : [1];
  return {
    id: String(cleaned.id || newId()),
    deviceId: String(cleaned.deviceId || fallbackDeviceId),
    scheduleType,
    runDate: typeof cleaned.runDate === "string" ? cleaned.runDate : "",
    weekdays: weekdays.length ? [...new Set(weekdays)].sort((a, b) => a - b) : [1],
    monthDay: clampNum(cleaned.monthDay || 1, 1, 31),
    time: String(cleaned.time || "09:00"),
    kind,
    title: withoutEmoji(cleaned.title || "").trim(),
    body: kind === "layout" ? layoutSummary(layout || { elements: [] }) : withoutEmoji(cleaned.body || "").trim(),
    author: withoutEmoji(cleaned.author || "").trim(),
    color: cleaned.color || PAPER.black,
    fontId: font.id,
    fontSize: Number(cleaned.fontSize) || 26,
    fontWeight: weight,
    layout,
    enabled: cleaned.enabled !== false,
    completed: !!cleaned.completed,
    lastFiredDate: cleaned.lastFiredDate || null
  };
}

function loadAccounts() {
  const parsed = parseJson(localStorage.getItem(STORAGE_KEYS.ACCOUNTS), []);
  accounts = Array.isArray(parsed) ? parsed.filter((item) => item && item.accountId && item.name).map((item) => ({
    accountId: String(item.accountId),
    name: String(item.name),
    createdAt: item.createdAt || new Date().toISOString()
  })) : [];
}

function saveAccounts() {
  localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(accounts.map((item) => ({
    accountId: item.accountId,
    name: item.name,
    createdAt: item.createdAt
  }))));
}

function loadSession() {
  const parsed = parseJson(localStorage.getItem(STORAGE_KEYS.SESSION), null);
  if (!parsed || !parsed.accountId || !accounts.some((item) => item.accountId === parsed.accountId)) {
    session = null;
    return;
  }
  session = {
    accountId: String(parsed.accountId),
    activeDeviceId: parsed.activeDeviceId ? String(parsed.activeDeviceId) : null,
    loggedInAt: parsed.loggedInAt || new Date().toISOString()
  };
}

function saveSession() {
  if (!session) {
    localStorage.removeItem(STORAGE_KEYS.SESSION);
    return;
  }
  localStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify({
    accountId: session.accountId,
    activeDeviceId: session.activeDeviceId || (device ? device.deviceId : null),
    loggedInAt: session.loggedInAt
  }));
}

function currentAccount() {
  if (!session) return null;
  return accounts.find((item) => item.accountId === session.accountId) || null;
}

// 載入家庭帳號下的多台裝置、已知網路清單、留言與排程（自動向下相容舊單機結構）
function loadAccountData() {
  if (!session) {
    devices = [];
    device = defaultDevice({ deviceId: "dev_default" });
    savedWifiSsids = [];
    messages = [];
    schedules = [];
    goals = [];
    care = { plan: "free", digestEnabled: false, lastDigestWeekByDevice: {} };
    return;
  }
  const accountId = session.accountId;
  const rawDevices = parseJson(localStorage.getItem(accountDevicesKey(accountId)), null);
  if (Array.isArray(rawDevices) && rawDevices.length > 0) {
    devices = rawDevices.map((d) => sanitizeDevice(d));
  } else {
    const legacySingle = parseJson(localStorage.getItem(accountLegacySingleDeviceKey(accountId)), null);
    const initial = sanitizeDevice({ ...(legacySingle || {}), deviceId: "d_living", name: DEFAULT_DEVICE_NAME });
    devices = [initial];
    localStorage.setItem(accountDevicesKey(accountId), JSON.stringify(devices));
  }
  localStorage.removeItem(accountLegacySingleDeviceKey(accountId));

  const targetDev = devices.find((d) => d.deviceId === session.activeDeviceId) || devices[0];
  device = targetDev;
  session.activeDeviceId = device.deviceId;
  saveSession();

  const rawSsids = parseJson(localStorage.getItem(accountWifiListKey(accountId)), []);
  savedWifiSsids = Array.isArray(rawSsids)
    ? [...new Set(rawSsids.map((s) => normalizeName(s)).filter(Boolean))]
    : [];
  const rawDrawerFavs = parseJson(localStorage.getItem(accountDrawerFavKey(accountId)), []);
  drawerSampleFavIds = Array.isArray(rawDrawerFavs) ? rawDrawerFavs.map(String) : [];
  devices.forEach((d) => {
    if (d.wifiSsid && !savedWifiSsids.includes(d.wifiSsid)) savedWifiSsids.push(d.wifiSsid);
  });

  const primaryDeviceId = devices[0].deviceId;
  const parsedMessages = parseJson(localStorage.getItem(accountMessagesKey(accountId)), []);
  const parsedSchedules = parseJson(localStorage.getItem(accountSchedulesKey(accountId)), []);

  let msgMigrated = false;
  messages = Array.isArray(parsedMessages) ? parsedMessages.map((m) => {
    const cleaned = stripSecrets({ ...m });
    if (!cleaned.deviceId) {
      cleaned.deviceId = primaryDeviceId;
      msgMigrated = true;
    }
    return cleaned;
  }) : [];

  schedules = Array.isArray(parsedSchedules)
    ? parsedSchedules.map((s) => sanitizeSchedule(s, primaryDeviceId))
    : [];

  if (msgMigrated) saveMessages();
  saveSchedules();
  saveWifiSsids();

  const parsedGoals = parseJson(localStorage.getItem(accountGoalsKey(accountId)), []);
  goals = Array.isArray(parsedGoals)
    ? parsedGoals.map((item) => sanitizeGoal(item, primaryDeviceId)).filter(Boolean)
    : [];
  care = sanitizeCare(parseJson(localStorage.getItem(accountCareKey(accountId)), null));
}

function saveMessages() {
  if (!session) return;
  localStorage.setItem(accountMessagesKey(session.accountId), JSON.stringify(messages.map(stripSecrets)));
}

function saveSchedules() {
  if (!session) return;
  localStorage.setItem(accountSchedulesKey(session.accountId), JSON.stringify(schedules.map((s) => stripSecrets({ ...s }))));
}

function saveDevices() {
  if (!session) return;
  const idx = devices.findIndex((d) => d.deviceId === device.deviceId);
  if (idx >= 0) devices[idx] = sanitizeDevice(device, device.name);
  localStorage.setItem(accountDevicesKey(session.accountId), JSON.stringify(devices.map((d) => sanitizeDevice(d, d.name))));
}

function saveDevice() {
  saveDevices();
}

function saveWifiSsids() {
  if (!session) return;
  localStorage.setItem(accountWifiListKey(session.accountId), JSON.stringify(savedWifiSsids.slice(0, 8)));
}

function saveGoals() {
  if (!session) return;
  localStorage.setItem(accountGoalsKey(session.accountId), JSON.stringify(goals));
}

function saveCare() {
  if (!session) return;
  localStorage.setItem(accountCareKey(session.accountId), JSON.stringify({
    plan: care.plan === "plus" ? "plus" : "free",
    digestEnabled: !!care.digestEnabled,
    lastDigestWeekByDevice: care.lastDigestWeekByDevice || {}
  }));
}

function rememberWifiSsid(ssid) {
  const clean = normalizeName(ssid);
  if (!clean) return;
  savedWifiSsids = [clean, ...savedWifiSsids.filter((item) => item !== clean)].slice(0, 8);
  saveWifiSsids();
}

// 篩選目前選定裝置的留言與排程
function activeMessages() {
  if (!session) return [];
  return messages.filter((item) => item.deviceId === device.deviceId);
}

function activeSchedules() {
  if (!session) return [];
  return schedules.filter((item) => item.deviceId === device.deviceId);
}

function findAccountByName(name) {
  const key = normalizeName(name);
  return accounts.find((item) => normalizeName(item.name) === key) || null;
}

// 將無帳號時期的舊版資料遷移進第一個註冊／登入的家庭首台裝置
function migrateLegacyInto(accountId, targetDeviceId) {
  if (localStorage.getItem(STORAGE_KEYS.MIGRATED)) return false;
  const rawMessages = localStorage.getItem(STORAGE_KEYS.LEGACY_MESSAGES);
  const rawSchedules = localStorage.getItem(STORAGE_KEYS.LEGACY_SCHEDULES);
  const rawDevice = localStorage.getItem(STORAGE_KEYS.LEGACY_DEVICE);
  if (rawMessages == null && rawSchedules == null && rawDevice == null) return false;

  const messageKey = accountMessagesKey(accountId);
  const scheduleKey = accountSchedulesKey(accountId);
  const devicesKey = accountDevicesKey(accountId);
  const currentDevs = parseJson(localStorage.getItem(devicesKey), []);
  const firstDevId = targetDeviceId || (currentDevs[0] && currentDevs[0].deviceId) || "d_living";

  if (rawMessages != null) {
    const incoming = parseJson(rawMessages, []);
    const existing = parseJson(localStorage.getItem(messageKey), []);
    const base = Array.isArray(existing) ? existing : [];
    const seen = new Set(base.map((item) => item && item.id));
    if (Array.isArray(incoming)) {
      incoming.forEach((item) => {
        if (item && item.id && !seen.has(item.id)) {
          base.push({ ...stripSecrets(item), deviceId: firstDevId });
        }
      });
    }
    localStorage.setItem(messageKey, JSON.stringify(base));
  }

  if (rawSchedules != null) {
    const incoming = parseJson(rawSchedules, []);
    const existing = parseJson(localStorage.getItem(scheduleKey), []);
    const base = Array.isArray(existing) ? existing : [];
    const seen = new Set(base.map((item) => item && item.id));
    if (Array.isArray(incoming)) {
      incoming.forEach((item) => {
        if (item && item.id && !seen.has(item.id)) {
          base.push(sanitizeSchedule(item, firstDevId));
        }
      });
    }
    localStorage.setItem(scheduleKey, JSON.stringify(base));
  }

  if (rawDevice != null && Array.isArray(currentDevs) && currentDevs.length > 0) {
    const first = currentDevs[0];
    const isFresh = !first.wifiConnected && !first.wifiSsid && !first.lastDisplayedMessageId;
    if (isFresh) {
      const migratedDev = sanitizeDevice({
        ...parseJson(rawDevice, {}),
        deviceId: first.deviceId,
        name: first.name
      }, first.name);
      currentDevs[0] = migratedDev;
      localStorage.setItem(devicesKey, JSON.stringify(currentDevs));
    }
  }

  localStorage.removeItem(STORAGE_KEYS.LEGACY_MESSAGES);
  localStorage.removeItem(STORAGE_KEYS.LEGACY_SCHEDULES);
  localStorage.removeItem(STORAGE_KEYS.LEGACY_DEVICE);
  localStorage.setItem(STORAGE_KEYS.MIGRATED, accountId);
  return true;
}

function messagesForDevice(dev) {
  return messages
    .filter((item) => item.deviceId === dev.deviceId)
    .sort((a, b) => String(a.sentAt).localeCompare(String(b.sentAt)));
}

// 下一則未讀：依送出順序，最舊且尚未顯示的那一則
function nextUnreadForDevice(dev) {
  return messagesForDevice(dev).find((item) => !isDisplayed(item)) || null;
}

function latestIncomingForDevice(dev) {
  return nextUnreadForDevice(dev);
}

function latestIncoming() {
  if (!session) return null;
  return latestIncomingForDevice(device);
}

function currentPaperMessage() {
  if (!session || !device.lastDisplayedMessageId) return null;
  return activeMessages().find((item) => item.id === device.lastDisplayedMessageId) || null;
}

function makeMessage(fields) {
  const font = fontById(fields.fontId);
  const weight = font.weights.includes(Number(fields.fontWeight)) ? Number(fields.fontWeight) : font.weights[0];
  const kind = fields.kind === "layout" ? "layout" : "quick";
  const layout = kind === "layout" ? exportLayout(fields.layout) : null;
  return {
    id: newId(),
    deviceId: fields.deviceId || device.deviceId,
    kind,
    title: withoutEmoji(fields.title || "").trim(),
    body: kind === "layout" ? layoutSummary(layout) : withoutEmoji(fields.body || "").trim(),
    author: withoutEmoji(fields.author || "").trim(),
    color: fields.color || PAPER.black,
    fontId: font.id,
    fontSize: Number(fields.fontSize) || 26,
    fontWeight: weight,
    sentAt: new Date().toISOString(),
    readAt: null,
    displayedAt: null,
    confirmedAt: null,
    origin: fields.origin === "schedule" ? "schedule" : "quick",
    folder: null,
    layout,
    goalId: fields.goalId ? String(fields.goalId) : null,
    cardKind: ["goal", "plus-goal", "digest", "plus-digest"].includes(fields.cardKind) ? fields.cardKind : null
  };
}

function isDisplayed(item) {
  return !!(item && (item.displayedAt || item.readAt));
}

function stageOfMessage(item) {
  if (item.confirmedAt) return "confirmed";
  if (isDisplayed(item)) return "displayed";
  return "sent";
}

function tokenize(body) {
  const parts = [];
  let rest = body || "";
  while (rest.length) {
    let index = -1;
    let hit = null;
    ICONS.forEach((icon) => {
      const found = rest.indexOf(icon.token);
      if (found !== -1 && (index === -1 || found < index)) {
        index = found;
        hit = icon;
      }
    });
    if (!hit) {
      parts.push({ type: "text", text: rest });
      break;
    }
    if (index > 0) parts.push({ type: "text", text: rest.slice(0, index) });
    parts.push({ type: "icon", id: hit.id, label: hit.label });
    rest = rest.slice(index + hit.token.length);
  }
  return parts;
}

function inkStyle(color) {
  const value = String(color || "").toUpperCase();
  if (value === PAPER.yellow) return { text: PAPER.black, band: PAPER.yellow, rule: PAPER.yellow };
  if (value === PAPER.white) return { text: PAPER.black, band: null, rule: PAPER.black };
  if (value === PAPER.red) return { text: PAPER.red, band: null, rule: PAPER.red };
  return { text: PAPER.black, band: null, rule: PAPER.black };
}

function notify(text) {
  const el = document.getElementById("appNotice");
  if (!el) return;
  el.textContent = text || "";
  el.hidden = !text;
}

function logSim(text) {
  const el = document.getElementById("simLogs");
  if (!el) return;
  const line = document.createElement("div");
  line.textContent = `[${taipeiParts().hm}] ${text}`;
  el.prepend(line);
}

function setLed(on) {
  const led = document.getElementById("deviceLed");
  const label = document.getElementById("ledLabel");
  if (led) led.classList.toggle("breathing", !!on);
  if (label) label.textContent = on ? "有新訊息" : "待命";
}

function clearAlertState() {
  device.pendingMessageId = null;
  device.alertedMessageId = null;
  setLed(false);
  saveDevice();
}

let audioUnlocked = false;
function unlockAudio() {
  audioUnlocked = true;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === "suspended") audioCtx.resume();
  return audioCtx;
}

function playNotes(notes, type) {
  const ctx = unlockAudio();
  if (!ctx || ctx.state !== "running") return false;
  let at = ctx.currentTime + 0.02;
  notes.forEach((note) => {
    if (note.freq > 800) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(note.freq, at);
    const attack = Math.min(0.02, note.dur / 4);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.2, at + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + note.dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(at);
    osc.stop(at + note.dur + 0.02);
    at += note.dur;
  });
  return true;
}

function playMelody() {
  const played = playNotes(MELODY, "sine");
  if (!played) {
    logSim("通知旋律沒有播出：瀏覽器還沒允許聲音。");
    return false;
  }
  melodyCount += 1;
  const count = document.getElementById("melodyCount");
  if (count) count.textContent = String(melodyCount);
  logSim("播放通知旋律一次。");
  return true;
}

function playClick() {
  playNotes([{ freq: 140, dur: 0.04 }], "triangle");
}

function playNfc() {
  playNotes([{ freq: 349.23, dur: 0.12 }, { freq: 440, dur: 0.16 }], "sine");
}

function renderPoll() {
  const el = document.getElementById("pollCountdown");
  if (!el) return;
  const mins = Math.floor(pollRemaining / 60);
  const secs = pollRemaining % 60;
  el.textContent = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function updateClock() {
  const now = taipeiParts();
  const phone = document.getElementById("phoneClock");
  const taipei = document.getElementById("taipeiNow");
  if (phone) phone.textContent = now.hm;
  if (taipei) taipei.textContent = now.stamp;
}

function canRefreshPaper() {
  if (!session) return true;
  if (device.batteryCharging) return true;
  return readBatteryPercent(device.batteryPercent) > 0;
}

function batteryDaysCopy(percent, charging) {
  if (charging) return "充電中，續航天數暫停計算";
  if (percent <= 0) return "需要充電後才能再刷新";
  if (percent < 3) return "剩餘不到 1 天";
  const days = Math.max(1, Math.round((percent / 100) * BATTERY_FULL_DAYS));
  return `約可再用 ${days} 天`;
}

function powerTone(percent, charging) {
  if (charging) return "charging";
  if (percent <= 0) return "empty";
  if (percent <= BATTERY_CRITICAL) return "critical";
  if (percent <= BATTERY_LOW) return "low";
  return "healthy";
}

function consumeRefreshPower() {
  if (!session) return;
  device.batteryRefreshCount = clampNum((device.batteryRefreshCount || 0) + 1, 0, 9999);
  if (device.batteryCharging) {
    saveDevice();
    renderPower();
    logSim("紙面刷新：充電中，耗電由 Type-C 補充，電量沒有下降。");
    return;
  }
  const next = Math.max(0, readBatteryPercent(device.batteryPercent) - BATTERY_REFRESH_DRAIN);
  device.batteryPercent = next;
  saveDevice();
  renderPower();
  logSim(`紙面刷新耗電：剩餘 ${next}%。3 分鐘檢查幾乎不耗電。`);
}

function renderPower() {
  const card = document.getElementById("devicePowerCard");
  const title = document.getElementById("powerTitle");
  const detail = document.getElementById("powerDetail");
  const badge = document.getElementById("powerBadge");
  const note = document.getElementById("powerNote");
  const meter = document.getElementById("powerMeter");
  const fill = document.getElementById("powerMeterFill");
  const glyph = document.getElementById("powerGlyphFill");
  const shell = document.getElementById("shellPowerCapsule");
  const shellText = document.getElementById("shellPowerText");
  const percent = session ? readBatteryPercent(device.batteryPercent) : BATTERY_DEFAULT_PERCENT;
  const charging = !!(session && device.batteryCharging);
  const tone = powerTone(percent, charging);
  const name = session ? device.name : DEFAULT_DEVICE_NAME;
  const refreshCount = session ? (device.batteryRefreshCount || 0) : 0;
  const titles = {
    healthy: `${name} · 電量 ${percent}%`,
    low: `${name} · 電量偏低 ${percent}%`,
    critical: `${name} · 請盡快充電 ${percent}%`,
    empty: `${name} · 電量已用盡`,
    charging: `${name} · 充電中 ${percent}%`
  };
  const details = {
    healthy: `${batteryDaysCopy(percent, false)} · 深度睡眠中`,
    low: `請提醒長輩接上 Type-C。${batteryDaysCopy(percent, false)}`,
    critical: "紙面還留著上一則，但再刷新幾次就可能無法完成。請盡快充電。",
    empty: "紙面停在最後一則。待讀訊息仍留在手機，充好電後按讀取才會更新。",
    charging: percent <= BATTERY_LOW
      ? "已接上 Type-C，電量仍偏低，請繼續充電。"
      : "已接上 Type-C，電量會慢慢回升。"
  };
  const badges = { healthy: "充足", low: "偏低", critical: "請充電", empty: "沒電", charging: "充電中" };
  if (title) title.textContent = titles[tone];
  if (detail) {
    detail.textContent = details[tone];
    detail.hidden = true;
  }
  if (badge) badge.textContent = badges[tone];
  if (note) {
    note.textContent = `350mAh 鋰電池。深度睡眠時幾乎不耗電，每 3 分鐘醒來檢查也只花一下下。按讀取刷新紙面一次大約用掉 ${BATTERY_REFRESH_DRAIN}%。本次充電後已刷新 ${refreshCount} 次。滿電約可待機 30～45 天。`;
  }
  if (meter) meter.setAttribute("aria-valuenow", String(percent));
  if (fill) fill.style.width = `${percent}%`;
  if (glyph) glyph.style.width = `${Math.max(percent, percent === 0 ? 0 : 8)}%`;
  if (card) {
    card.classList.toggle("is-low", tone === "low");
    card.classList.toggle("is-critical", tone === "critical");
    card.classList.toggle("is-empty", tone === "empty");
    card.classList.toggle("is-charging", tone === "charging");
  }
  document.querySelectorAll("[data-power-preset]").forEach((button) => {
    const on = button.dataset.powerPreset === (charging ? "charging" : (tone === "healthy" ? "healthy" : "low"));
    button.classList.toggle("active", on);
    button.setAttribute("aria-pressed", on ? "true" : "false");
  });
  if (shell) {
    shell.classList.toggle("is-low", tone === "low");
    shell.classList.toggle("is-critical", tone === "critical");
    shell.classList.toggle("is-empty", tone === "empty");
    shell.classList.toggle("is-charging", tone === "charging");
  }
  if (shellText) {
    if (!session) shellText.textContent = "—";
    else if (charging) shellText.textContent = `充電 ${percent}%`;
    else if (tone === "empty") shellText.textContent = "沒電";
    else if (tone === "low" || tone === "critical") shellText.textContent = `偏低 ${percent}%`;
    else shellText.textContent = `${percent}%`;
  }
}

function setPowerPreset(preset) {
  if (!session) return;
  if (preset === "low") {
    device.batteryPercent = 14;
    device.batteryCharging = false;
    notify("已切到低電量。請看橘色提醒，並協助長輩用 Type-C 充電。");
  } else if (preset === "charging") {
    device.batteryCharging = true;
    if (readBatteryPercent(device.batteryPercent) < 20 || readBatteryPercent(device.batteryPercent) > 96) {
      device.batteryPercent = 64;
    }
    notify("已切到充電中。電量會慢慢回升。");
  } else {
    device.batteryPercent = BATTERY_DEFAULT_PERCENT;
    device.batteryCharging = false;
    notify("已切回充足電量，可對照低電量提醒。");
  }
  saveDevice();
  renderPower();
  logSim(`簡報電量示範：${preset}，目前 ${device.batteryPercent}%。`);
}

// 更新頂部裝置名稱、Wi-Fi 膠囊與狀態橫幅
function updateBanner() {
  renderPower();
  const title = document.getElementById("modeBannerTitle");
  const detail = document.getElementById("modeBannerDetail");
  const pill = document.getElementById("appConnStatus");
  const pillText = document.getElementById("appConnText");
  const bannerWifiBtn = document.getElementById("btnBannerConnectWifi");
  const activeDevLabel = document.getElementById("activeDeviceLabel");
  const deviceHeading = document.getElementById("device-heading");
  const incoming = latestIncoming();

  if (activeDevLabel) activeDevLabel.textContent = session ? device.name : DEFAULT_DEVICE_NAME;
  if (deviceHeading) deviceHeading.textContent = session ? device.name : DEFAULT_DEVICE_NAME;

  if (pill && pillText) {
    pillText.textContent = device.wifiConnected ? `已連上 ${device.wifiSsid}` : "未連上 Wi-Fi";
    pill.classList.toggle("is-online", device.wifiConnected);
  }
  if (bannerWifiBtn) {
    bannerWifiBtn.hidden = !session || device.wifiConnected;
  }
  syncDeliveryButtonsText();

  if (!title || !detail) return;
  if (!session) {
    title.textContent = "請先進入一個家庭";
    detail.textContent = "未登入時不會讀取任何家庭的訊息。";
    return;
  }
  if (!device.wifiConnected) {
    title.textContent = `「${device.name}」尚未連上 Wi-Fi`;
    detail.textContent = "點右上角 Wi-Fi 設定連線後，按裝置上的讀取才會更新紙面。";
    return;
  }
  if (incoming) {
    title.textContent = "有新訊息在等讀取";
    detail.textContent = "點一下讀取會把目前這一則標成已讀，並依送出順序換成下一則未讀。長按才是已確定收到。";
    return;
  }
  const current = activeMessages().find((item) => item.id === device.lastDisplayedMessageId);
  if (current && isDisplayed(current) && !current.confirmedAt) {
    title.textContent = "紙面已顯示這一則";
    detail.textContent = "沒有下一則時，點一下只維持已讀。長按約 0.8 秒即為已確定收到，紙面不會重刷。";
    return;
  }
  if (current && current.confirmedAt) {
    title.textContent = `${deviceReadPrefix()}已確定收到`;
    detail.textContent = "紙面維持這一則。";
    return;
  }
  title.textContent = "Wi-Fi 已連上";
  detail.textContent = "目前沒有待讀的新訊息。";
}

function deviceReadPrefix() {
  if (!device || device.name === DEFAULT_DEVICE_NAME || device.name === "客廳裝置") return "客廳";
  return device.name;
}

function appendRich(parent, body) {
  tokenize(body).forEach((part) => {
    if (part.type === "text") {
      parent.appendChild(document.createTextNode(part.text));
      return;
    }
    const img = document.createElement("img");
    img.className = "ink-icon";
    img.alt = part.label;
    img.src = `assets/icons/bwry/${part.id}.svg`;
    parent.appendChild(img);
  });
}

function paintPaper(message) {
  const host = document.getElementById("epaperContent");
  const screen = document.getElementById("epaperScreen");
  if (!host) return;
  host.replaceChildren();
  if (!message) {
    if (screen) screen.setAttribute("aria-label", "電子紙目前是空白的");
    return;
  }
  if (message.kind === "layout" && message.layout) {
    const sheet = buildLayoutSheet(message.layout, taipeiParts(new Date(message.sentAt)).stamp, message.author);
    host.appendChild(sheet);
    if (screen) screen.setAttribute("aria-label", "電子紙顯示發送時間與排版");
    return;
  }
  const look = inkStyle(message.color);
  const sheet = document.createElement("div");
  sheet.className = "epd-sheet";
  const time = document.createElement("div");
  time.className = "epd-time";
  time.textContent = taipeiParts(new Date(message.sentAt)).stamp;
  time.style.color = PAPER.black;
  time.style.borderBottomColor = look.rule;
  const body = document.createElement("div");
  body.className = "epd-body";
  if (look.band) body.classList.add("has-band");
  body.style.color = look.text;
  body.style.setProperty("--body-px", String(message.fontSize || 36));
  const font = fontById(message.fontId);
  body.style.fontFamily = font.css;
  body.style.fontWeight = String(message.fontWeight || 400);
  const inner = document.createElement("div");
  inner.className = "epd-body-inner";
  appendRich(inner, message.body);
  body.appendChild(inner);
  sheet.append(time, body);
  if (message.author) {
    const authorEl = document.createElement("div");
    authorEl.className = "epd-author";
    authorEl.textContent = `— ${message.author}`;
    sheet.appendChild(authorEl);
  }
  host.appendChild(sheet);
  if (screen) screen.setAttribute("aria-label", "電子紙顯示發送時間與訊息");
  requestAnimationFrame(() => fitBody(body, message.fontSize || 36));
}

function fitBody(bodyEl, chosen) {
  const inner = bodyEl.querySelector(".epd-body-inner");
  if (!inner) return;
  let size = chosen;
  const apply = () => bodyEl.style.setProperty("--body-px", String(size));
  apply();
  let guard = 0;
  while (guard < 16 && inner.scrollHeight > bodyEl.clientHeight + 1 && size > 16) {
    size -= 2;
    apply();
    guard += 1;
  }
}

function refreshPaper(message) {
  if (!canRefreshPaper()) {
    notify("電子紙電量已用盡，無法刷新紙面。請提醒長輩用 Type-C 充電。");
    logSim("刷新取消：電量 0%。");
    renderPower();
    return;
  }
  consumeRefreshPower();
  const overlay = document.getElementById("refreshOverlay");
  const word = document.getElementById("refreshWord");
  const button = document.getElementById("btnDeviceRead");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce || !overlay) {
    paintPaper(message);
    return;
  }
  refreshing = true;
  if (button) button.disabled = true;
  overlay.hidden = false;
  const totalSec = Math.round(REFRESH_DURATION_MS / 1000);
  let remainingSec = totalSec;
  if (word) word.textContent = `紙面更新中（${remainingSec}s）`;
  const phases = ["phase-black", "phase-red", "phase-yellow", "", "phase-black", "phase-yellow", "phase-red", "", "phase-black", ""];
  let step = 0;
  const timer = setInterval(() => {
    overlay.className = `refresh-overlay ${phases[step % phases.length] || ""}`;
    step += 1;
    remainingSec = Math.max(1, totalSec - step);
    if (word) word.textContent = `紙面更新中（${remainingSec}s）`;
  }, 1000);
  setTimeout(() => {
    clearInterval(timer);
    overlay.className = "refresh-overlay";
    overlay.hidden = true;
    if (word) word.textContent = `紙面更新中（${totalSec}s）`;
    paintPaper(message);
    refreshing = false;
    if (button) button.disabled = false;
  }, REFRESH_DURATION_MS);
}

function runBackgroundCheck(options = {}) {
  const result = document.getElementById("lastCheckResult");
  if (!session) {
    if (result) result.textContent = "尚未進入家庭";
    return "locked";
  }
  if (!device.wifiConnected) {
    if (result) result.textContent = "未連線，沒有檢查";
    if (!options.quiet) notify("裝置還沒連上 Wi-Fi，這次沒有收取訊息。");
    logSim("背景檢查跳過：未連上 Wi-Fi。");
    return "offline";
  }
  const incoming = latestIncoming();
  if (!incoming) {
    clearAlertState();
    if (result) result.textContent = "沒有新訊息";
    logSim("背景檢查：沒有新訊息。");
    return "none";
  }
  if (!canRefreshPaper()) {
    device.pendingMessageId = incoming.id;
    saveDevice();
    if (result) result.textContent = "電量不足，沒有換紙";
    logSim("背景檢查：電量已用盡，沒有亮燈、也沒有刷新。");
    if (!options.quiet) notify("電子紙電量已用盡，無法刷新紙面。請提醒長輩用 Type-C 充電。");
    updateBanner();
    return "nobattery";
  }
  if (device.alertedMessageId === incoming.id) {
    device.pendingMessageId = incoming.id;
    setLed(true);
    saveDevice();
    if (result) result.textContent = "同一則仍在等待，不再響";
    logSim("背景檢查：同一則仍待讀，不重複發聲。");
    updateBanner();
    return "repeat";
  }
  device.pendingMessageId = incoming.id;
  device.alertedMessageId = incoming.id;
  setLed(true);
  playMelody();

  // 上一則已確定收到（或紙面空白）時，依送出順序自動顯示下一則未讀
  const prevMsg = currentPaperMessage();
  const canAutoDisplay = !prevMsg || !!prevMsg.confirmedAt;

  if (canAutoDisplay) {
    const now = new Date().toISOString();
    incoming.readAt = now;
    incoming.displayedAt = now;
    device.lastDisplayedMessageId = incoming.id;
    saveMessages();
    saveDevice();
    refreshPaper(incoming);
    renderSent();
    if (result) result.textContent = "上一則已確定收到，已自動顯示下一則並亮燈響聲";
    logSim("背景檢查：上一則已確定收到，板子醒來依序顯示下一則未讀並亮燈響聲。");
    updateBanner();
    return "auto-displayed";
  }

  saveDevice();
  if (result) result.textContent = "上一則尚未確定收到，已亮燈並響一聲（不直接換紙）";
  logSim("背景檢查發現新訊息：上一則尚未確定收到，先亮燈響聲，紙面先不更新。");
  updateBanner();
  return "alert";
}

function markDisplayed(item, now) {
  if (!item) return;
  if (!item.readAt) item.readAt = now;
  if (!item.displayedAt) item.displayedAt = item.readAt || now;
}

function pressRead() {
  if (refreshing) return "busy";
  if (!session) {
    logSim("尚未進入家庭，讀取沒有作用。");
    return "locked";
  }
  playClick();
  pollRemaining = POLL_INTERVAL_SECONDS;
  renderPoll();
  if (!device.wifiConnected) {
    notify("尚未連上 Wi-Fi，按了讀取也不會更新紙面。");
    logSim("讀取失敗：未連上 Wi-Fi。");
    return "offline";
  }
  const prefix = deviceReadPrefix();
  const incoming = latestIncoming();
  const current = currentPaperMessage();
  if (incoming && !canRefreshPaper()) {
    notify("電子紙電量已用盡，無法刷新紙面。請提醒長輩用 Type-C 充電。");
    logSim("讀取失敗：電量 0%。");
    renderPower();
    return "nobattery";
  }
  const now = new Date().toISOString();
  if (current && !isDisplayed(current)) markDisplayed(current, now);
  if (incoming) {
    markDisplayed(incoming, now);
    device.lastDisplayedMessageId = incoming.id;
    device.pendingMessageId = null;
    device.alertedMessageId = null;
    setLed(false);
    saveMessages();
    saveDevice();
    refreshPaper(incoming);
    renderSent();
    renderGoals();
    updateBanner();
    openIsland(`${prefix}已讀取`, `${taipeiParts().hm} 紙面已更新`);
    notify(`${prefix}已讀取`);
    logSim("讀取：目前這一則已讀，紙面已換成下一則未讀。");
    return "updated";
  }
  clearAlertState();
  if (current) {
    markDisplayed(current, now);
    saveMessages();
    renderSent();
    renderGoals();
    updateBanner();
    notify("沒有下一則。紙面維持原樣。");
    logSim("讀取：已讀，沒有下一則，紙面維持原樣。");
    return "read";
  }
  notify("沒有新的訊息。紙面維持原樣。");
  logSim("讀取：沒有新訊息。");
  updateBanner();
  return "none";
}

function pressReadLong() {
  if (refreshing) return "busy";
  if (!session) {
    logSim("尚未進入家庭，長按沒有作用。");
    return "locked";
  }
  playClick();
  pollRemaining = POLL_INTERVAL_SECONDS;
  renderPoll();
  if (!device.wifiConnected) {
    notify("尚未連上 Wi-Fi，長按也不會更新狀態。");
    logSim("長按失敗：未連上 Wi-Fi。");
    return "offline";
  }
  const prefix = deviceReadPrefix();
  const current = currentPaperMessage();
  if (!current) {
    notify("紙面上還沒有訊息，長按沒有作用。");
    logSim("長按：紙面空白。");
    updateBanner();
    return "none";
  }
  const now = new Date().toISOString();
  markDisplayed(current, now);
  if (current.confirmedAt) {
    notify(`${prefix}這一則已經確定收到。`);
    logSim("長按：這一則先前已確定收到。");
    updateBanner();
    return "already-confirmed";
  }
  current.confirmedAt = now;
  saveMessages();
  renderSent();
  renderGoals();
  updateBanner();
  openIsland(`${prefix}已確定收到`, "紙面維持這一則");
  notify(`${prefix}已確定收到`);
  logSim("長按：已確定收到，紙面沒有重刷。");
  return "confirmed";
}

function clearReadPressTimer() {
  if (readPressTimer) {
    clearTimeout(readPressTimer);
    readPressTimer = null;
  }
}

function bindReadButton() {
  const button = document.getElementById("btnDeviceRead");
  if (!button) return;

  const endPress = (fromPointer) => {
    button.classList.remove("is-holding");
    if (!readPointerActive && !fromPointer) return;
    const wasLong = readLongFired;
    clearReadPressTimer();
    readPointerActive = false;
    readLongFired = false;
    if (wasLong) {
      readClickSuppress = true;
      return;
    }
    if (fromPointer) {
      readClickSuppress = true;
      pressRead();
    }
  };

  button.addEventListener("pointerdown", (event) => {
    if (event.button != null && event.button !== 0) return;
    if (button.disabled) return;
    readPointerActive = true;
    readLongFired = false;
    readClickSuppress = false;
    button.classList.add("is-holding");
    try { button.setPointerCapture(event.pointerId); } catch (err) { /* 部分環境不支援 */ }
    clearReadPressTimer();
    readPressTimer = setTimeout(() => {
      readPressTimer = null;
      if (!readPointerActive) return;
      readLongFired = true;
      button.classList.remove("is-holding");
      pressReadLong();
    }, READ_LONG_PRESS_MS);
  });
  button.addEventListener("pointerup", (event) => {
    if (event.button != null && event.button !== 0) return;
    endPress(true);
  });
  button.addEventListener("pointercancel", () => {
    button.classList.remove("is-holding");
    clearReadPressTimer();
    readPointerActive = false;
    readLongFired = false;
  });
  button.addEventListener("click", (event) => {
    if (readClickSuppress) {
      event.preventDefault();
      readClickSuppress = false;
      return;
    }
    pressRead();
  });
  button.addEventListener("contextmenu", (event) => event.preventDefault());
}

function openIsland(title, desc) {
  const island = document.getElementById("dynamicIsland");
  const titleEl = document.getElementById("diTitle");
  const descEl = document.getElementById("diDesc");
  if (titleEl) titleEl.textContent = title;
  if (descEl) descEl.textContent = desc;
  if (!island) return;
  island.classList.add("expanded");
  setTimeout(() => island.classList.remove("expanded"), 4200);
}

function sendFields(fields) {
  if (!session) {
    notify("請先註冊或登入一個家庭。");
    return null;
  }
  if (fields.kind === "layout") {
    const layout = exportLayout(fields.layout);
    if (!layoutHasContent(layout)) {
      notify("請先在畫布上打字、手繪或放貼圖，再送到客廳。");
      return null;
    }
    const message = makeMessage({ ...fields, deviceId: fields.deviceId || device.deviceId, kind: "layout", layout });
    messages.push(message);
    saveMessages();
    renderSent();
    updateBanner();
    notify("已記在這台裝置。紙面要等按讀取才會更新。");
    logSim("已送出一張排版卡，紙面未更新。");
    return message;
  }
  const message = makeMessage({ ...fields, deviceId: fields.deviceId || device.deviceId, kind: "quick" });
  if (!message.body) {
    notify("請先寫下要印在紙上的話。");
    return null;
  }
  messages.push(message);
  saveMessages();
  renderSent();
  renderDrawer();
  updateBanner();
  notify("已記在這台裝置。紙面要等按讀取才會更新。");
  logSim("已送出一則訊息，紙面未更新。");
  return message;
}

function resend(id) {
  const source = messages.find((item) => item.id === id) || FAMILY_MEMBER_SAMPLES.find((item) => item.id === id);
  if (!source) return;
  if (source.kind === "layout" && source.layout) {
    sendFields({ kind: "layout", title: source.title, author: source.author, layout: source.layout, origin: "quick", deviceId: device.deviceId });
    return;
  }
  sendFields({ ...source, kind: "quick", origin: "quick", layout: null, deviceId: device.deviceId });
}

function buildFlow(steps, currentId) {
  const order = steps.map((step) => step.id);
  const currentIndex = order.indexOf(currentId);
  const list = document.createElement("ol");
  list.className = "flow";
  list.setAttribute("aria-label", "狀態流程");
  steps.forEach((step, index) => {
    const item = document.createElement("li");
    item.dataset.step = step.id;
    if (index < currentIndex) item.classList.add("is-done");
    if (index === currentIndex) {
      item.classList.add("is-current");
      item.setAttribute("aria-current", "step");
    }
    if (index < currentIndex) {
      const mark = document.createElement("span");
      mark.className = "flow-mark";
      mark.setAttribute("aria-hidden", "true");
      mark.textContent = "✓ ";
      item.appendChild(mark);
    }
    item.appendChild(document.createTextNode(step.label));
    if (index === currentIndex) {
      const now = document.createElement("span");
      now.className = "flow-now";
      now.textContent = "目前";
      item.appendChild(now);
    }
    list.appendChild(item);
  });
  return list;
}

function messageFlow(item) {
  const steps = [];
  if (item.origin === "schedule") steps.push({ id: "scheduled", label: "已排程" });
  steps.push(
    { id: "sent", label: "已發送" },
    { id: "displayed", label: "已顯示" },
    { id: "confirmed", label: "已確定收到" }
  );
  return buildFlow(steps, stageOfMessage(item));
}

function pendingFlow() {
  return buildFlow([
    { id: "scheduled", label: "已排程" },
    { id: "sent", label: "已發送" },
    { id: "displayed", label: "已顯示" },
    { id: "confirmed", label: "已確定收到" }
  ], "scheduled");
}

// ============================================================================
// 排程判斷與狀態說明（支援單次指定日期時間、每天、每週、每月）
// ============================================================================

function formatScheduleRule(item) {
  if (item.scheduleType === "once") {
    return `指定時間 · ${item.runDate || "未填日期"} ${item.time}`;
  }
  if (item.scheduleType === "weekly") {
    const days = (item.weekdays || [1]).map((d) => `週${WEEKDAY_NAMES[d] || "一"}`).join("、");
    return `每週（${days}）· ${item.time}`;
  }
  if (item.scheduleType === "monthly") {
    return `每月 ${item.monthDay || 1} 日 · ${item.time}`;
  }
  return `每天 · ${item.time}`;
}

function isSchedulePending(item, rawNow = taipeiParts()) {
  const now = normalizeNowInput(rawNow);
  if (item.enabled === false) return false;
  if (item.scheduleType === "once") {
    if (item.completed) return false;
    return item.lastFiredDate !== now.date;
  }
  if (item.scheduleType === "weekly") {
    const todayMatch = (item.weekdays || []).includes(now.isoWeekday);
    if (todayMatch && item.lastFiredDate === now.date) return false;
    return true;
  }
  if (item.scheduleType === "monthly") {
    const targetDay = Math.min(Number(item.monthDay) || 1, now.lastDayOfMonth);
    if (now.dayNum === targetDay && item.lastFiredDate === now.date) return false;
    return true;
  }
  return item.lastFiredDate !== now.date;
}

function pendingSchedules(now = taipeiParts()) {
  return activeSchedules().filter((item) => isSchedulePending(item, now));
}

function scheduleStatus(item, rawNow = taipeiParts()) {
  const now = normalizeNowInput(rawNow);
  if (item.enabled === false) return "已暫停排程";
  if (item.scheduleType === "once") {
    if (item.completed) return `已於 ${item.lastFiredDate || item.runDate} 送出完畢`;
    if (item.runDate > now.date) return `將於 ${item.runDate} ${item.time} 送出`;
    if (item.runDate === now.date && item.time > now.hm) return "今天到點會送出";
    return "指定時間已過，可修改時間或立即送出";
  }
  if (item.scheduleType === "weekly") {
    const todayHit = (item.weekdays || []).includes(now.isoWeekday);
    if (todayHit && item.lastFiredDate === now.date) return "本週今日已送出，下個排定日繼續";
    if (todayHit && item.time > now.hm) return "今天到點會送出";
    return "依每週排定星期自動送出";
  }
  if (item.scheduleType === "monthly") {
    const targetDay = Math.min(Number(item.monthDay) || 1, now.lastDayOfMonth);
    if (now.dayNum === targetDay && item.lastFiredDate === now.date) return "本月已送出，下個月繼續";
    if (now.dayNum === targetDay && item.time > now.hm) return "今天到點會送出";
    return `每月 ${item.monthDay || 1} 日到點自動送出`;
  }
  if (item.lastFiredDate === now.date) return "今天已送出，明天繼續";
  if (item.time > now.hm) return "今天到點會送出";
  return "今天時間已過，明天到點才送";
}

function shouldScheduleFireAt(item, now) {
  if (item.enabled === false || item.completed) return false;
  if (item.time !== now.hm || item.lastFiredDate === now.date) return false;
  if (item.scheduleType === "once") {
    return item.runDate === now.date;
  }
  if (item.scheduleType === "weekly") {
    return Array.isArray(item.weekdays) && item.weekdays.includes(now.isoWeekday);
  }
  if (item.scheduleType === "monthly") {
    const targetDay = Math.min(Number(item.monthDay) || 1, now.lastDayOfMonth);
    return now.dayNum === targetDay;
  }
  return true;
}

function checkSchedules(rawNow = taipeiParts()) {
  if (!session) return;
  const now = normalizeNowInput(rawNow);
  let changed = false;
  schedules.forEach((item) => {
    if (shouldScheduleFireAt(item, now)) {
      item.lastFiredDate = now.date;
      if (item.scheduleType === "once") item.completed = true;
      const message = makeMessage({ ...item, origin: "schedule", deviceId: item.deviceId });
      if (message.body || (message.kind === "layout" && message.layout)) {
        messages.push(message);
        changed = true;
      }
    }
  });
  const digestSent = maybeFireWeeklyDigest(now);
  if (!changed && !digestSent) return;
  saveSchedules();
  saveMessages();
  renderSent();
  renderGoals();
  updateBanner();
  if (digestSent && !changed) logSim("週日 20:00，已整理目標進度並送出一張回饋卡。");
  else if (changed) logSim("排程到點，已產生一則雲端待讀訊息。");
  // 若目前裝置已連上 Wi-Fi，立即喚醒板子檢查（上一則已讀就直接顯示＋亮燈響聲；未讀則只亮燈響聲不換紙）
  if (device.wifiConnected) {
    runBackgroundCheck({ quiet: true });
  }
}

const STAGE_LABEL = { sent: "已發送", displayed: "已顯示", confirmed: "已確定收到" };

function buildScheduleCard(item, now) {
  const card = document.createElement("article");
  card.className = "sent-card is-scheduled";
  card.dataset.scheduleId = item.id;

  const isPending = isSchedulePending(item, now);
  if (isPending) card.appendChild(pendingFlow());

  const tagRow = document.createElement("div");
  const ruleTag = document.createElement("span");
  ruleTag.className = `schedule-tag ${item.enabled === false ? "is-paused" : ""}`;
  ruleTag.textContent = formatScheduleRule(item);
  tagRow.appendChild(ruleTag);

  if (item.kind === "layout") {
    const layoutBadge = document.createElement("span");
    layoutBadge.className = "layout-tag";
    layoutBadge.textContent = "排版卡";
    tagRow.appendChild(layoutBadge);
  }
  card.appendChild(tagRow);

  if (isPending) {
    const note = document.createElement("p");
    note.className = "flow-note";
    note.textContent = "還沒送出，只是已排程";
    card.appendChild(note);
  }

  const heading = document.createElement("h4");
  heading.textContent = `${item.time} ${item.title || "未寫標題"}`;
  card.appendChild(heading);

  if (item.kind === "layout" && item.layout) {
    const preview = document.createElement("div");
    preview.className = "sent-layout-preview";
    preview.appendChild(buildLayoutSheet(item.layout, formatScheduleRule(item)));
    card.appendChild(preview);
  }

  const body = document.createElement("p");
  appendRich(body, item.body);
  card.appendChild(body);

  const meta = document.createElement("p");
  meta.className = "sent-meta";
  meta.textContent = `${scheduleStatus(item, now)} · ${fontById(item.fontId).label}`;
  card.appendChild(meta);

  const actions = document.createElement("div");
  actions.className = "sent-actions";
  actions.appendChild(actionButton("修改排程", () => editScheduleInComposer(item.id)));
  if (!item.completed) {
    actions.appendChild(actionButton(item.enabled === false ? "啟用排程" : "暫停排程", () => toggleScheduleEnabled(item.id)));
  }
  actions.appendChild(actionButton("立即送出一次", () => fireScheduleOnceNow(item.id)));
  actions.appendChild(actionButton("刪除排程", () => removeSchedule(item.id)));
  card.appendChild(actions);

  return card;
}

function renderSent() {
  const list = document.getElementById("sentList");
  const now = taipeiParts();
  const devMessages = activeMessages();
  const devSchedules = activeSchedules();
  const pending = pendingSchedules(now);

  const sent = document.getElementById("statSent");
  const scheduled = document.getElementById("statScheduled");
  const displayed = document.getElementById("statDisplayed");
  const confirmed = document.getElementById("statConfirmed");
  if (scheduled) scheduled.textContent = String(pending.length);
  if (sent) sent.textContent = String(devMessages.filter((item) => !isDisplayed(item)).length);
  if (displayed) displayed.textContent = String(devMessages.filter((item) => isDisplayed(item) && !item.confirmedAt).length);
  if (confirmed) confirmed.textContent = String(devMessages.filter((item) => item.confirmedAt).length);
  if (!list) return;
  list.replaceChildren();

  // 若選擇「已排程」資料夾，集中列出這台裝置的所有排程供檢視、修改與啟停
  if (sentFilter === "scheduled") {
    if (!devSchedules.length) {
      const empty = document.createElement("p");
      empty.className = "empty-note";
      empty.textContent = "目前還沒有建立任何排程。可在「留言卡」下方選擇指定時間或固定排程。";
      list.appendChild(empty);
      return;
    }
    [...devSchedules].sort((a, b) => String(a.time).localeCompare(String(b.time))).forEach((item) => {
      list.appendChild(buildScheduleCard(item, now));
    });
    return;
  }

  const visible = [...devMessages].sort((a, b) => String(b.sentAt).localeCompare(String(a.sentAt))).filter((item) => {
    if (sentFilter === "favorite") return item.folder === "favorite";
    if (sentFilter === "important") return item.folder === "important";
    return true;
  });

  if (sentFilter === "all") {
    [...pending].sort((a, b) => String(a.time).localeCompare(String(b.time))).forEach((item) => {
      list.appendChild(buildScheduleCard(item, now));
    });
  }

  if (!visible.length && (sentFilter !== "all" || !pending.length)) {
    const empty = document.createElement("p");
    empty.className = "empty-note";
    empty.textContent = devMessages.length ? "這個資料夾還沒有訊息。" : "還沒有送出過的訊息。";
    list.appendChild(empty);
    return;
  }

  visible.forEach((item) => {
    const card = document.createElement("article");
    card.className = "sent-card";
    card.dataset.id = item.id;
    card.dataset.stage = stageOfMessage(item);
    const heading = document.createElement("h4");
    heading.textContent = item.title || "未寫標題";
    const body = document.createElement("p");
    appendRich(body, item.body);
    const meta = document.createElement("p");
    meta.className = "sent-meta";
    const font = fontById(item.fontId);
    const folderName = item.folder === "favorite" ? "常用" : (item.folder === "important" ? "重要" : "未分類");
    meta.textContent = `${taipeiParts(new Date(item.sentAt)).stamp} · ${STAGE_LABEL[stageOfMessage(item)]} · ${font.label} · ${folderName}`;
    const actions = document.createElement("div");
    actions.className = "sent-actions";
    actions.append(
      actionButton("收入常用", () => setFolder(item.id, "favorite")),
      actionButton("收入重要", () => setFolder(item.id, "important")),
      actionButton("移出資料夾", () => setFolder(item.id, null)),
      actionButton("重發", () => resend(item.id)),
      actionButton("刪除", () => removeMessage(item.id))
    );
    if (item.kind === "layout" && item.layout) {
      const tag = document.createElement("p");
      tag.className = "layout-tag";
      tag.textContent = "排版卡";
      const preview = document.createElement("div");
      preview.className = "sent-layout-preview";
      preview.appendChild(buildLayoutSheet(item.layout, taipeiParts(new Date(item.sentAt)).stamp));
      actions.appendChild(actionButton("載入排版", () => loadLayoutMessage(item.id)));
      card.append(messageFlow(item), tag, heading, preview, body, meta, actions);
    } else {
      card.append(messageFlow(item), heading, body, meta, actions);
    }
    list.appendChild(card);
  });
}

function actionButton(label, onClick) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "btn-sm";
  button.textContent = label;
  button.addEventListener("click", onClick);
  return button;
}

function setFolder(id, folder) {
  const item = messages.find((message) => message.id === id);
  if (!item) return;
  item.folder = folder;
  saveMessages();
  renderSent();
  renderDrawer();
}

function saveDrawerSampleFavs() {
  if (!session) return;
  localStorage.setItem(accountDrawerFavKey(session.accountId), JSON.stringify(drawerSampleFavIds));
}

function toggleDrawerFavorite(entry) {
  if (entry.isSample) {
    if (drawerSampleFavIds.includes(entry.id)) {
      drawerSampleFavIds = drawerSampleFavIds.filter((x) => x !== entry.id);
      notify("已從收藏夾移出。");
    } else {
      drawerSampleFavIds.push(entry.id);
      notify("已加入收藏夾，隨時可一鍵重發。");
    }
    saveDrawerSampleFavs();
    renderDrawer();
    return;
  }
  const target = messages.find((m) => m.id === entry.id);
  if (!target) return;
  const next = target.folder === "favorite" ? null : "favorite";
  target.folder = next;
  saveMessages();
  renderSent();
  renderDrawer();
  notify(next ? "已加入收藏夾，隨時可一鍵重發。" : "已從收藏夾移出。");
}

function loadEntryIntoDesigner(entry) {
  if (!entry) return;
  if (entry.kind === "layout" && entry.layout) {
    loadLayoutMessage(entry.id);
    return;
  }
  // 將文字訊息載入小畫家畫布成為可編輯大字文字框
  pushLayoutUndo();
  layoutElements = [{
    id: newLayoutElId(),
    type: "text",
    x: 40,
    y: 44,
    w: 520,
    h: 260,
    text: entry.body || "",
    fontId: entry.fontId || "noto-sans",
    size: clampNum(Number(entry.fontSize) || 38, 16, 140),
    weight: Number(entry.fontWeight) || 700,
    color: entry.color || PAPER.black,
    align: "center"
  }];
  layoutSelectedId = layoutElements[0].id;
  draft.author = entry.author || "";
  const authorInput = document.getElementById("designAuthor");
  if (authorInput) authorInput.value = draft.author;
  updatePaintMetaLabels();
  renderLayoutBoard();
  saveLayoutDraft();
  showTab("tab-designer");
  notify("已將這則留言載入畫布，可修改後發送。");
}

function buildDrawerCard(entry, options = {}) {
  const card = document.createElement("article");
  card.className = "sent-card drawer-card";
  card.dataset.drawerId = entry.id;

  const topRow = document.createElement("div");
  topRow.className = "drawer-card-head";

  const memberBadge = document.createElement("span");
  memberBadge.className = `drawer-member-badge ${entry.isSample ? "is-other" : "is-self"}`;
  memberBadge.textContent = entry.author ? `👤 ${entry.author}` : "👤 家庭成員（未署名）";
  topRow.appendChild(memberBadge);

  const devBadge = document.createElement("span");
  devBadge.className = "drawer-device-badge";
  devBadge.textContent = entry.deviceName || DEFAULT_DEVICE_NAME;
  topRow.appendChild(devBadge);

  const isFav = entry.isSample
    ? drawerSampleFavIds.includes(entry.id)
    : entry.folder === "favorite";

  if (options.showLongTag && (entry.body || "").length >= 30) {
    const longTag = document.createElement("span");
    longTag.className = "drawer-long-badge";
    longTag.textContent = "長篇留言";
    topRow.appendChild(longTag);
  }
  card.appendChild(topRow);

  if (entry.kind === "layout" && entry.layout) {
    const preview = document.createElement("div");
    preview.className = "sent-layout-preview";
    preview.appendChild(buildLayoutSheet(entry.layout, taipeiParts(new Date(entry.sentAt)).stamp));
    card.appendChild(preview);
  }

  const body = document.createElement("p");
  body.className = "drawer-body";
  appendRich(body, entry.body || "（空白版面）");
  card.appendChild(body);

  const meta = document.createElement("p");
  meta.className = "sent-meta";
  const stamp = entry.sentAt ? taipeiParts(new Date(entry.sentAt)).stamp : "";
  meta.textContent = `${stamp}${entry.isSample ? " · 其他成員紀錄" : " · 本家庭紀錄"}`;
  card.appendChild(meta);

  const actions = document.createElement("div");
  actions.className = "sent-actions";
  actions.append(
    actionButton(`重發到「${device.name}」`, () => {
      resend(entry.id);
    }),
    actionButton("載入編輯", () => loadEntryIntoDesigner(entry)),
    actionButton(isFav ? "★ 已收藏" : "☆ 收藏", () => toggleDrawerFavorite(entry))
  );
  card.appendChild(actions);

  return card;
}

function getAllFamilyDrawerEntries() {
  const devMap = new Map(devices.map((d) => [d.deviceId, d.name]));
  const realEntries = messages.map((m) => ({
    ...m,
    isSample: false,
    deviceName: devMap.get(m.deviceId) || DEFAULT_DEVICE_NAME
  }));
  const sampleEntries = FAMILY_MEMBER_SAMPLES.map((s) => ({ ...s }));
  return [...realEntries, ...sampleEntries].sort((a, b) => String(b.sentAt).localeCompare(String(a.sentAt)));
}

function renderDrawer() {
  const membersPanel = document.getElementById("drawerMembersPanel");
  const favPanel = document.getElementById("drawerFavoritesPanel");
  const memberFiltersEl = document.getElementById("drawerMemberFilters");
  const membersList = document.getElementById("drawerMembersList");
  const favList = document.getElementById("drawerFavoritesList");
  const favCountEl = document.getElementById("drawerFavCount");

  const allEntries = getAllFamilyDrawerEntries();
  const favEntries = allEntries.filter((e) => (e.isSample ? drawerSampleFavIds.includes(e.id) : e.folder === "favorite"));

  if (favCountEl) favCountEl.textContent = String(favEntries.length);

  document.querySelectorAll("#drawerSubtabs .filter-chip").forEach((chip) => {
    const active = chip.dataset.drawerTab === drawerSubTab;
    chip.classList.toggle("active", active);
    chip.setAttribute("aria-selected", active ? "true" : "false");
  });

  if (membersPanel) membersPanel.hidden = drawerSubTab !== "members";
  if (favPanel) favPanel.hidden = drawerSubTab !== "favorites";

  if (memberFiltersEl) {
    const memberNames = [...new Set(allEntries.map((e) => e.author || "未署名"))];
    if (drawerMemberFilter !== "all" && !memberNames.includes(drawerMemberFilter)) {
      drawerMemberFilter = "all";
    }
    memberFiltersEl.replaceChildren();
    const makeChip = (val, label) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `filter-chip ${drawerMemberFilter === val ? "active" : ""}`;
      btn.dataset.member = val;
      btn.textContent = label;
      btn.addEventListener("click", () => {
        drawerMemberFilter = val;
        renderDrawer();
      });
      return btn;
    };
    memberFiltersEl.appendChild(makeChip("all", "全部成員"));
    memberNames.forEach((name) => {
      memberFiltersEl.appendChild(makeChip(name, name));
    });
  }

  if (membersList) {
    membersList.replaceChildren();
    const filtered = drawerMemberFilter === "all"
      ? allEntries
      : allEntries.filter((e) => (e.author || "未署名") === drawerMemberFilter);
    if (!filtered.length) {
      const empty = document.createElement("p");
      empty.className = "empty-note";
      empty.textContent = "目前還沒有這位成員的留言紀錄。";
      membersList.appendChild(empty);
    } else {
      filtered.forEach((entry) => membersList.appendChild(buildDrawerCard(entry, { showLongTag: true })));
    }
  }

  if (favList) {
    favList.replaceChildren();
    if (!favEntries.length) {
      const empty = document.createElement("p");
      empty.className = "empty-note";
      empty.textContent = "收藏夾目前是空的。可在「家庭成員紀錄」點「☆ 收藏」，或在「已發送」點「收入常用」把常用或長篇留言存進來，隨時一鍵重發。";
      favList.appendChild(empty);
    } else {
      favEntries.forEach((entry) => favList.appendChild(buildDrawerCard(entry, { showLongTag: true })));
    }
  }
}

function removeMessage(id) {
  messages = messages.filter((item) => item.id !== id);
  if (device.pendingMessageId === id || device.alertedMessageId === id) {
    const incoming = latestIncoming();
    if (!incoming || incoming.id !== device.alertedMessageId) clearAlertState();
  }
  saveMessages();
  renderSent();
  renderDrawer();
  updateBanner();
}

function toggleScheduleEnabled(id) {
  const target = activeSchedules().find((item) => item.id === id);
  if (!target) return;
  target.enabled = target.enabled === false;
  saveSchedules();
  renderSent();
  notify(target.enabled ? "排程已恢復啟用。" : "排程已暫停。");
}

function fireScheduleOnceNow(id) {
  const target = activeSchedules().find((item) => item.id === id);
  if (!target) return;
  sendFields({ ...target, origin: "quick", deviceId: device.deviceId });
}

function removeSchedule(id) {
  schedules = schedules.filter((entry) => entry.id !== id);
  if (editingScheduleId === id) cancelScheduleEdit();
  saveSchedules();
  renderSent();
  notify("排程已刪除。");
}

// 將已建立的排程載回「留言卡」統一編輯器修改
function editScheduleInComposer(id) {
  const target = activeSchedules().find((item) => item.id === id);
  if (!target) return;
  editingScheduleId = target.id;

  setAuthorValue(target.author || "");
  loadElementsIntoCanvas(target);

  if (target.scheduleType === "once") {
    setDeliveryMode("once");
    document.getElementById("scheduleOnceDate").value = target.runDate || taipeiParts().date;
    document.getElementById("scheduleOnceTime").value = target.time || "09:00";
  } else {
    setDeliveryMode("repeat");
    setRepeatCycle(target.scheduleType);
    selectedWeekdays = Array.isArray(target.weekdays) && target.weekdays.length ? [...target.weekdays] : [1];
    syncWeekdayButtons();
    const monthSelect = document.getElementById("repeatMonthDay");
    if (monthSelect) monthSelect.value = String(target.monthDay || 1);
    document.getElementById("scheduleRepeatTime").value = target.time || "09:00";
  }

  const banner = document.getElementById("editingScheduleBanner");
  const desc = document.getElementById("editingScheduleDesc");
  if (banner) banner.hidden = false;
  if (desc) desc.textContent = formatScheduleRule(target);
  syncDeliveryButtonsText();
  showTab("tab-designer");
  notify("已把排程載回留言卡，修改後點儲存即可更新。");
}

function cancelScheduleEdit() {
  editingScheduleId = null;
  const banner = document.getElementById("editingScheduleBanner");
  if (banner) banner.hidden = true;
  setDeliveryMode("now");
  syncDeliveryButtonsText();
}

// ============================================================================
// 留言卡統一發送／排程控制
// ============================================================================

function setDeliveryMode(mode) {
  deliveryMode = ["now", "once", "repeat"].includes(mode) ? mode : "now";
  document.querySelectorAll("#deliveryModeSelector button").forEach((btn) => {
    const active = btn.dataset.delivery === deliveryMode;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-checked", active ? "true" : "false");
  });
  const nowPanel = document.getElementById("deliveryNowPanel");
  const oncePanel = document.getElementById("deliveryOncePanel");
  const repeatPanel = document.getElementById("deliveryRepeatPanel");
  if (nowPanel) nowPanel.hidden = deliveryMode !== "now";
  if (oncePanel) oncePanel.hidden = deliveryMode !== "once";
  if (repeatPanel) repeatPanel.hidden = deliveryMode !== "repeat";

  if (deliveryMode === "once") {
    const dateInput = document.getElementById("scheduleOnceDate");
    if (dateInput && !dateInput.value) dateInput.value = taipeiParts().date;
  }
  syncDeliveryButtonsText();
}

function setRepeatCycle(cycle) {
  repeatCycle = ["daily", "weekly", "monthly"].includes(cycle) ? cycle : "daily";
  document.querySelectorAll("#repeatCycleSelector button").forEach((btn) => {
    const active = btn.dataset.repeat === repeatCycle;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-checked", active ? "true" : "false");
  });
  const weeklyBox = document.getElementById("repeatWeeklyBox");
  const monthlyBox = document.getElementById("repeatMonthlyBox");
  if (weeklyBox) weeklyBox.hidden = repeatCycle !== "weekly";
  if (monthlyBox) monthlyBox.hidden = repeatCycle !== "monthly";
  syncDeliveryButtonsText();
}

function syncWeekdayButtons() {
  document.querySelectorAll("#weekdayPicker .weekday-chip").forEach((btn) => {
    const day = Number(btn.dataset.day);
    const active = selectedWeekdays.includes(day);
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-pressed", active ? "true" : "false");
  });
}

function syncDeliveryButtonsText() {
  const devName = session ? device.name : DEFAULT_DEVICE_NAME;
  const topQuickBtn = document.getElementById("btnSendDesign");
  const topLayoutBtn = document.getElementById("btnSendLayout");
  const bottomBtn = document.getElementById("btnSendBottom");

  let shortLabel = `送到${devName}`;
  let fullLabel = `立即送到「${devName}」`;

  if (editingScheduleId && deliveryMode !== "now") {
    shortLabel = "儲存排程修改";
    fullLabel = "儲存排程修改";
  } else if (deliveryMode === "once") {
    shortLabel = "預約指定時間";
    fullLabel = `預約指定時間送到「${devName}」`;
  } else if (deliveryMode === "repeat") {
    shortLabel = "建立固定排程";
    fullLabel = `建立固定排程（${devName}）`;
  }

  if (topQuickBtn) topQuickBtn.textContent = shortLabel;
  if (topLayoutBtn) topLayoutBtn.textContent = shortLabel;
  if (bottomBtn) bottomBtn.textContent = fullLabel;

  // 同步更新工具按鈕上的發送時間摘要
  const schLabel = document.getElementById("toolLabelSchedule");
  if (schLabel) {
    if (deliveryMode === "once") schLabel.textContent = "🕒 指定時間";
    else if (deliveryMode === "repeat") {
      const cycleName = repeatCycle === "weekly" ? "每週" : (repeatCycle === "monthly" ? "每月" : "每天");
      schLabel.textContent = `🕒 ${cycleName}`;
    } else {
      schLabel.textContent = "🕒 立刻發送";
    }
  }
}

function readDraftFromForm() {
  draft.title = "";
  draft.body = document.getElementById("designBody")?.value || "";
  draft.author = document.getElementById("designAuthor")?.value || "";
}

// 統一送出入口：同時處理文字留言／排版設計 × 立即發送／指定時間／固定排程
function submitUnifiedCard() {
  if (!session) {
    notify("請先註冊或登入一個家庭。");
    return;
  }
  readDraftFromForm();
  let payload;

  if (cardMode === "layout") {
    const layout = exportLayout({ elements: layoutElements });
    if (!layoutHasContent(layout)) {
      notify("請先在畫布上打字、手繪或放貼圖，再送到客廳。");
      return;
    }
    payload = {
      kind: "layout",
      title: withoutEmoji(draft.title).trim(),
      body: layoutSummary(layout),
      author: withoutEmoji(draft.author).trim(),
      color: PAPER.black,
      fontId: "noto-sans",
      fontSize: 26,
      fontWeight: 400,
      layout
    };
  } else {
    const cleaned = withoutEmoji(draft.body);
    let strippedEmoji = false;
    if (cleaned !== draft.body) {
      draft.body = cleaned;
      document.getElementById("designBody").value = cleaned;
      strippedEmoji = true;
    }
    if (!cleaned.trim()) {
      notify(strippedEmoji ? "彩色符號不會印上紙，已拿掉。請改用四色圖示。" : "請先寫下要印在紙上的話。");
      drawPreview();
      return;
    }
    payload = {
      kind: "quick",
      title: withoutEmoji(draft.title).trim(),
      body: cleaned.trim(),
      author: withoutEmoji(draft.author).trim(),
      color: draft.color,
      fontId: draft.fontId,
      fontSize: draft.fontSize,
      fontWeight: draft.fontWeight,
      layout: null
    };
  }

  // 1. 立即發送
  if (deliveryMode === "now") {
    if (editingScheduleId) cancelScheduleEdit();
    const sent = sendFields({ ...payload, origin: "quick", deviceId: device.deviceId });
    if (sent) clearCanvasAfterSend();
    return;
  }

  // 2. 指定單次日期與時間
  if (deliveryMode === "once") {
    const runDate = document.getElementById("scheduleOnceDate")?.value || "";
    const time = document.getElementById("scheduleOnceTime")?.value || "";
    if (!runDate || !time) {
      notify("請填寫指定的發送日期與時間。");
      return;
    }
    upsertScheduleRecord({
      ...payload,
      scheduleType: "once",
      runDate,
      time,
      weekdays: [1],
      monthDay: 1
    });
    clearCanvasAfterSend();
    return;
  }

  // 3. 固定週期排程（每天／每週／每月）
  const time = document.getElementById("scheduleRepeatTime")?.value || "";
  if (!time) {
    notify("請填寫固定排程的發送時間。");
    return;
  }
  if (repeatCycle === "weekly" && !selectedWeekdays.length) {
    notify("每週排程請至少選擇一個星期幾。");
    return;
  }
  const monthDay = Number(document.getElementById("repeatMonthDay")?.value) || 1;
  upsertScheduleRecord({
    ...payload,
    scheduleType: repeatCycle,
    runDate: "",
    time,
    weekdays: [...selectedWeekdays].sort((a, b) => a - b),
    monthDay
  });
  clearCanvasAfterSend();
}

// 送出或建立排程後清空畫布，方便寫下一張；按復原可找回剛剛的內容
function clearCanvasAfterSend() {
  if (!layoutElements.length) return;
  const before = snapshotElements();
  layoutElements = [];
  layoutSelectedId = null;
  pushPast(before);
  renderLayout();
  saveLayoutDraft();
}

function upsertScheduleRecord(spec) {
  const existingIndex = editingScheduleId
    ? schedules.findIndex((item) => item.id === editingScheduleId && item.deviceId === device.deviceId)
    : -1;

  const record = sanitizeSchedule({
    id: existingIndex >= 0 ? schedules[existingIndex].id : newId(),
    deviceId: device.deviceId,
    ...spec,
    enabled: true,
    completed: false,
    lastFiredDate: null
  }, device.deviceId);

  if (existingIndex >= 0) {
    schedules[existingIndex] = record;
    cancelScheduleEdit();
    saveSchedules();
    renderSent();
    checkSchedules();
    notify(`已更新排程（${formatScheduleRule(record)}）。`);
    return;
  }

  schedules.push(record);
  saveSchedules();
  renderSent();
  checkSchedules();
  notify(`排程已建立（${formatScheduleRule(record)}）。到點會送出，紙面仍要按讀取。`);
}

function loadPaperIntoDraft() {
  const current = activeMessages().find((item) => item.id === device.lastDisplayedMessageId);
  if (!current) {
    notify("紙上還沒有訊息。");
    return;
  }
  setAuthorValue(current.author || "");
  loadElementsIntoCanvas(current);
  notify("已把紙上那一則載回畫布。");
}

// 小畫家：設定署名欄位並同步預覽與按鈕文字
function setAuthorValue(value) {
  const field = document.getElementById("designAuthor");
  if (field) field.value = value || "";
  field?.dispatchEvent(new Event("input"));
}

// 小畫家：把一則訊息或排程（排版卡或舊版文字卡）載回畫布
function loadElementsIntoCanvas(source) {
  const before = snapshotElements();
  if (source.kind === "layout" && source.layout) {
    layoutElements = normalizeElements(source.layout.elements);
  } else {
    const look = inkStyle(source.color);
    const el = normalizeElement({
      id: newId(),
      type: "text",
      text: source.body || "",
      x: 20, y: 20, w: BOARD_W - 40, h: BOARD_H - 40,
      fontId: source.fontId,
      fontSize: source.fontSize || 42,
      fontWeight: source.fontWeight || 700,
      color: look.text,
      align: "center",
      fill: look.band || "none",
      stroke: "none",
      strokeWidth: 0
    });
    layoutElements = el ? [el] : [];
  }
  layoutSelectedId = null;
  pushPast(before);
  showTab("tab-designer");
  showCardMode("layout");
  saveLayoutDraft();
}

function syncSizeControls() {
  const size = clampNum(draft.fontSize || 36, 16, 140);
  draft.fontSize = size;
  const input = document.getElementById("fontSizeInput");
  const range = document.getElementById("fontSizeRange");
  const label = document.getElementById("toolLabelFont");
  if (input) input.value = String(size);
  if (range) range.value = String(size);
  if (label) label.textContent = `字體 ${size}px`;
}

function syncInkControls() {
  let activeLabel = "墨黑";
  document.querySelectorAll("#inkPicker .ink-choice").forEach((button) => {
    const on = button.dataset.color.toUpperCase() === String(draft.color).toUpperCase();
    button.classList.toggle("active", on);
    button.setAttribute("aria-checked", on ? "true" : "false");
    if (on) activeLabel = button.textContent.trim();
  });
  const inkLabel = document.getElementById("toolLabelInk");
  if (inkLabel) inkLabel.textContent = `用色 ${activeLabel}`;
}

function syncFontControls() {
  const font = fontById(draft.fontId);
  if (!font.weights.includes(Number(draft.fontWeight))) draft.fontWeight = font.weights[0];
  const note = document.getElementById("fontNote");
  if (note) note.textContent = font.note || "";
  const group = document.getElementById("fontWeightSelector");
  if (!group) return;
  group.replaceChildren();
  const weightLabel = document.getElementById("fontWeightLabel");
  if (font.weights.length < 2) {
    group.hidden = true;
    if (weightLabel) weightLabel.hidden = true;
    return;
  }
  group.hidden = false;
  if (weightLabel) weightLabel.hidden = false;
  font.weights.forEach((weight) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "font-chip";
    button.dataset.weight = String(weight);
    button.textContent = font.weightLabels[weight];
    button.classList.toggle("active", Number(draft.fontWeight) === weight);
    button.addEventListener("click", () => {
      draft.fontWeight = weight;
      syncFontControls();
      drawPreview();
    });
    group.appendChild(button);
  });
}

function fillFontSelect(select, selected) {
  if (!select) return;
  select.replaceChildren();
  FONTS.forEach((font) => {
    const option = document.createElement("option");
    option.value = font.id;
    option.textContent = font.label;
    select.appendChild(option);
  });
  select.value = selected || "noto-sans";
}

function fillMonthDaySelect() {
  const select = document.getElementById("repeatMonthDay");
  if (!select) return;
  select.replaceChildren();
  for (let d = 1; d <= 31; d += 1) {
    const opt = document.createElement("option");
    opt.value = String(d);
    opt.textContent = `每月 ${d} 日`;
    select.appendChild(opt);
  }
  select.value = String(taipeiParts().dayNum);
}

function buildIconPicker() {
  const host = document.getElementById("iconPicker");
  if (!host) return;
  ICONS.forEach((icon) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "icon-btn";
    button.setAttribute("aria-label", icon.label);
    const img = document.createElement("img");
    img.src = `assets/icons/bwry/${icon.id}.svg`;
    img.alt = "";
    button.appendChild(img);
    button.addEventListener("click", () => insertIcon(icon));
    host.appendChild(button);
    const image = new Image();
    image.onload = () => drawPreview();
    image.src = img.src;
    iconImages[icon.id] = image;
  });
}

function insertIcon(icon) {
  const field = document.getElementById("designBody");
  const start = field.selectionStart ?? field.value.length;
  const end = field.selectionEnd ?? field.value.length;
  field.value = `${field.value.slice(0, start)}${icon.token}${field.value.slice(end)}`;
  const caret = start + icon.token.length;
  field.focus();
  field.setSelectionRange(caret, caret);
  draft.body = field.value;
  drawPreview();
}

function wrapParts(ctx, parts, maxWidth, fontSize) {
  const iconW = fontSize * 1.15;
  const lines = [];
  let line = [];
  let width = 0;
  function breakLine() {
    lines.push(line);
    line = [];
    width = 0;
  }
  function add(item, itemWidth) {
    if (line.length && width + itemWidth > maxWidth) breakLine();
    line.push(item);
    width += itemWidth;
  }
  parts.forEach((part) => {
    if (part.type === "icon") {
      add(part, iconW);
      return;
    }
    let buf = "";
    Array.from(part.text).forEach((ch) => {
      if (ch === "\n") {
        if (buf) add({ type: "text", text: buf }, ctx.measureText(buf).width);
        buf = "";
        breakLine();
        return;
      }
      const trial = buf + ch;
      if (buf && width + ctx.measureText(trial).width > maxWidth) {
        add({ type: "text", text: buf }, ctx.measureText(buf).width);
        buf = ch;
        return;
      }
      buf = trial;
    });
    if (buf) add({ type: "text", text: buf }, ctx.measureText(buf).width);
  });
  if (line.length) lines.push(line);
  return lines.filter((entry, index) => entry.length || index < lines.length - 1);
}

function drawPreview() {
  paintPreviewCanvas();
  const font = fontById(draft.fontId);
  const family = cssFamily(font);
  document.fonts?.load?.(`${draft.fontWeight || 400} 48px "${family}"`)?.then?.(() => {
    paintPreviewCanvas();
  }).catch?.(() => {});
}

function paintPreviewCanvas() {
  const canvas = document.getElementById("designerCanvas");
  if (!canvas) return;
  readDraftFromForm();
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = PAPER.white;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const body = withoutEmoji(draft.body).trim();
  if (!body) return;
  const font = fontById(draft.fontId);
  const look = inkStyle(draft.color);
  let size = Number(draft.fontSize) || 26;
  const family = cssFamily(font);
  ctx.fillStyle = PAPER.black;
  ctx.font = `700 22px "Noto Sans TC", sans-serif`;
  ctx.textBaseline = "top";
  ctx.fillText(taipeiParts().stamp, 36, 28);
  ctx.fillStyle = look.rule;
  ctx.fillRect(36, 64, canvas.width - 72, 2);
  const maxWidth = canvas.width - 96;
  const parts = tokenize(body);
  let lines = [];
  let lineHeight = 0;
  for (let guard = 0; guard < 12; guard += 1) {
    ctx.font = `${draft.fontWeight} ${size}px ${font.css}`;
    lines = wrapParts(ctx, parts, maxWidth, size);
    lineHeight = Math.round(size * 1.45);
    if (lines.length * lineHeight <= 340 || size <= 16) break;
    size -= 2;
  }
  const blockHeight = lines.length * lineHeight;
  let y = 92 + Math.max(0, (320 - blockHeight) / 2);
  if (look.band) {
    ctx.fillStyle = look.band;
    ctx.fillRect(28, y - 12, canvas.width - 56, blockHeight + 24);
  }
  ctx.fillStyle = look.text;
  ctx.textAlign = "center";
  lines.forEach((line) => {
    let lineWidth = 0;
    line.forEach((item) => {
      lineWidth += item.type === "icon" ? size * 1.15 : ctx.measureText(item.text).width;
    });
    let x = (canvas.width - lineWidth) / 2;
    line.forEach((item) => {
      if (item.type === "icon") {
        const image = iconImages[item.id];
        const iconSize = size * 1.15;
        if (image && image.complete) ctx.drawImage(image, x, y, iconSize, iconSize);
        x += iconSize;
        return;
      }
      ctx.font = `${draft.fontWeight} ${size}px "${family}", "Noto Sans TC", sans-serif`;
      ctx.fillText(item.text, x + ctx.measureText(item.text).width / 2, y);
      x += ctx.measureText(item.text).width;
    });
    y += lineHeight;
  });
  // 署名印在預覽右下角
  const author = withoutEmoji(draft.author).trim();
  if (author) {
    ctx.fillStyle = PAPER.black;
    ctx.font = `700 22px "Noto Sans TC", "Atkinson Hyperlegible", sans-serif`;
    ctx.textAlign = "right";
    ctx.fillText(`— ${author}`, canvas.width - 36, canvas.height - 46);
  }
  ctx.textAlign = "left";
}

function resetComposer() {
  ["designTitle", "designBody", "designAuthor", "scheduleOnceTime", "scheduleRepeatTime", "cfgWifiPass", "quickWifiPass"].forEach((id) => {
    const field = document.getElementById(id);
    if (field) field.value = "";
  });
  const onceDate = document.getElementById("scheduleOnceDate");
  if (onceDate) onceDate.value = taipeiParts().date;
  draft.body = "";
  draft.title = "";
  draft.author = "";
  draft.color = PAPER.black;
  draft.fontId = "noto-sans";
  draft.fontSize = 26;
  draft.fontWeight = 400;
  const font = document.getElementById("fontFamily");
  if (font) font.value = "noto-sans";
  selectedWeekdays = [taipeiParts().isoWeekday];
  syncWeekdayButtons();
  cancelScheduleEdit();
  setDeliveryMode("now");
  setRepeatCycle("daily");
  syncFontControls();
  syncInkControls();
  syncSizeControls();
  clearLayoutMemory();
  drawPreview();
}

// ============================================================================
// 多裝置管理與右上角 Wi-Fi 快速設定／切換面板
// ============================================================================

function closeHeaderPopovers() {
  const devPop = document.getElementById("devicePopover");
  const wifiPop = document.getElementById("wifiPopover");
  const devBtn = document.getElementById("btnDeviceSwitcher");
  const wifiBtn = document.getElementById("appConnStatus");
  if (devPop) devPop.hidden = true;
  if (wifiPop) wifiPop.hidden = true;
  if (devBtn) devBtn.setAttribute("aria-expanded", "false");
  if (wifiBtn) wifiBtn.setAttribute("aria-expanded", "false");
}

function toggleDevicePopover() {
  if (!session) return;
  const pop = document.getElementById("devicePopover");
  const btn = document.getElementById("btnDeviceSwitcher");
  if (!pop || !btn) return;
  const opening = pop.hidden;
  closeHeaderPopovers();
  if (opening) {
    renderDevicePickers();
    pop.hidden = false;
    btn.setAttribute("aria-expanded", "true");
  }
}

function toggleWifiPopover(forceOpen) {
  if (!session) return;
  const pop = document.getElementById("wifiPopover");
  const btn = document.getElementById("appConnStatus");
  if (!pop || !btn) return;
  const opening = typeof forceOpen === "boolean" ? forceOpen : pop.hidden;
  closeHeaderPopovers();
  if (opening) {
    renderWifiPopover();
    pop.hidden = false;
    btn.setAttribute("aria-expanded", "true");
  }
}

function renderDevicePickers() {
  const pickerHost = document.getElementById("devicePickerList");
  const settingsHost = document.getElementById("settingsDeviceList");
  const renameInput = document.getElementById("renameDeviceInput");
  if (renameInput) renameInput.value = session ? device.name : "";

  if (pickerHost) {
    pickerHost.replaceChildren();
    devices.forEach((dev) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `device-option-btn ${dev.deviceId === device.deviceId ? "is-active" : ""}`;
      btn.setAttribute("role", "option");
      btn.setAttribute("aria-selected", dev.deviceId === device.deviceId ? "true" : "false");

      const left = document.createElement("span");
      left.textContent = dev.name;

      const right = document.createElement("span");
      right.className = "device-option-meta";
      right.textContent = dev.wifiConnected ? `已連上 ${dev.wifiSsid}` : "未連上 Wi-Fi";

      btn.append(left, right);
      btn.addEventListener("click", () => selectDevice(dev.deviceId));
      pickerHost.appendChild(btn);
    });
  }

  if (settingsHost) {
    settingsHost.replaceChildren();
    devices.forEach((dev) => {
      const row = document.createElement("div");
      row.className = `settings-device-row ${dev.deviceId === device.deviceId ? "is-active" : ""}`;

      const info = document.createElement("div");
      const nameEl = document.createElement("strong");
      nameEl.textContent = dev.name;
      const statusEl = document.createElement("p");
      statusEl.className = "label-hint";
      statusEl.textContent = `${dev.deviceId === device.deviceId ? "目前操作中 · " : ""}${dev.wifiConnected ? `已連上 ${dev.wifiSsid}` : "未連上 Wi-Fi"}`;
      info.append(nameEl, statusEl);

      const act = document.createElement("div");
      act.className = "sent-actions";
      act.style.marginTop = "0";
      if (dev.deviceId !== device.deviceId) {
        act.appendChild(actionButton("切換操作", () => selectDevice(dev.deviceId)));
      }
      if (devices.length > 1) {
        act.appendChild(actionButton("移除", () => removeDevice(dev.deviceId)));
      }
      row.append(info, act);
      settingsHost.appendChild(row);
    });
  }
}

function selectDevice(targetId) {
  if (!session) return;
  const found = devices.find((d) => d.deviceId === targetId);
  if (!found) return;
  cancelScheduleEdit();
  device = found;
  session.activeDeviceId = device.deviceId;
  saveSession();
  pollRemaining = POLL_INTERVAL_SECONDS;
  renderPoll();
  closeHeaderPopovers();
  syncWifiForm();
  renderDevicePickers();
  paintPaper(activeMessages().find((item) => item.id === device.lastDisplayedMessageId) || null);
  renderSent();
  renderGoals();
  updateBanner();
  restoreLed();
  notify(`已切換操作「${device.name}」。`);
}

function addNewDeviceFromForm() {
  if (!session) return;
  const nameField = document.getElementById("newDeviceName");
  const ssidField = document.getElementById("newDeviceWifiSsid");
  const passField = document.getElementById("newDeviceWifiPass");
  const name = normalizeName(nameField?.value || "");
  const ssid = normalizeName(ssidField?.value || "");
  if (passField) passField.value = "";

  if (!name) {
    notify("請填寫新裝置名稱，例如：書房電子紙。");
    nameField?.focus();
    return;
  }
  if (devices.some((d) => normalizeName(d.name) === name)) {
    notify("已經有同名裝置，請換一個名稱。");
    return;
  }

  const created = sanitizeDevice({
    deviceId: newDeviceId(),
    name,
    wifiConnected: !!ssid,
    wifiSsid: ssid || ""
  }, name);
  devices.push(created);
  if (ssid) {
    rememberWifiSsid(ssid);
    playNfc();
  }
  if (nameField) nameField.value = "";
  if (ssidField) ssidField.value = "";
  saveDevices();
  selectDevice(created.deviceId);
  notify(ssid ? `已新增「${name}」並連上「${ssid}」。密碼沒有保存。` : `已新增「${name}」。可隨時點右上角連上 Wi-Fi。`);
}

function renameCurrentDevice(rawName) {
  if (!session) return;
  const name = normalizeName(rawName);
  if (!name) {
    notify("裝置名稱不能空白。");
    return;
  }
  if (devices.some((d) => d.deviceId !== device.deviceId && normalizeName(d.name) === name)) {
    notify("已經有另一台同名裝置。");
    return;
  }
  device.name = name;
  saveDevices();
  renderDevicePickers();
  updateBanner();
  notify(`裝置已重新命名為「${name}」。`);
}

function removeDevice(deviceId) {
  if (!session || devices.length <= 1) return;
  const target = devices.find((d) => d.deviceId === deviceId);
  if (!target) return;
  if (!confirm(`要移除裝置「${target.name}」以及這台裝置的留言與排程嗎？`)) return;
  devices = devices.filter((d) => d.deviceId !== deviceId);
  messages = messages.filter((m) => m.deviceId !== deviceId);
  schedules = schedules.filter((s) => s.deviceId !== deviceId);
  goals = goals.filter((item) => item.deviceId !== deviceId);
  saveGoals();
  saveMessages();
  saveSchedules();
  if (device.deviceId === deviceId) {
    device = devices[0];
    session.activeDeviceId = device.deviceId;
    saveSession();
  }
  saveDevices();
  renderDevicePickers();
  paintPaper(activeMessages().find((item) => item.id === device.lastDisplayedMessageId) || null);
  renderSent();
  renderGoals();
  updateBanner();
  restoreLed();
  notify(`已移除「${target.name}」。`);
}

function renderWifiPopover() {
  const devNameEl = document.getElementById("wifiPopoverDeviceName");
  const statusEl = document.getElementById("wifiPopoverStatus");
  const savedBox = document.getElementById("savedWifiSection");
  const savedList = document.getElementById("savedWifiList");
  const quickSsid = document.getElementById("quickWifiSsid");
  const quickPass = document.getElementById("quickWifiPass");
  const disconnectBtn = document.getElementById("btnQuickWifiDisconnect");

  if (devNameEl) devNameEl.textContent = device.name;
  if (statusEl) {
    statusEl.textContent = device.wifiConnected
      ? `目前已連上「${device.wifiSsid}」`
      : "目前尚未連上 Wi-Fi";
  }
  if (quickSsid) quickSsid.value = device.wifiSsid || "";
  if (quickPass) quickPass.value = "";
  if (disconnectBtn) disconnectBtn.disabled = !device.wifiConnected;

  if (savedBox && savedList) {
    savedList.replaceChildren();
    if (!savedWifiSsids.length) {
      savedBox.hidden = true;
    } else {
      savedBox.hidden = false;
      savedWifiSsids.forEach((ssid) => {
        const chip = document.createElement("button");
        chip.type = "button";
        const isCurrent = device.wifiConnected && device.wifiSsid === ssid;
        chip.className = `family-chip ${isCurrent ? "is-current-ssid" : ""}`;
        chip.textContent = isCurrent ? `${ssid}（連線中）` : ssid;
        chip.addEventListener("click", () => applyWifiConnection(ssid, null));
        savedList.appendChild(chip);
      });
    }
  }
}

function syncWifiForm() {
  const ssid = document.getElementById("cfgWifiSsid");
  const pass = document.getElementById("cfgWifiPass");
  const quickSsid = document.getElementById("quickWifiSsid");
  const quickPass = document.getElementById("quickWifiPass");
  if (ssid) ssid.value = session ? (device.wifiSsid || "") : "";
  if (pass) pass.value = "";
  if (quickSsid) quickSsid.value = session ? (device.wifiSsid || "") : "";
  if (quickPass) quickPass.value = "";
}

function applyWifiConnection(rawSsid, passField) {
  if (!session) return;
  if (passField) passField.value = "";
  const ssid = normalizeName(rawSsid);
  if (!ssid) {
    notify("請先填寫 Wi-Fi 名稱。");
    return;
  }
  device.wifiConnected = true;
  device.wifiSsid = ssid;
  rememberWifiSsid(ssid);
  saveDevice();
  syncWifiForm();
  renderDevicePickers();
  renderWifiPopover();
  closeHeaderPopovers();
  playNfc();
  updateBanner();
  notify(`已寫入「${ssid}」。密碼沒有保存。`);
  logSim(`「${device.name}」已連上 Wi-Fi：${ssid}。`);
}

function connectWifiFromSettings() {
  const ssidField = document.getElementById("cfgWifiSsid");
  const passField = document.getElementById("cfgWifiPass");
  applyWifiConnection(ssidField ? ssidField.value : "", passField);
}

function connectWifiFromPopover() {
  const ssidField = document.getElementById("quickWifiSsid");
  const passField = document.getElementById("quickWifiPass");
  applyWifiConnection(ssidField ? ssidField.value : "", passField);
}

function disconnectWifi() {
  if (!session) return;
  device.wifiConnected = false;
  saveDevice();
  renderDevicePickers();
  renderWifiPopover();
  closeHeaderPopovers();
  updateBanner();
  notify("裝置已離線。讀取與定時檢查都不會更新紙面。");
}

function clearCurrentDeviceData() {
  if (!session) return;
  localStorage.removeItem(accountLayoutDraftKey(session.accountId));
  messages = messages.filter((m) => m.deviceId !== device.deviceId);
  schedules = schedules.filter((s) => s.deviceId !== device.deviceId);
  goals = goals.filter((item) => item.deviceId !== device.deviceId);
  device = sanitizeDevice({ deviceId: device.deviceId, name: device.name }, device.name);
  pollRemaining = POLL_INTERVAL_SECONDS;
  saveMessages();
  saveSchedules();
  saveGoals();
  saveDevice();
  setLed(false);
  paintPaper(null);
  resetComposer();
  syncWifiForm();
  renderDevicePickers();
  renderSent();
  renderGoals();
  renderPoll();
  updateBanner();
  notify("目前裝置的本機資料已清空。");
  logSim("已清空目前裝置的本機資料。");
}

function clearAllFamilies() {
  closeHeaderPopovers();
  storageKeys().forEach((key) => {
    if (key.startsWith("ecare_") || key.startsWith(LEGACY_PREFIX)) localStorage.removeItem(key);
  });
  accounts = [];
  session = null;
  devices = [];
  device = defaultDevice({ deviceId: "dev_default" });
  savedWifiSsids = [];
  messages = [];
  schedules = [];
  goals = [];
  care = { plan: "free", digestEnabled: false, lastDigestWeekByDevice: {} };
  pollRemaining = POLL_INTERVAL_SECONDS;
  setLed(false);
  resetComposer();
  syncWifiForm();
  renderPoll();
  showAuth();
  notify("");
  setAuthNotice("這個瀏覽器裡的家庭資料已全部清除。");
  logSim("已清除這個瀏覽器裡的全部家庭。");
}

function resetSentFilter() {
  sentFilter = "all";
  document.querySelectorAll("#sentFilters .filter-chip").forEach((chip) => {
    chip.classList.toggle("active", chip.dataset.folder === "all");
  });
}

function sanitizeCare(raw) {
  const source = raw && typeof raw === "object" ? raw : {};
  const map = {};
  const rawMap = source.lastDigestWeekByDevice;
  if (rawMap && typeof rawMap === "object") {
    Object.keys(rawMap).forEach((key) => {
      const value = rawMap[key];
      if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) map[String(key)] = value;
    });
  }
  return {
    plan: source.plan === "plus" ? "plus" : "free",
    digestEnabled: !!source.digestEnabled,
    lastDigestWeekByDevice: map
  };
}

function sanitizeGoal(raw, fallbackDeviceId) {
  if (!raw || typeof raw !== "object") return null;
  const title = withoutEmoji(raw.title || "").trim().slice(0, GOAL_TITLE_MAX);
  if (!title) return null;
  const period = raw.period === "month" || raw.period === "custom" ? raw.period : "week";
  const iconId = ICONS.some((icon) => icon.id === raw.iconId) ? raw.iconId : "heart";
  const logs = Array.isArray(raw.logs) ? raw.logs.filter((log) => log && /^\d{4}-\d{2}-\d{2}$/.test(String(log.date || ""))).slice(0, 400).map((log) => ({
    at: String(log.at || new Date().toISOString()),
    date: String(log.date),
    source: log.source === "ack" || log.source === "demo" ? log.source : "noted",
    messageId: log.messageId ? String(log.messageId) : ""
  })) : [];
  const customDays = period === "custom"
    ? clampNum(raw.customDays || GOAL_CUSTOM_DAYS_MIN, GOAL_CUSTOM_DAYS_MIN, GOAL_CUSTOM_DAYS_MAX)
    : null;
  return {
    id: String(raw.id || newId()),
    deviceId: String(raw.deviceId || fallbackDeviceId),
    title,
    period,
    customDays,
    target: clampNum(raw.target || 1, 1, GOAL_TARGET_MAX),
    unit: "次",
    iconId,
    logs,
    createdAt: raw.createdAt || new Date().toISOString()
  };
}

function storedGoals() {
  if (!session) return [];
  return goals.filter((item) => item.deviceId === device.deviceId);
}

function newestGoal(list) {
  if (!list.length) return null;
  return [...list].sort((a, b) => {
    const byTime = String(a.createdAt || "").localeCompare(String(b.createdAt || ""));
    if (byTime) return byTime;
    return String(a.id).localeCompare(String(b.id));
  })[list.length - 1];
}

function activeGoals() {
  const newest = newestGoal(storedGoals());
  return newest ? [newest] : [];
}

function goalPeriodLabel(goal) {
  if (!goal) return "週目標";
  if (goal.period === "month") return "月目標";
  if (goal.period === "custom") return `自訂 ${goal.customDays || GOAL_CUSTOM_DAYS_MIN} 天`;
  return "週目標";
}

function shiftDate(dateStr, days) {
  const [y, m, d] = String(dateStr || "2026-01-01").split("-").map(Number);
  const utc = new Date(Date.UTC(y || 2026, (m || 1) - 1, (d || 1) + days));
  const yy = utc.getUTCFullYear();
  const mm = String(utc.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(utc.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

function periodRange(period, now = taipeiParts()) {
  if (period === "month") {
    const month = now.date.slice(0, 7);
    return {
      start: `${month}-01`,
      end: `${month}-${String(now.lastDayOfMonth).padStart(2, "0")}`,
      label: `${Number(now.date.slice(5, 7))} 月`
    };
  }
  const start = shiftDate(now.date, 1 - now.isoWeekday);
  return { start, end: shiftDate(start, 6), label: "本週" };
}

function goalPeriodRange(goal, now = taipeiParts()) {
  if (goal && goal.period === "custom") {
    const created = goal.createdAt ? taipeiParts(new Date(goal.createdAt)).date : now.date;
    const days = clampNum(goal.customDays || GOAL_CUSTOM_DAYS_MIN, GOAL_CUSTOM_DAYS_MIN, GOAL_CUSTOM_DAYS_MAX);
    return {
      start: created,
      end: shiftDate(created, days - 1),
      label: `${created} 起 ${days} 天`
    };
  }
  return periodRange(goal && goal.period === "month" ? "month" : "week", now);
}

function goalCount(goal, now = taipeiParts()) {
  const range = goalPeriodRange(goal, now);
  return (goal.logs || []).filter((log) => log.date >= range.start && log.date <= range.end).length;
}

function goalFeedback(goal, count) {
  const left = Math.max(0, goal.target - count);
  if (count <= 0) return "這期才開始。今天完成一次，就是往目標走近的一步。";
  if (count >= goal.target) return "這期已經達標。謝謝你照顧自己，下期再一起慢慢來。";
  if (count * 2 >= goal.target) return `已經完成一半以上，再 ${left} 次就達標。`;
  return `目前完成 ${count} 次，再 ${left} 次就更近一點。`;
}

function pendingGoalAcks(goal) {
  return activeMessages().filter((item) => {
    if (item.goalId !== goal.id || !item.confirmedAt) return false;
    return !(goal.logs || []).some((log) => log.messageId && log.messageId === item.id);
  });
}

function goalStatusLine(goal) {
  const acks = pendingGoalAcks(goal);
  if (acks.length) return "長輩已看到這張卡，尚未記入「做到了」。";
  const related = activeMessages()
    .filter((item) => item.goalId === goal.id)
    .sort((a, b) => String(a.sentAt).localeCompare(String(b.sentAt)));
  const latest = related[related.length - 1];
  if (!latest) return "";
  if (isDisplayed(latest) && !latest.confirmedAt) return "卡已在紙上。點一下只代表看到；長按才是已確定收到，不會自動記入目標。";
  if (!isDisplayed(latest)) return "進度卡已送出，等長輩按讀取後才會出現在紙上。";
  return "";
}

function inkText(partial) {
  return {
    type: "text",
    text: partial.text,
    fontId: "noto-sans",
    fontWeight: partial.fontWeight || 700,
    fontSize: partial.fontSize || 28,
    color: partial.color || PAPER.black,
    align: partial.align || "left",
    fill: "none",
    stroke: "none",
    strokeWidth: 0,
    x: partial.x,
    y: partial.y,
    w: partial.w,
    h: partial.h
  };
}

function inkIcon(iconId, x, y, size) {
  return {
    type: "icon",
    iconId: ICONS.some((icon) => icon.id === iconId) ? iconId : "heart",
    x,
    y,
    w: size,
    h: size,
    fill: "none",
    stroke: "none",
    strokeWidth: 0
  };
}

function progressCells(count, target, x, y, width) {
  const slots = target <= 12 ? Math.max(1, target) : 10;
  let filled = 0;
  if (target <= 12) filled = Math.max(0, Math.min(slots, count));
  else if (count >= target) filled = slots;
  else if (count > 0) filled = Math.max(1, Math.round((count / target) * slots));
  const gap = slots > 8 ? 6 : 8;
  const cellW = Math.max(24, Math.floor((width - gap * Math.max(0, slots - 1)) / slots));
  const cells = [];
  for (let i = 0; i < slots; i += 1) {
    const on = i < filled;
    cells.push({
      type: "roundRect",
      x: x + i * (cellW + gap),
      y,
      w: cellW,
      h: 26,
      fill: on ? PAPER.black : "none",
      stroke: PAPER.black,
      strokeWidth: on ? 0 : 3
    });
  }
  return cells;
}

function goalTitleMetrics(title) {
  const length = String(title || "").length;
  if (length > 40) return { fontSize: 22, height: 108 };
  if (length > 24) return { fontSize: 28, height: 96 };
  return { fontSize: 36, height: 78 };
}

function freeGoalLayout(goal, count, feedback) {
  const title = goalTitleMetrics(goal.title);
  const titleY = 48;
  const countY = titleY + title.height + 8;
  const feedbackY = countY + 64;
  return {
    elements: [
      inkText({ text: goalPeriodLabel(goal), x: 20, y: 12, w: 360, h: 32, fontSize: 22, color: PAPER.red }),
      inkText({ text: goal.title, x: 20, y: titleY, w: 430, h: title.height, fontSize: title.fontSize }),
      inkIcon(goal.iconId, 470, 36, 96),
      inkText({ text: `${count} / ${goal.target} 次`, x: 20, y: countY, w: 560, h: 56, fontSize: 42, color: PAPER.red }),
      inkText({ text: feedback, x: 20, y: Math.min(feedbackY, 292), w: 560, h: 80, fontSize: 24, fontWeight: 400 })
    ]
  };
}

function plusGoalLayout(goal, count, feedback) {
  const title = goalTitleMetrics(goal.title);
  const titleSize = Math.min(title.fontSize, 26);
  const titleH = Math.max(56, Math.min(title.height, 88));
  const countY = 36 + titleH;
  return {
    elements: [
      { type: "rect", x: 0, y: 0, w: 600, h: 36 + titleH, fill: PAPER.yellow, stroke: "none", strokeWidth: 0 },
      inkText({ text: "專屬鼓勵", x: 16, y: 4, w: 240, h: 24, fontSize: 18 }),
      inkText({ text: goal.title, x: 16, y: 28, w: 560, h: titleH - 8, fontSize: titleSize }),
      inkText({ text: `${count} / ${goal.target}`, x: 16, y: countY, w: 340, h: 52, fontSize: 40, color: PAPER.red }),
      inkIcon(goal.iconId, 468, countY, 88),
      ...progressCells(count, goal.target, 16, countY + 60, 430),
      inkText({ text: PLUS_LINES[count % PLUS_LINES.length], x: 16, y: countY + 96, w: 568, h: 56, fontSize: 22, fontWeight: 400 }),
      inkText({ text: feedback, x: 16, y: Math.min(countY + 156, 300), w: 568, h: 64, fontSize: 24 })
    ]
  };
}

function digestLines(list, now) {
  return list.slice(0, 3).map((goal) => {
    const count = goalCount(goal, now);
    const tag = goal.period === "month" ? "月" : (goal.period === "custom" ? `${goal.customDays}天` : "週");
    return `${tag} · ${goal.title} ${count}/${goal.target}`;
  });
}

function digestClosing(list, now) {
  const pending = list
    .map((goal) => ({ goal, left: goal.target - goalCount(goal, now) }))
    .filter((item) => item.left > 0)
    .sort((a, b) => a.left - b.left);
  if (!pending.length) return "這期的目標都達標了。謝謝你照顧自己。";
  return `下一步：${pending[0].goal.title} 再 ${pending[0].left} 次。`;
}

function digestLayout(list, now, plus) {
  const lines = digestLines(list, now);
  const closing = digestClosing(list, now);
  const extra = list.length > 3 ? `還有 ${list.length - 3} 項目標` : "";
  if (!plus) {
    const elements = [
      inkText({ text: "本期回饋", x: 20, y: 12, w: 280, h: 36, fontSize: 22, color: PAPER.red }),
      inkIcon("heart", 480, 12, 88)
    ];
    lines.forEach((line, index) => {
      elements.push(inkText({ text: line, x: 20, y: 62 + index * 56, w: 440, h: 52, fontSize: 22 }));
    });
    let y = 62 + lines.length * 56 + 8;
    if (extra) {
      elements.push(inkText({ text: extra, x: 20, y, w: 560, h: 36, fontSize: 22, fontWeight: 400 }));
      y += 40;
    }
    elements.push(inkText({ text: closing, x: 20, y: Math.min(y, 300), w: 560, h: 64, fontSize: 26, fontWeight: 400 }));
    return { elements };
  }
  const elements = [
    { type: "rect", x: 0, y: 0, w: 600, h: 74, fill: PAPER.yellow, stroke: "none", strokeWidth: 0 },
    inkText({ text: "專屬鼓勵", x: 16, y: 6, w: 240, h: 28, fontSize: 20 }),
    inkText({ text: "本期回饋", x: 16, y: 32, w: 420, h: 36, fontSize: 30 }),
    inkIcon("heart", 478, 90, 96)
  ];
  lines.forEach((line, index) => {
    elements.push(inkText({ text: line, x: 16, y: 92 + index * 42, w: 440, h: 40, fontSize: 24 }));
  });
  if (extra) elements.push(inkText({ text: extra, x: 16, y: 220, w: 440, h: 32, fontSize: 20, fontWeight: 400 }));
  elements.push(inkText({ text: PLUS_LINES[list.length % PLUS_LINES.length], x: 16, y: 252, w: 568, h: 52, fontSize: 22, fontWeight: 400 }));
  elements.push(inkText({ text: closing, x: 16, y: 312, w: 568, h: 52, fontSize: 24 }));
  return { elements };
}

function goalCardLayout(goal, now = taipeiParts()) {
  const count = goalCount(goal, now);
  const feedback = goalFeedback(goal, count);
  const plus = care.plan === "plus";
  return {
    count,
    feedback,
    plus,
    layout: plus ? plusGoalLayout(goal, count, feedback) : freeGoalLayout(goal, count, feedback),
    cardKind: plus ? "plus-goal" : "goal"
  };
}

function queueGoalMessage(fields, doneText) {
  if (!session) {
    notify("請先進入一個家庭。");
    return;
  }
  const deliver = () => {
    goalComposeTimer = null;
    const message = makeMessage(fields);
    if (!message.body && !(message.layout && layoutHasContent(message.layout))) {
      notify("這張卡沒有內容，沒有送出。");
      return;
    }
    messages.push(message);
    saveMessages();
    renderSent();
    renderGoals();
    updateBanner();
    notify(doneText);
    logSim(doneText);
  };
  const plus = String(fields.cardKind || "").startsWith("plus");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!plus || reduce) {
    deliver();
    return;
  }
  if (goalComposeTimer) return;
  notify("正在從內建圖庫為長輩排專屬鼓勵圖卡…");
  goalComposeTimer = window.setTimeout(deliver, 700);
}

function sendGoalCard(goalId) {
  const goal = activeGoals().find((item) => item.id === goalId);
  if (!goal) return;
  const card = goalCardLayout(goal);
  queueGoalMessage({
    kind: "layout",
    title: goal.title,
    author: "",
    layout: card.layout,
    deviceId: device.deviceId,
    goalId: goal.id,
    cardKind: card.cardKind
  }, card.plus
    ? "已送出進階版鼓勵圖卡。紙面要等按讀取才會更新。"
    : "已送出目標進度卡。紙面要等按讀取才會更新。");
}

function sendDigestCard() {
  const list = activeGoals();
  if (!list.length) {
    notify("請先建立至少一個目標，再整理進度。");
    return;
  }
  const plus = care.plan === "plus";
  queueGoalMessage({
    kind: "layout",
    title: "本期目標回饋",
    author: "",
    layout: digestLayout(list, taipeiParts(), plus),
    deviceId: device.deviceId,
    cardKind: plus ? "plus-digest" : "digest"
  }, plus
    ? "已送出進階版回饋圖卡。紙面要等按讀取才會更新。"
    : "已送出本期回饋卡。紙面要等按讀取才會更新。");
}

function maybeFireWeeklyDigest(now) {
  if (!care.digestEnabled || now.isoWeekday !== 7 || now.hm < "20:00") return false;
  const list = activeGoals();
  if (!list.length) return false;
  const weekKey = periodRange("week", now).start;
  const map = care.lastDigestWeekByDevice || {};
  if (map[device.deviceId] === weekKey) return false;
  const plus = care.plan === "plus";
  const message = makeMessage({
    kind: "layout",
    title: "本期目標回饋",
    author: "",
    layout: digestLayout(list, now, plus),
    deviceId: device.deviceId,
    cardKind: plus ? "plus-digest" : "digest"
  });
  if (!message.body && !(message.layout && layoutHasContent(message.layout))) return false;
  messages.push(message);
  care.lastDigestWeekByDevice = { ...map, [device.deviceId]: weekKey };
  saveCare();
  return true;
}

function readGoalFormSpec() {
  const title = document.getElementById("goalTitle")?.value || "";
  const targetRaw = document.getElementById("goalTarget")?.value;
  const daysRaw = document.getElementById("goalCustomDays")?.value;
  return {
    title,
    period: goalDraftPeriod,
    target: targetRaw,
    customDays: daysRaw,
    iconId: goalDraftIcon
  };
}

function validateGoalSpec(spec) {
  const title = withoutEmoji(spec.title || "").trim();
  if (!title) return "請先寫下目標內容。";
  if (title.length > GOAL_TITLE_MAX) return `目標內容最多 ${GOAL_TITLE_MAX} 字。`;
  const target = Number(spec.target);
  if (!Number.isFinite(target) || target < 1 || target > GOAL_TARGET_MAX) {
    return `完成次數請填 1～${GOAL_TARGET_MAX}。`;
  }
  if (spec.period === "custom") {
    const days = Number(spec.customDays);
    if (!Number.isFinite(days) || days < GOAL_CUSTOM_DAYS_MIN || days > GOAL_CUSTOM_DAYS_MAX) {
      return `自訂天數請填 ${GOAL_CUSTOM_DAYS_MIN}～${GOAL_CUSTOM_DAYS_MAX}。`;
    }
  }
  return "";
}

function fillGoalForm(goal) {
  const title = document.getElementById("goalTitle");
  const target = document.getElementById("goalTarget");
  const days = document.getElementById("goalCustomDays");
  if (title) title.value = goal ? goal.title : "";
  if (target) target.value = String(goal ? goal.target : 7);
  if (days) days.value = String(goal && goal.customDays ? goal.customDays : 14);
  goalDraftPeriod = goal ? goal.period : "week";
  goalDraftIcon = goal ? goal.iconId : "water";
  syncGoalPeriodSwitch();
  syncGoalIconPicker();
}

function syncGoalPeriodSwitch() {
  document.querySelectorAll("#goalPeriodSwitch .filter-chip").forEach((chip) => {
    const on = chip.dataset.goalPeriod === goalDraftPeriod;
    chip.classList.toggle("active", on);
    chip.setAttribute("aria-checked", on ? "true" : "false");
  });
  const daysRow = document.getElementById("goalCustomDaysRow");
  if (daysRow) daysRow.hidden = goalDraftPeriod !== "custom";
}

function syncGoalFormMode() {
  const heading = document.getElementById("goalFormHeading");
  const note = document.getElementById("goalFormNote");
  const submit = document.getElementById("btnGoalSubmit");
  const cancel = document.getElementById("btnGoalCancelEdit");
  const current = activeGoals()[0] || null;
  if (!current) {
    if (goalEditingId) fillGoalForm(null);
    goalEditingId = null;
  } else if (!goalEditingId) {
    goalEditingId = current.id;
    fillGoalForm(current);
  }
  const editing = !!(goalEditingId && current && current.id === goalEditingId);
  if (heading) heading.textContent = editing ? "修改目前目標" : "建立目標";
  if (note) {
    note.textContent = editing
      ? "這台裝置已經有一個目標。可直接修改內容、次數、期間或圖示，不會再建立第二個。"
      : "同一台裝置同時只能有一個目標。內容最多 60 字，完成次數 1～99。簡報範例會放進目前這一個目標的進度。";
  }
  if (submit) submit.textContent = editing ? "儲存修改" : "建立這個目標";
  if (cancel) cancel.hidden = !editing;
}

function beginGoalEdit(goalId) {
  const goal = activeGoals().find((item) => item.id === goalId) || activeGoals()[0];
  if (!goal) return;
  goalEditingId = goal.id;
  fillGoalForm(goal);
  syncGoalFormMode();
  document.getElementById("goalTitle")?.focus();
  notify(`請修改目前目標「${goal.title}」。`);
}

function cancelGoalEdit() {
  const current = activeGoals()[0] || null;
  if (current) {
    goalEditingId = current.id;
    fillGoalForm(current);
  } else {
    goalEditingId = null;
    fillGoalForm(null);
  }
  syncGoalFormMode();
}

function createGoal(spec) {
  if (!session) {
    notify("請先進入一個家庭。");
    return null;
  }
  const existing = activeGoals()[0];
  if (existing) {
    beginGoalEdit(existing.id);
    notify("這台裝置已經有一個目標。請修改現有目標，或先刪除後再建立。");
    return null;
  }
  const problem = validateGoalSpec(spec);
  if (problem) {
    notify(problem);
    return null;
  }
  const goal = sanitizeGoal({ ...spec, id: spec.id || newId(), deviceId: device.deviceId }, device.deviceId);
  if (!goal) {
    notify("請先寫下目標內容。");
    return null;
  }
  goals.push(goal);
  saveGoals();
  goalEditingId = goal.id;
  renderGoals();
  notify(`已建立${goalPeriodLabel(goal)}「${goal.title}」。`);
  return goal;
}

function updateGoal(goalId, spec) {
  const goal = storedGoals().find((item) => item.id === goalId);
  if (!goal) return null;
  const problem = validateGoalSpec(spec);
  if (problem) {
    notify(problem);
    return null;
  }
  const next = sanitizeGoal({
    ...goal,
    ...spec,
    id: goal.id,
    deviceId: goal.deviceId,
    logs: goal.logs,
    createdAt: goal.createdAt
  }, goal.deviceId);
  if (!next) {
    notify("請先寫下目標內容。");
    return null;
  }
  goal.title = next.title;
  goal.period = next.period;
  goal.customDays = next.customDays;
  goal.target = next.target;
  goal.iconId = next.iconId;
  saveGoals();
  renderGoals();
  notify(`已更新目標「${goal.title}」。`);
  return goal;
}

function noteGoalDone(goalId, messageId) {
  const goal = activeGoals().find((item) => item.id === goalId);
  if (!goal) return;
  goal.logs.push({
    at: new Date().toISOString(),
    date: taipeiParts().date,
    source: messageId ? "ack" : "noted",
    messageId: messageId || ""
  });
  saveGoals();
  renderGoals();
  notify(`已記下「${goal.title}」。本期 ${goalCount(goal)}／${goal.target} 次。`);
}

function deleteGoal(goalId) {
  const goal = activeGoals().find((item) => item.id === goalId);
  if (!goal) return;
  if (!confirm(`要刪除目標「${goal.title}」嗎？已送出的紙面卡片會留在已發送。`)) return;
  goals = goals.filter((item) => item.id !== goalId);
  saveGoals();
  goalEditingId = null;
  renderGoals();
  notify(`已刪除「${goal.title}」。`);
}

function fillDemoLogs(goal, count) {
  const now = taipeiParts();
  const range = goalPeriodRange(goal, now);
  const logs = [];
  let cursor = now.date < range.end ? now.date : range.end;
  if (cursor < range.start) cursor = range.start;
  while (logs.length < count) {
    const date = cursor >= range.start ? cursor : range.start;
    logs.push({ at: new Date().toISOString(), date, source: "demo", messageId: "" });
    if (cursor > range.start) cursor = shiftDate(cursor, -1);
  }
  return logs;
}

function seedDemoGoals() {
  if (!session) return;
  const spec = { title: "每天喝一杯水", period: "week", target: 7, iconId: "water", count: 4 };
  let goal = activeGoals()[0];
  if (!goal) {
    goal = sanitizeGoal({ ...spec, deviceId: device.deviceId, logs: [] }, device.deviceId);
    goals.push(goal);
  }
  goal.title = spec.title;
  goal.period = spec.period;
  goal.customDays = null;
  goal.target = spec.target;
  goal.iconId = spec.iconId;
  goal.logs = fillDemoLogs(goal, spec.count);
  saveGoals();
  goalEditingId = goal.id;
  fillGoalForm(goal);
  renderGoals();
  notify("已放入簡報範例：喝水 4／7。可切換方案後送到紙上。");
}

function setPlan(plan) {
  if (!session) return;
  care.plan = plan === "plus" ? "plus" : "free";
  saveCare();
  renderGoals();
  notify(care.plan === "plus"
    ? "已切到進階版。送到紙上的會是專屬鼓勵圖卡，仍使用內建圖庫。"
    : "已切回入門版。送到紙上的是文字進度卡。");
}

function setDigestEnabled(enabled) {
  if (!session) return;
  care.digestEnabled = !!enabled;
  saveCare();
  renderGoals();
  notify(care.digestEnabled
    ? "已開啟每週日 20:00 自動整理。分頁要開著才會送出。"
    : "已關閉每週自動整理。仍可手動送到紙上。");
}

function appendGoalPreview(host, layout) {
  host.replaceChildren();
  host.appendChild(buildLayoutSheet(layout, taipeiParts().stamp));
}

function renderGoals() {
  const list = document.getElementById("goalList");
  const digestHost = document.getElementById("goalDigestPreview");
  const digestCaption = document.getElementById("goalDigestCaption");
  const planNote = document.getElementById("planNote");
  const digestToggle = document.getElementById("btnGoalDigestToggle");
  const plus = care.plan === "plus";
  document.querySelectorAll("#planSwitch .filter-chip").forEach((button) => {
    const on = button.dataset.plan === (plus ? "plus" : "free");
    button.classList.toggle("active", on);
    button.setAttribute("aria-checked", on ? "true" : "false");
  });
  document.getElementById("planTierFree")?.classList.toggle("is-current", !plus);
  document.getElementById("planTierPlus")?.classList.toggle("is-current", plus);
  if (planNote) {
    planNote.textContent = plus
      ? "進階版的 AI 鼓勵圖卡由內建圖庫排出黃標、進度格與專屬句子。不連外網，也不需要金鑰，也不會扣款。"
      : "入門版送出四色文字進度卡。切到進階版可看訂閱方案的 AI 鼓勵圖卡。";
  }
  if (digestToggle) {
    digestToggle.classList.toggle("active", !!care.digestEnabled);
    digestToggle.setAttribute("aria-pressed", care.digestEnabled ? "true" : "false");
  }
  if (digestCaption) digestCaption.textContent = plus ? "回饋卡預覽 · 進階版" : "回饋卡預覽 · 入門版";
  if (digestHost) {
    const current = activeGoals();
    if (!session || !current.length) {
      digestHost.replaceChildren();
      const empty = document.createElement("p");
      empty.className = "empty-note";
      empty.textContent = "建立目標後，這裡會預覽要送到紙上的回饋卡。";
      digestHost.appendChild(empty);
    } else {
      appendGoalPreview(digestHost, digestLayout(current, taipeiParts(), plus));
    }
  }
  if (!list) {
    syncGoalFormMode();
    return;
  }
  list.replaceChildren();
  if (!session) return;
  const current = activeGoals();
  syncGoalFormMode();
  if (!current.length) {
    const empty = document.createElement("p");
    empty.className = "empty-note";
    empty.textContent = "還沒有目標。可以點上面的喝水、服藥，或放入簡報範例。";
    list.appendChild(empty);
    return;
  }
  current.forEach((goal) => {
    const count = goalCount(goal);
    const card = document.createElement("article");
    card.className = "goal-card";
    card.dataset.goalId = goal.id;
    const head = document.createElement("div");
    head.className = "goal-card-head";
    const icon = document.createElement("img");
    icon.src = `assets/icons/bwry/${goal.iconId}.svg`;
    icon.alt = "";
    const text = document.createElement("div");
    const heading = document.createElement("h4");
    heading.textContent = goal.title;
    const meta = document.createElement("p");
    meta.className = "goal-meta";
    const range = goalPeriodRange(goal);
    meta.textContent = `${goalPeriodLabel(goal)} · ${range.label} ${count}／${goal.target} 次`;
    text.append(heading, meta);
    head.append(icon, text);
    const bar = document.createElement("div");
    bar.className = "goal-bar";
    if (count >= goal.target) bar.classList.add("is-done");
    const barFill = document.createElement("span");
    barFill.style.width = `${Math.max(0, Math.min(100, Math.round((count / goal.target) * 100)))}%`;
    bar.appendChild(barFill);
    const feedback = document.createElement("p");
    feedback.className = "goal-feedback";
    feedback.textContent = goalFeedback(goal, count);
    const caption = document.createElement("p");
    caption.className = "goal-paper-caption";
    caption.textContent = plus ? "進階版 · AI 鼓勵圖卡" : "入門版 · 文字進度卡";
    const preview = document.createElement("div");
    preview.className = "sent-layout-preview goal-paper";
    appendGoalPreview(preview, goalCardLayout(goal).layout);
    const status = goalStatusLine(goal);
    const statusEl = document.createElement("p");
    statusEl.className = "goal-seen";
    statusEl.hidden = !status;
    statusEl.textContent = status;
    const actions = document.createElement("div");
    actions.className = "goal-actions";
    actions.appendChild(actionButton("記下做到了", () => noteGoalDone(goal.id)));
    const acks = pendingGoalAcks(goal);
    if (acks.length) {
      const ack = acks[acks.length - 1];
      actions.appendChild(actionButton("把這次看到記入做到了", () => noteGoalDone(goal.id, ack.id)));
    }
    actions.appendChild(actionButton("送到電子紙", () => sendGoalCard(goal.id)));
    actions.appendChild(actionButton("修改", () => beginGoalEdit(goal.id)));
    actions.appendChild(actionButton("刪除", () => deleteGoal(goal.id)));
    card.append(head, bar, feedback, caption, preview, statusEl, actions);
    list.appendChild(card);
  });
}

function buildGoalPresets() {
  const host = document.getElementById("goalPresetList");
  if (!host || host.childElementCount) return;
  GOAL_PRESETS.forEach((preset) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "filter-chip";
    button.dataset.goalPreset = preset.key;
    const periodLabel = preset.period === "month" ? "月目標" : "週目標";
    button.textContent = `${preset.title} · ${periodLabel} ${preset.target} 次`;
    button.addEventListener("click", () => createGoal(preset));
    host.appendChild(button);
  });
}

function syncGoalIconPicker() {
  document.querySelectorAll("#goalIconPicker .icon-btn").forEach((button) => {
    const on = button.dataset.goalIcon === goalDraftIcon;
    button.classList.toggle("is-current", on);
    button.setAttribute("aria-checked", on ? "true" : "false");
  });
}

function buildGoalIconPicker() {
  const host = document.getElementById("goalIconPicker");
  if (!host || host.childElementCount) return;
  ICONS.forEach((icon) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "icon-btn";
    button.dataset.goalIcon = icon.id;
    button.setAttribute("role", "radio");
    button.setAttribute("aria-label", icon.label);
    const img = document.createElement("img");
    img.src = `assets/icons/bwry/${icon.id}.svg`;
    img.alt = "";
    button.appendChild(img);
    button.addEventListener("click", () => {
      goalDraftIcon = icon.id;
      syncGoalIconPicker();
    });
    host.appendChild(button);
  });
  syncGoalIconPicker();
}

function showTab(id) {
  closeHeaderPopovers();
  if (session && id !== "tab-designer") saveLayoutDraft();
  document.querySelectorAll(".nav-tab-item").forEach((button) => {
    const on = button.dataset.tab === id;
    button.classList.toggle("active", on);
    if (on) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
  document.querySelectorAll(".tab-content").forEach((section) => {
    section.classList.toggle("active", section.id === id);
  });
  if (id === "tab-designer") drawPreview();
  if (id === "tab-sent") renderSent();
  if (id === "tab-drawer") renderDrawer();
  if (id === "tab-goals") renderGoals();
  if (id === "tab-settings") renderDevicePickers();
}

function setAuthNotice(text) {
  const el = document.getElementById("authNotice");
  if (!el) return;
  el.textContent = text || "";
}

function showAuthMode(mode) {
  const register = mode !== "login";
  const registerForm = document.getElementById("registerForm");
  const loginForm = document.getElementById("loginForm");
  const registerTab = document.getElementById("btnShowRegister");
  const loginTab = document.getElementById("btnShowLogin");
  if (registerForm) registerForm.hidden = !register;
  if (loginForm) loginForm.hidden = register;
  if (registerTab) {
    registerTab.classList.toggle("active", register);
    registerTab.setAttribute("aria-selected", register ? "true" : "false");
  }
  if (loginTab) {
    loginTab.classList.toggle("active", !register);
    loginTab.setAttribute("aria-selected", register ? "false" : "true");
  }
  setAuthNotice("");
  if (!register) renderKnownFamilies();
}

function renderKnownFamilies() {
  const host = document.getElementById("knownFamilyList");
  if (!host) return;
  host.replaceChildren();
  if (!accounts.length) {
    const empty = document.createElement("p");
    empty.className = "empty-note";
    empty.textContent = "這個瀏覽器裡還沒有家庭。請先註冊。";
    host.appendChild(empty);
    return;
  }
  accounts.forEach((account) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "family-chip";
    button.textContent = account.name;
    button.addEventListener("click", () => loginAccount(account));
    host.appendChild(button);
  });
}

function renderSettingsFamily() {
  const name = document.getElementById("currentFamilyName");
  const note = document.getElementById("migrationNote");
  const account = currentAccount();
  if (name) name.textContent = account ? account.name : "—";
  if (!note) return;
  const migratedId = localStorage.getItem(STORAGE_KEYS.MIGRATED);
  if (account && migratedId === account.accountId) {
    note.hidden = false;
    note.textContent = "已把這個瀏覽器裡原先的本機訊息移到這個家庭。";
  } else {
    note.hidden = true;
    note.textContent = "";
  }
}

function setLocked(locked) {
  closeHeaderPopovers();
  const gate = document.getElementById("authGate");
  const tabs = document.getElementById("appTabs");
  const nav = document.getElementById("appNav");
  const banner = document.getElementById("modeStatusBanner");
  const header = document.getElementById("appTopHeader");
  const power = document.getElementById("devicePowerCard");
  if (gate) gate.hidden = !locked;
  if (tabs) tabs.hidden = locked;
  if (nav) nav.hidden = locked;
  if (banner) banner.hidden = locked;
  if (header) header.hidden = locked;
  if (power) power.hidden = locked;
  if (locked) notify("");
}

function showAuth() {
  setLocked(true);
  paintPaper(null);
  setLed(false);
  const deviceHeading = document.getElementById("device-heading");
  if (deviceHeading) deviceHeading.textContent = DEFAULT_DEVICE_NAME;
  renderKnownFamilies();
  showAuthMode("register");
  const screen = document.getElementById("epaperScreen");
  if (screen) screen.setAttribute("aria-label", "電子紙目前是空白的");
  renderPower();
}

function enterApp() {
  resetSentFilter();
  setLocked(false);
  const account = currentAccount();
  const title = document.getElementById("roomTitle");
  if (title) title.textContent = account ? account.name : "家庭空間";
  renderSettingsFamily();
  renderDevicePickers();
  syncWifiForm();
  paintPaper(activeMessages().find((item) => item.id === device.lastDisplayedMessageId) || null);
  renderSent();
  renderGoals();
  updateBanner();
  restoreLed();
  showCardMode("layout");
  showTab("tab-designer");
}

function beginSession(account, migrated, preferredDeviceId = null) {
  session = {
    accountId: account.accountId,
    activeDeviceId: preferredDeviceId,
    loggedInAt: new Date().toISOString()
  };
  saveSession();
  loadAccountData();
  resetComposer();
  loadLayoutDraft();
  enterApp();
  if (migrated) notify("已把這個瀏覽器裡原先的本機訊息移到這個家庭。");
  else if (device.wifiConnected) notify(`已進入「${account.name}」，「${device.name}」已連上「${device.wifiSsid}」。密碼沒有保存。`);
  else notify(`已進入「${account.name}」。可隨時點右上角連上 Wi-Fi。`);
}

// 單頁整合式註冊：支援一鍵建立家庭＋裝置＋連 Wi-Fi，亦支援略過 Wi-Fi
function registerFamily(options = {}) {
  const name = normalizeName(options.name);
  const devName = normalizeName(options.deviceName) || DEFAULT_DEVICE_NAME;
  const ssid = normalizeName(options.wifiSsid);
  const skipWifi = !!options.skipWifi;

  const passField = document.getElementById("registerWifiPass");
  if (passField) passField.value = "";

  if (!name) {
    setAuthNotice("請填寫家庭名稱。");
    return;
  }
  if (findAccountByName(name)) {
    setAuthNotice("這個瀏覽器裡已經有這個家庭名稱。請換一個，或改為登入。");
    return;
  }
  if (!skipWifi && !ssid) {
    setAuthNotice("請填寫 Wi-Fi 名稱，或點下方「稍後設定 Wi-Fi」先建立家庭。");
    document.getElementById("registerWifiSsid")?.focus();
    return;
  }

  const account = {
    accountId: newAccountId(),
    name,
    createdAt: new Date().toISOString()
  };
  const firstDevice = sanitizeDevice({
    deviceId: newDeviceId(),
    name: devName,
    wifiConnected: !skipWifi && !!ssid,
    wifiSsid: !skipWifi ? ssid : ""
  }, devName);

  accounts.push(account);
  saveAccounts();
  localStorage.setItem(accountMessagesKey(account.accountId), "[]");
  localStorage.setItem(accountSchedulesKey(account.accountId), "[]");
  localStorage.setItem(accountDevicesKey(account.accountId), JSON.stringify([firstDevice]));
  localStorage.setItem(accountWifiListKey(account.accountId), JSON.stringify(!skipWifi && ssid ? [ssid] : []));

  if (!skipWifi && ssid) playNfc();

  const migrated = migrateLegacyInto(account.accountId, firstDevice.deviceId);
  const regName = document.getElementById("registerName");
  const regDev = document.getElementById("registerDeviceName");
  const regSsid = document.getElementById("registerWifiSsid");
  if (regName) regName.value = "";
  if (regDev) regDev.value = DEFAULT_DEVICE_NAME;
  if (regSsid) regSsid.value = "";

  beginSession(account, migrated, firstDevice.deviceId);
}

function loginAccount(account) {
  const migrated = migrateLegacyInto(account.accountId);
  const field = document.getElementById("loginName");
  if (field) field.value = "";
  setAuthNotice("");
  beginSession(account, migrated);
}

function loginByName(rawName) {
  const name = normalizeName(rawName);
  if (!name) {
    setAuthNotice("請填寫或選擇家庭名稱。");
    return;
  }
  const account = findAccountByName(name);
  if (!account) {
    setAuthNotice("這個瀏覽器裡沒有這個家庭，請先註冊。");
    return;
  }
  loginAccount(account);
}

function logout() {
  saveLayoutDraft();
  closeHeaderPopovers();
  resetSentFilter();
  session = null;
  saveSession();
  devices = [];
  device = defaultDevice({ deviceId: "dev_default" });
  savedWifiSsids = [];
  messages = [];
  schedules = [];
  goals = [];
  care = { plan: "free", digestEnabled: false, lastDigestWeekByDevice: {} };
  pollRemaining = POLL_INTERVAL_SECONDS;
  renderPoll();
  resetComposer();
  syncWifiForm();
  showAuth();
  renderPower();
  logSim("已登出。這個家庭的資料仍留在這台瀏覽器。");
}

function initSplash() {
  const splash = document.getElementById("appSplash");
  if (!splash) return;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  splash.dataset.startedAt = String(Math.round(performance.now()));
  let closed = false;
  const finish = () => {
    if (closed || splash.classList.contains("is-gone")) return;
    closed = true;
    splash.classList.add("is-gone");
    splash.dataset.endedAt = String(Math.round(performance.now()));
  };
  document.getElementById("btnSkipSplash")?.addEventListener("click", finish);
  if (reduce) {
    setTimeout(finish, 400);
    return;
  }
  setTimeout(() => {
    if (!closed) splash.classList.add("is-leaving");
  }, 1950);
  setTimeout(finish, 2200);
}

// ============================================================================
// 排版設計畫布邏輯
// ============================================================================

function clampNum(value, min, max) {
  const n = Number(value);
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

function sanitizeInk(value, fallback) {
  const found = INK_LIST.find((item) => item.color.toUpperCase() === String(value || "").toUpperCase());
  return found ? found.color : fallback;
}

function nearestSize(value) {
  return clampNum(value || 36, 16, 140);
}

function minBox(type) {
  if (type === "line") return { w: 24, h: 10 };
  if (type === "text") return { w: 64, h: 36 };
  if (type === "icon") return { w: 36, h: 36 };
  return { w: 24, h: 24 };
}

function normalizeElement(raw) {
  if (!raw || typeof raw !== "object") return null;
  // 小畫家手繪筆跡：以整張畫布座標儲存點位
  if (raw.type === "path") {
    const pts = Array.isArray(raw.points)
      ? raw.points
        .filter((p) => Array.isArray(p) && p.length >= 2)
        .slice(0, 3000)
        .map((p) => [Math.round(clampNum(p[0], 0, BOARD_W) * 10) / 10, Math.round(clampNum(p[1], 0, BOARD_H) * 10) / 10])
      : [];
    if (!pts.length) return null;
    return {
      id: String(raw.id || newId()),
      type: "path",
      x: 0,
      y: 0,
      w: BOARD_W,
      h: BOARD_H,
      fill: "none",
      stroke: sanitizeInk(raw.stroke, PAPER.black),
      strokeWidth: clampNum(raw.strokeWidth || 6, 1, 40),
      points: pts
    };
  }
  const types = ["text", "icon", "rect", "roundRect", "ellipse", "line"];
  if (!types.includes(raw.type)) return null;
  const min = minBox(raw.type);
  let w = clampNum(raw.w, min.w, BOARD_W);
  let h = clampNum(raw.h, min.h, BOARD_H);
  let x = clampNum(raw.x, 0, BOARD_W - min.w);
  let y = clampNum(raw.y, 0, BOARD_H - min.h);
  if (x + w > BOARD_W) w = Math.max(min.w, BOARD_W - x);
  if (y + h > BOARD_H) h = Math.max(min.h, BOARD_H - y);
  if (x + w > BOARD_W) x = Math.max(0, BOARD_W - w);
  if (y + h > BOARD_H) y = Math.max(0, BOARD_H - h);
  const el = {
    id: String(raw.id || newId()),
    type: raw.type,
    x,
    y,
    w,
    h,
    fill: raw.fill === "none" ? "none" : sanitizeInk(raw.fill, "none"),
    stroke: raw.stroke === "none" ? "none" : sanitizeInk(raw.stroke, "none"),
    strokeWidth: clampNum(raw.strokeWidth, 0, 12)
  };
  if (raw.role === "frame") el.role = "frame";
  if (el.type === "text") {
    const font = fontById(raw.fontId);
    el.text = withoutEmoji(raw.text || "");
    el.fontId = font.id;
    el.fontWeight = font.weights.includes(Number(raw.fontWeight)) ? Number(raw.fontWeight) : font.weights[0];
    el.fontSize = nearestSize(raw.fontSize);
    el.color = sanitizeInk(raw.color, PAPER.black);
    el.align = ["left", "center", "right"].includes(raw.align) ? raw.align : "left";
  }
  if (el.type === "icon") {
    if (!ICONS.some((icon) => icon.id === raw.iconId)) return null;
    el.iconId = raw.iconId;
  }
  if (el.type === "line" && el.stroke === "none") el.stroke = PAPER.black;
  if (el.stroke === "none") el.strokeWidth = 0;
  return el;
}

function normalizeElements(list) {
  if (!Array.isArray(list)) return [];
  return list.map(normalizeElement).filter(Boolean);
}

function snapshotElements() {
  return JSON.parse(JSON.stringify(layoutElements));
}

function exportLayout(layout) {
  return {
    width: 600,
    height: 448,
    timeBar: TIME_BAR,
    elements: normalizeElements(layout && layout.elements)
  };
}

function layoutHasContent(layout) {
  return (layout.elements || []).some((el) => {
    if (el.type === "icon" || el.type === "path") return true;
    if (el.type === "text" && String(el.text || "").trim()) return true;
    return false;
  });
}

function layoutSummary(layout) {
  const parts = [];
  (layout.elements || []).forEach((el) => {
    if (el.type === "text" && String(el.text || "").trim()) parts.push(String(el.text).trim());
    if (el.type === "icon") {
      const icon = ICONS.find((item) => item.id === el.iconId);
      if (icon) parts.push(icon.token);
    }
  });
  return withoutEmoji(parts.join("\n")).trim();
}

function layoutDraftKey() {
  return session ? accountLayoutDraftKey(session.accountId) : "";
}

function saveLayoutDraft() {
  if (!session) return;
  localStorage.setItem(layoutDraftKey(), JSON.stringify({
    title: withoutEmoji(document.getElementById("designTitle")?.value || ""),
    elements: layoutElements
  }));
}

function loadLayoutDraft() {
  layoutPast = [];
  layoutFuture = [];
  layoutSelectedId = null;
  layoutTextBefore = null;
  layoutElements = [];
  const title = document.getElementById("designTitle");
  const raw = session ? parseJson(localStorage.getItem(layoutDraftKey()), null) : null;
  if (raw && Array.isArray(raw.elements)) {
    layoutElements = normalizeElements(raw.elements);
    if (title && raw.title) title.value = withoutEmoji(raw.title || "");
  }
  renderLayout();
}

function clearLayoutMemory() {
  layoutElements = [];
  layoutPast = [];
  layoutFuture = [];
  layoutSelectedId = null;
  layoutTextBefore = null;
  renderLayout();
}

function pushPast(before) {
  layoutPast.push(JSON.parse(JSON.stringify(before)));
  if (layoutPast.length > LAYOUT_HISTORY) layoutPast.shift();
  layoutFuture = [];
  updateHistoryButtons();
}

function updateHistoryButtons() {
  const undo = document.getElementById("btnLayoutUndo");
  const redo = document.getElementById("btnLayoutRedo");
  if (undo) undo.disabled = layoutPast.length === 0;
  if (redo) redo.disabled = layoutFuture.length === 0;
}

function undoLayout() {
  if (!layoutPast.length) return;
  layoutFuture.push(snapshotElements());
  layoutElements = layoutPast.pop();
  if (!layoutElements.some((item) => item.id === layoutSelectedId)) layoutSelectedId = null;
  renderLayout();
  saveLayoutDraft();
}

function redoLayout() {
  if (!layoutFuture.length) return;
  layoutPast.push(snapshotElements());
  layoutElements = layoutFuture.pop();
  if (!layoutElements.some((item) => item.id === layoutSelectedId)) layoutSelectedId = null;
  renderLayout();
  saveLayoutDraft();
}

function selectedElement() {
  return layoutElements.find((item) => item.id === layoutSelectedId) || null;
}

function addElement(raw) {
  const before = snapshotElements();
  const el = normalizeElement({ ...raw, id: newId() });
  if (!el) return null;
  layoutElements.push(el);
  layoutSelectedId = el.id;
  pushPast(before);
  renderLayout();
  saveLayoutDraft();
  return el;
}

function nextOrigin(w, h) {
  const n = layoutElements.length;
  const col = n % 3;
  const row = Math.floor(n / 3) % 3;
  return {
    x: Math.min(16 + col * 190, Math.max(0, BOARD_W - w)),
    y: Math.min(16 + row * 120, Math.max(0, BOARD_H - h))
  };
}

function addTextBox(partial = {}) {
  const w = partial.w || 260;
  const h = partial.h || Math.max(60, Math.round(paint.size * 1.6));
  const pos = partial.x == null ? nextOrigin(w, h) : { x: partial.x, y: partial.y };
  const font = fontById(paint.fontId);
  const weight = paint.bold && font.weights.includes(700) ? 700 : font.weights[0];
  return addElement({
    type: "text",
    text: "",
    fontId: font.id,
    fontSize: paint.size,
    fontWeight: weight,
    color: paint.color,
    align: paint.align,
    fill: "none",
    stroke: "none",
    strokeWidth: 0,
    ...partial,
    x: pos.x,
    y: pos.y,
    w,
    h
  });
}

function addIcon(iconId) {
  const size = 120;
  const pos = nextOrigin(size, size);
  addElement({
    type: "icon",
    iconId,
    x: pos.x,
    y: pos.y,
    w: size,
    h: size,
    fill: "none",
    stroke: "none",
    strokeWidth: 0
  });
}

function addShape(type) {
  const wide = type === "line" ? 220 : 150;
  const high = type === "line" ? 18 : 110;
  const pos = nextOrigin(wide, high);
  const raw = {
    type,
    x: pos.x,
    y: pos.y,
    w: wide,
    h: high,
    fill: "none",
    stroke: paint.color,
    strokeWidth: Math.max(2, paint.stroke)
  };
  // 實心矩形與圓形使用目前調色盤顏色填滿
  if (type === "rect" || type === "ellipse") {
    raw.fill = paint.color;
    raw.stroke = "none";
    raw.strokeWidth = 0;
  }
  addElement(raw);
}

function blankSpec(type, partial) {
  if (type === "text") {
    return {
      type,
      text: "",
      fontId: "noto-sans",
      fontWeight: 700,
      fontSize: 36,
      color: PAPER.black,
      align: "left",
      fill: "none",
      stroke: PAPER.black,
      strokeWidth: 2,
      ...partial
    };
  }
  return {
    type,
    fill: "none",
    stroke: PAPER.black,
    strokeWidth: 4,
    ...partial
  };
}

const LAYOUT_TEMPLATES = {
  center() {
    return [blankSpec("text", { x: 40, y: 70, w: 520, h: 200, fontSize: 64, align: "center" })];
  },
  split() {
    return [
      blankSpec("text", { x: 16, y: 20, w: 320, h: 300, fontSize: 36, align: "left" }),
      blankSpec("roundRect", { x: 356, y: 60, w: 220, h: 230, fill: "none", stroke: PAPER.black, strokeWidth: 4 })
    ];
  },
  remind() {
    return [
      blankSpec("rect", { x: 0, y: 0, w: 600, h: 70, fill: PAPER.yellow, stroke: "none", strokeWidth: 0 }),
      blankSpec("text", { x: 16, y: 8, w: 568, h: 54, fontSize: 28, align: "center" }),
      blankSpec("text", { x: 36, y: 96, w: 528, h: 220, fontSize: 48, align: "center" })
    ];
  },
  border() {
    return [
      blankSpec("rect", { x: 12, y: 12, w: 576, h: 352, fill: "none", stroke: PAPER.red, strokeWidth: 6 }),
      blankSpec("text", { x: 48, y: 88, w: 504, h: 190, fontSize: 64, align: "center" })
    ];
  },
  stack() {
    return [
      blankSpec("text", { x: 24, y: 16, w: 552, h: 130, fontSize: 40, align: "left" }),
      blankSpec("line", { x: 36, y: 162, w: 528, h: 14, stroke: PAPER.black, strokeWidth: 4 }),
      blankSpec("text", { x: 24, y: 190, w: 552, h: 150, fontSize: 28, align: "left", fontWeight: 400 })
    ];
  }
};

function applyTemplate(name) {
  const factory = LAYOUT_TEMPLATES[name];
  if (!factory) return;
  const before = snapshotElements();
  layoutElements = factory().map((item) => normalizeElement({ ...item, id: newId() })).filter(Boolean);
  layoutSelectedId = null;
  pushPast(before);
  renderLayout();
  saveLayoutDraft();
  notify("已套用空白模板。可以用復原回到套用之前。");
}

function toggleFrame() {
  const before = snapshotElements();
  const index = layoutElements.findIndex((item) => item.role === "frame");
  if (index >= 0) {
    layoutElements.splice(index, 1);
    if (!layoutElements.some((item) => item.id === layoutSelectedId)) layoutSelectedId = null;
  } else {
    const frame = normalizeElement({
      id: newId(),
      type: "rect",
      role: "frame",
      x: 8,
      y: 8,
      w: BOARD_W - 16,
      h: BOARD_H - 16,
      fill: "none",
      stroke: PAPER.black,
      strokeWidth: 4
    });
    if (!frame) return;
    layoutElements.unshift(frame);
    layoutSelectedId = frame.id;
  }
  pushPast(before);
  renderLayout();
  saveLayoutDraft();
}

function moveLayer(dir) {
  const index = layoutElements.findIndex((item) => item.id === layoutSelectedId);
  const next = index + dir;
  if (index < 0 || next < 0 || next >= layoutElements.length) return;
  const before = snapshotElements();
  const [item] = layoutElements.splice(index, 1);
  layoutElements.splice(next, 0, item);
  pushPast(before);
  renderLayout();
  saveLayoutDraft();
}

function deleteSelected() {
  const index = layoutElements.findIndex((item) => item.id === layoutSelectedId);
  if (index < 0) {
    // 沒有選取時，詢問是否清空整張畫布
    if (!layoutElements.length) return;
    if (!confirm("要清空整張畫布嗎？可以用復原找回來。")) return;
    const before = snapshotElements();
    layoutElements = [];
    pushPast(before);
    renderLayout();
    saveLayoutDraft();
    return;
  }
  const before = snapshotElements();
  layoutElements.splice(index, 1);
  layoutSelectedId = null;
  pushPast(before);
  renderLayout();
  saveLayoutDraft();
}

function updateSelected(patch) {
  const index = layoutElements.findIndex((item) => item.id === layoutSelectedId);
  if (index < 0) return;
  const before = snapshotElements();
  const next = normalizeElement({ ...layoutElements[index], ...patch, id: layoutElements[index].id });
  if (!next || JSON.stringify(next) === JSON.stringify(layoutElements[index])) return;
  layoutElements[index] = next;
  pushPast(before);
  renderLayout();
  saveLayoutDraft();
}

function setStrokeWidth(width) {
  const el = selectedElement();
  if (!el || el.type === "icon") return;
  const patch = { strokeWidth: width };
  if (el.stroke === "none") patch.stroke = PAPER.black;
  updateSelected(patch);
}

function applyBox(node, el) {
  node.style.left = `${(el.x / BOARD_W) * 100}%`;
  node.style.top = `${(el.y / BOARD_H) * 100}%`;
  node.style.width = `${(el.w / BOARD_W) * 100}%`;
  node.style.height = `${(el.h / BOARD_H) * 100}%`;
}

function shapeSvg(el) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", `0 0 ${el.w} ${el.h}`);
  svg.setAttribute("preserveAspectRatio", "none");
  const sw = el.stroke === "none" ? 0 : el.strokeWidth;
  const fill = el.fill === "none" ? "none" : el.fill;
  const stroke = el.stroke === "none" ? "none" : el.stroke;
  let node;
  if (el.type === "line") {
    node = document.createElementNS("http://www.w3.org/2000/svg", "line");
    const vertical = el.h > el.w;
    if (vertical) {
      node.setAttribute("x1", String(el.w / 2));
      node.setAttribute("x2", String(el.w / 2));
      node.setAttribute("y1", "0");
      node.setAttribute("y2", String(el.h));
    } else {
      node.setAttribute("y1", String(el.h / 2));
      node.setAttribute("y2", String(el.h / 2));
      node.setAttribute("x1", "0");
      node.setAttribute("x2", String(el.w));
    }
    node.setAttribute("stroke", stroke);
    node.setAttribute("stroke-width", String(Math.max(sw, 2)));
    node.setAttribute("fill", "none");
  } else if (el.type === "ellipse") {
    node = document.createElementNS("http://www.w3.org/2000/svg", "ellipse");
    node.setAttribute("cx", String(el.w / 2));
    node.setAttribute("cy", String(el.h / 2));
    node.setAttribute("rx", String(Math.max(1, (el.w - sw) / 2)));
    node.setAttribute("ry", String(Math.max(1, (el.h - sw) / 2)));
    node.setAttribute("fill", fill);
    node.setAttribute("stroke", stroke);
    node.setAttribute("stroke-width", String(sw));
  } else {
    node = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    const inset = sw / 2;
    node.setAttribute("x", String(inset));
    node.setAttribute("y", String(inset));
    node.setAttribute("width", String(Math.max(1, el.w - sw)));
    node.setAttribute("height", String(Math.max(1, el.h - sw)));
    if (el.type === "roundRect") node.setAttribute("rx", String(Math.min(el.w, el.h) * 0.18));
    node.setAttribute("fill", fill);
    node.setAttribute("stroke", stroke);
    node.setAttribute("stroke-width", String(sw));
  }
  svg.appendChild(node);
  return svg;
}

function pathSvg(el) {
  // 手繪筆跡：以整張畫布座標畫出圓頭折線
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", `0 0 ${BOARD_W} ${BOARD_H}`);
  svg.setAttribute("preserveAspectRatio", "none");
  const line = document.createElementNS(ns, "polyline");
  const pts = el.points.length === 1 ? [el.points[0], [el.points[0][0] + 0.1, el.points[0][1] + 0.1]] : el.points;
  line.setAttribute("points", pts.map((p) => `${p[0]},${p[1]}`).join(" "));
  line.setAttribute("fill", "none");
  line.setAttribute("stroke", el.stroke);
  line.setAttribute("stroke-width", String(el.strokeWidth));
  line.setAttribute("stroke-linecap", "round");
  line.setAttribute("stroke-linejoin", "round");
  svg.appendChild(line);
  return svg;
}

function renderLayoutElement(el, interactive) {
  const node = document.createElement("div");
  node.className = "layout-el";
  node.dataset.id = el.id;
  node.dataset.type = el.type;
  if (interactive && el.id === layoutSelectedId) node.classList.add("is-selected");
  applyBox(node, el);
  if (el.type === "path") {
    node.appendChild(pathSvg(el));
    return node;
  }
  if (el.type === "text") {
    node.style.background = el.fill === "none" ? "transparent" : el.fill;
    if (el.stroke !== "none" && el.strokeWidth > 0) {
      node.style.boxShadow = `inset 0 0 0 calc(${el.strokeWidth} * 100cqi / 600) ${el.stroke}`;
    }
    const text = document.createElement(interactive ? "textarea" : "div");
    text.className = "layout-text";
    text.style.color = el.color;
    text.style.fontFamily = fontById(el.fontId).css;
    text.style.fontWeight = String(el.fontWeight);
    text.style.fontSize = `calc(${el.fontSize} * 100cqi / 600)`;
    text.style.textAlign = el.align;
    if (interactive) {
      text.value = el.text;
      text.readOnly = true;
      text.setAttribute("aria-label", "文字框");
      text.spellcheck = false;
    } else {
      text.textContent = el.text;
    }
    node.appendChild(text);
  } else if (el.type === "icon") {
    const icon = ICONS.find((item) => item.id === el.iconId);
    const img = document.createElement("img");
    img.className = "layout-icon";
    img.alt = icon ? icon.label : "";
    img.src = `assets/icons/bwry/${el.iconId}.svg`;
    img.draggable = false;
    node.appendChild(img);
  } else {
    node.appendChild(shapeSvg(el));
  }
  if (interactive && el.id === layoutSelectedId) {
    const handle = document.createElement("button");
    handle.type = "button";
    handle.className = "layout-resize";
    handle.setAttribute("aria-label", "縮放");
    node.appendChild(handle);
  }
  return node;
}

function buildLayoutSheet(layout, timeText, authorText = "") {
  const sheet = document.createElement("div");
  sheet.className = "epd-sheet is-layout";
  const time = document.createElement("div");
  time.className = "epd-time";
  time.textContent = timeText;
  const board = document.createElement("div");
  board.className = "epd-layout";
  normalizeElements(layout && layout.elements).forEach((el) => {
    board.appendChild(renderLayoutElement(el, false));
  });
  sheet.append(time, board);
  const cleanAuthor = withoutEmoji(authorText || "").trim();
  if (cleanAuthor) {
    const authorEl = document.createElement("div");
    authorEl.className = "epd-layout-author";
    authorEl.textContent = `— ${cleanAuthor}`;
    sheet.appendChild(authorEl);
  }
  return sheet;
}

function renderLayout() {
  const board = document.getElementById("layoutBoard");
  if (!board) return;
  const active = document.activeElement;
  const focusId = active && board.contains(active) ? active.closest(".layout-el")?.dataset.id : null;
  const caret = active && active.classList?.contains("layout-text") ? active.selectionStart : null;
  layoutRendering = true;
  layoutTextBefore = null;
  board.replaceChildren();
  layoutElements.forEach((el) => board.appendChild(renderLayoutElement(el, true)));
  layoutRendering = false;
  if (focusId && focusId === layoutSelectedId) {
    const field = board.querySelector(`.layout-el[data-id="${focusId}"] .layout-text`);
    if (field) {
      field.readOnly = false;
      field.focus();
      if (typeof caret === "number") {
        field.selectionStart = caret;
        field.selectionEnd = caret;
      }
    }
  }
  updateInspector();
  updateHistoryButtons();
}

function syncSelectionChrome() {
  const board = document.getElementById("layoutBoard");
  if (!board) return;
  board.querySelectorAll(".layout-el").forEach((node) => {
    const on = node.dataset.id === layoutSelectedId;
    node.classList.toggle("is-selected", on);
    let handle = node.querySelector(".layout-resize");
    if (on && !handle) {
      handle = document.createElement("button");
      handle.type = "button";
      handle.className = "layout-resize";
      handle.setAttribute("aria-label", "縮放");
      node.appendChild(handle);
    } else if (!on && handle) {
      handle.remove();
      const field = node.querySelector(".layout-text");
      if (field) field.readOnly = true;
    }
  });
  updateInspector();
}

function markInk(selector, value) {
  document.querySelectorAll(`${selector} button`).forEach((button) => {
    button.classList.toggle("active", (button.dataset.ink || "") === String(value || ""));
  });
}

function updateInspector() {
  syncPaintProps();
  const box = document.getElementById("layoutInspector");
  const noSelHint = document.getElementById("layoutNoSelectionHint");
  const el = selectedElement();
  if (!box) return;
  if (!el) {
    box.hidden = true;
    if (noSelHint) noSelHint.hidden = false;
    return;
  }
  box.hidden = false;
  if (noSelHint) noSelHint.hidden = true;
  const names = {
    text: "文字框",
    icon: "四色貼圖",
    rect: "矩形",
    roundRect: "圓角矩形",
    ellipse: "圓／橢圓",
    line: "直線"
  };
  const label = document.getElementById("layoutSelectionLabel");
  if (label) label.textContent = names[el.type] || "已選取";
  const textTools = document.getElementById("layoutTextTools");
  const shapeTools = document.getElementById("layoutShapeTools");
  if (textTools) textTools.hidden = el.type !== "text";
  if (shapeTools) shapeTools.hidden = el.type === "icon";
  if (el.type === "text") {
    const select = document.getElementById("layoutFont");
    if (select && select.value !== el.fontId) select.value = el.fontId;
    const font = fontById(el.fontId);
    const note = document.getElementById("layoutFontNote");
    if (note) note.textContent = font.note || "";
    const weightHost = document.getElementById("layoutWeight");
    const weightLabel = document.getElementById("layoutWeightLabel");
    if (weightHost) {
      weightHost.replaceChildren();
      const single = font.weights.length < 2;
      weightHost.hidden = single;
      if (weightLabel) weightLabel.hidden = single;
      font.weights.forEach((weight) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "font-chip";
        button.dataset.weight = String(weight);
        button.textContent = font.weightLabels[weight];
        button.classList.toggle("active", Number(el.fontWeight) === weight);
        weightHost.appendChild(button);
      });
    }
    const lInput = document.getElementById("layoutSizeInput");
    const lRange = document.getElementById("layoutSizeRange");
    const elSize = clampNum(el.fontSize || 36, 16, 140);
    if (lInput) lInput.value = String(elSize);
    if (lRange) lRange.value = String(elSize);
    document.querySelectorAll("#layoutAlign .font-chip").forEach((button) => {
      button.classList.toggle("active", button.dataset.align === el.align);
    });
    markInk("#layoutTextColor", el.color);
  }
  if (el.type !== "icon") {
    markInk("#layoutFill", el.fill);
    markInk("#layoutStroke", el.stroke);
    document.querySelectorAll("#layoutStrokeWidth .font-chip").forEach((button) => {
      button.classList.toggle("active", Number(button.dataset.sw) === Number(el.strokeWidth));
    });
  }
}

function boardScale() {
  const board = document.getElementById("layoutBoard");
  if (!board) return null;
  const rect = board.getBoundingClientRect();
  if (rect.width < 2 || rect.height < 2) return null;
  return { sx: BOARD_W / rect.width, sy: BOARD_H / rect.height };
}

function onLayoutPointerDown(event) {
  if (event.button != null && event.button !== 0) return;
  // 小畫家：非選取工具（文字／畫筆／橡皮擦）交由小畫家邏輯處理
  if (paint.tool !== "select" && handlePaintPointerDown(event)) return;
  const board = document.getElementById("layoutBoard");
  if (!board) return;
  const handle = event.target.closest?.(".layout-resize");
  const node = event.target.closest?.(".layout-el");
  if (!node || !board.contains(node)) {
    if (layoutSelectedId) {
      layoutSelectedId = null;
      syncSelectionChrome();
    }
    return;
  }
  const el = layoutElements.find((item) => item.id === node.dataset.id);
  if (!el) return;
  const field = node.querySelector(".layout-text");
  if (!handle && field && document.activeElement === field) return;
  event.preventDefault();
  const wasSelected = layoutSelectedId === el.id;
  layoutSelectedId = el.id;
  syncSelectionChrome();
  const scale = boardScale();
  if (!scale) return;
  layoutPointer = {
    id: el.id,
    mode: handle ? "resize" : "move",
    pointerId: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    orig: { x: el.x, y: el.y, w: el.w, h: el.h },
    scale,
    moved: false,
    wasSelected
  };
  board.setPointerCapture?.(event.pointerId);
}

function onLayoutPointerMove(event) {
  if (!layoutPointer || event.pointerId !== layoutPointer.pointerId) return;
  const el = layoutElements.find((item) => item.id === layoutPointer.id);
  const node = document.querySelector(`#layoutBoard .layout-el[data-id="${layoutPointer.id}"]`);
  if (!el || !node) return;
  const dx = (event.clientX - layoutPointer.startX) * layoutPointer.scale.sx;
  const dy = (event.clientY - layoutPointer.startY) * layoutPointer.scale.sy;
  if (!layoutPointer.moved && Math.abs(event.clientX - layoutPointer.startX) + Math.abs(event.clientY - layoutPointer.startY) < 3) return;
  if (!layoutPointer.moved) layoutPointer.before = snapshotElements();
  layoutPointer.moved = true;
  event.preventDefault();
  if (layoutPointer.mode === "resize") {
    const min = minBox(el.type);
    el.w = clampNum(layoutPointer.orig.w + dx, min.w, BOARD_W - layoutPointer.orig.x);
    el.h = clampNum(layoutPointer.orig.h + dy, min.h, BOARD_H - layoutPointer.orig.y);
  } else {
    el.w = layoutPointer.orig.w;
    el.h = layoutPointer.orig.h;
    el.x = clampNum(layoutPointer.orig.x + dx, 0, BOARD_W - el.w);
    el.y = clampNum(layoutPointer.orig.y + dy, 0, BOARD_H - el.h);
  }
  applyBox(node, el);
  if (el.type !== "text" && el.type !== "icon") {
    const svg = node.querySelector("svg");
    const next = shapeSvg(el);
    if (svg) svg.replaceWith(next);
    else node.prepend(next);
  }
}

function onLayoutPointerUp(event) {
  if (!layoutPointer || event.pointerId !== layoutPointer.pointerId) return;
  const pointer = layoutPointer;
  layoutPointer = null;
  const el = layoutElements.find((item) => item.id === pointer.id);
  const node = document.querySelector(`#layoutBoard .layout-el[data-id="${pointer.id}"]`);
  if (pointer.moved && pointer.before) {
    pushPast(pointer.before);
    saveLayoutDraft();
    return;
  }
  if (pointer.mode === "move" && pointer.wasSelected && el && el.type === "text" && node) {
    const field = node.querySelector(".layout-text");
    if (field) {
      field.readOnly = false;
      field.focus();
    }
  }
}

function onLayoutFocusIn(event) {
  if (layoutRendering) return;
  const field = event.target.closest?.(".layout-text");
  const board = document.getElementById("layoutBoard");
  if (!field || !board || !board.contains(field)) return;
  layoutTextBefore = snapshotElements();
}

function onLayoutInput(event) {
  const field = event.target.closest?.(".layout-text");
  if (!field) return;
  const el = layoutElements.find((item) => item.id === field.closest(".layout-el")?.dataset.id);
  if (!el || el.type !== "text") return;
  const cleaned = withoutEmoji(field.value);
  if (field.value !== cleaned) {
    const caret = field.selectionStart;
    field.value = cleaned;
    if (typeof caret === "number") {
      field.selectionStart = caret;
      field.selectionEnd = caret;
    }
  }
  el.text = cleaned;
}

function onLayoutFocusOut(event) {
  if (layoutRendering) return;
  const field = event.target.closest?.(".layout-text");
  if (!field) return;
  if (layoutTextBefore && JSON.stringify(layoutElements) !== JSON.stringify(layoutTextBefore)) {
    pushPast(layoutTextBefore);
    saveLayoutDraft();
  }
  layoutTextBefore = null;
  field.readOnly = true;
}

function onLayoutStudioClick(event) {
  const template = event.target.closest?.("[data-template]");
  if (template && template.closest("#layoutTemplates")) {
    applyTemplate(template.dataset.template);
    return;
  }
  const size = event.target.closest?.("#layoutSize [data-size]");
  if (size) {
    updateSelected({ fontSize: Number(size.dataset.size) });
    return;
  }
  const align = event.target.closest?.("#layoutAlign [data-align]");
  if (align) {
    updateSelected({ align: align.dataset.align });
    return;
  }
  const weight = event.target.closest?.("#layoutWeight [data-weight]");
  if (weight) {
    updateSelected({ fontWeight: Number(weight.dataset.weight) });
    return;
  }
  const ink = event.target.closest?.("[data-ink-kind]");
  if (ink) {
    const kind = ink.dataset.inkKind;
    const value = ink.dataset.ink;
    if (kind === "text") updateSelected({ color: value });
    if (kind === "fill") updateSelected({ fill: value });
    if (kind === "stroke") {
      const current = selectedElement();
      updateSelected({
        stroke: value,
        strokeWidth: value === "none" ? 0 : (current && current.strokeWidth ? current.strokeWidth : 4)
      });
    }
    return;
  }
  const sw = event.target.closest?.("#layoutStrokeWidth [data-sw]");
  if (sw) setStrokeWidth(Number(sw.dataset.sw));
}

function showCardMode(mode) {
  cardMode = mode === "layout" ? "layout" : "quick";
  const quickPreview = document.getElementById("quickPreviewBox");
  const layoutPreview = document.getElementById("layoutPreviewBox");
  const quick = document.getElementById("quickStudio");
  const layout = document.getElementById("layoutStudio");
  if (quickPreview) quickPreview.hidden = cardMode !== "quick";
  if (layoutPreview) layoutPreview.hidden = cardMode !== "layout";
  if (quick) quick.hidden = cardMode !== "quick";
  if (layout) layout.hidden = cardMode !== "layout";

  // 依目前模式顯示對應工具按鈕，並自動收起不屬於目前模式的抽屜
  document.querySelectorAll("#toolButtonsBar .tool-pill-btn").forEach((btn) => {
    const scope = btn.dataset.scope;
    btn.hidden = scope !== "both" && scope !== cardMode;
  });
  closeAllToolDrawers();

  const quickBtn = document.getElementById("btnModeQuick");
  const layoutBtn = document.getElementById("btnModeLayout");
  if (quickBtn) {
    quickBtn.classList.toggle("active", cardMode === "quick");
    quickBtn.setAttribute("aria-selected", cardMode === "quick" ? "true" : "false");
  }
  if (layoutBtn) {
    layoutBtn.classList.toggle("active", cardMode === "layout");
    layoutBtn.setAttribute("aria-selected", cardMode === "layout" ? "true" : "false");
  }
  if (cardMode === "quick") drawPreview();
  else renderLayout();
}

function closeAllToolDrawers() {
  document.querySelectorAll("#toolButtonsBar .tool-pill-btn").forEach((btn) => {
    btn.setAttribute("aria-expanded", "false");
  });
  document.querySelectorAll(".tool-drawer").forEach((drawer) => {
    drawer.hidden = true;
  });
}

function toggleToolDrawer(toolKey) {
  const targetDrawer = document.getElementById(`drawer-${toolKey}`);
  const targetBtn = document.querySelector(`#toolButtonsBar .tool-pill-btn[data-tool="${toolKey}"]`);
  if (!targetDrawer || !targetBtn) return;
  const opening = targetDrawer.hidden;
  closeAllToolDrawers();
  if (opening) {
    targetDrawer.hidden = false;
    targetBtn.setAttribute("aria-expanded", "true");
  }
}

function loadLayoutMessage(id) {
  const source = activeMessages().find((item) => item.id === id);
  if (!source || source.kind !== "layout" || !source.layout) {
    notify("這一則不是排版卡。");
    return;
  }
  const before = snapshotElements();
  layoutElements = normalizeElements(source.layout.elements);
  layoutSelectedId = null;
  const title = document.getElementById("designTitle");
  if (title) title.value = source.title || "";
  pushPast(before);
  showTab("tab-designer");
  showCardMode("layout");
  saveLayoutDraft();
  notify("已把這張排版卡載回編輯區。可以改完再送出。");
}

function inkButtons(host, kind) {
  if (!host) return;
  host.replaceChildren();
  if (kind !== "text") {
    const none = document.createElement("button");
    none.type = "button";
    none.className = "font-chip";
    none.dataset.inkKind = kind;
    none.dataset.ink = "none";
    none.textContent = kind === "fill" ? "無填色" : "無描邊";
    host.appendChild(none);
  }
  INK_LIST.forEach((ink) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "ink-choice";
    button.dataset.inkKind = kind;
    button.dataset.ink = ink.color;
    button.dataset.color = ink.color;
    button.textContent = ink.label;
    host.appendChild(button);
  });
}

function buildLayoutSizes() {
  // 排版文字框字級已改用 HTML 數字輸入與滑桿（16～140px），無需動態覆寫 #layoutSize
}

function buildLayoutIconPicker() {
  const host = document.getElementById("layoutIconPicker");
  if (!host) return;
  host.replaceChildren();
  ICONS.forEach((icon) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "icon-btn";
    button.setAttribute("aria-label", `放置${icon.label}`);
    const img = document.createElement("img");
    img.src = `assets/icons/bwry/${icon.id}.svg`;
    img.alt = "";
    button.appendChild(img);
    button.addEventListener("click", () => addIcon(icon.id));
    host.appendChild(button);
  });
}

function initLayoutEditor() {
  fillFontSelect(document.getElementById("layoutFont"), "noto-sans");
  buildLayoutSizes();
  inkButtons(document.getElementById("layoutTextColor"), "text");
  inkButtons(document.getElementById("layoutFill"), "fill");
  inkButtons(document.getElementById("layoutStroke"), "stroke");
  buildLayoutIconPicker();
  const board = document.getElementById("layoutBoard");
  board?.addEventListener("pointerdown", onLayoutPointerDown);
  board?.addEventListener("focusin", onLayoutFocusIn);
  board?.addEventListener("focusout", onLayoutFocusOut);
  board?.addEventListener("input", onLayoutInput);
  document.addEventListener("pointermove", onLayoutPointerMove, { passive: false });
  document.addEventListener("pointerup", onLayoutPointerUp);
  document.addEventListener("pointercancel", onLayoutPointerUp);
  document.getElementById("layoutStudio")?.addEventListener("click", onLayoutStudioClick);
}

// ============================================================================
// 全域事件綁定與初始化
// ============================================================================

// ============================================================================
// 小畫家（MS Paint）工作台：工具箱、四色調色盤、手繪畫筆與橡皮擦
// ============================================================================

const paint = {
  tool: "select",       // select | text | brush | eraser
  color: PAPER.black,
  fontId: "noto-sans",
  size: 42,
  bold: true,
  align: "center",
  stroke: 6,
  drawing: null          // 手繪或擦除進行中的暫存狀態
};
const ALIGN_CYCLE = ["left", "center", "right"];
const ALIGN_LABEL = { left: "靠左", center: "置中", right: "靠右" };

function boardPoint(event) {
  const board = document.getElementById("layoutBoard");
  if (!board) return null;
  const rect = board.getBoundingClientRect();
  if (rect.width < 2 || rect.height < 2) return null;
  return [
    clampNum((event.clientX - rect.left) * (BOARD_W / rect.width), 0, BOARD_W),
    clampNum((event.clientY - rect.top) * (BOARD_H / rect.height), 0, BOARD_H)
  ];
}

function setPaintTool(tool) {
  paint.tool = ["select", "text", "brush", "eraser"].includes(tool) ? tool : "select";
  document.querySelectorAll("#paintToolGroup [data-paint-tool]").forEach((btn) => {
    const on = btn.dataset.paintTool === paint.tool;
    btn.classList.toggle("active", on);
    btn.setAttribute("aria-pressed", on ? "true" : "false");
  });
  const board = document.getElementById("layoutBoard");
  if (board) board.dataset.tool = paint.tool;
  if (paint.tool !== "select" && layoutSelectedId) {
    layoutSelectedId = null;
    syncSelectionChrome();
  }
  closePaintPops();
}

function closePaintPops() {
  document.querySelectorAll(".paint-mini-pop").forEach((pop) => { pop.hidden = true; });
  document.querySelectorAll("#paintToolGroup [data-pop]").forEach((btn) => btn.setAttribute("aria-expanded", "false"));
}

function togglePaintPop(name) {
  const pop = document.getElementById(`pop-${name}`);
  const btn = document.querySelector(`#paintToolGroup [data-pop="${name}"]`);
  if (!pop) return;
  const opening = pop.hidden;
  closePaintPops();
  if (opening) {
    pop.hidden = false;
    btn?.setAttribute("aria-expanded", "true");
  }
}

// 依目前選取的元件，把屬性列（字型、字級、粗體、對齊、顏色、粗細）同步顯示
function syncPaintProps() {
  const el = typeof selectedElement === "function" ? selectedElement() : null;
  if (el && el.type === "text") {
    paint.fontId = el.fontId;
    paint.size = el.fontSize;
    paint.bold = Number(el.fontWeight) >= 700;
    paint.align = el.align;
    paint.color = el.color;
  } else if (el && el.type !== "icon") {
    const c = el.fill && el.fill !== "none" ? el.fill : el.stroke;
    if (c && c !== "none") paint.color = c;
    if (el.strokeWidth) paint.stroke = el.strokeWidth;
  }
  const fontSel = document.getElementById("paintFontSelect");
  if (fontSel && fontSel.value !== paint.fontId) fontSel.value = paint.fontId;
  const sizeInput = document.getElementById("paintSizeInput");
  if (sizeInput && document.activeElement !== sizeInput) sizeInput.value = String(paint.size);
  const boldBtn = document.getElementById("btnPaintBold");
  const font = fontById(paint.fontId);
  if (boldBtn) {
    boldBtn.classList.toggle("active", paint.bold);
    boldBtn.setAttribute("aria-pressed", paint.bold ? "true" : "false");
    boldBtn.disabled = font.weights.length < 2;
  }
  const alignBtn = document.getElementById("btnPaintAlign");
  if (alignBtn) alignBtn.textContent = ALIGN_LABEL[paint.align] || "置中";
  document.querySelectorAll("#paintPalette .swatch-btn").forEach((btn) => {
    const on = btn.dataset.color.toUpperCase() === String(paint.color).toUpperCase();
    btn.classList.toggle("active", on);
    btn.setAttribute("aria-checked", on ? "true" : "false");
  });
  document.querySelectorAll("#paintStrokeDots .stroke-dot-btn").forEach((btn) => {
    btn.classList.toggle("active", Number(btn.dataset.width) === Number(paint.stroke));
  });
}

// 把屬性列的變更套用到目前選取的元件
function applyPaintToSelection(kind) {
  const el = selectedElement();
  if (!el) {
    syncPaintProps();
    return;
  }
  if (el.type === "text") {
    const font = fontById(paint.fontId);
    const weight = paint.bold && font.weights.includes(700) ? 700 : font.weights[0];
    updateSelected({ fontId: font.id, fontSize: paint.size, fontWeight: weight, align: paint.align, color: paint.color });
    return;
  }
  if (el.type === "icon") return;
  if (kind === "color") {
    if (el.type === "rect" || el.type === "ellipse" || el.type === "roundRect") {
      if (el.fill !== "none") updateSelected({ fill: paint.color });
      else updateSelected({ stroke: paint.color });
    } else {
      updateSelected({ stroke: paint.color });
    }
  } else if (kind === "stroke") {
    const patch = { strokeWidth: paint.stroke };
    if (el.stroke === "none") patch.stroke = paint.color;
    updateSelected(patch);
  }
}

function setPaintSize(value) {
  paint.size = clampNum(Math.round(Number(value) || 42), 16, 140);
  applyPaintToSelection("size");
  syncPaintProps();
}

function eraseAt(point) {
  const st = paint.drawing;
  const before = layoutElements.length;
  layoutElements = layoutElements.filter((el) => {
    if (el.type !== "path") return true;
    const reach = el.strokeWidth / 2 + 12;
    return !el.points.some((p) => Math.hypot(p[0] - point[0], p[1] - point[1]) <= reach);
  });
  if (layoutElements.length !== before) {
    if (st) st.changed = true;
    renderLayout();
  }
}

// 小畫家工具的按下處理；回傳 true 表示已處理，不再走選取拖曳邏輯
function handlePaintPointerDown(event) {
  const point = boardPoint(event);
  if (!point) return false;
  const board = document.getElementById("layoutBoard");

  if (paint.tool === "text") {
    const hitNode = event.target.closest?.(".layout-el");
    const hit = hitNode ? layoutElements.find((item) => item.id === hitNode.dataset.id) : null;
    if (hit && hit.type === "text") {
      // 點到既有文字框：直接進入編輯
      event.preventDefault();
      layoutSelectedId = hit.id;
      syncSelectionChrome();
      focusTextElement(hit.id);
      return true;
    }
    event.preventDefault();
    const w = 260;
    const h = Math.max(60, Math.round(paint.size * 1.6));
    const el = addTextBox({
      x: clampNum(point[0] - 20, 0, BOARD_W - w),
      y: clampNum(point[1] - h / 2, 0, BOARD_H - h),
      w,
      h
    });
    setPaintTool("select");
    if (el) {
      layoutSelectedId = el.id;
      syncSelectionChrome();
      focusTextElement(el.id);
    }
    return true;
  }

  if (paint.tool === "brush") {
    event.preventDefault();
    paint.drawing = {
      mode: "brush",
      pointerId: event.pointerId,
      before: snapshotElements(),
      el: { id: newId(), type: "path", stroke: paint.color, strokeWidth: paint.stroke, points: [point] },
      node: null
    };
    const node = renderLayoutElement(normalizeElement(paint.drawing.el), false);
    board?.appendChild(node);
    paint.drawing.node = node;
    board?.setPointerCapture?.(event.pointerId);
    return true;
  }

  if (paint.tool === "eraser") {
    event.preventDefault();
    paint.drawing = { mode: "eraser", pointerId: event.pointerId, before: snapshotElements(), changed: false };
    eraseAt(point);
    board?.setPointerCapture?.(event.pointerId);
    return true;
  }
  return false;
}

function onPaintPointerMove(event) {
  const st = paint.drawing;
  if (!st || event.pointerId !== st.pointerId) return;
  const point = boardPoint(event);
  if (!point) return;
  event.preventDefault();
  if (st.mode === "brush") {
    const last = st.el.points[st.el.points.length - 1];
    if (Math.hypot(point[0] - last[0], point[1] - last[1]) < 1.5) return;
    st.el.points.push(point);
    const fresh = renderLayoutElement(normalizeElement(st.el), false);
    st.node?.replaceWith(fresh);
    st.node = fresh;
  } else if (st.mode === "eraser") {
    eraseAt(point);
  }
}

function onPaintPointerUp(event) {
  const st = paint.drawing;
  if (!st || event.pointerId !== st.pointerId) return;
  paint.drawing = null;
  if (st.mode === "brush") {
    const el = normalizeElement(st.el);
    st.node?.remove();
    if (!el) return;
    layoutElements.push(el);
    pushPast(st.before);
    renderLayout();
    saveLayoutDraft();
  } else if (st.mode === "eraser" && st.changed) {
    pushPast(st.before);
    saveLayoutDraft();
  }
}

function focusTextElement(id) {
  requestAnimationFrame(() => {
    const field = document.querySelector(`#layoutBoard .layout-el[data-id="${id}"] .layout-text`);
    if (!field) return;
    field.readOnly = false;
    field.focus();
  });
}

function toggleMetaDrawer(which) {
  const pairs = { author: ["drawerAuthor", "btnToggleAuthor"], schedule: ["drawerSchedule", "btnToggleSchedule"] };
  Object.entries(pairs).forEach(([key, [drawerId, btnId]]) => {
    const drawer = document.getElementById(drawerId);
    const btn = document.getElementById(btnId);
    if (!drawer || !btn) return;
    const open = key === which ? drawer.hidden : false;
    drawer.hidden = !open;
    btn.setAttribute("aria-expanded", open ? "true" : "false");
  });
  if (which === "author" && !document.getElementById("drawerAuthor")?.hidden) {
    document.getElementById("designAuthor")?.focus();
  }
}

function initPaint() {
  fillFontSelect(document.getElementById("paintFontSelect"), paint.fontId);

  document.getElementById("paintToolGroup")?.addEventListener("click", (event) => {
    const toolBtn = event.target.closest("[data-paint-tool]");
    if (toolBtn) { setPaintTool(toolBtn.dataset.paintTool); return; }
    const popBtn = event.target.closest("[data-pop]");
    if (popBtn) togglePaintPop(popBtn.dataset.pop);
  });

  // 形狀、貼圖、模板選完後自動收起小浮層，並回到選取工具方便拖曳
  ["pop-shapes", "pop-stickers"].forEach((id) => {
    document.getElementById(id)?.addEventListener("click", (event) => {
      const btn = event.target.closest("button");
      if (!btn) return;
      if (btn.id === "btnLayerUp" || btn.id === "btnLayerDown") return;
      setPaintTool("select");
    });
  });
  document.getElementById("layoutTemplates")?.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-template]");
    if (!btn) return;
    applyTemplate(btn.dataset.template);
    setPaintTool("select");
  });

  document.getElementById("paintFontSelect")?.addEventListener("change", (event) => {
    paint.fontId = event.target.value;
    applyPaintToSelection("font");
    syncPaintProps();
  });
  document.getElementById("btnSizeDec")?.addEventListener("click", () => setPaintSize(paint.size - 4));
  document.getElementById("btnSizeInc")?.addEventListener("click", () => setPaintSize(paint.size + 4));
  document.getElementById("paintSizeInput")?.addEventListener("change", (event) => setPaintSize(event.target.value));
  document.getElementById("btnPaintBold")?.addEventListener("click", () => {
    paint.bold = !paint.bold;
    applyPaintToSelection("bold");
    syncPaintProps();
  });
  document.getElementById("btnPaintAlign")?.addEventListener("click", () => {
    paint.align = ALIGN_CYCLE[(ALIGN_CYCLE.indexOf(paint.align) + 1) % ALIGN_CYCLE.length];
    applyPaintToSelection("align");
    syncPaintProps();
  });
  document.getElementById("paintStrokeDots")?.addEventListener("click", (event) => {
    const btn = event.target.closest(".stroke-dot-btn");
    if (!btn) return;
    paint.stroke = Number(btn.dataset.width) || 6;
    applyPaintToSelection("stroke");
    syncPaintProps();
  });
  document.getElementById("paintPalette")?.addEventListener("click", (event) => {
    const btn = event.target.closest(".swatch-btn");
    if (!btn) return;
    paint.color = btn.dataset.color;
    applyPaintToSelection("color");
    syncPaintProps();
  });

  document.getElementById("btnToggleAuthor")?.addEventListener("click", () => toggleMetaDrawer("author"));
  document.getElementById("btnToggleSchedule")?.addEventListener("click", () => toggleMetaDrawer("schedule"));

  document.addEventListener("pointermove", onPaintPointerMove, { passive: false });
  document.addEventListener("pointerup", onPaintPointerUp);
  document.addEventListener("pointercancel", onPaintPointerUp);

  setPaintTool("select");
  syncPaintProps();
}

function bindEvents() {
  document.querySelectorAll(".nav-tab-item").forEach((button) => {
    button.addEventListener("click", () => showTab(button.dataset.tab));
  });

  // 左上角多裝置選單與右上角 Wi-Fi 快速面板
  document.getElementById("btnDeviceSwitcher")?.addEventListener("click", toggleDevicePopover);
  document.getElementById("btnCloseDevicePopover")?.addEventListener("click", closeHeaderPopovers);
  document.getElementById("appConnStatus")?.addEventListener("click", () => toggleWifiPopover());
  document.getElementById("btnBannerConnectWifi")?.addEventListener("click", () => toggleWifiPopover(true));
  document.getElementById("btnCloseWifiPopover")?.addEventListener("click", closeHeaderPopovers);

  document.getElementById("addDeviceForm")?.addEventListener("submit", (event) => {
    event.preventDefault();
    addNewDeviceFromForm();
  });
  document.getElementById("renameDeviceForm")?.addEventListener("submit", (event) => {
    event.preventDefault();
    renameCurrentDevice(document.getElementById("renameDeviceInput")?.value || "");
  });
  document.getElementById("quickWifiForm")?.addEventListener("submit", (event) => {
    event.preventDefault();
    connectWifiFromPopover();
  });
  document.getElementById("btnQuickWifiDisconnect")?.addEventListener("click", disconnectWifi);

  // 留言卡統一送出／排程按鈕
  document.getElementById("btnSendDesign")?.addEventListener("click", submitUnifiedCard);
  document.getElementById("btnSendLayout")?.addEventListener("click", submitUnifiedCard);
  document.getElementById("btnSendBottom")?.addEventListener("click", submitUnifiedCard);
  document.getElementById("btnLoadPaper")?.addEventListener("click", loadPaperIntoDraft);
  document.getElementById("btnModeQuick")?.addEventListener("click", () => showCardMode("quick"));
  document.getElementById("btnModeLayout")?.addEventListener("click", () => showCardMode("layout"));
  document.getElementById("btnCancelScheduleEdit")?.addEventListener("click", cancelScheduleEdit);

  // 發送時機與重複週期選擇器
  document.getElementById("deliveryModeSelector")?.addEventListener("click", (event) => {
    const btn = event.target.closest("button[data-delivery]");
    if (btn) setDeliveryMode(btn.dataset.delivery);
  });
  document.getElementById("repeatCycleSelector")?.addEventListener("click", (event) => {
    const btn = event.target.closest("button[data-repeat]");
    if (btn) setRepeatCycle(btn.dataset.repeat);
  });
  document.getElementById("weekdayPicker")?.addEventListener("click", (event) => {
    const btn = event.target.closest(".weekday-chip");
    if (!btn) return;
    const day = Number(btn.dataset.day);
    if (selectedWeekdays.includes(day)) {
      if (selectedWeekdays.length > 1) selectedWeekdays = selectedWeekdays.filter((d) => d !== day);
    } else {
      selectedWeekdays = [...selectedWeekdays, day].sort((a, b) => a - b);
    }
    syncWeekdayButtons();
  });

  // 排版編輯器工具
  document.getElementById("btnLayoutUndo")?.addEventListener("click", undoLayout);
  document.getElementById("btnLayoutRedo")?.addEventListener("click", redoLayout);
  document.getElementById("btnAddText")?.addEventListener("click", () => addTextBox());
  document.getElementById("btnAddRect")?.addEventListener("click", () => addShape("rect"));
  document.getElementById("btnAddRound")?.addEventListener("click", () => addShape("roundRect"));
  document.getElementById("btnAddEllipse")?.addEventListener("click", () => addShape("ellipse"));
  document.getElementById("btnAddLine")?.addEventListener("click", () => addShape("line"));
  document.getElementById("btnToggleFrame")?.addEventListener("click", toggleFrame);
  document.getElementById("btnLayerUp")?.addEventListener("click", () => moveLayer(1));
  document.getElementById("btnLayerDown")?.addEventListener("click", () => moveLayer(-1));
  document.getElementById("btnDeleteEl")?.addEventListener("click", deleteSelected);
  document.getElementById("layoutFont")?.addEventListener("change", (event) => updateSelected({ fontId: event.target.value }));

  // 裝置實體讀取鍵：點一下已讀並換下一則，長按已確定收到
  bindReadButton();
  ["designTitle", "designBody", "designAuthor"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", () => {
      if (cardMode === "quick") drawPreview();
      if (id === "designTitle") saveLayoutDraft();
    });
  });
  document.getElementById("fontFamily")?.addEventListener("change", (event) => {
    draft.fontId = event.target.value;
    syncFontControls();
    drawPreview();
  });
  // 工具按鈕列展開／收起
  document.getElementById("toolButtonsBar")?.addEventListener("click", (event) => {
    const btn = event.target.closest(".tool-pill-btn");
    if (btn && btn.dataset.tool) toggleToolDrawer(btn.dataset.tool);
  });
  document.querySelectorAll("[data-close-drawer]").forEach((btn) => {
    btn.addEventListener("click", closeAllToolDrawers);
  });

  // 快速發送：數字字體大小調整（16～140px）
  const applyQuickFontSize = (val) => {
    draft.fontSize = clampNum(val, 16, 140);
    syncSizeControls();
    drawPreview();
  };
  document.getElementById("btnFontDec")?.addEventListener("click", () => applyQuickFontSize((draft.fontSize || 36) - 4));
  document.getElementById("btnFontInc")?.addEventListener("click", () => applyQuickFontSize((draft.fontSize || 36) + 4));
  document.getElementById("fontSizeInput")?.addEventListener("input", (e) => applyQuickFontSize(e.target.value));
  document.getElementById("fontSizeRange")?.addEventListener("input", (e) => applyQuickFontSize(e.target.value));

  // 排版設計：文字框數字字級調整（16～140px）
  const applyLayoutFontSize = (val) => {
    const size = clampNum(val, 16, 140);
    const lInput = document.getElementById("layoutSizeInput");
    const lRange = document.getElementById("layoutSizeRange");
    if (lInput) lInput.value = String(size);
    if (lRange) lRange.value = String(size);
    updateSelected({ fontSize: size });
  };
  document.getElementById("btnLayoutSizeDec")?.addEventListener("click", () => {
    const el = selectedElement();
    if (el && el.type === "text") applyLayoutFontSize((el.fontSize || 36) - 4);
  });
  document.getElementById("btnLayoutSizeInc")?.addEventListener("click", () => {
    const el = selectedElement();
    if (el && el.type === "text") applyLayoutFontSize((el.fontSize || 36) + 4);
  });
  document.getElementById("layoutSizeInput")?.addEventListener("input", (e) => applyLayoutFontSize(e.target.value));
  document.getElementById("layoutSizeRange")?.addEventListener("input", (e) => applyLayoutFontSize(e.target.value));

  // 署名同步顯示於排版預覽右下角
  document.getElementById("designAuthor")?.addEventListener("input", () => {
    const preview = document.getElementById("layoutAuthorPreview");
    const val = withoutEmoji(document.getElementById("designAuthor")?.value || "").trim();
    if (preview) {
      preview.hidden = !val;
      preview.textContent = val ? `— ${val}` : "";
    }
    const label = document.getElementById("toolLabelAuthor");
    if (label) label.textContent = val ? `✍ ${val}` : "✍ 署名";
  });
  document.querySelectorAll("#inkPicker .ink-choice").forEach((button) => {
    button.addEventListener("click", () => {
      draft.color = button.dataset.color;
      syncInkControls();
      drawPreview();
    });
  });

  // 已發送篩選器（全部、已排程、常用、重要）
  document.getElementById("sentFilters")?.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    sentFilter = button.dataset.folder;
    document.querySelectorAll("#sentFilters .filter-chip").forEach((chip) => {
      chip.classList.toggle("active", chip === button);
    });
    renderSent();
  });

  // 訊息抽屜子分頁切換（家庭成員紀錄 / 收藏夾）
  document.getElementById("drawerSubtabs")?.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button || !button.dataset.drawerTab) return;
    drawerSubTab = button.dataset.drawerTab;
    renderDrawer();
  });

  // 註冊＋連 Wi-Fi 與登入
  document.getElementById("btnShowRegister")?.addEventListener("click", () => showAuthMode("register"));
  document.getElementById("btnShowLogin")?.addEventListener("click", () => showAuthMode("login"));
  document.getElementById("registerForm")?.addEventListener("submit", (event) => {
    event.preventDefault();
    registerFamily({
      name: document.getElementById("registerName")?.value || "",
      deviceName: document.getElementById("registerDeviceName")?.value || DEFAULT_DEVICE_NAME,
      wifiSsid: document.getElementById("registerWifiSsid")?.value || "",
      skipWifi: false
    });
  });
  document.getElementById("btnRegisterSkipWifi")?.addEventListener("click", () => {
    registerFamily({
      name: document.getElementById("registerName")?.value || "",
      deviceName: document.getElementById("registerDeviceName")?.value || DEFAULT_DEVICE_NAME,
      wifiSsid: "",
      skipWifi: true
    });
  });
  document.getElementById("loginForm")?.addEventListener("submit", (event) => {
    event.preventDefault();
    loginByName(document.getElementById("loginName")?.value || "");
  });
  document.getElementById("btnLogout")?.addEventListener("click", logout);

  // 設定頁連線與資料清除
  document.getElementById("wifiForm")?.addEventListener("submit", (event) => event.preventDefault());
  document.getElementById("btnSimulateNfc")?.addEventListener("click", connectWifiFromSettings);
  // 機身正／背面翻轉（查看背面 NFC 感應區）
  document.getElementById("btnFlipToBack")?.addEventListener("click", () => {
    const front = document.getElementById("deviceFront");
    const back = document.getElementById("deviceBack");
    if (front) front.hidden = true;
    if (back) back.hidden = false;
  });
  document.getElementById("btnFlipToFront")?.addEventListener("click", () => {
    const front = document.getElementById("deviceFront");
    const back = document.getElementById("deviceBack");
    if (back) back.hidden = true;
    if (front) front.hidden = false;
  });
  document.getElementById("btnDisconnect")?.addEventListener("click", disconnectWifi);
  document.getElementById("btnClearData")?.addEventListener("click", () => {
    if (!session) return;
    if (confirm(`要清空「${device.name}」在這台瀏覽器裡的留言、排程與連線嗎？其他裝置與家庭不會被刪除。`)) {
      clearCurrentDeviceData();
    }
  });
  document.getElementById("btnClearAllFamilies")?.addEventListener("click", () => {
    if (!confirm("要清除這個瀏覽器裡的全部家庭嗎？每個家庭的訊息都會刪掉，而且不能復原。")) return;
    if (!confirm("再確認一次：真的要刪除這個瀏覽器裡的全部家庭資料嗎？")) return;
    clearAllFamilies();
  });
  document.getElementById("btnZoomToggle")?.addEventListener("click", () => {
    document.getElementById("epaperScreen")?.classList.toggle("zoom-active");
    document.getElementById("btnZoomToggle")?.classList.toggle("active-zoom");
  });
  document.getElementById("btnDevPoll")?.addEventListener("click", runBackgroundCheck);
  document.getElementById("btnDevMelody")?.addEventListener("click", playMelody);
  document.getElementById("btnDevClear")?.addEventListener("click", clearCurrentDeviceData);
  document.querySelectorAll("[data-power-preset]").forEach((button) => {
    button.addEventListener("click", () => setPowerPreset(button.dataset.powerPreset));
  });
  document.getElementById("planSwitch")?.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button || !button.dataset.plan) return;
    setPlan(button.dataset.plan);
  });
  document.getElementById("goalPeriodSwitch")?.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button || !button.dataset.goalPeriod) return;
    goalDraftPeriod = button.dataset.goalPeriod;
    syncGoalPeriodSwitch();
  });
  document.getElementById("goalForm")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const spec = readGoalFormSpec();
    const current = activeGoals()[0];
    if (current) {
      updateGoal(current.id, spec);
      return;
    }
    createGoal(spec);
  });
  document.getElementById("btnGoalCancelEdit")?.addEventListener("click", cancelGoalEdit);
  document.getElementById("btnGoalDemo")?.addEventListener("click", seedDemoGoals);
  document.getElementById("btnGoalDigest")?.addEventListener("click", sendDigestCard);
  document.getElementById("btnGoalDigestToggle")?.addEventListener("click", () => {
    setDigestEnabled(!care.digestEnabled);
  });
  window.addEventListener("pointerdown", () => { audioUnlocked = true; unlockAudio(); }, { once: true });
}

function restoreLed() {
  const incoming = latestIncoming();
  if (device.wifiConnected && incoming && device.alertedMessageId === incoming.id) {
    setLed(true);
    return;
  }
  setLed(false);
}

function boot() {
  storageKeys().forEach((key) => {
    if (key.startsWith(LEGACY_PREFIX)) localStorage.removeItem(key);
  });
  loadAccounts();
  loadSession();
  if (session) loadAccountData();
  else {
    devices = [];
    device = defaultDevice({ deviceId: "dev_default" });
    savedWifiSsids = [];
    messages = [];
    schedules = [];
  }
  if (devMode) document.getElementById("devBench")?.removeAttribute("hidden");
  fillFontSelect(document.getElementById("fontFamily"), draft.fontId);
  fillMonthDaySelect();
  selectedWeekdays = [taipeiParts().isoWeekday];
  syncWeekdayButtons();
  buildIconPicker();
  buildGoalPresets();
  buildGoalIconPicker();
  initLayoutEditor();
  initPaint();
  syncFontControls();
  syncInkControls();
  syncSizeControls();
  setDeliveryMode("now");
  setRepeatCycle("daily");
  initSplash();
  bindEvents();
  renderPoll();
  updateClock();
  if (session) {
    loadLayoutDraft();
    enterApp();
  } else showAuth();
  document.fonts?.ready?.then(drawPreview);
  setInterval(() => {
    pollRemaining -= 1;
    if (pollRemaining <= 0) {
      pollRemaining = POLL_INTERVAL_SECONDS;
      if (session) runBackgroundCheck({ quiet: true });
    }
    if (session && device.batteryCharging && readBatteryPercent(device.batteryPercent) < 100) {
      chargeTick += 1;
      if (chargeTick >= 8) {
        chargeTick = 0;
        device.batteryPercent = Math.min(100, readBatteryPercent(device.batteryPercent) + 1);
        saveDevice();
        renderPower();
      }
    } else {
      chargeTick = 0;
    }
    renderPoll();
    updateClock();
  }, 1000);
  setInterval(() => checkSchedules(), 15000);
  if (session) checkSchedules();
}

window.ecare = {
  POLL_INTERVAL_SECONDS,
  REFRESH_DURATION_MS,
  READ_LONG_PRESS_MS,
  GOAL_TITLE_MAX,
  GOAL_TARGET_MAX,
  MELODY,
  taipeiParts,
  runBackgroundCheck,
  pressRead,
  pressReadLong,
  checkSchedules,
  clearCurrentFamilyData: clearCurrentDeviceData,
  layoutSnapshot() {
    return {
      mode: cardMode,
      elements: layoutElements.map((item) => ({ ...item })),
      undoSteps: layoutPast.length,
      redoSteps: layoutFuture.length
    };
  },
  clearLocalData: clearCurrentDeviceData,
  debugSetPollRemaining(value) {
    pollRemaining = value;
    renderPoll();
  },
  get melodyCount() { return melodyCount; },
  get pollRemaining() { return pollRemaining; },
  snapshot() {
    const account = currentAccount();
    return {
      accountId: session ? session.accountId : null,
      familyName: account ? account.name : "",
      activeDeviceId: session ? device.deviceId : null,
      device: sanitizeDevice(device, device.name),
      devices: devices.map((d) => sanitizeDevice(d, d.name)),
      savedWifiSsids: [...savedWifiSsids],
      messages: activeMessages().map((item) => ({ ...item })),
      schedules: activeSchedules().map((item) => ({ ...item })),
      goals: storedGoals().map((item) => ({ ...item, logs: [...(item.logs || [])] })),
      visibleGoals: activeGoals().map((item) => ({ ...item, logs: [...(item.logs || [])] })),
      melodyCount,
      pollRemaining,
      paper: document.getElementById("epaperContent")?.innerText || ""
    };
  }
};

document.addEventListener("DOMContentLoaded", boot);
