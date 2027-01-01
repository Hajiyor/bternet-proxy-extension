// BterNet Proxy Switcher — Manifest V3 Background Service Worker (Chrome + Firefox)
if (typeof importScripts === "function") {
  importScripts("iran_domains.js", "shared.js");
}

const { DEFAULT_STATE, buildPacScript, evaluateRouteForHost } = globalThis.BTERNET_SHARED;
let cachedState = null;
const STORAGE_KEY = "bternet_proxy_state_v1";
const FAILURES_KEY = "bternet_tab_failures_v1";

// In-memory map: tabId (string) -> { [hostname]: { count, error } }
const tabFailures = new Map();

const IGNORED_ERRORS = new Set([
  "net::ERR_ABORTED",
  "net::ERR_BLOCKED_BY_CLIENT",
  "net::ERR_BLOCKED_BY_RESPONSE",
  "net::ERR_CACHE_MISS",
  "net::ERR_FILE_NOT_FOUND",
  "net::ERR_HTTP_RESPONSE_CODE_FAILURE"
]);

async function loadState() {
  const data = await chrome.storage.local.get(STORAGE_KEY);
  if (!data || !data[STORAGE_KEY]) {
    const initial = structuredClone(DEFAULT_STATE);
    await chrome.storage.local.set({ [STORAGE_KEY]: initial });
    return initial;
  }
  return {
    ...structuredClone(DEFAULT_STATE),
    ...data[STORAGE_KEY],
    autoSwitch: {
      ...structuredClone(DEFAULT_STATE.autoSwitch),
      ...(data[STORAGE_KEY].autoSwitch || {})
    }
  };
}

async function saveState(nextState) {
  await chrome.storage.local.set({ [STORAGE_KEY]: nextState });
  await applyProxy(nextState);
  return nextState;
}

function getModeBadgeMeta(state) {
  const mode = state.activeMode || "direct";
  if (mode === "direct") return { text: "DIR", color: "#64748b" };
  if (mode === "system") return { text: "SYS", color: "#f59e0b" };
  if (mode === "auto_switch") return { text: "AUTO", color: "#06b6d4" };
  if (mode.startsWith("profile:")) {
    const id = mode.slice("profile:".length);
    const p = (state.profiles || []).find((x) => x.id === id);
    return {
      text: p ? p.name.slice(0, 4).toUpperCase() : "VPN",
      color: (p && p.color) || "#10b981"
    };
  }
  return { text: "DIR", color: "#64748b" };
}

async function updateBadge(state) {
  const { text, color } = getModeBadgeMeta(state);
  await chrome.action.setBadgeText({ text });
  await chrome.action.setBadgeBackgroundColor({ color });
  if (chrome.action.setBadgeTextColor) {
    await chrome.action.setBadgeTextColor({ color: "#ffffff" });
  }
}

async function setTabFailureBadge(tabId, count) {
  try {
    if (count > 0) {
      await chrome.action.setBadgeText({ tabId, text: count > 99 ? "99+" : String(count) });
      await chrome.action.setBadgeBackgroundColor({ tabId, color: "#d97706" });
      if (chrome.action.setBadgeTextColor) {
        await chrome.action.setBadgeTextColor({ tabId, color: "#ffffff" });
      }
    } else {
      const state = await loadState();
      const { text, color } = getModeBadgeMeta(state);
      await chrome.action.setBadgeText({ tabId, text });
      await chrome.action.setBadgeBackgroundColor({ tabId, color });
    }
  } catch {}
}

async function persistTabFailures() {
  if (!chrome.storage.session) return;
  try {
    const obj = {};
    for (const [k, v] of tabFailures.entries()) {
      obj[k] = v;
    }
    await chrome.storage.session.set({ [FAILURES_KEY]: obj });
  } catch {}
}

async function getFailuresForTab(tabId) {
  const key = String(tabId);
  let rec = tabFailures.get(key);
  if (!rec && chrome.storage.session) {
    try {
      const data = await chrome.storage.session.get(FAILURES_KEY);
      if (data && data[FAILURES_KEY] && data[FAILURES_KEY][key]) {
        rec = data[FAILURES_KEY][key];
        tabFailures.set(key, rec);
      }
    } catch {}
  }
  if (!rec) return [];
  return Object.entries(rec)
    .map(([host, info]) => {
      const parts = host.split(".");
      const base = parts.length >= 2 ? parts.slice(-2).join(".") : host;
      return {
        host,
        basePattern: `*.${base}`,
        count: info.count || 1,
        error: info.error || ""
      };
    })
    .sort((a, b) => b.count - a.count);
}

async function clearFailuresForTab(tabId) {
  const key = String(tabId);
  if (tabFailures.has(key)) {
    tabFailures.delete(key);
    await persistTabFailures();
  }
  await setTabFailureBadge(tabId, 0);
}

