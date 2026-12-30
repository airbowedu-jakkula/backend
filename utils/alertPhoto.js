const axios = require("axios");

// Both the extension's inline images and the storage worker's Drive references
// must be converted to actual photo bytes before reaching either messenger.
async function alertPhoto(source) {
  const inline = /^data:image\/(?:png|jpeg);base64,/i.exec(source);
  let buffer;
  if (inline) {
    buffer = Buffer.from(source.slice(inline[0].length), "base64");
  } else {
    const url = new URL(source);
    const id = url.searchParams.get("id") || "";
    if (url.origin !== "https://drive.google.com" || url.pathname !== "/thumbnail" ||
        !/^[\w-]{10,150}$/.test(id)) throw new Error("Unsupported alert photo reference");
    const response = await axios.get("https://drive.google.com/thumbnail", {
      params: { id, sz: "w1600" },
      responseType: "arraybuffer",
      timeout: 5000,
      signal: AbortSignal.timeout(6000),
      maxContentLength: 10 * 1024 * 1024,
      maxRedirects: 3,
      beforeRedirect(options) {
        if (options.protocol !== "https:" || options.auth || (options.port && +options.port !== 443) ||
            !/^lh\d+\.googleusercontent\.com$/.test(options.hostname)) {
          throw new Error("Unexpected Drive photo redirect");
        }
      }
    });
    buffer = Buffer.from(response.data);
  }
  const png = buffer.subarray(0, 8).toString("hex") === "89504e470d0a1a0a";
  const jpeg = buffer.subarray(0, 3).toString("hex") === "ffd8ff";
  if (!png && !jpeg) throw new Error("Alert photo is not a PNG or JPEG");
  return { buffer, mime: png ? "image/png" : "image/jpeg", filename: png ? "visa-slot-update.png" : "visa-slot-update.jpg" };
}

module.exports = { alertPhoto };
