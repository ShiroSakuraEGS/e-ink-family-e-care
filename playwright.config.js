const { defineConfig } = require("@playwright/test");

module.exports = defineConfig({
  testDir: "./tests",
  timeout: 30000,
  use: {
    baseURL: "http://127.0.0.1:8765",
    channel: "chrome",
    viewport: { width: 1440, height: 1100 },
    locale: "zh-TW"
  },
  webServer: {
    command: "python3 -m http.server 8765",
    url: "http://127.0.0.1:8765/index.html",
    reuseExistingServer: !process.env.CI,
    timeout: 15000
  }
});
