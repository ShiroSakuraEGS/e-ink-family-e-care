const { defineConfig } = require("@playwright/test");

// 依作業系統選擇 Python 啟動指令，支援 Windows 與 Unix 環境
const pyCmd = process.platform === "win32" ? "python" : "python3";

module.exports = defineConfig({
  testDir: "./tests",
  workers: 2,
  timeout: 30000,
  use: {
    baseURL: "http://127.0.0.1:8765",
    channel: "chrome",
    viewport: { width: 1440, height: 1100 },
    locale: "zh-TW"
  },
  webServer: {
    command: `${pyCmd} -m http.server 8765`,
    url: "http://127.0.0.1:8765/index.html",
    reuseExistingServer: !process.env.CI,
    timeout: 15000
  }
});
