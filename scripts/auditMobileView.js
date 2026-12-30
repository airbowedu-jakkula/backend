const http = require("http");
const fs = require("fs");
const path = require("path");
const puppeteer = require("puppeteer");
const os = require("os");

const distDir = path.resolve(__dirname, "../../website/dist");
const mimeTypes = {
  ".html": "text/html",
  ".js": "application/javascript",
  ".css": "text/css",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".json": "application/json",
  ".woff2": "font/woff2",
};

// Static server for website/dist
const server = http.createServer((req, res) => {
  let reqPath = req.url.split("?")[0];
  if (reqPath === "/") reqPath = "/index.html";
  let filePath = path.join(distDir, reqPath);

  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(distDir, "index.html");
  }

  const ext = path.extname(filePath);
  const contentType = mimeTypes[ext] || "application/octet-stream";

  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(500);
      res.end("Server Error");
    } else {
      res.writeHead(200, { "Content-Type": contentType });
      res.end(content);
    }
  });
});

const PORT = 4321;
server.listen(PORT, async () => {
  console.log(`Preview server listening on http://localhost:${PORT}`);

  const artifactDir = "C:\\Users\\airbo\\.gemini\\antigravity\\brain\\df37c7f7-4458-4d03-9106-806a93ceb0ab";
  
  let browser;
  try {
    browser = await puppeteer.launch({
      headless: "new",
      pipe: true,
      args: ["--no-sandbox", "--disable-setuid-sandbox"],
    });

    const page = await browser.newPage();
    
    // Set iPhone 14 viewport (390 x 844, 3x DPR)
    await page.setViewport({
      width: 390,
      height: 844,
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    });

    await page.goto(`http://localhost:${PORT}`, { waitUntil: "networkidle0" });

    // 1. Check for horizontal overflow (the #1 mobile killer)
    const overflowReport = await page.evaluate(() => {
      const docWidth = document.documentElement.clientWidth;
      const issues = [];
      const allEls = document.querySelectorAll("*");

      for (const el of allEls) {
        const r = el.getBoundingClientRect();
        if (r.right > docWidth + 2) {
          issues.push({
            tag: el.tagName.toLowerCase(),
            class: (el.className && typeof el.className === "string") ? el.className.slice(0, 50) : "",
            id: el.id || "",
            width: Math.round(r.width),
            right: Math.round(r.right),
            overflowPixels: Math.round(r.right - docWidth),
          });
        }
      }

      const bodyScrollWidth = document.body.scrollWidth;
      const docScrollWidth = document.documentElement.scrollWidth;

      return {
        viewportWidth: docWidth,
        bodyScrollWidth,
        docScrollWidth,
        hasHorizontalScroll: docScrollWidth > docWidth || bodyScrollWidth > docWidth,
        topOverflowElements: issues.slice(0, 10),
        totalOverflowElements: issues.length,
      };
    });

    console.log("=== MOBILE RESPONSIVE AUDIT RESULTS ===");
    console.log(JSON.stringify(overflowReport, null, 2));

    // 2. Take mobile screenshots:
    // A) Hero & Header
    const shotHero = path.join(artifactDir, "mobile_01_hero.png");
    await page.screenshot({ path: shotHero, clip: { x: 0, y: 0, width: 390, height: 844 } });
    console.log(`Saved screenshot 1: ${shotHero}`);

    // B) Test Mobile Menu Drawer
    const menuBtn = await page.$(".mobile-nav-toggle, button[aria-label*='menu' i], [class*='hamburger']");
    let menuOpened = false;
    if (menuBtn) {
      await menuBtn.click();
      await new Promise(r => setTimeout(r, 600)); // wait for drawer animation
      const shotMenu = path.join(artifactDir, "mobile_02_menu_drawer.png");
      await page.screenshot({ path: shotMenu, clip: { x: 0, y: 0, width: 390, height: 844 } });
      console.log(`Saved screenshot 2 (Menu Drawer): ${shotMenu}`);
      menuOpened = true;
      // Close menu
      await menuBtn.click();
      await new Promise(r => setTimeout(r, 400));
    }

    // C) Slot Updates Section
    await page.evaluate(() => {
      const updatesEl = document.querySelector("#updates, .updates-board, [class*='updates']");
      if (updatesEl) updatesEl.scrollIntoView({ behavior: "instant" });
      else window.scrollTo(0, 800);
    });
    await new Promise(r => setTimeout(r, 500));
    const shotUpdates = path.join(artifactDir, "mobile_03_updates_feed.png");
    await page.screenshot({ path: shotUpdates, clip: { x: 0, y: 0, width: 390, height: 844 } });
    console.log(`Saved screenshot 3 (Updates Feed): ${shotUpdates}`);

    // D) Community Channels & Call Booking
    await page.evaluate(() => {
      const commEl = document.querySelector(".community-channels-section, [class*='community']");
      if (commEl) commEl.scrollIntoView({ behavior: "instant" });
      else window.scrollTo(0, 1600);
    });
    await new Promise(r => setTimeout(r, 500));
    const shotCommunity = path.join(artifactDir, "mobile_04_community_cards.png");
    await page.screenshot({ path: shotCommunity, clip: { x: 0, y: 0, width: 390, height: 844 } });
    console.log(`Saved screenshot 4 (Community Cards): ${shotCommunity}`);

    // E) Full page screenshot
    const shotFull = path.join(artifactDir, "mobile_05_full_page.png");
    await page.screenshot({ path: shotFull, fullPage: true });
    console.log(`Saved screenshot 5 (Full Page): ${shotFull}`);

    // Save report to JSON
    fs.writeFileSync(
      path.join(artifactDir, "mobile_audit_report.json"),
      JSON.stringify(overflowReport, null, 2)
    );

  } catch (err) {
    console.error("Puppeteer audit error:", err);
  } finally {
    if (browser) await browser.close();
    server.close();
    process.exit(0);
  }
});
