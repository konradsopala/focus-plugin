// Tiny file-backed JSON store. Good enough for a single-user accountability
// service; swap for a real database if you ever run this for many people.
const fs = require("fs");
const path = require("path");

const DB_PATH = path.join(__dirname, "blocks.json");

function readAll() {
  try {
    return JSON.parse(fs.readFileSync(DB_PATH, "utf8"));
  } catch {
    return {};
  }
}

function writeAll(data) {
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2));
}

function saveBlock(block) {
  const data = readAll();
  data[block.id] = block;
  writeAll(data);
}

function getBlock(id) {
  return readAll()[id] || null;
}

module.exports = { saveBlock, getBlock };
