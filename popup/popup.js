const API_BASE = (typeof FOCUS_CONFIG !== "undefined" && FOCUS_CONFIG.API_BASE) || "http://localhost:3000";

const domainInput = document.getElementById("domain");
const startTimeInput = document.getElementById("startTime");
const endTimeInput = document.getElementById("endTime");
const partnerEmailInput = document.getElementById("partnerEmail");
const partnerNameInput = document.getElementById("partnerName");
const addBtn = document.getElementById("addBtn");
const ruleList = document.getElementById("ruleList");
const emptyMsg = document.getElementById("empty");
const errorMsg = document.getElementById("error");
const successMsg = document.getElementById("success");

function showError(msg) {
  errorMsg.textContent = msg;
  errorMsg.classList.remove("hidden");
  successMsg.classList.add("hidden");
}
function showSuccess(msg) {
  successMsg.textContent = msg;
  successMsg.classList.remove("hidden");
  errorMsg.classList.add("hidden");
}
function clearMessages() {
  errorMsg.classList.add("hidden");
  successMsg.classList.add("hidden");
}

function formatTime(t) {
  const [h, m] = t.split(":").map(Number);
  const period = h >= 12 ? "PM" : "AM";
  const hour = h % 12 || 12;
  return `${hour}:${m.toString().padStart(2, "0")} ${period}`;
}

function normalizeDomain(raw) {
  return raw.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0];
}

function isEmail(v) {
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.trim());
}

function renderRules(rules) {
  ruleList.innerHTML = "";
  emptyMsg.style.display = rules.length === 0 ? "block" : "none";

  rules.forEach((rule, index) => {
    const li = document.createElement("li");
    li.className = "rule-item";
    li.innerHTML = `
      <div class="rule-main">
        <div class="rule-info">
          <div class="rule-domain">${rule.domain}</div>
          <div class="rule-time">${formatTime(rule.startTime)} – ${formatTime(rule.endTime)}</div>
          <div class="rule-partner">🔒 Held by ${rule.partnerName ? escapeHtml(rule.partnerName) : escapeHtml(rule.partnerEmail)}</div>
        </div>
        <button class="unlock-btn" data-index="${index}">Unlock</button>
      </div>
      <div class="unlock-row hidden" data-row="${index}">
        <input type="text" class="code-input" placeholder="Enter code from partner" maxlength="8" />
        <button class="confirm-btn" data-confirm="${index}">Confirm</button>
      </div>
    `;
    ruleList.appendChild(li);
  });

  ruleList.querySelectorAll(".unlock-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const row = ruleList.querySelector(`[data-row="${btn.dataset.index}"]`);
      row.classList.toggle("hidden");
      const input = row.querySelector(".code-input");
      if (!row.classList.contains("hidden")) input.focus();
    });
  });

  ruleList.querySelectorAll(".confirm-btn").forEach((btn) => {
    const submit = () => attemptUnlock(btn.dataset.confirm, btn);
    btn.addEventListener("click", submit);
    const input = ruleList.querySelector(`[data-row="${btn.dataset.confirm}"] .code-input`);
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") submit(); });
  });
}

async function attemptUnlock(index, btn) {
  clearMessages();
  const row = ruleList.querySelector(`[data-row="${index}"]`);
  const code = row.querySelector(".code-input").value.trim();
  if (!code) return showError("Enter the code your partner gave you.");

  const { rules = [] } = await chrome.storage.sync.get("rules");
  const rule = rules[index];
  if (!rule) return;

  btn.disabled = true;
  btn.textContent = "Checking…";
  try {
    const resp = await fetch(`${API_BASE}/api/blocks/${rule.blockId}/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
    });
    const data = await resp.json();
    if (!resp.ok) throw new Error(data.error || "Verification failed.");

    if (data.valid) {
      rules.splice(index, 1);
      await chrome.storage.sync.set({ rules });
      renderRules(rules);
      showSuccess(`${rule.domain} unblocked. Stay strong out there.`);
    } else {
      showError("That code isn't right. Double-check with your partner.");
      btn.disabled = false;
      btn.textContent = "Confirm";
    }
  } catch (err) {
    showError(err.message.includes("fetch") ? "Can't reach the server. Is it running?" : err.message);
    btn.disabled = false;
    btn.textContent = "Confirm";
  }
}

async function loadRules() {
  const { rules = [] } = await chrome.storage.sync.get("rules");
  renderRules(rules);
}

addBtn.addEventListener("click", async () => {
  clearMessages();
  const domain = normalizeDomain(domainInput.value);
  const startTime = startTimeInput.value;
  const endTime = endTimeInput.value;
  const partnerEmail = partnerEmailInput.value.trim();
  const partnerName = partnerNameInput.value.trim();

  if (!domain) return showError("Please enter a domain.");
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(domain)) return showError("Enter a valid domain (e.g. reddit.com).");
  if (!startTime || !endTime) return showError("Please set both times.");
  if (!isEmail(partnerEmail)) return showError("Enter a valid accountability partner email.");

  const { rules = [] } = await chrome.storage.sync.get("rules");
  if (rules.some((r) => r.domain === domain)) {
    return showError(`${domain} is already in your list.`);
  }

  addBtn.disabled = true;
  addBtn.textContent = "Emailing code…";
  try {
    const resp = await fetch(`${API_BASE}/api/blocks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        partnerEmail,
        partnerName,
        label: domain,
        sites: [domain],
        startTime,
        endTime,
      }),
    });
    const data = await resp.json();
    if (!resp.ok) throw new Error(data.error || "Could not create the block.");

    rules.push({ domain, startTime, endTime, enabled: true, blockId: data.blockId, partnerEmail, partnerName });
    await chrome.storage.sync.set({ rules });

    domainInput.value = "";
    partnerEmailInput.value = "";
    partnerNameInput.value = "";
    renderRules(rules);
    showSuccess(`Code emailed to ${partnerName || partnerEmail}. ${domain} is now locked.`);
  } catch (err) {
    showError(err.message.includes("fetch") ? "Can't reach the server. Is it running?" : err.message);
  } finally {
    addBtn.disabled = false;
    addBtn.innerHTML = "Add rule &amp; email code";
  }
});

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
  ));
}

domainInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") partnerEmailInput.focus();
});

loadRules();
