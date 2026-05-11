const API_BASE = "http://localhost:5000/api";
const SYNC_INTERVAL_MS = 30 * 1000;

let activeDomain = "";
let activeTabId = null;
let startedAt = Date.now();
let authToken = "";
let preferences = {
  blockedSites: [],
  productiveSites: [],
  dailyGoalMinutes: 240,
};

function normalizeDomain(value = "") {
  return value
    .replace(/^https?:\/\//i, "")
    .replace(/^www\./i, "")
    .split("/")[0]
    .toLowerCase();
}

function getDateKey() {
  return new Date().toISOString().slice(0, 10);
}

function isTrackableUrl(url = "") {
  return /^https?:\/\//.test(url) && !url.includes("localhost:5000");
}

function matchesDomain(domain, list) {
  return list.some((item) => domain === item || domain.endsWith(`.${item}`));
}

async function loadSession() {
  const data = await chrome.storage.local.get(["authToken", "preferences"]);
  authToken = data.authToken || "";
  preferences = data.preferences || preferences;
}

async function fetchPreferences() {
  if (!authToken) return;

  try {
    const response = await fetch(`${API_BASE}/preferences`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });

    if (!response.ok) return;
    preferences = await response.json();
    await chrome.storage.local.set({ preferences });
  } catch {
    // Keep the last synced preferences for offline blocking.
  }
}

async function addLocalTime(domain, seconds) {
  if (!domain || seconds <= 0) return;

  const { pendingTime = [], todayTotals = {} } = await chrome.storage.local.get([
    "pendingTime",
    "todayTotals",
  ]);

  pendingTime.push({ domain, seconds, date: getDateKey() });
  todayTotals[domain] = (todayTotals[domain] || 0) + seconds;

  await chrome.storage.local.set({
    pendingTime,
    todayTotals,
    currentDomain: domain,
    currentSeconds: todayTotals[domain],
  });
}

async function captureActiveTime() {
  if (!activeDomain) return;

  const seconds = Math.floor((Date.now() - startedAt) / 1000);
  startedAt = Date.now();

  if (seconds > 0) {
    await addLocalTime(activeDomain, seconds);
  }
}

async function syncPendingTime() {
  if (!authToken) return;

  const { pendingTime = [] } = await chrome.storage.local.get("pendingTime");
  if (!pendingTime.length) return;

  try {
    const response = await fetch(`${API_BASE}/tracking/sync`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ entries: pendingTime }),
    });

    if (response.ok) {
      await chrome.storage.local.set({ pendingTime: [] });
    }
  } catch {
    // Retry on the next interval.
  }
}

function blockIfNeeded(tabId, url) {
  if (!isTrackableUrl(url)) return;

  const domain = normalizeDomain(url);
  if (!matchesDomain(domain, preferences.blockedSites || [])) return;

  const blockedUrl = chrome.runtime.getURL(`blocked.html?site=${encodeURIComponent(domain)}`);
  chrome.tabs.update(tabId, { url: blockedUrl });
}

async function setActiveTab(tab) {
  await captureActiveTime();

  activeTabId = tab?.id || null;
  activeDomain = tab?.url && isTrackableUrl(tab.url) ? normalizeDomain(tab.url) : "";
  startedAt = Date.now();

  if (tab?.id && tab?.url) {
    blockIfNeeded(tab.id, tab.url);
  }
}

chrome.runtime.onInstalled.addListener(async () => {
  await loadSession();
  await fetchPreferences();
});

chrome.runtime.onStartup.addListener(async () => {
  await loadSession();
  await fetchPreferences();
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;
  if (changes.authToken) authToken = changes.authToken.newValue || "";
  if (changes.preferences) preferences = changes.preferences.newValue || preferences;
});

chrome.tabs.onActivated.addListener(async ({ tabId }) => {
  const tab = await chrome.tabs.get(tabId);
  await setActiveTab(tab);
});

chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (changeInfo.status !== "complete" || tabId !== activeTabId) return;
  await setActiveTab(tab);
});

chrome.windows.onFocusChanged.addListener(async (windowId) => {
  if (windowId === chrome.windows.WINDOW_ID_NONE) {
    await captureActiveTime();
    activeDomain = "";
    return;
  }

  const tabs = await chrome.tabs.query({ active: true, windowId });
  await setActiveTab(tabs[0]);
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === "SYNC_NOW") {
    captureActiveTime()
      .then(syncPendingTime)
      .then(fetchPreferences)
      .then(() => sendResponse({ ok: true }))
      .catch(() => sendResponse({ ok: false }));
    return true;
  }

  if (message.type === "REFRESH_PREFERENCES") {
    fetchPreferences().then(() => sendResponse({ ok: true }));
    return true;
  }

  return false;
});

loadSession().then(async () => {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  await setActiveTab(tabs[0]);
});

setInterval(() => {
  captureActiveTime().then(syncPendingTime);
}, SYNC_INTERVAL_MS);
