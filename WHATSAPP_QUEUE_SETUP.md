# WhatsApp Alert Queue & Automated Publisher Guide

This document covers the end-to-end architecture and operational commands for the automated WhatsApp alert system.

---

## Premium WhatsApp routing

Deploy the backend changes on Render. The AWS publisher must support job.recipient
before falling back to DESTINATIONS[job.group]. Premium jobs use an explicit
announcement group ID and a premium-prefixed routing key. An older worker that
only recognizes regular keys should reject those jobs. Check the AWS worker logs
for unknown destinations after rollout.

The three WHATSAPP_PREMIUM_* variables in .env.example override the verified IDs.
Keep them distinct from every regular destination. Only positive slot counts on
real openings create jobs. Each tier has a separate one-minute deduplication key.
Existing pending jobs keep their schedule. ALERT_DELAY_MINUTES controls Telegram
independently. The server holds an idle request open for up to four seconds and wakes
it when a premium job arrives on that server. The updated worker reconnects after
500?1000 ms on idle and 250 ms after a job. Restart the AWS worker after pulling main.

Automatic extension screenshots with matching location, date, positive counts
and portal summary can reach premium before Gemini finishes. A later AI rejection
cannot recall a sent alert. Ambiguous reports follow the vision review path.
Check detectedAt, createdAt, claimedAt, sentAt and sendMs to locate bottlenecks.
The last field requires the updated AWS publisher. sentAt is the backend receipt
of a publisher acknowledgement, not an individual member read receipt.

## 1. System Architecture

```
[Portal Scanner Extension]
           │
           ▼
[POST /api/events] ─── (Confirmed Positive Opening)
           │
           ├────────────────────────► [Telegram Bot] (Delayed by ALERT_DELAY_MINUTES)
           │
           ▼
[MongoDB WhatsAppJob Queue] (Premium immediately, regular after 10 minutes)
           ▲
           │ (GET /api/whatsapp-queue/next with long polling)
           │
[WhatsApp Publisher Worker (node whatsappPublisher.js)]
           │
           ▼ (client.sendMessage)
[WhatsApp Community / Announcement Groups]
  • F1/F2  -> 120363433828045224@g.us (F1/F2 updates)
  • B1/B2  -> 120363409650684618@g.us (B1 B2 UPDATES)
  • H1B/H4 -> 120363410431386086@g.us (H1 H4 Live Updates)
```

---

## 2. Configuration (`backend/.env`)

The following variables configure the WhatsApp integration:

```env
# Publisher token for authenticating between worker and backend API
WHATSAPP_PUBLISHER_TOKEN=a16cea6d20f44ae1230a2b28cb20a54ceaa8bc4c0cf885cc7266f2e026940d82

# Backend URL (use http://localhost:5000 locally or your production Render URL)
BACKEND_URL=http://localhost:5000

# Verified WhatsApp Community / Group IDs
WHATSAPP_GROUP_B1B2=120363409650684618@g.us
WHATSAPP_GROUP_F1F2=120363433828045224@g.us
WHATSAPP_GROUP_H1BH4=120363410431386086@g.us

# Optional: set to true to run headless browser in background
WHATSAPP_HEADLESS=false

# Telegram feed delay (default: 10 minutes)
ALERT_DELAY_MINUTES=10
```

---

## 3. How to Run the Publisher

Open a terminal in the `backend` folder:

### A. Run 24/7 Automated Queue Worker
```bash
node whatsappPublisher.js
# or:
npm run whatsapp
```
- Connects to WhatsApp using the authenticated session (`.whatsapp-session`).
- Polls `/api/whatsapp-queue/next` with long polling.
- Automatically sends alerts to the matching group when jobs mature (immediately for premium and after 10 minutes for regular groups).
- Acknowledges successful delivery or retries if failed.

### B. Live Test Send to All 3 Groups
```bash
node whatsappPublisher.js --test
# or:
npm run whatsapp:test
```
Dispatches a clearly marked system test notification to **B1/B2**, **F1/F2**, and **H1B/H4** to verify channel delivery.

### C. Live Test Send to Specific Group
```bash
node whatsappPublisher.js --test F1/F2
node whatsappPublisher.js --test B1/B2
node whatsappPublisher.js --test H1B/H4
```

### D. Scan All Joined WhatsApp Groups
```bash
node whatsappPublisher.js --scan
# or:
npm run whatsapp:scan
```
Scans all group chats and outputs an updated `whatsapp-destination-scan.json` with names and IDs.

---

## 4. API Endpoints (`/api/whatsapp-queue`)

All queue endpoints require:
`Authorization: Bearer <WHATSAPP_PUBLISHER_TOKEN>`

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/whatsapp-queue/next` | Claims the next due job (HTTP 204 if none ready; leases for 2 mins) |
| `POST` | `/api/whatsapp-queue/:id/ack` | Acknowledges successful WhatsApp delivery (`status: "sent"`) |
| `POST` | `/api/whatsapp-queue/:id/fail` | Reports delivery failure (`{ error: string }`; retries up to 5 times) |
| `GET` | `/api/whatsapp-queue/status` | Returns counts of pending, sending, sent, failed jobs |
| `POST` | `/api/whatsapp-queue/test-job` | Queues an immediate test job without waiting for portal slots |

## 3. How to Run the Publisher

Open a terminal in the `backend` folder:

### A. Run 24/7 Automated Queue Worker
```bash
node whatsappPublisher.js
# or:
npm run whatsapp
```
- Connects to WhatsApp using the authenticated session (`.whatsapp-session`).
- Polls `/api/whatsapp-queue/next` with long polling.
- Automatically sends alerts to the matching group when jobs mature (immediately for premium and after 10 minutes for regular groups).
- Acknowledges successful delivery or retries if failed.

### B. Live Test Send to All 3 Groups
```bash
node whatsappPublisher.js --test
# or:
npm run whatsapp:test
```
Dispatches a clearly marked system test notification to **B1/B2**, **F1/F2**, and **H1B/H4** to verify channel delivery.

### C. Live Test Send to Specific Group
```bash
node whatsappPublisher.js --test F1/F2
node whatsappPublisher.js --test B1/B2
node whatsappPublisher.js --test H1B/H4
```

### D. Scan All Joined WhatsApp Groups
```bash
node whatsappPublisher.js --scan
# or:
npm run whatsapp:scan
```
Scans all group chats and outputs an updated `whatsapp-destination-scan.json` with names and IDs.

---

## 4. API Endpoints (`/api/whatsapp-queue`)

All queue endpoints require:
`Authorization: Bearer <WHATSAPP_PUBLISHER_TOKEN>`

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/whatsapp-queue/next` | Claims the next due job (HTTP 204 if none ready; leases for 2 mins) |
| `POST` | `/api/whatsapp-queue/:id/ack` | Acknowledges successful WhatsApp delivery (`status: "sent"`) |
| `POST` | `/api/whatsapp-queue/:id/fail` | Reports delivery failure (`{ error: string }`; retries up to 5 times) |
| `GET` | `/api/whatsapp-queue/status` | Returns counts of pending, sending, sent, failed jobs |
| `POST` | `/api/whatsapp-queue/test-job` | Queues an immediate test job without waiting for portal slots |

