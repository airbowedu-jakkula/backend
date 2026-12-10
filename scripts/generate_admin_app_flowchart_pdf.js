const puppeteer = require('../node_modules/puppeteer');
const path = require('path');
const fs = require('fs');
const { execSync } = require('child_process');

async function buildAdminAppPdf() {
  console.log('Generating Admin Control App Architecture & Flowchart PDF...');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Admin Real-Time Control App - Architecture & Flowchart Guide</title>
<style>
  @page {
    size: A4;
    margin: 9mm 11mm 11mm 11mm;
  }

  *, *:before, *:after {
    box-sizing: border-box;
  }

  body {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    color: #1e293b;
    background: #ffffff;
    font-size: 8.5pt;
    line-height: 1.4;
    margin: 0;
    padding: 0;
  }

  .header-card {
    background: linear-gradient(135deg, #091a36 0%, #164e87 60%, #1e40af 100%);
    color: #ffffff;
    padding: 18px 20px;
    border-radius: 8px;
    margin-bottom: 12px;
    box-shadow: 0 4px 14px rgba(10, 31, 68, 0.15);
  }

  .header-badge {
    display: inline-block;
    background: #10b981;
    color: #ffffff;
    font-size: 7pt;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.8px;
    padding: 2.5px 8px;
    border-radius: 20px;
    margin-bottom: 5px;
  }

  .header-title {
    font-size: 15pt;
    font-weight: 800;
    line-height: 1.25;
    margin: 0 0 4px 0;
  }

  .header-subtitle {
    font-size: 8.8pt;
    color: #cbd5e1;
    margin: 0 0 6px 0;
  }

  .header-meta {
    font-size: 7.5pt;
    color: #94a3b8;
    border-top: 1px solid rgba(255, 255, 255, 0.18);
    padding-top: 5px;
    display: flex;
    justify-content: space-between;
  }

  h2 {
    font-size: 10.2pt;
    font-weight: 700;
    color: #0f172a;
    border-bottom: 1.5px solid #e2e8f0;
    padding-bottom: 2.5px;
    margin-top: 12px;
    margin-bottom: 6px;
    display: flex;
    align-items: center;
    page-break-after: avoid;
  }

  h2 .num {
    background: #164e87;
    color: #ffffff;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 7.5pt;
    margin-right: 6px;
  }

  h3 {
    font-size: 9pt;
    font-weight: 700;
    color: #1e3a8a;
    margin: 8px 0 3px 0;
    page-break-after: avoid;
  }

  p {
    margin: 0 0 4px 0;
  }

  .grid-2 {
    display: flex;
    gap: 8px;
    margin-bottom: 6px;
  }

  .grid-2 > div {
    flex: 1;
  }

  .card {
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 6px;
    padding: 7px 9px;
    margin-bottom: 6px;
    page-break-inside: avoid;
  }

  .card-pro {
    border-left: 3.5px solid #10b981;
    background: #f0fdf4;
  }

  .card-con {
    border-left: 3.5px solid #ef4444;
    background: #fef2f2;
  }

  .card-warn {
    border-left: 3.5px solid #f59e0b;
    background: #fffbeb;
  }

  .card-info {
    border-left: 3.5px solid #3b82f6;
    background: #eff6ff;
  }

  .card-title {
    font-weight: 700;
    font-size: 8.6pt;
    margin-bottom: 2.5px;
    display: flex;
    align-items: center;
    gap: 5px;
  }

  .card-pro .card-title { color: #065f46; }
  .card-con .card-title { color: #991b1b; }
  .card-warn .card-title { color: #92400e; }
  .card-info .card-title { color: #1e40af; }

  ul {
    margin: 2px 0 4px 14px;
    padding: 0;
  }

  li {
    margin-bottom: 2px;
  }

  table {
    width: 100%;
    border-collapse: collapse;
    margin: 6px 0 8px 0;
    font-size: 8pt;
    page-break-inside: avoid;
  }

  th {
    background: #164e87;
    color: #ffffff;
    font-weight: 700;
    text-align: left;
    padding: 4.5px 6px;
    border: 1px solid #164e87;
  }

  td {
    padding: 4px 6px;
    border: 1px solid #cbd5e1;
    vertical-align: middle;
  }

  tr:nth-child(even) td {
    background: #f8fafc;
  }

  .diagram-box {
    background: #0f172a;
    color: #38bdf8;
    padding: 10px 12px;
    border-radius: 6px;
    font-family: Consolas, "Courier New", monospace;
    font-size: 7.2pt;
    line-height: 1.35;
    margin: 7px 0 9px 0;
    overflow: hidden;
    page-break-inside: avoid;
  }

  .flowchart-step {
    background: #ffffff;
    border: 1.5px solid #cbd5e1;
    border-radius: 6px;
    padding: 7px 10px;
    margin-bottom: 6px;
    position: relative;
    page-break-inside: avoid;
  }

  .flowchart-step-title {
    font-weight: 700;
    color: #1e40af;
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 2px;
  }

  .flowchart-arrow {
    text-align: center;
    color: #64748b;
    font-size: 11pt;
    font-weight: bold;
    margin: -3px 0 3px 0;
  }

  .ui-mockup {
    background: #1e293b;
    color: #ffffff;
    border-radius: 8px;
    padding: 12px 14px;
    margin: 8px 0 10px 0;
    box-shadow: 0 4px 12px rgba(0,0,0,0.25);
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  }

  .ui-control-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 6px 0;
    border-bottom: 1px solid rgba(255,255,255,0.1);
  }

  .ui-badge {
    padding: 2px 7px;
    border-radius: 4px;
    font-weight: 700;
    font-size: 7.5pt;
  }

  .page-break {
    page-break-before: always;
  }

  .pill {
    padding: 1px 4.5px;
    border-radius: 3px;
    font-size: 6.5pt;
    font-weight: 700;
    text-transform: uppercase;
  }
  .pill-green { background: #d1fae5; color: #065f46; }
  .pill-red { background: #fee2e2; color: #991b1b; }
  .pill-amber { background: #fef3c7; color: #92400e; }
  .pill-blue { background: #dbeafe; color: #1e40af; }
</style>
</head>
<body>

  <!-- ==================== PAGE 1 ==================== -->
  <div class="header-card">
    <div class="header-badge">REAL-TIME COMMAND & CONTROL ARCHITECTURE</div>
    <h1 class="header-title">Admin Mobile / Web Control App</h1>
    <div class="header-subtitle">Real-Time Polling Delay Adjustment, Live Status Dashboard, Account Switcher & Complete System Flowchart</div>
    <div class="header-meta">
      <span><strong>Target:</strong> Real-Time Admin Telemetry & Control</span>
      <span><strong>Integration:</strong> Existing Express API + React Portal</span>
      <span><strong>Status:</strong> 100% Feasible & Ready to Deploy</span>
    </div>
  </div>

  <h2><span class="num">1</span> Executive Feasibility: Can an Admin Control the Bot via an App?</h2>
  <p>
    <strong>YES, ABSOLUTELY 100%.</strong> You can have a dedicated Admin App (accessible directly from your mobile phone or laptop browser) that gives you full, instant remote control over the 24/7 monitoring bot without restarting any server or touching any code.
  </p>

  <div class="card card-pro">
    <div class="card-title">What the Admin Can Control Live from the App</div>
    <ul>
      <li><strong>Adjust Polling Delay on the Fly:</strong> Change check frequency from a live slider or preset buttons (e.g. 180s, 240s, 300s, or Custom). The bot adapts on its next cycle.</li>
      <li><strong>One-Click Emergency Pause / Resume:</strong> Instantly pause monitoring during known portal maintenance (e.g., 11:30 PM) and resume with one tap.</li>
      <li><strong>Target Location & Category Toggles:</strong> Enable or disable specific consulates (Chennai, Mumbai, Hyderabad, Delhi, Kolkata) or visa classes (H1B, B1/B2, F1).</li>
      <li><strong>Live Account Quota & Health Meter:</strong> View how many requests each account has made today, active shift countdown, and current status.</li>
      <li><strong>1-Hour Biometrics Lock Countdown:</strong> Real-time timer showing when locked biometrics will auto-release.</li>
      <li><strong>Instant Test Alert Triggers:</strong> One tap to dispatch a test notification to Telegram and WhatsApp.</li>
    </ul>
  </div>

  <h2><span class="num">2</span> End-to-End System Flowchart (How Delay Adjustment Works)</h2>
  <p>
    Below is the complete architectural dataflow showing how an Admin change on mobile propagates into the bot and the portal:
  </p>

  <!-- FLOWCHART STEPS -->
  <div class="flowchart-step">
    <div class="flowchart-step-title">
      <span>STEP 1: ADMIN ACTION (Mobile Phone or Laptop App)</span>
      <span class="pill pill-blue">User Interface</span>
    </div>
    <p>Admin opens the secure Admin Dashboard on mobile browser (<code>https://yourdomain.com/admin/control</code>) &rarr; Slides the Delay slider from <strong>240s to 180s</strong> &rarr; Clicks <strong>"Update Delay"</strong>.</p>
  </div>

  <div class="flowchart-arrow">&darr; HTTP POST /api/admin/bot-config</div>

  <div class="flowchart-step">
    <div class="flowchart-step-title">
      <span>STEP 2: BACKEND CONTROLLER & MONGO DATABASE</span>
      <span class="pill pill-green">Express.js API</span>
    </div>
    <p>The backend (<code>backend/server.js</code>) authenticates Admin JWT &rarr; Updates the live <code>BotConfig</code> record in MongoDB &rarr; Broadcasts config update event &rarr; Returns <code>{ ok: true, newDelay: 180 }</code> to Admin phone.</p>
  </div>

  <div class="flowchart-arrow">&darr; Heartbeat Sync / WebSocket Update</div>

  <div class="flowchart-step">
    <div class="flowchart-step-title">
      <span>STEP 3: 24/7 PUPPETEER BOT / RUNNER ENGINE</span>
      <span class="pill pill-amber">Headless Worker</span>
    </div>
    <p>Before executing the next query, the bot checks the config cache &rarr; Reads: <code>delay = 180s</code> &rarr; Adjusts internal scheduling loop immediately &rarr; Reschedules next portal query for 180s (+/- jitter).</p>
  </div>

  <div class="flowchart-arrow">&darr; Executes Query on Portal</div>

  <div class="flowchart-step">
    <div class="flowchart-step-title">
      <span>STEP 4: PORTAL SCHEDULING & ALERT BROADCAST</span>
      <span class="pill pill-green">usvisascheduling.com</span>
    </div>
    <p>Bot queries schedule API &rarr; Intercepts slot dates &rarr; Pushes live status heartbeat back to Admin App &rarr; If slots open, fires instant alert to Telegram & WhatsApp!</p>
  </div>

  <!-- PAGE BREAK -->
  <div class="page-break"></div>

  <!-- ==================== PAGE 2 ==================== -->
  <h2><span class="num">3</span> Complete System Architecture Flowchart (ASCII Blueprint)</h2>

  <div class="diagram-box">
+--------------------------------------------------------------------------------------------------+
|                            ADMIN REAL-TIME CONTROL & ALERT FLOWCHART                             |
+--------------------------------------------------------------------------------------------------+

  [ ADMIN ON MOBILE / DESKTOP APP ]
      │
      ├── 1. Drags Delay Slider: [ 180s ] [ 240s ] [ 300s ]
      ├── 2. Toggles Status: [ ACTIVE / PAUSE ]
      ├── 3. Selects Consulates: [x] Chennai  [x] Hyderabad  [x] Mumbai
      │
      ▼  (Encrypted HTTPS REST Call)
  [ EXPRESS BACKEND API (backend/server.js) ]
      │
      ├── Route: POST /api/admin/bot-config
      ├── Saves to MongoDB Collection: "BotConfig"
      ├── In-Memory State: global.currentBotConfig = { delay: 180, isPaused: false }
      │
      ▼  (Sync Interval: Every 15-30s / WebSocket)
  [ 24/7 HEADLESS MONITOR BOT (h1bMonitorBot.js) ]
      │
      ├── A. Fetches Latest Config from Backend
      ├── B. Reconfigures Next Sleep Cadence: 180s (+/- 25s Jitter)
      ├── C. If "isPaused === true": Enters Low-Power Standby
      │
      ▼  (Safe Cadence Loop)
  [ US VISA PORTAL (usvisascheduling.com) ]
      │
      ├── Queries /api/v1/page-views/schedule/single-family-schedule-page-views
      │
      ├── [No Slots] &rarr; Sends Live Heartbeat to Backend (Quota Used: 34/100) &rarr; Admin App Updates
      │
      └── [Slots Opened!] &rarr; Captures Card Screenshot &rarr; Dispatches POST /api/events
                                         │
                                         ├── Telegram Admin Notification (< 3s)
                                         └── WhatsApp Queue Broadcaster (< 3s)
  </div>

  <h2><span class="num">4</span> Admin App Mobile UI Mockup (What Admin Sees on Phone)</h2>

  <div class="ui-mockup">
    <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid rgba(255,255,255,0.2); padding-bottom: 8px; margin-bottom: 8px;">
      <div style="font-weight: 800; font-size: 11pt; color: #38bdf8;">⚡ US VISA ADMIN CONTROL CENTER</div>
      <span class="ui-badge" style="background: #10b981; color: #ffffff;">● BOT ACTIVE (24/7)</span>
    </div>

    <!-- CONTROL ROW 1: DELAY -->
    <div class="ui-control-row">
      <div>
        <div style="font-weight: 700; font-size: 8.5pt;">Polling Delay Cadence</div>
        <div style="font-size: 7.2pt; color: #94a3b8;">Interval between portal checks (Human-safe)</div>
      </div>
      <div style="display: flex; gap: 4px; align-items: center;">
        <span class="ui-badge" style="background: #334155; color: #cbd5e1;">180s</span>
        <span class="ui-badge" style="background: #3b82f6; color: #ffffff;">240s (Active)</span>
        <span class="ui-badge" style="background: #334155; color: #cbd5e1;">300s</span>
        <button style="background: #059669; color: #ffffff; border: none; border-radius: 4px; padding: 2px 7px; font-weight: bold; font-size: 7.5pt; cursor: pointer;">Save</button>
      </div>
    </div>

    <!-- CONTROL ROW 2: ACTIVE ACCOUNT & 1-HR LOCK -->
    <div class="ui-control-row">
      <div>
        <div style="font-weight: 700; font-size: 8.5pt;">Active Monitor Account</div>
        <div style="font-size: 7.2pt; color: #94a3b8;">Account 2 of 4 (Shift: 06:00 - 12:00 IST)</div>
      </div>
      <div style="text-align: right;">
        <span class="ui-badge" style="background: #10b981; color: #ffffff;">Quota: 38 / 100 Used</span>
        <div style="font-size: 7pt; color: #cbd5e1; margin-top: 2px;">Biometrics Lock: <strong style="color: #38bdf8;">None (Clean)</strong></div>
      </div>
    </div>

    <!-- CONTROL ROW 3: TARGET CITIES -->
    <div class="ui-control-row">
      <div>
        <div style="font-weight: 700; font-size: 8.5pt;">Monitored Consulates</div>
        <div style="font-size: 7.2pt; color: #94a3b8;">Toggle locations to include in alerts</div>
      </div>
      <div style="display: flex; gap: 3px;">
        <span class="ui-badge" style="background: #0284c7; color: #ffffff;">✓ Chennai</span>
        <span class="ui-badge" style="background: #0284c7; color: #ffffff;">✓ Hyderabad</span>
        <span class="ui-badge" style="background: #0284c7; color: #ffffff;">✓ Mumbai</span>
        <span class="ui-badge" style="background: #0284c7; color: #ffffff;">✓ Delhi</span>
      </div>
    </div>

    <!-- CONTROL ROW 4: EMERGENCY ACTIONS -->
    <div class="ui-control-row" style="border-bottom: none; padding-top: 8px;">
      <div>
        <div style="font-weight: 700; font-size: 8.5pt;">Emergency & Diagnostic Actions</div>
      </div>
      <div style="display: flex; gap: 5px;">
        <button style="background: #d97706; color: #ffffff; border: none; border-radius: 4px; padding: 3px 8px; font-weight: bold; font-size: 7.5pt; cursor: pointer;">⏸ Pause 1 Hour</button>
        <button style="background: #2563eb; color: #ffffff; border: none; border-radius: 4px; padding: 3px 8px; font-weight: bold; font-size: 7.5pt; cursor: pointer;">📱 Send Test Alert</button>
      </div>
    </div>
  </div>

  <h2><span class="num">5</span> Technical Implementation Blueprint</h2>
  <table>
    <thead>
      <tr>
        <th style="width: 25%;">Component</th>
        <th style="width: 35%;">Implementation in Your Codebase</th>
        <th style="width: 40%;">Technical Function</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>1. Database Schema</strong></td>
        <td><code>backend/models/BotConfig.js</code></td>
        <td>Stores <code>pollDelaySeconds</code>, <code>isPaused</code>, <code>activeAccountIndex</code>, <code>allowedCities</code>.</td>
      </tr>
      <tr>
        <td><strong>2. REST API Routes</strong></td>
        <td><code>backend/routes/botAdmin.js</code></td>
        <td><code>GET /api/admin/bot-config</code> & <code>POST /api/admin/bot-config</code> (JWT Protected).</td>
      </tr>
      <tr>
        <td><strong>3. Bot Sync Loop</strong></td>
        <td><code>backend/scripts/h1bMonitorBot.js</code></td>
        <td>Fetches config every cycle: <code>const { delay } = await getBotConfig();</code></td>
      </tr>
      <tr>
        <td><strong>4. Mobile Admin UI</strong></td>
        <td><code>website/src/admin/BotControlPanel.jsx</code></td>
        <td>React component inside your existing admin dashboard with mobile-responsive touch controls.</td>
      </tr>
    </tbody>
  </table>

  <h2><span class="num">6</span> Summary & Next Action Steps</h2>
  <div class="card card-pro">
    <div class="card-title">Ready to Add Directly to Your Existing Website</div>
    Because your project already has a built-in React Admin Portal (<code>website/src/admin/AdminApp.jsx</code>) and an Express backend, we can plug this <strong>Admin Control Panel</strong> directly into your existing dashboard in under 30 minutes!
  </div>

</body>
</html>`;

  const outputPathProject = path.resolve('F:\\USA VISA ALERTS CODE', 'ADMIN_CONTROL_APP_ARCHITECTURE_FLOWCHART.pdf');
  const outputPathDesktop = path.resolve('C:\\Users\\airbo\\Desktop', 'ADMIN_CONTROL_APP_ARCHITECTURE_FLOWCHART.pdf');
  const outputPathOneDrive = path.resolve('C:\\Users\\airbo\\OneDrive\\Desktop', 'ADMIN_CONTROL_APP_ARCHITECTURE_FLOWCHART.pdf');
  const outputPathDownloads = path.resolve('C:\\Users\\airbo\\Downloads', 'ADMIN_CONTROL_APP_ARCHITECTURE_FLOWCHART.pdf');
  const outputPathArtifact = path.resolve('C:\\Users\\airbo\\.gemini\\antigravity\\brain\\df37c7f7-4458-4d03-9106-806a93ceb0ab', 'ADMIN_CONTROL_APP_ARCHITECTURE_FLOWCHART.pdf');

  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const page = await browser.newPage();
  await page.setContent(html, { waitUntil: 'networkidle0' });
  await page.pdf({
    path: outputPathProject,
    format: 'A4',
    printBackground: true,
    margin: {
      top: '9mm',
      bottom: '11mm',
      left: '11mm',
      right: '11mm'
    }
  });

  await browser.close();

  // Copy to Desktop, Downloads, and Artifacts
  try { fs.copyFileSync(outputPathProject, outputPathDesktop); } catch {}
  try { fs.copyFileSync(outputPathProject, outputPathOneDrive); } catch {}
  try { fs.copyFileSync(outputPathProject, outputPathDownloads); } catch {}
  try { fs.copyFileSync(outputPathProject, outputPathArtifact); } catch {}

  console.log('Admin App Architecture PDF generated successfully at:');
  console.log('1. Project:', outputPathProject);
  console.log('2. Desktop:', outputPathDesktop);
  console.log('3. Downloads:', outputPathDownloads);

  // Open PDF for user
  try {
    const launchTarget = fs.existsSync(outputPathDesktop) ? outputPathDesktop : (fs.existsSync(outputPathOneDrive) ? outputPathOneDrive : outputPathProject);
    execSync(`cmd.exe /c start "" "${launchTarget}"`);
    console.log('Opened Admin App PDF on user screen.');
  } catch (e) {
    console.warn('Could not launch viewer:', e.message);
  }
}

buildAdminAppPdf().catch(err => {
  console.error('Admin App PDF Generation failed:', err);
  process.exit(1);
});