// Track failed network requests per tab
if (chrome.webRequest && chrome.webRequest.onErrorOccurred) {
  chrome.webRequest.onErrorOccurred.addListener(
    (details) => {
      if (typeof details.tabId !== "number" || details.tabId < 0) return;
      if (IGNORED_ERRORS.has(details.error)) return;
      let host = "";
      try {
        const u = new URL(details.url);
        if (u.protocol !== "http:" && u.protocol !== "https:") return;
        host = u.hostname.toLowerCase();
      } catch {
        return;
      }
      if (!host || host === "localhost" || host === "127.0.0.1") return;

      const key = String(details.tabId);
      let rec = tabFailures.get(key);
      if (!rec) {
        rec = {};
        tabFailures.set(key, rec);
      }
      if (!rec[host]) {
        rec[host] = { count: 1, error: details.error || "" };
      } else {
        rec[host].count += 1;
        rec[host].error = details.error || rec[host].error;
      }
      const uniqueHosts = Object.keys(rec).length;
      setTabFailureBadge(details.tabId, uniqueHosts);
      persistTabFailures();
    },
    { urls: ["<all_urls>"] }
  );
}

chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.status === "loading" && changeInfo.url) {
    clearFailuresForTab(tabId);
  }
});

chrome.tabs.onRemoved.addListener((tabId) => {
  const key = String(tabId);
  if (tabFailures.has(key)) {
    tabFailures.delete(key);
    persistTabFailures();
  }
});

async function applyProxy(state) {
  cachedState = state;
  const mode = state.activeMode || "direct";

  // Firefox uses browser.proxy.onRequest instead of chrome.proxy.settings
  if (!chrome.proxy || !chrome.proxy.settings) {
    await updateBadge(state);
    return;
  }

  let config;

  if (mode === "direct") {
    config = { mode: "direct" };
  } else if (mode === "system") {
    config = { mode: "system" };
  } else if (mode === "auto_switch") {
    config = {
      mode: "pac_script",
      pacScript: {
        data: buildPacScript(state),
        mandatory: false
      }
    };
  } else if (mode.startsWith("profile:")) {
    const id = mode.slice("profile:".length);
    const profile = (state.profiles || []).find((p) => p.id === id);
    if (!profile || !profile.host || !profile.port) {
      config = { mode: "direct" };
    } else {
      const bypassList = (profile.bypassList || ["127.0.0.1", "[::1]", "localhost", "<local>"])
        .map((s) => s.trim())
        .filter(Boolean);
      const defProxy = {
        scheme: (profile.scheme || "socks5").toLowerCase(),
        host: profile.host.trim(),
        port: Number(profile.port)
      };
      const sc = profile.schemes || {};
      const hasCustomSchemes = Boolean(
        (sc.http && sc.http.scheme && sc.http.host && sc.http.port) ||
        (sc.https && sc.https.scheme && sc.https.host && sc.https.port) ||
        (sc.ftp && sc.ftp.scheme && sc.ftp.host && sc.ftp.port)
      );
      if (hasCustomSchemes) {
        const toRule = (s) =>
          s && s.scheme && s.host && s.port
            ? { scheme: s.scheme.toLowerCase(), host: s.host.trim(), port: Number(s.port) }
            : defProxy;
        config = {
          mode: "fixed_servers",
          rules: {
            fallbackProxy: defProxy,
            proxyForHttp: toRule(sc.http),
            proxyForHttps: toRule(sc.https),
            proxyForFtp: toRule(sc.ftp),
            bypassList
          }
        };
      } else {
        config = {
          mode: "fixed_servers",
          rules: {
            singleProxy: defProxy,
            bypassList
          }
        };
      }
    }
  } else {
    config = { mode: "system" };
  }

  await chrome.proxy.settings.set({ value: config, scope: "regular" });
  await updateBadge(state);
}

