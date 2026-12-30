const crypto = require("node:crypto");
const axios = require("axios");
const env = require("../config/env");

let cachedToken = null;
let cachedTokenExpiry = 0;
let warnedUnconfigured = false;

function hasOAuthConfig() {
  const { clientId, clientSecret, refreshToken } = env.googleDrive;
  return Boolean(clientId && clientSecret && refreshToken);
}

function parseServiceAccount() {
  const raw = env.googleDrive.serviceAccountJson;
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (parsed.client_email && parsed.private_key) return parsed;
  } catch (err) {
    console.error("[googleDrive] Invalid GOOGLE_SERVICE_ACCOUNT_JSON:", err.message);
  }
  return null;
}

function isDriveConfigured() {
  return hasOAuthConfig() || Boolean(parseServiceAccount());
}

function base64Url(input) {
  return Buffer.from(input)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

async function getAccessToken() {
  const now = Date.now();
  if (cachedToken && cachedTokenExpiry - 60_000 > now) {
    return cachedToken;
  }

  // Option A: OAuth2 refresh token (personal @gmail.com Drive)
  if (hasOAuthConfig()) {
    const { clientId, clientSecret, refreshToken } = env.googleDrive;
    const params = new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    });
    const resp = await axios.post("https://oauth2.googleapis.com/token", params.toString(), {
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      timeout: 15000,
    });
    cachedToken = resp.data.access_token;
    cachedTokenExpiry = now + (Number(resp.data.expires_in) || 3600) * 1000;
    return cachedToken;
  }

  // Option B: Service Account JWT (Google Workspace Shared Drive)
  const sa = parseServiceAccount();
  if (sa) {
    const iat = Math.floor(now / 1000);
    const exp = iat + 3600;
    const header = base64Url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
    const claim = base64Url(
      JSON.stringify({
        iss: sa.client_email,
        scope: "https://www.googleapis.com/auth/drive.file",
        aud: "https://oauth2.googleapis.com/token",
        iat,
        exp,
      })
    );
    const unsigned = `${header}.${claim}`;
    const signer = crypto.createSign("RSA-SHA256");
    signer.update(unsigned);
    signer.end();
    const signature = base64Url(signer.sign(sa.private_key));

    const params = new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${unsigned}.${signature}`,
    });
    const resp = await axios.post("https://oauth2.googleapis.com/token", params.toString(), {
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      timeout: 15000,
    });
    cachedToken = resp.data.access_token;
    cachedTokenExpiry = now + (Number(resp.data.expires_in) || 3600) * 1000;
    return cachedToken;
  }

  throw new Error("Google Drive credentials are not configured");
}

function buildPublicImageUrl(fileId) {
  return `https://drive.google.com/thumbnail?id=${encodeURIComponent(fileId)}&sz=w1600`;
}

function extractDriveFileId(url) {
  if (!url || typeof url !== "string") return null;
  const byParam = url.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
  if (byParam) return byParam[1];
  const byPath = url.match(/\/d\/([a-zA-Z0-9_-]{10,})/);
  if (byPath) return byPath[1];
  return null;
}

function sanitizeFilename(name) {
  return String(name || "visa-slot")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80) || "visa-slot";
}

/**
 * Upload a base64 data URL image to Google Drive and return a direct URL.
 * Returns null if upload fails or Drive is not configured.
 */
async function uploadScreenshotToDrive(base64DataUrl, label = "visa-slot") {
  if (!base64DataUrl || typeof base64DataUrl !== "string") return null;

  // Already a hosted URL — return as-is.
  if (/^https?:\/\//i.test(base64DataUrl)) return base64DataUrl;

  if (!base64DataUrl.startsWith("data:")) {
    return base64DataUrl;
  }

  if (!isDriveConfigured()) {
    if (!warnedUnconfigured) {
      warnedUnconfigured = true;
      console.warn(
        "[googleDrive] Not configured (set GOOGLE_DRIVE_CLIENT_ID / GOOGLE_DRIVE_CLIENT_SECRET / GOOGLE_DRIVE_REFRESH_TOKEN or GOOGLE_SERVICE_ACCOUNT_JSON). Skipping screenshot storage in MongoDB."
      );
    }
    return null;
  }

  const match = base64DataUrl.match(/^data:(image\/[\w+.-]+);base64,(.+)$/s);
  if (!match) {
    console.warn("[googleDrive] Invalid screenshot data URL format");
    return null;
  }

  const mimeType = match[1];
  const ext = mimeType.includes("jpeg") || mimeType.includes("jpg") ? "jpg" : mimeType.includes("webp") ? "webp" : "png";
  const imageBuffer = Buffer.from(match[2], "base64");
  const filename = `${sanitizeFilename(label)}-${Date.now()}.${ext}`;

  const metadata = {
    name: filename,
    mimeType,
  };
  if (env.googleDrive.folderId) {
    metadata.parents = [env.googleDrive.folderId];
  }

  const token = await getAccessToken();
  const boundary = `-------visaSlot${crypto.randomBytes(8).toString("hex")}`;
  const preamble = Buffer.from(
    `--${boundary}\r\n` +
      `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
      `${JSON.stringify(metadata)}\r\n` +
      `--${boundary}\r\n` +
      `Content-Type: ${mimeType}\r\n\r\n`
  );
  const epilogue = Buffer.from(`\r\n--${boundary}--`);
  const body = Buffer.concat([preamble, imageBuffer, epilogue]);

  const uploadResp = await axios.post(
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id",
    body,
    {
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": `multipart/related; boundary=${boundary}`,
        "Content-Length": body.length,
      },
      maxBodyLength: Infinity,
      maxContentLength: Infinity,
      timeout: 30000,
    }
  );

  const fileId = uploadResp.data?.id;
  if (!fileId) {
    throw new Error("Google Drive upload succeeded without returning a file id");
  }

  if (env.googleDrive.publicRead) {
    await axios.post(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}/permissions?supportsAllDrives=true`,
      { role: "reader", type: "anyone" },
      {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        timeout: 15000,
      }
    );
  }

  const url = buildPublicImageUrl(fileId);
  console.log(`[googleDrive] Uploaded ${filename} (${Math.round(imageBuffer.length / 1024)} KB) -> ${fileId}`);
  return url;
}

/**
 * Best-effort delete of a Google Drive file by URL or file ID.
 */
async function deleteFromDriveByUrl(url) {
  const fileId = extractDriveFileId(url);
  if (!fileId || !isDriveConfigured()) return false;
  try {
    const token = await getAccessToken();
    await axios.delete(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?supportsAllDrives=true`,
      {
        headers: { Authorization: `Bearer ${token}` },
        timeout: 15000,
      }
    );
    return true;
  } catch (err) {
    if (err.response?.status !== 404) {
      console.warn(`[googleDrive] Could not delete ${fileId}:`, err.message);
    }
    return false;
  }
}

module.exports = {
  isDriveConfigured,
  uploadScreenshotToDrive,
  deleteFromDriveByUrl,
  extractDriveFileId,
  buildPublicImageUrl,
};
