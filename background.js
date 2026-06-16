chrome.webNavigation.onBeforeNavigate.addListener(async (details) => {
  if (details.frameId !== 0) return;

  const { rules = [] } = await chrome.storage.sync.get("rules");
  const url = new URL(details.url);
  const hostname = url.hostname.replace(/^www\./, "");

  const now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  for (const rule of rules) {
    if (!rule.enabled) continue;

    const domainMatch =
      hostname === rule.domain || hostname.endsWith("." + rule.domain);
    if (!domainMatch) continue;

    const start = timeToMinutes(rule.startTime);
    const end = timeToMinutes(rule.endTime);

    const blocked =
      start <= end
        ? currentMinutes >= start && currentMinutes < end
        : currentMinutes >= start || currentMinutes < end;

    if (blocked) {
      const encodedUrl = encodeURIComponent(details.url);
      const blockedUrl = chrome.runtime.getURL(
        `blocked.html?site=${encodeURIComponent(rule.domain)}&url=${encodedUrl}`
      );
      chrome.tabs.update(details.tabId, { url: blockedUrl });
      return;
    }
  }
});

function timeToMinutes(timeStr) {
  const [h, m] = timeStr.split(":").map(Number);
  return h * 60 + m;
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.sync.get("rules", ({ rules }) => {
    if (!rules) chrome.storage.sync.set({ rules: [] });
  });
});