// Firefox WebExtension proxy.onRequest fallback
if (typeof browser !== "undefined" && browser.proxy && browser.proxy.onRequest && (!chrome.proxy || !chrome.proxy.settings)) {
  const toFirefoxProxy = (spec) => {
    if (!spec || !spec.host || !spec.port) return { type: "direct" };
    const s = (spec.scheme || "socks5").toLowerCase();
    const type = s === "socks5" ? "socks" : s === "socks4" ? "socks4" : s === "https" ? "https" : "http";
    return {
      type,
      host: spec.host.trim(),
      port: Number(spec.port),
      proxyDNS: type === "socks"
    };
  };

  const resolveFirefoxProfile = (prof, url) => {
    if (!prof) return { type: "direct" };
    const sc = prof.schemes || {};
    if (url.startsWith("https://") && sc.https && sc.https.scheme) return toFirefoxProxy(sc.https);
    if (url.startsWith("http://") && sc.http && sc.http.scheme) return toFirefoxProxy(sc.http);
    if (url.startsWith("ftp://") && sc.ftp && sc.ftp.scheme) return toFirefoxProxy(sc.ftp);
    return toFirefoxProxy({ scheme: prof.scheme, host: prof.host, port: prof.port });
  };

  browser.proxy.onRequest.addListener(
    async (details) => {
      const st = cachedState || (await loadState());
      cachedState = st;
      const mode = st.activeMode || "direct";
      if (mode === "direct" || mode === "system") return { type: "direct" };
      let host = "";
      try {
        host = new URL(details.url).hostname.toLowerCase();
      } catch {
        return { type: "direct" };
      }
      if (!host || host === "localhost" || host === "127.0.0.1" || host === "::1") {
        return { type: "direct" };
      }
      if (mode.startsWith("profile:")) {
        const id = mode.slice("profile:".length);
        const prof = (st.profiles || []).find((p) => p.id === id);
        return resolveFirefoxProfile(prof, details.url);
      }
      if (mode === "auto_switch") {
        const evalRes = evaluateRouteForHost(st, host, details.url);
        if (evalRes.target && evalRes.target.startsWith("profile:")) {
          const id = evalRes.target.slice("profile:".length);
          const prof = (st.profiles || []).find((p) => p.id === id);
          return resolveFirefoxProfile(prof, details.url);
        }
      }
      return { type: "direct" };
    },
    { urls: ["<all_urls>"] }
  );
}

chrome.runtime.onInstalled.addListener(async () => {
  const state = await loadState();
  await applyProxy(state);
});

chrome.runtime.onStartup.addListener(async () => {
  const state = await loadState();
  await applyProxy(state);
});

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  (async () => {
    if (!msg || !msg.type) {
      sendResponse({ ok: false, error: "Invalid message" });
      return;
    }

    if (msg.type === "GET_STATE") {
      const state = await loadState();
      sendResponse({ ok: true, state });
      return;
    }

    if (msg.type === "GET_TAB_FAILURES") {
      const failures = typeof msg.tabId === "number" ? await getFailuresForTab(msg.tabId) : [];
      sendResponse({ ok: true, failures });
      return;
    }

    if (msg.type === "SET_ACTIVE") {
      const state = await loadState();
      state.activeMode = msg.mode;
      await saveState(state);
      sendResponse({ ok: true, state });
      return;
    }

    if (msg.type === "SAVE_STATE") {
      const saved = await saveState(msg.state);
      sendResponse({ ok: true, state: saved });
      return;
    }

    if (msg.type === "QUICK_ADD_RULE") {
      const state = await loadState();
      const pattern = msg.pattern;
      const target = msg.target;
      const rules = state.autoSwitch.rules || [];
      const existingIdx = rules.findIndex(
        (r) => r.type === "host_wildcard" && r.pattern.toLowerCase() === pattern.toLowerCase()
      );
      if (existingIdx >= 0) {
        rules[existingIdx].target = target;
      } else {
        rules.unshift({
          id: "r_" + Date.now(),
          type: "host_wildcard",
          pattern,
          target
        });
      }
      state.autoSwitch.rules = rules;
      state.activeMode = "auto_switch";
      await saveState(state);
      if (typeof msg.tabId === "number") {
        await clearFailuresForTab(msg.tabId);
      }
      sendResponse({ ok: true, state });
      return;
    }

    if (msg.type === "BATCH_ADD_RULES") {
      const state = await loadState();
      const patterns = Array.isArray(msg.patterns) ? msg.patterns : [];
      const target = msg.target || "direct";
      const rules = state.autoSwitch.rules || [];
      let added = 0;

      for (const rawPat of patterns) {
        const pattern = String(rawPat || "").trim();
        if (!pattern) continue;
        const existingIdx = rules.findIndex(
          (r) => r.type === "host_wildcard" && r.pattern.toLowerCase() === pattern.toLowerCase()
        );
        if (existingIdx >= 0) {
          rules[existingIdx].target = target;
        } else {
          rules.unshift({
            id: "r_" + Date.now() + "_" + added,
            type: "host_wildcard",
            pattern,
            target
          });
        }
        added++;
      }

      state.autoSwitch.rules = rules;
      if (msg.switchToAuto !== false) {
        state.activeMode = "auto_switch";
      }
      await saveState(state);
      if (typeof msg.tabId === "number") {
        await clearFailuresForTab(msg.tabId);
      }
      sendResponse({ ok: true, state, added });
      return;
    }

    sendResponse({ ok: false, error: "Unknown message type" });
  })().catch((err) => {
    sendResponse({ ok: false, error: String(err) });
  });
  return true;
});
