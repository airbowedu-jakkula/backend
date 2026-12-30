const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { createHmac, randomInt } = require("node:crypto");
const router = express.Router();
const User = require("../models/User");
const env = require("../config/env");
const { requireApproved } = require("../middleware/auth");
const { loginLimiter, publicWriteLimiter } = require("../middleware/rateLimit");
const { str } = require("../middleware/validate");
const { isPasswordResetEmailConfigured, sendPasswordResetCode } = require("../utils/mailer");

function sign(user) {
  return jwt.sign({ id: user._id, role: user.role }, env.jwtSecret, { expiresIn: "7d" });
}

// Partner self-registration → creates a PENDING partner account.
// Requires Admin to verify and approve for the first time before login is permitted.
router.post("/register", publicWriteLimiter, async (req, res) => {
  const name = str(req.body.name, 80) || "";
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");
  const note = str(req.body.note, 200) || "";
  if (!email || password.length < 6) {
    return res.status(400).json({ error: "Email and a 6+ character password are required" });
  }
  if (await User.findOne({ email })) {
    return res.status(400).json({ error: "That email is already registered" });
  }
  const passwordHash = await bcrypt.hash(password, 10);
  await User.create({ email, name, passwordHash, role: "partner", status: "pending", partnerNote: note });
  res.status(201).json({
    ok: true,
    message: "Partner account registered. Please wait for Admin to verify and approve your account before signing in.",
  });
});

// Login — works for admin and approved partners. Returns token, role, and details.
router.post("/login", loginLimiter, async (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");
  if (!email || !password) return res.status(400).json({ error: "Email and password required" });

  const user = await User.findOne({ email });
  if (!user) return res.status(400).json({ error: "Invalid credentials" });
  const match = await bcrypt.compare(password, user.passwordHash);
  if (!match) return res.status(400).json({ error: "Invalid credentials" });

  if (user.role !== "admin" && user.status !== "approved") {
    return res.status(403).json({
      error:
        user.status === "rejected"
          ? "Your partner account was rejected. Contact the administrator."
          : "Your partner account is pending verification and approval by the Admin.",
      status: user.status,
    });
  }

  // Update last active
  user.lastActiveAt = new Date();
  await user.save();

  res.json({
    token: sign(user),
    user: { id: user._id, email: user.email, name: user.name, role: user.role, status: user.status },
  });
});

// Confirm the token is still valid; returns the live role/status.
router.get("/me", requireApproved, async (req, res) => {
  res.json({ user: req.user });
});

function resetDigest(email, code) {
  return createHmac("sha256", env.jwtSecret).update(`password-reset:${email}:${code}`).digest("hex");
}

router.post("/forgot-password", publicWriteLimiter, async (req, res, next) => {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    if (!email || email.length > 254) return res.status(400).json({ error: "Enter a valid email address." });
    if (!isPasswordResetEmailConfigured()) {
      return res.status(503).json({ error: "Password reset email is unavailable. Contact the service administrator." });
    }

    const code = String(randomInt(1_000_000)).padStart(6, "0");
    const digest = resetDigest(email, code);
    const user = await User.findOneAndUpdate(
      { email, status: "approved", "passwordReset.expiresAt": { $not: { $gt: new Date() } } },
      { $set: { passwordReset: { digest, expiresAt: new Date(Date.now() + 600_000), attemptsLeft: 5 } } }
    );
    if (user) {
      try {
        await sendPasswordResetCode(user.email, code);
      } catch {
        await User.updateOne({ _id: user._id, "passwordReset.digest": digest }, { $unset: { passwordReset: 1 } });
        console.warn("[auth] Password reset email could not be sent.");
      }
    }
    res.json({ ok: true, message: "If an approved account matches, check its email for a code. A requested code can be used for 10 minutes." });
  } catch (error) {
    next(error);
  }
});

router.post("/reset-password", loginLimiter, async (req, res, next) => {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    const code = String(req.body.code || "").trim();
    const newPassword = String(req.body.newPassword || "");
    if (!email || email.length > 254 || !/^\d{6}$/.test(code) || newPassword.length < 6 || Buffer.byteLength(newPassword) > 72) {
      return res.status(400).json({ error: "Enter a valid email, six-digit code, and a password of 6 characters to 72 bytes." });
    }

    const activeReset = {
      email,
      status: "approved",
      "passwordReset.expiresAt": { $gt: new Date() },
      "passwordReset.attemptsLeft": { $gt: 0 },
    };
    const digest = resetDigest(email, code);
    const user = await User.findOne({ ...activeReset, "passwordReset.digest": digest });
    if (!user) {
      await User.updateOne({ ...activeReset, "passwordReset.digest": { $ne: digest } }, { $inc: { "passwordReset.attemptsLeft": -1 } });
      return res.status(400).json({ error: "Invalid or expired verification code." });
    }

    const updates = { passwordHash: await bcrypt.hash(newPassword, 10) };
    if (user.role === "admin" && email === env.adminEmail.toLowerCase() && env.adminPassword) {
      updates.adminResetSeedHash = await bcrypt.hash(env.adminPassword, 10);
    }
    activeReset["passwordReset.expiresAt"] = { $gt: new Date() };
    const result = await User.updateOne(
      { ...activeReset, _id: user._id, "passwordReset.digest": digest },
      { $set: updates, $unset: { passwordReset: 1 } }
    );
    if (!result.modifiedCount) return res.status(400).json({ error: "Invalid or expired verification code." });
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

// Change Password for currently authenticated user (Admin or Partner)
router.post("/change-password", requireApproved, async (req, res) => {
  const currentPassword = String(req.body.currentPassword || "");
  const newPassword = String(req.body.newPassword || "");
  if (!newPassword || newPassword.length < 6) {
    return res.status(400).json({ error: "New password must be at least 6 characters long." });
  }

  const user = await User.findById(req.user._id);
  if (!user) return res.status(404).json({ error: "User not found" });

  if (currentPassword) {
    const match = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!match) return res.status(400).json({ error: "Incorrect current password" });
  }

  user.passwordHash = await bcrypt.hash(newPassword, 10);
  await user.save();
  res.json({ ok: true, message: "Password updated successfully." });
});

// Update Admin Credentials / Profile (Admin only)
router.post("/admin-profile", requireApproved, async (req, res) => {
  if (req.user.role !== "admin") {
    return res.status(403).json({ error: "Admin access required" });
  }

  const user = await User.findById(req.user._id);
  if (!user) return res.status(404).json({ error: "Admin account not found" });

  const newEmail = String(req.body.email || "").trim().toLowerCase();
  const newName = str(req.body.name, 80);
  const newPassword = String(req.body.password || "");

  if (newEmail && newEmail !== user.email) {
    const conflict = await User.findOne({ email: newEmail, _id: { $ne: user._id } });
    if (conflict) return res.status(400).json({ error: "That email is already in use" });
    user.email = newEmail;
  }

  if (newName) user.name = newName;
  if (newPassword && newPassword.length >= 6) {
    user.passwordHash = await bcrypt.hash(newPassword, 10);
  }

  await user.save();
  res.json({
    ok: true,
    message: "Admin credentials updated successfully.",
    user: { id: user._id, email: user.email, name: user.name, role: user.role },
  });
});

module.exports = router;
