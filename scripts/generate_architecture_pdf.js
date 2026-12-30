const puppeteer = require('../node_modules/puppeteer');
const path = require('path');
const fs = require('fs');
const { execSync } = require('child_process');

async function buildPdf() {
  console.log('Generating Enhanced Premium Architecture & Anti-Leak PDF Guide...');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<style>
  @page {
    size: A4;
    margin: 12mm 14mm 14mm 14mm;
  }

  *, *:before, *:after {
    box-sizing: border-box;
  }

  body {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    color: #1e293b;
    background: #ffffff;
    font-size: 10pt;
    line-height: 1.5;
    margin: 0;
    padding: 0;
  }

  .header-card {
    background: linear-gradient(135deg, #091a36 0%, #173877 60%, #1e40af 100%);
    color: #ffffff;
    padding: 20px 24px;
    border-radius: 10px;
    margin-bottom: 20px;
    box-shadow: 0 4px 12px rgba(10, 31, 68, 0.12);
  }

  .header-badge {
    display: inline-block;
    background: #3b82f6;
    color: #ffffff;
    font-size: 8pt;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.8px;
    padding: 3px 9px;
    border-radius: 20px;
    margin-bottom: 8px;
  }

  .header-title {
    font-size: 17pt;
    font-weight: 800;
    line-height: 1.25;
    margin: 0 0 6px 0;
  }

  .header-subtitle {
    font-size: 9.5pt;
    color: #cbd5e1;
    margin: 0 0 10px 0;
  }

  .header-meta {
    font-size: 8.5pt;
    color: #94a3b8;
    border-top: 1px solid rgba(255, 255, 255, 0.15);
    padding-top: 8px;
    display: flex;
    justify-content: space-between;
  }

  h2 {
    font-size: 12.5pt;
    font-weight: 700;
    color: #0f172a;
    border-bottom: 1.5px solid #e2e8f0;
    padding-bottom: 4px;
    margin-top: 20px;
    margin-bottom: 10px;
    display: flex;
    align-items: center;
  }

  h2 .num {
    background: #1e3a8a;
    color: #ffffff;
    width: 22px;
    height: 22px;
    border-radius: 50%;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 9pt;
    margin-right: 8px;
  }

  h3 {
    font-size: 10.5pt;
    font-weight: 700;
    color: #1e3a8a;
    margin-top: 14px;
    margin-bottom: 6px;
  }

  p {
    margin: 0 0 8px 0;
  }

  ul, ol {
    margin: 0 0 10px 0;
    padding-left: 18px;
  }

  li {
    margin-bottom: 4px;
  }

  .callout {
    background: #f8fafc;
    border-left: 3.5px solid #2563eb;
    padding: 10px 14px;
    border-radius: 0 6px 6px 0;
    margin: 10px 0;
    font-size: 9.5pt;
  }

  .callout-success {
    background: #f0fdf4;
    border-left-color: #16a34a;
  }

  .callout-warning {
    background: #fffbeb;
    border-left-color: #d97706;
  }

  .callout-title {
    font-weight: 700;
    margin-bottom: 3px;
    color: #0f172a;
  }

  table {
    width: 100%;
    border-collapse: collapse;
    margin: 12px 0;
    font-size: 9pt;
  }

  th {
    background: #f1f5f9;
    color: #0f172a;
    font-weight: 700;
    text-align: left;
    padding: 7px 10px;
    border: 1px solid #cbd5e1;
  }

  td {
    padding: 7px 10px;
    border: 1px solid #cbd5e1;
    vertical-align: top;
  }

  tr:nth-child(even) td {
    background: #f8fafc;
  }

  .diagram-container {
    background: #f8fafc;
    border: 1.5px solid #e2e8f0;
    border-radius: 8px;
    padding: 12px;
    margin: 12px 0;
    text-align: center;
  }

  .diagram-title {
    font-size: 8.5pt;
    font-weight: 700;
    color: #475569;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    margin-bottom: 8px;
  }

  .code-block {
    background: #0f172a;
    color: #e2e8f0;
    padding: 10px 12px;
    border-radius: 6px;
    font-family: Consolas, "Courier New", monospace;
    font-size: 8.5pt;
    line-height: 1.4;
    overflow-x: auto;
    margin: 8px 0;
  }

  .badge-tag {
    display: inline-block;
    padding: 2px 6px;
    border-radius: 4px;
    font-size: 8pt;
    font-weight: 600;
  }

  .badge-green { background: #dcfce7; color: #15803d; }
  .badge-blue { background: #dbeafe; color: #1e40af; }
  .badge-orange { background: #ffedd5; color: #c2410c; }
  .badge-red { background: #fee2e2; color: #b91c1c; }

  .page-break {
    page-break-before: always;
  }

  .grid-2 {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
    margin: 10px 0;
  }

  .card-box {
    border: 1px solid #e2e8f0;
    background: #ffffff;
    border-radius: 6px;
    padding: 10px 12px;
    box-shadow: 0 1px 2px rgba(0,0,0,0.04);
  }

  .card-box h4 {
    margin: 0 0 4px 0;
    font-size: 9.5pt;
    color: #0f172a;
  }
</style>
</head>
<body>

  <!-- ==================== PAGE 1 ==================== -->
  <div class="header-card">
    <div class="header-badge">Production Architecture & Anti-Leak Blueprint</div>
    <h1 class="header-title">USA Visa Slots Updates: Premium Live Feed, 24-Hour Proof-of-Usage & Anti-Leak System</h1>
    <div class="header-subtitle">Dynamic 24h Link Revocation, Admin Approval Gates, In-Memory Email Verification & 0-Second VIP Feed</div>
    <div class="header-meta">
      <span>Architectural Version: 3.4.0 Complete System</span>
      <span>Platforms: WhatsApp Automation (whatsapp-web.js) & Telegram Bot API</span>
    </div>
  </div>

  <h2><span class="num">1</span> Executive Summary & Core Philosophy</h2>
  <p>
    This guide specifies the complete architecture for a <strong>Self-Sustaining, Cheat-Proof Visa Monitoring Network</strong>. It solves two massive challenges: delivering <strong>instant 0-second slot alerts</strong> exclusively to paying members, while strictly enforcing that every member contributes genuine daily portal checks without leaking access to non-paying users.
  </p>

  <div class="grid-2">
    <div class="card-box" style="border-top: 3px solid #2563eb;">
      <h4>⚡ Instant 0-Second VIP Feed</h4>
      <p style="font-size: 8.5pt; color: #475569; margin: 0;">
        Slots are broadcast to paid users the exact millisecond they are captured. Public channels wait 5–10 minutes, ensuring paying members have zero competition during booking.
      </p>
    </div>
    <div class="card-box" style="border-top: 3px solid #16a34a;">
      <h4>🛡️ 24h Proof-of-Usage Barrier</h4>
      <p style="font-size: 8.5pt; color: #475569; margin: 0;">
        Access is locked to daily monitoring. If a member does not check the portal with their <strong>registered email ID</strong> within 24 hours, they are automatically removed from live feeds.
      </p>
    </div>
  </div>

  <div class="callout callout-success">
    <div class="callout-title">The "Self-Sustaining Swarm" Advantage</div>
    Every paid user acts as an authentic monitoring node. This spreads traffic naturally across residential IPs in Chennai, Hyderabad, Delhi, Mumbai, and Kolkata, completely eliminating IP bans and server proxy costs.
  </div>

  <h2><span class="num">2</span> Network-Level Email Interception (Cheat-Proof Verification)</h2>
  <p>
    A critical requirement is verifying that the user is genuinely checking slots on <code>usvisascheduling.com</code> with their <strong>registered account</strong>, not a dummy or guest profile.
  </p>
  <p>
    Our extension's <code>network-hook.js</code> intercepts two secure, un-falsifiable data streams directly in browser memory:
  </p>
  <ul>
    <li>
      <strong>Azure AD B2C JWT Bearer Token:</strong> Every API call sends <code>Authorization: Bearer &lt;JWT&gt;</code>. The base64 payload contains <code>emails[0]</code>. Because this token is signed by Microsoft's identity servers, it cannot be tampered with.
    </li>
    <li>
      <strong>Member Profile Endpoint:</strong> <code>/api/v1/schedule-group/query-family-members-ofc</code> returns the primary applicant's profile: <code>data.Members[0].Email</code>.
    </li>
  </ul>

  <div class="diagram-container">
    <div class="diagram-title">Diagram 1: In-Memory Email Extraction & Validation Flow</div>
    <svg width="680" height="100" viewBox="0 0 680 100">
      <defs>
        <marker id="arr1" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#475569" />
        </marker>
      </defs>
      <rect x="10" y="20" width="130" height="60" rx="6" fill="#1e3a8a" />
      <text x="75" y="46" fill="#fff" font-size="10" font-weight="700" text-anchor="middle">Portal Login</text>
      <text x="75" y="62" fill="#cbd5e1" font-size="8" text-anchor="middle">usvisascheduling.com</text>

      <line x1="140" y1="50" x2="180" y2="50" stroke="#475569" stroke-width="2" marker-end="url(#arr1)" />

      <rect x="185" y="20" width="155" height="60" rx="6" fill="#0f766e" />
      <text x="262" y="44" fill="#fff" font-size="10" font-weight="700" text-anchor="middle">Network Hook</text>
      <text x="262" y="58" fill="#ccfbf1" font-size="8" text-anchor="middle">Extracts JWT token in RAM</text>
      <text x="262" y="70" fill="#99f6e4" font-size="8" font-weight="700" text-anchor="middle">portalEmail = "rahul@gmail.com"</text>

      <line x1="340" y1="50" x2="380" y2="50" stroke="#475569" stroke-width="2" marker-end="url(#arr1)" />

      <rect x="385" y="20" width="145" height="60" rx="6" fill="#4338ca" />
      <text x="457" y="44" fill="#fff" font-size="10" font-weight="700" text-anchor="middle">Backend Gate</text>
      <text x="457" y="58" fill="#e0e7ff" font-size="8" text-anchor="middle">Is portalEmail ===</text>
      <text x="457" y="70" fill="#c7d2fe" font-size="8" font-weight="700" text-anchor="middle">user.registeredEmail?</text>

      <line x1="530" y1="50" x2="570" y2="50" stroke="#475569" stroke-width="2" marker-end="url(#arr1)" />

      <rect x="575" y="20" width="95" height="60" rx="6" fill="#15803d" />
      <text x="622" y="46" fill="#fff" font-size="10" font-weight="700" text-anchor="middle">✅ MATCH</text>
      <text x="622" y="62" fill="#dcfce7" font-size="8" text-anchor="middle">Reset 24h Clock</text>
    </svg>
  </div>

  <!-- ==================== PAGE 2 ==================== -->
  <div class="page-break"></div>

  <h2><span class="num">3</span> Dynamic 24-Hour Link Revocation (Zero Stolen Links)</h2>
  <p>
    If you send a static WhatsApp group link, anyone who ever received it can save it, forward it to friends, or post it on forums. <strong>Link Revocation destroys this exploit completely.</strong>
  </p>

  <div class="callout callout-warning">
    <div class="callout-title">How 24-Hour Link Resetting Operates</div>
    WhatsApp provides a native <code>Revoke Invite Link</code> API. In our background worker (<code>whatsappPublisher.js</code>), the bot executes <code>await groupChat.revokeInvite()</code> every 24 hours.
  </div>

  <ul>
    <li><strong>Old Links Instantly Die:</strong> The moment a link is revoked, anyone clicking yesterday's link receives: <em>"This invite link has been revoked and is no longer valid."</em></li>
    <li><strong>Zero Link Forwarding Value:</strong> Even if a paid member forwards their link to a friend, it will expire within hours.</li>
    <li><strong>Automated Delivery:</strong> Only users who verify a portal check with their registered email receive the <strong>current active 24h link</strong>.</li>
  </ul>

  <h2><span class="num">4</span> The Admin Approval Gate ("Approve New Participants")</h2>
  <p>
    Even with 24-hour link resetting, a user could theoretically forward the link to a friend during the active 24-hour window. WhatsApp's native security setting — <strong>"Approve New Participants" (Request to Join)</strong> — completely seals this loophole.
  </p>

  <div class="diagram-container">
    <div class="diagram-title">Diagram 2: Double-Lock Security Architecture (Link Reset + Admin Approval)</div>
    <svg width="680" height="150" viewBox="0 0 680 150">
      <defs>
        <marker id="arr2" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#334155" />
        </marker>
      </defs>

      <!-- Step 1 -->
      <rect x="15" y="45" width="125" height="55" rx="6" fill="#1e293b" />
      <text x="77" y="70" fill="#fff" font-size="9.5" font-weight="700" text-anchor="middle">User Clicks Link</text>
      <text x="77" y="84" fill="#94a3b8" font-size="8" text-anchor="middle">Active 24h Invite</text>

      <line x1="140" y1="72" x2="185" y2="72" stroke="#334155" stroke-width="2" marker-end="url(#arr2)" />

      <!-- Step 2 -->
      <rect x="190" y="45" width="145" height="55" rx="6" fill="#b45309" />
      <text x="262" y="68" fill="#fff" font-size="9.5" font-weight="700" text-anchor="middle">NOT Added to Group!</text>
      <text x="262" y="82" fill="#fef3c7" font-size="8" text-anchor="middle">Placed in Pending Queue</text>

      <!-- Fork Lines -->
      <path d="M 335 72 L 390 35" stroke="#16a34a" stroke-width="2" fill="none" marker-end="url(#arr2)" />
      <path d="M 335 72 L 390 110" stroke="#b91c1c" stroke-width="2" fill="none" marker-end="url(#arr2)" />

      <!-- Approved Branch -->
      <rect x="395" y="10" width="270" height="48" rx="6" fill="#f0fdf4" stroke="#16a34a" stroke-width="1.5" />
      <text x="530" y="30" fill="#166534" font-size="9.5" font-weight="700" text-anchor="middle">✅ VERIFIED (Registered Phone + Checked Today)</text>
      <text x="530" y="44" fill="#15803d" font-size="8" text-anchor="middle">Bot / Admin Approves Request ──► ENTERS GROUP</text>

      <!-- Rejected Branch -->
      <rect x="395" y="88" width="270" height="48" rx="6" fill="#fef2f2" stroke="#b91c1c" stroke-width="1.5" />
      <text x="530" y="108" fill="#991b1b" font-size="9.5" font-weight="700" text-anchor="middle">❌ UNVERIFIED (Unknown Phone / No Contribution)</text>
      <text x="530" y="122" fill="#b91c1c" font-size="8" text-anchor="middle">Bot / Admin Rejects Request ──► BLOCKED OUT</text>
    </svg>
  </div>

  <h3>Two Flexible Ways to Handle Approval</h3>
  <div class="grid-2">
    <div class="card-box">
      <h4>🤖 Mode A: 100% Automated by Bot</h4>
      <p style="font-size: 8.5pt; color: #475569; margin: 0;">
        The background worker calls <code>chat.getGroupMembershipRequests()</code> every 30 seconds. It matches requester phone numbers against MongoDB. If the user has a verified check within the last 24h, it calls <code>chat.approveGroupMembershipRequests([id])</code> automatically.
      </p>
    </div>
    <div class="card-box">
      <h4>👤 Mode B: Admin Dashboard Manual Queue</h4>
      <p style="font-size: 8.5pt; color: #475569; margin: 0;">
        In your Admin Dashboard (<code>/#/admin</code>), a "Pending Requests" table lists applicants with their registered email, phone, and contribution status badge (🟢 Checked Today / 🔴 Inactive). The admin clicks <strong>[Approve]</strong> with full human oversight.
      </p>
    </div>
  </div>

  <!-- ==================== PAGE 3 ==================== -->
  <div class="page-break"></div>

  <h2><span class="num">5</span> Dual-Speed Alert Broadcast (0s VIP vs 5m Delayed)</h2>
  <p>
    When an extension running on a member's computer detects an open slot, <code>POST /api/events</code> on the backend splits the broadcast into two tiers:
  </p>

  <div class="diagram-container">
    <div class="diagram-title">Diagram 3: Dual-Speed Event Publisher Architecture</div>
    <svg width="680" height="130" viewBox="0 0 680 130">
      <rect x="15" y="40" width="130" height="50" rx="6" fill="#0f172a" />
      <text x="80" y="62" fill="#fff" font-size="9.5" font-weight="700" text-anchor="middle">Slot Captured</text>
      <text x="80" y="76" fill="#94a3b8" font-size="8" text-anchor="middle">POST /api/events</text>

      <path d="M 145 65 L 195 28" stroke="#2563eb" stroke-width="2" fill="none" marker-end="url(#arr2)" />
      <path d="M 145 65 L 195 102" stroke="#64748b" stroke-width="2" fill="none" marker-end="url(#arr2)" />

      <!-- VIP -->
      <rect x="200" y="8" width="165" height="42" rx="6" fill="#1e3a8a" />
      <text x="282" y="28" fill="#fff" font-size="9.5" font-weight="700" text-anchor="middle">⚡ VIP Stream (0s Delay)</text>
      <text x="282" y="40" fill="#bfdbfe" font-size="7.5" text-anchor="middle">Active 24h Contributing Subscribers</text>

      <line x1="365" y1="28" x2="415" y2="28" stroke="#1e3a8a" stroke-width="2" marker-end="url(#arr2)" />

      <rect x="420" y="8" width="245" height="42" rx="6" fill="#f0fdf4" stroke="#16a34a" stroke-width="1.5" />
      <text x="542" y="26" fill="#166534" font-size="9" font-weight="700" text-anchor="middle">Premium WhatsApp & Telegram Groups</text>
      <text x="542" y="38" fill="#15803d" font-size="7.5" text-anchor="middle">Instant Private Alerts & Direct DMs</text>

      <!-- Public -->
      <rect x="200" y="80" width="165" height="42" rx="6" fill="#475569" />
      <text x="282" y="100" fill="#fff" font-size="9.5" font-weight="700" text-anchor="middle">⏳ Public Stream (5m Delay)</text>
      <text x="282" y="112" fill="#cbd5e1" font-size="7.5" text-anchor="middle">Timer Queue: 300 Seconds</text>

      <line x1="365" y1="102" x2="415" y2="102" stroke="#475569" stroke-width="2" marker-end="url(#arr2)" />

      <rect x="420" y="80" width="245" height="42" rx="6" fill="#f8fafc" stroke="#94a3b8" stroke-width="1.5" />
      <text x="542" y="98" fill="#334155" font-size="9" font-weight="700" text-anchor="middle">Free Community Channels & Website</text>
      <text x="542" y="110" fill="#64748b" font-size="7.5" text-anchor="middle">General Public Delayed Notification</text>
    </svg>
  </div>

  <h2><span class="num">6</span> WhatsApp vs. Telegram Implementation Matrix</h2>

  <table>
    <thead>
      <tr>
        <th style="width: 22%;">Feature</th>
        <th style="width: 38%;">WhatsApp Implementation (whatsapp-web.js)</th>
        <th style="width: 40%;">Telegram Implementation (Bot API)</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>Kicking Inactive Member</strong></td>
        <td><code>chat.removeParticipants([phone + '@c.us'])</code> via the background worker.</td>
        <td><code>banChatMember(groupId, userId)</code> followed immediately by <code>unbanChatMember</code>.</td>
      </tr>
      <tr>
        <td><strong>Link Revocation (Resetting)</strong></td>
        <td><code>await chat.revokeInvite()</code> creates a fresh link and destroys the old one.</td>
        <td><code>revokeChatInviteLink(groupId, oldLink)</code> revokes previously issued links.</td>
      </tr>
      <tr>
        <td><strong>Approval Gate</strong></td>
        <td><code>chat.approveGroupMembershipRequests()</code> or manual Admin Dashboard queue.</td>
        <td><code>createChatInviteLink</code> with <code>creates_join_request: true</code> for bot approval.</td>
      </tr>
      <tr>
        <td><strong>Single-Use Links</strong></td>
        <td>Supported via dynamic 24h reset + approval gate.</td>
        <td>Native single-use link: <code>createChatInviteLink</code> with <code>member_limit: 1</code>.</td>
      </tr>
      <tr>
        <td><strong>Alternative: 1-on-1 VIP Delivery</strong></td>
        <td>Direct WhatsApp DMs to the subscriber's private number. <strong>100% leak-proof.</strong></td>
        <td>Direct private bot messages to the user's private Telegram chat ID.</td>
      </tr>
    </tbody>
  </table>

  <!-- ==================== PAGE 4 ==================== -->
  <div class="page-break"></div>

  <h2><span class="num">7</span> Detailed Pros & Cons Analysis</h2>

  <div class="grid-2">
    <div class="card-box">
      <h4 style="color: #15803d;">✅ System Advantages (Pros)</h4>
      <ul style="font-size: 8.5pt; padding-left: 14px; margin: 0;">
        <li><strong>Zero Free-Riders:</strong> Only users who actively contribute portal monitoring maintain access.</li>
        <li><strong>Zero Link Leaks:</strong> Old links die every 24h; even active links are stopped by the Admin Approval Gate.</li>
        <li><strong>Cheat-Proof:</strong> In-memory JWT interception ensures users cannot fake checks with dummy accounts.</li>
        <li><strong>No IP Bans / Low Server Cost:</strong> Monitoring traffic is spread across hundreds of natural residential connections.</li>
        <li><strong>High Booking Success:</strong> 0-second delivery ensures paid members secure open slots before public channels know.</li>
      </ul>
    </div>
    <div class="card-box">
      <h4 style="color: #b91c1c;">⚠️ Operational Challenges (Cons) & Mitigations</h4>
      <ul style="font-size: 8.5pt; padding-left: 14px; margin: 0;">
        <li><strong>User Traveling / Missed Day:</strong> User is temporarily paused if away from PC for &gt; 24h.<br>
        <em>Mitigation: Instant re-approval the moment they log in again.</em></li>
        <li><strong>Portal Maintenance Downtime:</strong> If portal is down, users cannot check in.<br>
        <em>Mitigation: Admin Dashboard "Pause Timer" toggle freezes the 24h countdown.</em></li>
        <li><strong>Approval Backlog (If Manual):</strong> Admin must click approve.<br>
        <em>Mitigation: Enable Mode A (Bot Auto-Approval) for zero human intervention.</em></li>
      </ul>
    </div>
  </div>

  <h2><span class="num">8</span> Complete Implementation Code Snippets</h2>

  <h3>1. MongoDB Schema Additions (<code>backend/models/User.js</code>)</h3>
  <div class="code-block">{
  registeredPortalEmail: { type: String, lowercase: true, trim: true, index: true },
  isPaidSubscriber: { type: Boolean, default: false },
  subscriptionExpiresAt: { type: Date },
  lastVerifiedCheckAt: { type: Date },
  whatsappPhoneNumber: { type: String, trim: true },
  telegramChatId: { type: String, trim: true },
  premiumStatus: {
    type: String,
    enum: ["active", "pending_approval", "paused_inactivity", "expired"],
    default: "paused_inactivity"
  }
}</div>

  <h3>2. Dynamic 24h Link Reset & Auto-Approval in <code>whatsappPublisher.js</code></h3>
  <div class="code-block">// Reset the WhatsApp group invite link every 24 hours
async function resetDailyGroupLink(groupChat) {
  const newCode = await groupChat.revokeInvite();
  console.log("[WhatsApp] 24h Link reset. New active invite:", "https://chat.whatsapp.com/" + newCode);
  return newCode;
}

// Auto-Approve pending members who verified a portal check today
async function processPendingGroupRequests(groupChat) {
  const requests = await groupChat.getGroupMembershipRequests();
  for (const req of requests) {
    const phone = req.id.user; // e.g. "919876543210"
    const user = await User.findOne({ whatsappPhoneNumber: phone, isPaidSubscriber: true });
    const isRecent = user && (Date.now() - new Date(user.lastVerifiedCheckAt).getTime() < 24 * 60 * 60 * 1000);
    
    if (isRecent) {
      await groupChat.approveGroupMembershipRequests({ requesterIds: [req.id._serialized] });
      console.log("[WhatsApp] Approved verified user:", phone);
    } else {
      await groupChat.rejectGroupMembershipRequests({ requesterIds: [req.id._serialized] });
      console.log("[WhatsApp] Rejected unverified / inactive user:", phone);
    }
  }
}</div>

  <h3>3. Inactivity Kick Cron Worker (<code>backend/cron/enforceDailyActivity.js</code>)</h3>
  <div class="code-block">const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
const inactiveUsers = await User.find({
  isPaidSubscriber: true,
  premiumStatus: "active",
  lastVerifiedCheckAt: { $lt: cutoff }
});

for (const u of inactiveUsers) {
  // Remove from WhatsApp Group
  if (u.whatsappPhoneNumber) {
    await premiumChat.removeParticipants([u.whatsappPhoneNumber + "@c.us"]);
  }
  // Drop from Telegram Group
  if (u.telegramChatId) {
    await bot.banChatMember(TG_GROUP_ID, u.telegramChatId);
    await bot.unbanChatMember(TG_GROUP_ID, u.telegramChatId);
  }
  u.premiumStatus = "paused_inactivity";
  await u.save();
}</div>

  <div class="callout callout-success" style="margin-top: 14px;">
    <div class="callout-title">Summary Recommendation</div>
    Enabling <strong>24h Link Resetting</strong> alongside <strong>"Approve New Participants" (Auto-Approved by Bot)</strong> provides 100% security with zero human overhead. Paying users get instant 0-second live alerts, while free-riders and leaked links are completely locked out.
  </div>

</body>
</html>`;

  const outputPathProject = path.resolve('F:\\USA VISA ALERTS CODE', 'PREMIUM_LIVE_FEED_ARCHITECTURE_GUIDE.pdf');
  const outputPathDesktop = path.resolve('C:\\Users\\airbo\\OneDrive\\Desktop', 'PREMIUM_LIVE_FEED_ARCHITECTURE_GUIDE.pdf');
  const outputPathDownloads = path.resolve('C:\\Users\\airbo\\Downloads', 'PREMIUM_LIVE_FEED_ARCHITECTURE_GUIDE.pdf');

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
      top: '10mm',
      bottom: '12mm',
      left: '12mm',
      right: '12mm'
    }
  });

  await browser.close();

  // Copy to Desktop and Downloads
  fs.copyFileSync(outputPathProject, outputPathDesktop);
  fs.copyFileSync(outputPathProject, outputPathDownloads);

  console.log('PDF successfully built and deployed to:');
  console.log('1. Project:', outputPathProject);
  console.log('2. Desktop:', outputPathDesktop);
  console.log('3. Downloads:', outputPathDownloads);

  // Launch on user's screen
  try {
    execSync(`cmd.exe /c start "" "${outputPathDesktop}"`);
    console.log('Opened PDF on user screen.');
  } catch (e) {
    console.warn('Could not launch viewer:', e.message);
  }
}

buildPdf().catch(err => {
  console.error('PDF Generation failed:', err);
  process.exit(1);
});
