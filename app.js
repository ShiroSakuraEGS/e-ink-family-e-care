// E-CARE 網頁原型。收訊、紙面與本機紀錄都在瀏覽器裡模擬，沒有雲端。

const STORAGE_KEYS = {
  ACCOUNTS: "ecare_accounts_v1",
  SESSION: "ecare_session_v1",
  MIGRATED: "ecare_legacy_migrated_v1",
  LEGACY_MESSAGES: "ecare_messages_v1",
  LEGACY_SCHEDULES: "ecare_schedules_v1",
  LEGACY_DEVICE: "ecare_device_v1"
};

const POLL_INTERVAL_SECONDS = 180;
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

const LEGACY_PREFIX = ["fa", "mily_ecare_"].join("");

function defaultDevice() {
  return {
    wifiConnected: false,
    wifiSsid: "",
    lastDisplayedMessageId: null,
    pendingMessageId: null,
    alertedMessageId: null
  };
}

let accounts = [];
let session = null;
let messages = [];
let schedules = [];
let device = defaultDevice();
let draft = {
  title: "",
  body: "",
  author: "",
  color: PAPER.black,
  fontId: "noto-sans",
  fontSize: 26,
  fontWeight: 400
};
let cardMode = "quick";
let layoutElements = [];
let layoutPast = [];
let layoutFuture = [];
let layoutSelectedId = null;
let layoutPointer = null;
let layoutTextBefore = null;
let layoutRendering = false;
let sentFilter = "all";
let pollRemaining = POLL_INTERVAL_SECONDS;
let melodyCount = 0;
let refreshing = false;
let audioCtx = null;
let iconImages = {};
const devMode = new URLSearchParams(location.search).get("dev") === "1";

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
  let hour = map.hour === "24" ? "00" : map.hour;
  const dateStr = `${map.year}-${map.month}-${map.day}`;
  const hm = `${hour}:${map.minute}`;
  return { date: dateStr, hm, stamp: `${dateStr}　${hm}` };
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

function accountMessagesKey(accountId) { return `ecare_${accountId}_messages_v1`; }
function accountSchedulesKey(accountId) { return `ecare_${accountId}_schedules_v1`; }
function accountDeviceKey(accountId) { return `ecare_${accountId}_device_v1`; }
function accountLayoutDraftKey(accountId) { return `ecare_${accountId}_layout_draft_v1`; }

function sanitizeDevice(raw) {
  const source = { ...defaultDevice(), ...(raw || {}) };
  return {
    wifiConnected: !!source.wifiConnected,
    wifiSsid: typeof source.wifiSsid === "string" ? source.wifiSsid : "",
    lastDisplayedMessageId: source.lastDisplayedMessageId || null,
    pendingMessageId: source.pendingMessageId || null,
    alertedMessageId: source.alertedMessageId || null
  };
}

function stripSecrets(item) {
  if (!item || typeof item !== "object") return item;
  delete item.password;
  delete item.pass;
  delete item.passwd;
  delete item.wifiPass;
  delete item.secret;
  return item;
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
  session = { accountId: String(parsed.accountId), loggedInAt: parsed.loggedInAt || new Date().toISOString() };
}

function saveSession() {
  if (!session) {
    localStorage.removeItem(STORAGE_KEYS.SESSION);
    return;
  }
  localStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify({
    accountId: session.accountId,
    loggedInAt: session.loggedInAt
  }));
}

function currentAccount() {
  if (!session) return null;
  return accounts.find((item) => item.accountId === session.accountId) || null;
}

function loadAccountData() {
  if (!session) {
    messages = [];
    schedules = [];
    device = defaultDevice();
    return;
  }
  const parsedMessages = parseJson(localStorage.getItem(accountMessagesKey(session.accountId)), []);
  const parsedSchedules = parseJson(localStorage.getItem(accountSchedulesKey(session.accountId)), []);
  messages = Array.isArray(parsedMessages) ? parsedMessages.map(stripSecrets) : [];
  schedules = Array.isArray(parsedSchedules) ? parsedSchedules.map(stripSecrets) : [];
  device = sanitizeDevice(parseJson(localStorage.getItem(accountDeviceKey(session.accountId)), {}));
}

function saveMessages() {
  if (!session) return;
  localStorage.setItem(accountMessagesKey(session.accountId), JSON.stringify(messages));
}
function saveSchedules() {
  if (!session) return;
  localStorage.setItem(accountSchedulesKey(session.accountId), JSON.stringify(schedules));
}
function saveDevice() {
  if (!session) return;
  localStorage.setItem(accountDeviceKey(session.accountId), JSON.stringify(sanitizeDevice(device)));
}

