// Run with: node generate-icons.js
// Requires: npm install canvas
const { createCanvas } = require("canvas");
const fs = require("fs");
const path = require("path");

const sizes = [16, 48, 128];

for (const size of sizes) {
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext("2d");

  // Background circle
  ctx.fillStyle = "#4f46e5";
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
  ctx.fill();

  // Target emoji approximation: concentric rings
  const cx = size / 2;
  const cy = size / 2;
  const rings = [
    { r: size * 0.42, color: "white" },
    { r: size * 0.30, color: "#4f46e5" },
    { r: size * 0.18, color: "white" },
    { r: size * 0.08, color: "#4f46e5" },
  ];

  for (const ring of rings) {
    ctx.fillStyle = ring.color;
    ctx.beginPath();
    ctx.arc(cx, cy, ring.r, 0, Math.PI * 2);
    ctx.fill();
  }

  const out = path.join(__dirname, "icons", `icon${size}.png`);
  fs.writeFileSync(out, canvas.toBuffer("image/png"));
  console.log(`Created ${out}`);
}
