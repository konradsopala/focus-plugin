// Captures real screenshots of the popup and blocked page for the README.
// Run with: node capture-screenshots.js
const puppeteer = require("puppeteer");
const path = require("path");

(async () => {
  const browser = await puppeteer.launch({ headless: "new" });
  const page = await browser.newPage();
  await page.setViewport({ width: 380, height: 600, deviceScaleFactor: 2 });

  // Popup
  await page.goto(
    "file://" + path.join(__dirname, "docs", "_popup_demo.html"),
    { waitUntil: "networkidle0" }
  );
  const frame = await page.$(".frame");
  await frame.screenshot({ path: path.join(__dirname, "docs", "popup.png") });
  console.log("Saved docs/popup.png");

  // Blocked page
  await page.setViewport({ width: 1000, height: 640, deviceScaleFactor: 2 });
  await page.goto(
    "file://" + path.join(__dirname, "blocked.html") + "?site=reddit.com",
    { waitUntil: "networkidle0" }
  );
  await page.screenshot({ path: path.join(__dirname, "docs", "blocked.png") });
  console.log("Saved docs/blocked.png");

  // Install / chrome://extensions mockup
  await page.setViewport({ width: 980, height: 360, deviceScaleFactor: 2 });
  await page.goto(
    "file://" + path.join(__dirname, "docs", "_install_demo.html"),
    { waitUntil: "networkidle0" }
  );
  const win = await page.$(".window");
  await win.screenshot({ path: path.join(__dirname, "docs", "install.png") });
  console.log("Saved docs/install.png");

  await browser.close();
})();