function normalizeName(name) {
  return String(name || "").replace(/\s+/g, " ").trim();
}

function findAccountByName(name) {
  const key = normalizeName(name);
  return accounts.find((item) => normalizeName(item.name) === key) || null;
}

function newAccountId() {
  return `a${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

function migrateLegacyInto(accountId) {
  if (localStorage.getItem(STORAGE_KEYS.MIGRATED)) return false;
  const rawMessages = localStorage.getItem(STORAGE_KEYS.LEGACY_MESSAGES);
  const rawSchedules = localStorage.getItem(STORAGE_KEYS.LEGACY_SCHEDULES);
  const rawDevice = localStorage.getItem(STORAGE_KEYS.LEGACY_DEVICE);
  if (rawMessages == null && rawSchedules == null && rawDevice == null) return false;

  const messageKey = accountMessagesKey(accountId);
  const scheduleKey = accountSchedulesKey(accountId);
  const deviceKey = accountDeviceKey(accountId);

  if (rawMessages != null) {
    const incoming = parseJson(rawMessages, []);
    const existing = parseJson(localStorage.getItem(messageKey), []);
    const base = Array.isArray(existing) ? existing : [];
    const seen = new Set(base.map((item) => item && item.id));
    if (Array.isArray(incoming)) {
      incoming.forEach((item) => {
        if (item && item.id && !seen.has(item.id)) base.push(stripSecrets(item));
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
        if (item && item.id && !seen.has(item.id)) base.push(stripSecrets(item));
      });
    }
    localStorage.setItem(scheduleKey, JSON.stringify(base));
  }

  if (rawDevice != null) {
    const existing = localStorage.getItem(deviceKey);
    const current = existing ? sanitizeDevice(parseJson(existing, {})) : null;
    const empty = !current || (!current.wifiConnected && !current.wifiSsid && !current.lastDisplayedMessageId);
    if (empty) localStorage.setItem(deviceKey, JSON.stringify(sanitizeDevice(parseJson(rawDevice, {}))));
  }

  localStorage.removeItem(STORAGE_KEYS.LEGACY_MESSAGES);
  localStorage.removeItem(STORAGE_KEYS.LEGACY_SCHEDULES);
  localStorage.removeItem(STORAGE_KEYS.LEGACY_DEVICE);
  localStorage.setItem(STORAGE_KEYS.MIGRATED, accountId);
  return true;
}

function newId() {
  return `m_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function latestIncoming() {
  if (!messages.length) return null;
  const sorted = [...messages].sort((a, b) => String(a.sentAt).localeCompare(String(b.sentAt)));
  const latest = sorted[sorted.length - 1];
  if (!latest || latest.id === device.lastDisplayedMessageId) return null;
  return latest;
}

function makeMessage(fields) {
  const font = fontById(fields.fontId);
  const weight = font.weights.includes(Number(fields.fontWeight)) ? Number(fields.fontWeight) : font.weights[0];
  const kind = fields.kind === "layout" ? "layout" : "quick";
  const layout = kind === "layout" ? exportLayout(fields.layout) : null;
  return {
    id: newId(),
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
    layout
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

function updateBanner() {
  const title = document.getElementById("modeBannerTitle");
  const detail = document.getElementById("modeBannerDetail");
  const pill = document.getElementById("appConnStatus");
  const incoming = latestIncoming();
  if (pill) {
    pill.textContent = device.wifiConnected ? `已連上 ${device.wifiSsid}` : "未連上 Wi-Fi";
    pill.classList.toggle("is-online", device.wifiConnected);
  }
  if (!title || !detail) return;
  if (!session) {
    title.textContent = "請先進入一個家庭";
    detail.textContent = "未登入時不會讀取任何家庭的訊息。";
    return;
  }
  if (!device.wifiConnected) {
    title.textContent = "尚未連上 Wi-Fi";
    detail.textContent = "連線之後，按裝置上的讀取才會更新紙面。";
    return;
  }
  if (incoming) {
    title.textContent = "有新訊息在等讀取";
    detail.textContent = "按讀取會把新的一則更新到紙面，不會把先前那則標成已確定收到。";
    return;
  }
  const current = messages.find((item) => item.id === device.lastDisplayedMessageId);
  if (current && isDisplayed(current) && !current.confirmedAt) {
    title.textContent = "紙面已顯示這一則";
    detail.textContent = "沒有更新的訊息時，再按一次讀取即為已確定收到。紙面不會重刷。";
    return;
  }
  if (current && current.confirmedAt) {
    title.textContent = "客廳已確定收到";
    detail.textContent = "紙面維持這一則。";
    return;
  }
  title.textContent = "Wi-Fi 已連上";
  detail.textContent = "目前沒有待讀的新訊息。";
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
    host.appendChild(buildLayoutSheet(message.layout, taipeiParts(new Date(message.sentAt)).stamp));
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
  body.style.setProperty("--body-px", String(message.fontSize || 26));
  const font = fontById(message.fontId);
  body.style.fontFamily = font.css;
  body.style.fontWeight = String(message.fontWeight || 400);
  const inner = document.createElement("div");
  inner.className = "epd-body-inner";
  appendRich(inner, message.body);
  body.appendChild(inner);
  sheet.append(time, body);
  host.appendChild(sheet);
  if (screen) screen.setAttribute("aria-label", "電子紙顯示發送時間與訊息");
  requestAnimationFrame(() => fitBody(body, message.fontSize || 26));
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
  const overlay = document.getElementById("refreshOverlay");
  const button = document.getElementById("btnDeviceRead");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce || !overlay) {
    paintPaper(message);
    return;
  }
  refreshing = true;
  if (button) button.disabled = true;
  overlay.hidden = false;
  const phases = ["", "phase-black", "phase-red", "phase-yellow", ""];
  let step = 0;
  const timer = setInterval(() => {
    overlay.className = `refresh-overlay ${phases[step] || ""}`;
    step += 1;
  }, 760);
  setTimeout(() => {
    clearInterval(timer);
    overlay.className = "refresh-overlay";
    overlay.hidden = true;
    paintPaper(message);
    refreshing = false;
    if (button) button.disabled = false;
  }, 3800);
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
  saveDevice();
  playMelody();
  if (result) result.textContent = "發現新訊息，已亮燈並響一聲";
  logSim("背景檢查發現新訊息。紙面先不更新。");
  updateBanner();
  return "alert";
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
  const incoming = latestIncoming();
  if (incoming) {
    const now = new Date().toISOString();
    incoming.readAt = now;
    incoming.displayedAt = now;
    device.lastDisplayedMessageId = incoming.id;
    device.pendingMessageId = null;
    device.alertedMessageId = null;
    setLed(false);
    saveMessages();
    saveDevice();
    refreshPaper(incoming);
    renderSent();
    updateBanner();
    openIsland("客廳已讀取", `${taipeiParts().hm} 紙面已換成新的一則`);
    notify("客廳已讀取");
    logSim("讀取：紙面已更新，沒有再播放通知旋律。");
    return "updated";
  }
  clearAlertState();
  const current = messages.find((item) => item.id === device.lastDisplayedMessageId);
  if (current && isDisplayed(current) && !current.confirmedAt) {
    current.confirmedAt = new Date().toISOString();
    if (!current.displayedAt) current.displayedAt = current.readAt || current.confirmedAt;
    saveMessages();
    renderSent();
    updateBanner();
    openIsland("客廳已確定收到", "紙面維持這一則");
    notify("客廳已確定收到");
    logSim("讀取：已確定收到，紙面沒有重刷。");
    return "confirmed";
  }
  notify("沒有新的訊息。紙面維持原樣。");
  logSim("讀取：沒有新訊息。");
  updateBanner();
  return "none";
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
      notify("請先放上文字或四色圖示，再送到客廳。");
      return null;
    }
    const message = makeMessage({ ...fields, kind: "layout", layout });
    messages.push(message);
    saveMessages();
    renderSent();
    updateBanner();
    notify("已記在這台裝置。紙面要等按讀取才會更新。");
    logSim("已送出一張排版卡，紙面未更新。");
    return message;
  }
  const message = makeMessage({ ...fields, kind: "quick" });
  if (!message.body) {
    notify("請先寫下要印在紙上的話。");
    return null;
  }
  messages.push(message);
  saveMessages();
  renderSent();
  updateBanner();
  notify("已記在這台裝置。紙面要等按讀取才會更新。");
  logSim("已送出一則訊息，紙面未更新。");
  return message;
}

