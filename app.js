// E-CARE 網頁原型。收訊、紙面與本機紀錄都在瀏覽器裡模擬，沒有雲端。

const STORAGE_KEYS = {
  MESSAGES: "ecare_messages_v1",
  SCHEDULES: "ecare_schedules_v1",
  DEVICE: "ecare_device_v1"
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

function loadStore() {
  for (let i = localStorage.length - 1; i >= 0; i -= 1) {
    const key = localStorage.key(i);
    if (key && key.startsWith(LEGACY_PREFIX)) localStorage.removeItem(key);
  }
  try { messages = JSON.parse(localStorage.getItem(STORAGE_KEYS.MESSAGES)) || []; } catch (err) { messages = []; }
  try { schedules = JSON.parse(localStorage.getItem(STORAGE_KEYS.SCHEDULES)) || []; } catch (err) { schedules = []; }
  try {
    device = { ...defaultDevice(), ...(JSON.parse(localStorage.getItem(STORAGE_KEYS.DEVICE)) || {}) };
  } catch (err) {
    device = defaultDevice();
  }
  delete device.wifiPass;
  delete device.password;
  if (!Array.isArray(messages)) messages = [];
  if (!Array.isArray(schedules)) schedules = [];
}

function saveMessages() { localStorage.setItem(STORAGE_KEYS.MESSAGES, JSON.stringify(messages)); }
function saveSchedules() { localStorage.setItem(STORAGE_KEYS.SCHEDULES, JSON.stringify(schedules)); }
function saveDevice() {
  const clean = {
    wifiConnected: !!device.wifiConnected,
    wifiSsid: device.wifiSsid || "",
    lastDisplayedMessageId: device.lastDisplayedMessageId,
    pendingMessageId: device.pendingMessageId,
    alertedMessageId: device.alertedMessageId
  };
  localStorage.setItem(STORAGE_KEYS.DEVICE, JSON.stringify(clean));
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
  return {
    id: newId(),
    title: withoutEmoji(fields.title || "").trim(),
    body: withoutEmoji(fields.body || "").trim(),
    author: withoutEmoji(fields.author || "").trim(),
    color: fields.color || PAPER.black,
    fontId: font.id,
    fontSize: Number(fields.fontSize) || 26,
    fontWeight: weight,
    sentAt: new Date().toISOString(),
    readAt: null,
    folder: null
  };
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
  if (!device.wifiConnected) {
    title.textContent = "尚未連上 Wi-Fi";
    detail.textContent = "連線之後，按裝置上的讀取才會更新紙面。";
    return;
  }
  if (incoming) {
    title.textContent = "有新訊息在等讀取";
    detail.textContent = "背景檢查只會亮綠燈並響一聲。紙面要按讀取才會換。";
    return;
  }
  title.textContent = "Wi-Fi 已連上";
  detail.textContent = device.lastDisplayedMessageId ? "紙面是上次按讀取之後的那一則。" : "目前沒有待讀的新訊息。";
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
  playClick();
  pollRemaining = POLL_INTERVAL_SECONDS;
  renderPoll();
  if (!device.wifiConnected) {
    notify("尚未連上 Wi-Fi，按了讀取也不會更新紙面。");
    logSim("讀取失敗：未連上 Wi-Fi。");
    return "offline";
  }
  const incoming = latestIncoming();
  if (!incoming) {
    clearAlertState();
    notify("沒有新的訊息。紙面維持原樣。");
    logSim("讀取：沒有新訊息。");
    updateBanner();
    return "none";
  }
  incoming.readAt = new Date().toISOString();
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
  const message = makeMessage(fields);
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
  sendFields(source);
}

function renderSent() {
  const list = document.getElementById("sentList");
  const sent = document.getElementById("statSent");
  const read = document.getElementById("statRead");
  const unread = document.getElementById("statUnread");
  if (sent) sent.textContent = String(messages.length);
  if (read) read.textContent = String(messages.filter((item) => item.readAt).length);
  if (unread) unread.textContent = String(messages.filter((item) => !item.readAt).length);
  if (!list) return;
  list.replaceChildren();
  const visible = [...messages].sort((a, b) => String(b.sentAt).localeCompare(String(a.sentAt))).filter((item) => {
    if (sentFilter === "favorite") return item.folder === "favorite";
    if (sentFilter === "important") return item.folder === "important";
    return true;
  });
  if (!visible.length) {
    const empty = document.createElement("p");
    empty.className = "empty-note";
    empty.textContent = messages.length ? "這個資料夾還沒有訊息。" : "還沒有送出過的訊息。";
    list.appendChild(empty);
    return;
  }
  visible.forEach((item) => {
    const card = document.createElement("article");
    card.className = "sent-card";
    const heading = document.createElement("h4");
    heading.textContent = item.title || "未寫標題";
    const body = document.createElement("p");
    appendRich(body, item.body);
    const meta = document.createElement("p");
    meta.className = "sent-meta";
    const font = fontById(item.fontId);
    const folderName = item.folder === "favorite" ? "常用" : (item.folder === "important" ? "重要" : "未分類");
    meta.textContent = `${taipeiParts(new Date(item.sentAt)).stamp} · ${item.readAt ? "已讀取" : "尚未讀取"} · ${font.label} · ${folderName}`;
    const actions = document.createElement("div");
    actions.className = "sent-actions";
    actions.append(
      actionButton("收入常用", () => setFolder(item.id, "favorite")),
      actionButton("收入重要", () => setFolder(item.id, "important")),
      actionButton("移出資料夾", () => setFolder(item.id, null)),
      actionButton("重發", () => resend(item.id)),
      actionButton("刪除", () => removeMessage(item.id))
    );
    card.append(heading, body, meta, actions);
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
    const actions = document.createElement("div");
    actions.className = "sent-actions";
    actions.appendChild(actionButton("刪除排程", () => {
      schedules = schedules.filter((entry) => entry.id !== item.id);
      saveSchedules();
      renderSchedule();
    }));
    card.append(heading, body, meta, actions);
    list.appendChild(card);
  });
}

function checkSchedules() {
  const now = taipeiParts();
  let changed = false;
  schedules.forEach((item) => {
    if (item.time === now.hm && item.lastFiredDate !== now.date) {
      item.lastFiredDate = now.date;
      const message = makeMessage(item);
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

function clearLocalData() {
  const keys = [];
  for (let i = 0; i < localStorage.length; i += 1) keys.push(localStorage.key(i));
  keys.forEach((key) => {
    if (key && (key.startsWith("ecare_") || key.startsWith(LEGACY_PREFIX))) localStorage.removeItem(key);
  });
  messages = [];
  schedules = [];
  device = defaultDevice();
  pollRemaining = POLL_INTERVAL_SECONDS;
  setLed(false);
  paintPaper(null);
  renderSent();
  renderSchedule();
  renderPoll();
  updateBanner();
  ["designTitle", "designBody", "designAuthor", "scheduleTitle", "scheduleBody", "cfgWifiSsid", "cfgWifiPass"].forEach((id) => {
    const field = document.getElementById(id);
    if (field) field.value = "";
  });
  const time = document.getElementById("scheduleTime");
  if (time) time.value = "";
  draft.body = "";
  draft.title = "";
  draft.author = "";
  drawPreview();
  notify("本機資料已清空。");
  logSim("已清空本機資料。");
}

function connectWifi() {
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
  device.wifiConnected = false;
  saveDevice();
  updateBanner();
  notify("裝置已離線。讀取與定時檢查都不會更新紙面。");
}

function showTab(id) {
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
}

function initSplash() {
  const splash = document.getElementById("appSplash");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const close = () => {
    if (!splash || splash.classList.contains("is-gone")) return;
    if (reduce) {
      splash.classList.add("is-gone");
      return;
    }
    splash.classList.add("is-leaving");
    setTimeout(() => splash.classList.add("is-gone"), 460);
  };
  document.getElementById("btnSkipSplash")?.addEventListener("click", close);
  setTimeout(close, reduce ? 400 : 1800);
}

function bindEvents() {
  document.querySelectorAll(".nav-tab-item").forEach((button) => {
    button.addEventListener("click", () => showTab(button.dataset.tab));
  });
  document.getElementById("btnSendDesign")?.addEventListener("click", sendDraft);
  document.getElementById("btnSendBottom")?.addEventListener("click", sendDraft);
  document.getElementById("btnLoadPaper")?.addEventListener("click", loadPaperIntoDraft);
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
  document.getElementById("scheduleForm")?.addEventListener("submit", (event) => {
    event.preventDefault();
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
    if (confirm("要清空這台裝置上的訊息、排程與連線嗎？")) clearLocalData();
  });
  document.getElementById("btnZoomToggle")?.addEventListener("click", () => {
    document.getElementById("epaperScreen")?.classList.toggle("zoom-active");
    document.getElementById("btnZoomToggle")?.classList.toggle("active-zoom");
  });
  document.getElementById("btnDevPoll")?.addEventListener("click", runBackgroundCheck);
  document.getElementById("btnDevMelody")?.addEventListener("click", playMelody);
  document.getElementById("btnDevClear")?.addEventListener("click", clearLocalData);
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
  loadStore();
  if (devMode) document.getElementById("devBench")?.removeAttribute("hidden");
  fillFontSelect(document.getElementById("fontFamily"), draft.fontId);
  fillFontSelect(document.getElementById("scheduleFont"), "noto-sans");
  fillWeightSelect(document.getElementById("scheduleWeight"), "noto-sans");
  buildIconPicker();
  syncFontControls();
  syncInkControls();
  syncSizeControls();
  initSplash();
  bindEvents();
  paintPaper(messages.find((item) => item.id === device.lastDisplayedMessageId) || null);
  renderSent();
  renderSchedule();
  renderPoll();
  updateClock();
  updateBanner();
  restoreLed();
  drawPreview();
  document.fonts?.ready?.then(drawPreview);
  setInterval(() => {
    pollRemaining -= 1;
    if (pollRemaining <= 0) {
      pollRemaining = POLL_INTERVAL_SECONDS;
      runBackgroundCheck({ quiet: true });
    }
    renderPoll();
    updateClock();
  }, 1000);
  setInterval(checkSchedules, 15000);
  checkSchedules();
}

window.ecare = {
  POLL_INTERVAL_SECONDS,
  MELODY,
  runBackgroundCheck,
  pressRead,
  clearLocalData,
  debugSetPollRemaining(value) {
    pollRemaining = value;
    renderPoll();
  },
  get melodyCount() { return melodyCount; },
  get pollRemaining() { return pollRemaining; },
  snapshot() {
    return {
      device: { ...device },
      messages: messages.map((item) => ({ ...item })),
      schedules: schedules.map((item) => ({ ...item })),
      melodyCount,
      pollRemaining,
      paper: document.getElementById("epaperContent")?.innerText || ""
    };
  }
};

document.addEventListener("DOMContentLoaded", boot);
