require("dotenv").config();
const express = require("express");
const cors = require("cors");
const crypto = require("crypto");
const { Resend } = require("resend");
const { saveBlock, getBlock } = require("./store");

const app = express();
app.use(express.json());

// In production, restrict this to your extension's origin
// (e.g. chrome-extension://<your-extension-id>).
app.use(cors({ origin: true }));

const resend = new Resend(process.env.RESEND_API_KEY);
const FROM = process.env.RESEND_FROM || "Focus <onboarding@resend.dev>";

// --- helpers ---------------------------------------------------------------

// Readable code: no 0/O/1/I/L ambiguity. 8 chars.
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
function generateCode() {
  const bytes = crypto.randomBytes(8);
  let code = "";
  for (let i = 0; i < 8; i++) code += ALPHABET[bytes[i] % ALPHABET.length];
  return code;
}

function hashCode(code, salt) {
  return crypto.scryptSync(code.toUpperCase(), salt, 32).toString("hex");
}

function safeEqual(a, b) {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}

// --- routes ----------------------------------------------------------------

app.get("/health", (_req, res) => res.json({ ok: true }));

// Create a block: generate code, email it to the partner, store only the hash.
// The plaintext code is NEVER returned to the caller.
app.post("/api/blocks", async (req, res) => {
  const { partnerEmail, partnerName, label, sites, startTime, endTime } = req.body || {};

  if (!partnerEmail || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(partnerEmail)) {
    return res.status(400).json({ error: "A valid partner email is required." });
  }

  const code = generateCode();
  const salt = crypto.randomBytes(16).toString("hex");
  const id = crypto.randomUUID();

  const block = {
    id,
    partnerEmail,
    partnerName: partnerName || "",
    label: label || "a website",
    codeHash: hashCode(code, salt),
    salt,
    createdAt: new Date().toISOString(),
  };

  try {
    await resend.emails.send({
      from: FROM,
      to: partnerEmail,
      subject: `🎯 You're someone's focus accountability partner`,
      html: buildEmail({ partnerName, label, sites, startTime, endTime, code }),
    });
  } catch (err) {
    console.error("Resend error:", err);
    return res.status(502).json({ error: "Could not send the email to your partner." });
  }

  saveBlock(block);
  // Note: no `code` in this response — by design.
  res.status(201).json({ blockId: id, partnerEmail });
});

// Verify a code. Reusable: a correct code stays valid.
app.post("/api/blocks/:id/verify", (req, res) => {
  const block = getBlock(req.params.id);
  if (!block) return res.status(404).json({ error: "Unknown block." });

  const { code } = req.body || {};
  if (!code) return res.status(400).json({ error: "Code is required." });

  const attempt = hashCode(String(code).trim(), block.salt);
  const valid = safeEqual(attempt, block.codeHash);
  res.json({ valid });
});

function buildEmail({ partnerName, label, sites, startTime, endTime, code }) {
  const siteList = Array.isArray(sites) && sites.length ? sites.join(", ") : label;
  const window = startTime && endTime ? `${startTime}–${endTime} daily` : "their focus hours";
  return `
  <div style="font-family:-apple-system,Segoe UI,sans-serif;max-width:520px;margin:0 auto;color:#111827">
    <div style="background:#4f46e5;color:#fff;padding:20px 24px;border-radius:12px 12px 0 0;font-size:18px;font-weight:700">
      🎯 You're an accountability partner
    </div>
    <div style="border:1px solid #e5e7eb;border-top:none;border-radius:0 0 12px 12px;padding:24px">
      <p>Hi ${partnerName ? escapeHtml(partnerName) : "there"},</p>
      <p>Someone you know is using <strong>Focus</strong> to block themselves from
      <strong>${escapeHtml(siteList)}</strong> during <strong>${escapeHtml(window)}</strong>,
      and they chose <em>you</em> to keep them accountable.</p>
      <p>If they genuinely need to unblock early, give them this code:</p>
      <div style="font-size:30px;letter-spacing:6px;font-weight:700;text-align:center;
                  background:#eef2ff;color:#4f46e5;border-radius:10px;padding:18px;margin:20px 0">
        ${code}
      </div>
      <p style="color:#6b7280;font-size:13px">Only share it if they have a good reason —
      that's the whole point. The code keeps working, so you don't need to save this email
      anywhere special, just don't lose it.</p>
    </div>
  </div>`;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
  ));
}

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Focus accountability server on :${PORT}`));