function resend(id) {
  const source = messages.find((item) => item.id === id);
  if (!source) return;
  if (source.kind === "layout" && source.layout) {
    sendFields({ kind: "layout", title: source.title, layout: source.layout, origin: "quick" });
    return;
  }
  sendFields({ ...source, kind: "quick", origin: "quick", layout: null });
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

function pendingSchedules(now = taipeiParts()) {
  return schedules.filter((item) => item.lastFiredDate !== now.date);
}

const STAGE_LABEL = { sent: "已發送", displayed: "已顯示", confirmed: "已確定收到" };

function renderSent() {
  const list = document.getElementById("sentList");
  const now = taipeiParts();
  const pending = pendingSchedules(now);
  const sent = document.getElementById("statSent");
  const scheduled = document.getElementById("statScheduled");
  const displayed = document.getElementById("statDisplayed");
  const confirmed = document.getElementById("statConfirmed");
  if (scheduled) scheduled.textContent = String(pending.length);
  if (sent) sent.textContent = String(messages.filter((item) => !isDisplayed(item)).length);
  if (displayed) displayed.textContent = String(messages.filter((item) => isDisplayed(item) && !item.confirmedAt).length);
  if (confirmed) confirmed.textContent = String(messages.filter((item) => item.confirmedAt).length);
  if (!list) return;
  list.replaceChildren();
  const visible = [...messages].sort((a, b) => String(b.sentAt).localeCompare(String(a.sentAt))).filter((item) => {
    if (sentFilter === "favorite") return item.folder === "favorite";
    if (sentFilter === "important") return item.folder === "important";
    return true;
  });
  if (sentFilter === "all") {
    [...pending].sort((a, b) => String(a.time).localeCompare(String(b.time))).forEach((item) => {
      const card = document.createElement("article");
      card.className = "sent-card is-scheduled";
      card.dataset.scheduleId = item.id;
      const note = document.createElement("p");
      note.className = "flow-note";
      note.textContent = "還沒送出，只是已排程";
      const heading = document.createElement("h4");
      heading.textContent = `${item.time} ${item.title || "未寫標題"}`;
      const body = document.createElement("p");
      body.textContent = item.body;
      const meta = document.createElement("p");
      meta.className = "sent-meta";
      meta.textContent = `${scheduleStatus(item, now)} · 尚未寫成訊息`;
      card.append(pendingFlow(), note, heading, body, meta);
      list.appendChild(card);
    });
  }
  if (!visible.length && (sentFilter !== "all" || !pending.length)) {
    const empty = document.createElement("p");
    empty.className = "empty-note";
    empty.textContent = messages.length ? "這個資料夾還沒有訊息。" : "還沒有送出過的訊息。";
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
}

function removeMessage(id) {
  messages = messages.filter((item) => item.id !== id);
  if (device.pendingMessageId === id || device.alertedMessageId === id) {
    const incoming = latestIncoming();
    if (!incoming || incoming.id !== device.alertedMessageId) clearAlertState();
  }
  saveMessages();
  renderSent();
  updateBanner();
}

function scheduleStatus(item, now) {
  if (item.lastFiredDate === now.date) return "今天已送出";
  if (item.time > now.hm) return "今天到點會送出";
  return "今天這個時間已過，明天到點才送";
}

function renderSchedule() {
  const list = document.getElementById("scheduleList");
  if (!list) return;
  list.replaceChildren();
  if (!schedules.length) {
    const empty = document.createElement("p");
    empty.className = "empty-note";
    empty.textContent = "還沒有排程。";
    list.appendChild(empty);
    return;
  }
  const now = taipeiParts();
  [...schedules].sort((a, b) => String(a.time).localeCompare(String(b.time))).forEach((item) => {
    const card = document.createElement("article");
    card.className = "schedule-card";
    const heading = document.createElement("h4");
    heading.textContent = `${item.time} ${item.title || "未寫標題"}`;
    const body = document.createElement("p");
    body.textContent = item.body;
    const meta = document.createElement("p");
    meta.className = "sent-meta";
    meta.textContent = `${scheduleStatus(item, now)} · ${fontById(item.fontId).label}`;
    const pending = item.lastFiredDate !== now.date;
    if (pending) card.appendChild(pendingFlow());
    const actions = document.createElement("div");
    actions.className = "sent-actions";
    actions.appendChild(actionButton("刪除排程", () => {
      schedules = schedules.filter((entry) => entry.id !== item.id);
      saveSchedules();
      renderSchedule();
    }));
    if (pending) {
      const note = document.createElement("p");
      note.className = "flow-note";
      note.textContent = "還沒送出，只是已排程";
      card.append(note, heading, body, meta, actions);
    } else {
      card.append(heading, body, meta, actions);
    }
    list.appendChild(card);
  });
}

function checkSchedules(now = taipeiParts()) {
  if (!session) return;
  let changed = false;
  schedules.forEach((item) => {
    if (item.time === now.hm && item.lastFiredDate !== now.date) {
      item.lastFiredDate = now.date;
      const message = makeMessage({ ...item, origin: "schedule" });
      if (message.body) messages.push(message);
      changed = true;
    }
  });
  if (!changed) return;
  saveSchedules();
  saveMessages();
  renderSent();
  renderSchedule();
  updateBanner();
  logSim("排程到點，已產生一則待讀訊息。紙面未更新。");
}

function readDraftFromForm() {
  draft.title = document.getElementById("designTitle").value;
  draft.body = document.getElementById("designBody").value;
  draft.author = document.getElementById("designAuthor").value;
}

function sendDraft() {
  readDraftFromForm();
  const cleaned = withoutEmoji(draft.body);
  if (cleaned !== draft.body) {
    draft.body = cleaned;
    document.getElementById("designBody").value = cleaned;
    notify("彩色符號不會印上紙，已拿掉。請改用四色圖示。");
  }
  sendFields(draft);
  drawPreview();
}

function loadPaperIntoDraft() {
  const current = messages.find((item) => item.id === device.lastDisplayedMessageId);
  if (!current) {
    notify("紙上還沒有訊息。");
    return;
  }
  if (current.kind === "layout" && current.layout) {
    loadLayoutMessage(current.id);
    return;
  }
  showCardMode("quick");
  document.getElementById("designTitle").value = current.title || "";
  document.getElementById("designBody").value = current.body || "";
  document.getElementById("designAuthor").value = current.author || "";
  draft.fontId = current.fontId;
  draft.fontSize = current.fontSize;
  draft.fontWeight = current.fontWeight;
  draft.color = current.color;
  document.getElementById("fontFamily").value = current.fontId;
  syncFontControls();
  syncInkControls();
  syncSizeControls();
  drawPreview();
  notify("已把紙上那一則載回編輯區。");
}

function syncSizeControls() {
  document.querySelectorAll("#fontSizeSelector .font-chip").forEach((button) => {
    button.classList.toggle("active", Number(button.dataset.size) === Number(draft.fontSize));
  });
}

function syncInkControls() {
  document.querySelectorAll("#inkPicker .ink-choice").forEach((button) => {
    const on = button.dataset.color.toUpperCase() === String(draft.color).toUpperCase();
    button.classList.toggle("active", on);
    button.setAttribute("aria-checked", on ? "true" : "false");
  });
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

function fillWeightSelect(select, fontId) {
  if (!select) return;
  const font = fontById(fontId);
  const previous = select.value;
  select.replaceChildren();
  font.weights.forEach((weight) => {
    const option = document.createElement("option");
    option.value = String(weight);
    option.textContent = font.weightLabels[weight];
    select.appendChild(option);
  });
  select.value = font.weights.map(String).includes(previous) ? previous : String(font.weights[0]);
  select.disabled = font.weights.length < 2;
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
  ctx.textAlign = "left";
}

function resetComposer() {
  ["designTitle", "designBody", "designAuthor", "scheduleTitle", "scheduleBody", "cfgWifiPass"].forEach((id) => {
    const field = document.getElementById(id);
    if (field) field.value = "";
  });
  const time = document.getElementById("scheduleTime");
  if (time) time.value = "";
  draft.body = "";
  draft.title = "";
  draft.author = "";
  draft.color = PAPER.black;
  draft.fontId = "noto-sans";
  draft.fontSize = 26;
  draft.fontWeight = 400;
  const font = document.getElementById("fontFamily");
  if (font) font.value = "noto-sans";
  syncFontControls();
  syncInkControls();
  syncSizeControls();
  clearLayoutMemory();
  drawPreview();
}

function syncWifiForm() {
  const ssid = document.getElementById("cfgWifiSsid");
  const pass = document.getElementById("cfgWifiPass");
  if (ssid) ssid.value = session ? (device.wifiSsid || "") : "";
  if (pass) pass.value = "";
}

function clearCurrentFamilyData() {
  if (!session) return;
  localStorage.removeItem(accountLayoutDraftKey(session.accountId));
  messages = [];
  schedules = [];
  device = defaultDevice();
  pollRemaining = POLL_INTERVAL_SECONDS;
  saveMessages();
  saveSchedules();
  saveDevice();
  setLed(false);
  paintPaper(null);
  resetComposer();
  syncWifiForm();
  renderSent();
  renderSchedule();
  renderPoll();
  updateBanner();
  notify("這個家庭的本機資料已清空。");
  logSim("已清空目前家庭的本機資料。");
}

function clearAllFamilies() {
  storageKeys().forEach((key) => {
    if (key.startsWith("ecare_") || key.startsWith(LEGACY_PREFIX)) localStorage.removeItem(key);
  });
  accounts = [];
  session = null;
  messages = [];
  schedules = [];
  device = defaultDevice();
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

function connectWifi() {
  if (!session) return;
  const ssidField = document.getElementById("cfgWifiSsid");
  const passField = document.getElementById("cfgWifiPass");
  const ssid = ssidField.value.trim();
  if (!ssid) {
    notify("請先填寫 Wi-Fi 名稱。");
    return;
  }
  device.wifiConnected = true;
  device.wifiSsid = ssid;
  passField.value = "";
  saveDevice();
  playNfc();
  updateBanner();
  notify(`已寫入「${ssid}」。密碼沒有保存。`);
  logSim("已連上 Wi-Fi。");
}

function disconnectWifi() {
  if (!session) return;
  device.wifiConnected = false;
  saveDevice();
  updateBanner();
  notify("裝置已離線。讀取與定時檢查都不會更新紙面。");
}

function resetSentFilter() {
  sentFilter = "all";
  document.querySelectorAll("#sentFilters .filter-chip").forEach((chip) => {
    chip.classList.toggle("active", chip.dataset.folder === "all");
  });
}

function showTab(id) {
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
  if (id === "tab-schedule") renderSchedule();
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
  const gate = document.getElementById("authGate");
  const tabs = document.getElementById("appTabs");
  const nav = document.getElementById("appNav");
  const banner = document.getElementById("modeStatusBanner");
  const header = document.querySelector(".app-top-header");
  if (gate) gate.hidden = !locked;
  if (tabs) tabs.hidden = locked;
  if (nav) nav.hidden = locked;
  if (banner) banner.hidden = locked;
  if (header) header.hidden = locked;
  if (locked) notify("");
}

function showAuth() {
  setLocked(true);
  paintPaper(null);
  setLed(false);
  renderKnownFamilies();
  showAuthMode("register");
  const screen = document.getElementById("epaperScreen");
  if (screen) screen.setAttribute("aria-label", "電子紙目前是空白的");
}

function enterApp() {
  resetSentFilter();
  setLocked(false);
  const account = currentAccount();
  const title = document.getElementById("roomTitle");
  if (title) title.textContent = account ? account.name : "客廳裝置";
  renderSettingsFamily();
  syncWifiForm();
  paintPaper(messages.find((item) => item.id === device.lastDisplayedMessageId) || null);
  renderSent();
  renderSchedule();
  updateBanner();
  restoreLed();
  showCardMode("quick");
  showTab("tab-designer");
}

function beginSession(account, migrated) {
  session = { accountId: account.accountId, loggedInAt: new Date().toISOString() };
  saveSession();
  loadAccountData();
  resetComposer();
  loadLayoutDraft();
  enterApp();
  if (migrated) notify("已把這個瀏覽器裡原先的本機訊息移到這個家庭。");
  else notify(`已進入「${account.name}」。`);
}

function registerFamily(rawName) {
  const name = normalizeName(rawName);
  if (!name) {
    setAuthNotice("請填寫家庭名稱。");
    return;
  }
  if (findAccountByName(name)) {
    setAuthNotice("這個瀏覽器裡已經有這個家庭名稱。請換一個，或改為登入。");
    return;
  }
  const account = {
    accountId: newAccountId(),
    name,
    createdAt: new Date().toISOString()
  };
  accounts.push(account);
  saveAccounts();
  localStorage.setItem(accountMessagesKey(account.accountId), "[]");
  localStorage.setItem(accountSchedulesKey(account.accountId), "[]");
  localStorage.setItem(accountDeviceKey(account.accountId), JSON.stringify(sanitizeDevice(defaultDevice())));
  const migrated = migrateLegacyInto(account.accountId);
  const field = document.getElementById("registerName");
  if (field) field.value = "";
  beginSession(account, migrated);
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
  resetSentFilter();
  session = null;
  saveSession();
  messages = [];
  schedules = [];
  device = defaultDevice();
  pollRemaining = POLL_INTERVAL_SECONDS;
  renderPoll();
  resetComposer();
  syncWifiForm();
  showAuth();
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
  const n = Number(value);
  if (!Number.isFinite(n)) return 36;
  return LAYOUT_SIZES.reduce((best, size) => (Math.abs(size - n) < Math.abs(best - n) ? size : best), LAYOUT_SIZES[0]);
}

function minBox(type) {
  if (type === "line") return { w: 24, h: 10 };
  if (type === "text") return { w: 64, h: 36 };
  if (type === "icon") return { w: 36, h: 36 };
  return { w: 24, h: 24 };
}

function normalizeElement(raw) {
  if (!raw || typeof raw !== "object") return null;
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
    if (el.type === "icon") return true;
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
    title: withoutEmoji(document.getElementById("layoutTitle")?.value || ""),
    elements: layoutElements
  }));
}

function loadLayoutDraft() {
  layoutPast = [];
  layoutFuture = [];
  layoutSelectedId = null;
  layoutTextBefore = null;
  layoutElements = [];
  const title = document.getElementById("layoutTitle");
  const raw = session ? parseJson(localStorage.getItem(layoutDraftKey()), null) : null;
  if (raw && Array.isArray(raw.elements)) {
    layoutElements = normalizeElements(raw.elements);
    if (title) title.value = withoutEmoji(raw.title || "");
  } else if (title) title.value = "";
  renderLayout();
}

function clearLayoutMemory() {
  layoutElements = [];
  layoutPast = [];
  layoutFuture = [];
  layoutSelectedId = null;
  layoutTextBefore = null;
  const title = document.getElementById("layoutTitle");
  if (title) title.value = "";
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
  const w = partial.w || 170;
  const h = partial.h || 96;
  const pos = partial.x == null ? nextOrigin(w, h) : { x: partial.x, y: partial.y };
  return addElement({
    type: "text",
    text: "",
    fontId: "noto-sans",
    fontSize: 36,
    fontWeight: 700,
    color: PAPER.black,
    align: "left",
    fill: "none",
    stroke: PAPER.black,
    strokeWidth: 2,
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
    stroke: PAPER.black,
    strokeWidth: 4
  };
  if (type === "rect") {
    raw.fill = PAPER.yellow;
    raw.stroke = "none";
    raw.strokeWidth = 0;
  }
  if (type === "ellipse") {
    raw.fill = PAPER.red;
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
  if (index < 0) return;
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

function renderLayoutElement(el, interactive) {
  const node = document.createElement("div");
  node.className = "layout-el";
  node.dataset.id = el.id;
  node.dataset.type = el.type;
  if (interactive && el.id === layoutSelectedId) node.classList.add("is-selected");
  applyBox(node, el);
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

function buildLayoutSheet(layout, timeText) {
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
  const box = document.getElementById("layoutInspector");
  const el = selectedElement();
  if (!box) return;
  if (!el) {
    box.hidden = true;
    return;
  }
  box.hidden = false;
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
    document.querySelectorAll("#layoutSize .font-chip").forEach((button) => {
      button.classList.toggle("active", Number(button.dataset.size) === Number(el.fontSize));
    });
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
  const quick = document.getElementById("quickStudio");
  const layout = document.getElementById("layoutStudio");
  if (quick) quick.hidden = cardMode !== "quick";
  if (layout) layout.hidden = cardMode !== "layout";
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

function sendLayout() {
  const title = document.getElementById("layoutTitle")?.value || "";
  sendFields({
    kind: "layout",
    title,
    layout: { elements: layoutElements },
    origin: "quick"
  });
}

function loadLayoutMessage(id) {
  const source = messages.find((item) => item.id === id);
  if (!source || source.kind !== "layout" || !source.layout) {
    notify("這一則不是排版卡。");
    return;
  }
  const before = snapshotElements();
  layoutElements = normalizeElements(source.layout.elements);
  layoutSelectedId = null;
  const title = document.getElementById("layoutTitle");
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
  const host = document.getElementById("layoutSize");
  if (!host) return;
  host.replaceChildren();
  LAYOUT_SIZES.forEach((size) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "font-chip";
    button.dataset.size = String(size);
    button.textContent = String(size);
    host.appendChild(button);
  });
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

function bindEvents() {
  document.querySelectorAll(".nav-tab-item").forEach((button) => {
    button.addEventListener("click", () => showTab(button.dataset.tab));
  });
  document.getElementById("btnSendDesign")?.addEventListener("click", sendDraft);
  document.getElementById("btnSendBottom")?.addEventListener("click", sendDraft);
  document.getElementById("btnLoadPaper")?.addEventListener("click", loadPaperIntoDraft);
  document.getElementById("btnModeQuick")?.addEventListener("click", () => showCardMode("quick"));
  document.getElementById("btnModeLayout")?.addEventListener("click", () => showCardMode("layout"));
  document.getElementById("btnSendLayout")?.addEventListener("click", sendLayout);
  document.getElementById("btnSendLayoutBottom")?.addEventListener("click", sendLayout);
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
  document.getElementById("layoutTitle")?.addEventListener("input", saveLayoutDraft);
  document.getElementById("btnDeviceRead")?.addEventListener("click", pressRead);
  ["designTitle", "designBody", "designAuthor"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", drawPreview);
  });
  document.getElementById("fontFamily")?.addEventListener("change", (event) => {
    draft.fontId = event.target.value;
    syncFontControls();
    drawPreview();
  });
  document.querySelectorAll("#fontSizeSelector .font-chip").forEach((button) => {
    button.addEventListener("click", () => {
      draft.fontSize = Number(button.dataset.size);
      syncSizeControls();
      drawPreview();
    });
  });
  document.querySelectorAll("#inkPicker .ink-choice").forEach((button) => {
    button.addEventListener("click", () => {
      draft.color = button.dataset.color;
      syncInkControls();
      drawPreview();
    });
  });
  document.getElementById("sentFilters")?.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    sentFilter = button.dataset.folder;
    document.querySelectorAll("#sentFilters .filter-chip").forEach((chip) => {
      chip.classList.toggle("active", chip === button);
    });
    renderSent();
  });
  document.getElementById("btnShowRegister")?.addEventListener("click", () => showAuthMode("register"));
  document.getElementById("btnShowLogin")?.addEventListener("click", () => showAuthMode("login"));
  document.getElementById("registerForm")?.addEventListener("submit", (event) => {
    event.preventDefault();
    registerFamily(document.getElementById("registerName").value);
  });
  document.getElementById("loginForm")?.addEventListener("submit", (event) => {
    event.preventDefault();
    loginByName(document.getElementById("loginName").value);
  });
  document.getElementById("btnLogout")?.addEventListener("click", logout);
  document.getElementById("scheduleForm")?.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!session) {
      notify("請先註冊或登入一個家庭。");
      return;
    }
    const time = document.getElementById("scheduleTime").value;
    const body = withoutEmoji(document.getElementById("scheduleBody").value).trim();
    if (!time || !body) {
      notify("請填寫時間，以及要印在紙上的話。");
      return;
    }
    const fontId = document.getElementById("scheduleFont").value;
    schedules.push({
      id: newId(),
      time,
      title: withoutEmoji(document.getElementById("scheduleTitle").value).trim(),
      body,
      color: document.getElementById("scheduleColor").value,
      fontId,
      fontSize: Number(document.getElementById("scheduleSize").value),
      fontWeight: Number(document.getElementById("scheduleWeight").value),
      lastFiredDate: null
    });
    saveSchedules();
    document.getElementById("scheduleTitle").value = "";
    document.getElementById("scheduleBody").value = "";
    document.getElementById("scheduleTime").value = "";
    renderSchedule();
    renderSent();
    checkSchedules();
    notify("排程已存在這台裝置。到點會送出，紙面仍要按讀取。");
  });
  document.getElementById("scheduleFont")?.addEventListener("change", (event) => {
    fillWeightSelect(document.getElementById("scheduleWeight"), event.target.value);
  });
  document.getElementById("wifiForm")?.addEventListener("submit", (event) => event.preventDefault());
  document.getElementById("btnSimulateNfc")?.addEventListener("click", connectWifi);
  document.getElementById("btnDisconnect")?.addEventListener("click", disconnectWifi);
  document.getElementById("btnClearData")?.addEventListener("click", () => {
    if (!session) return;
    if (confirm("要清空這個家庭在這台瀏覽器裡的訊息、排程與連線嗎？其他家庭不會被刪除。")) clearCurrentFamilyData();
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
  document.getElementById("btnDevClear")?.addEventListener("click", clearCurrentFamilyData);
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
    messages = [];
    schedules = [];
    device = defaultDevice();
  }
  if (devMode) document.getElementById("devBench")?.removeAttribute("hidden");
  fillFontSelect(document.getElementById("fontFamily"), draft.fontId);
  fillFontSelect(document.getElementById("scheduleFont"), "noto-sans");
  fillWeightSelect(document.getElementById("scheduleWeight"), "noto-sans");
  buildIconPicker();
  initLayoutEditor();
  syncFontControls();
  syncInkControls();
  syncSizeControls();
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
    renderPoll();
    updateClock();
  }, 1000);
  setInterval(() => checkSchedules(), 15000);
  if (session) checkSchedules();
}

window.ecare = {
  POLL_INTERVAL_SECONDS,
  MELODY,
  taipeiParts,
  runBackgroundCheck,
  pressRead,
  checkSchedules,
  clearCurrentFamilyData,
  layoutSnapshot() {
    return {
      mode: cardMode,
      elements: layoutElements.map((item) => ({ ...item })),
      undoSteps: layoutPast.length,
      redoSteps: layoutFuture.length
    };
  },
  clearLocalData: clearCurrentFamilyData,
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
      device: sanitizeDevice(device),
      messages: messages.map((item) => ({ ...item })),
      schedules: schedules.map((item) => ({ ...item })),
      melodyCount,
      pollRemaining,
      paper: document.getElementById("epaperContent")?.innerText || ""
    };
  }
};

document.addEventListener("DOMContentLoaded", boot);
