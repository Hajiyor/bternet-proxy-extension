const { evaluateRouteForHost } = globalThis.BTERNET_SHARED;
const { applyLang } = globalThis.BTERNET_I18N;

let currentState = null;
let currentTab = null;
let currentHost = null;
let tabFailures = [];
let selectedQuickTarget = null;
let selectedFailedTarget = null;

const CHECK_SVG = `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`;
const CARET_SVG = `<svg class="ax-menu-caret" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>`;

function closeAllMenus(except = null) {
  document.querySelectorAll(".ax-menu-wrap.open").forEach((el) => {
    if (el !== except) {
      el.classList.remove("open");
      const trig = el.querySelector(".ax-menu-trigger");
      if (trig) trig.setAttribute("aria-expanded", "false");
    }
  });
}

document.addEventListener("click", (e) => {
  if (!e.target.closest(".ax-menu-wrap")) closeAllMenus();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeAllMenus();
});

function createDropdown({ items, value, onChange, openUp = false }) {
  const wrap = document.createElement("div");
  wrap.className = "ax-menu-wrap";

  const selected = items.find((i) => i.value === value) || items[0] || { label: "—", value: "" };

  const trigger = document.createElement("button");
  trigger.type = "button";
  trigger.className = "ax-menu-trigger ax-menu-trigger--sm";
  trigger.setAttribute("aria-haspopup", "menu");
  trigger.setAttribute("aria-expanded", "false");
  trigger.innerHTML = `
    <span class="ax-menu-trigger-label">
      ${selected.dot ? `<span class="dot-sm" style="background:${selected.dot}"></span>` : ""}
      <span></span>
    </span>
    ${CARET_SVG}
  `;
  trigger.querySelector(".ax-menu-trigger-label span:last-child").textContent = selected.label;

  const popover = document.createElement("div");
  popover.className = "ax-menu-popover" + (openUp ? " ax-menu-popover--up" : "");
  popover.setAttribute("role", "menu");

  for (const item of items) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "ax-menu-item" + (item.value === selected.value ? " selected" : "");
    btn.setAttribute("role", "menuitem");
    btn.innerHTML = `
      <span class="ax-menu-item-lead">
        ${item.dot ? `<span class="dot-sm" style="background:${item.dot}"></span>` : ""}
        <span></span>
      </span>
      ${item.value === selected.value ? CHECK_SVG : ""}
    `;
    btn.querySelector(".ax-menu-item-lead span:last-child").textContent = item.label;
    btn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      closeAllMenus();
      onChange(item.value);
    });
    popover.appendChild(btn);
  }

  trigger.addEventListener("click", (ev) => {
    ev.stopPropagation();
    const isOpen = wrap.classList.contains("open");
    closeAllMenus(wrap);
    wrap.classList.toggle("open", !isOpen);
    trigger.setAttribute("aria-expanded", String(!isOpen));
  });

  wrap.appendChild(trigger);
  wrap.appendChild(popover);
  return wrap;
}

function getTargetItems(state, t) {
  const items = (state.profiles || []).map((p) => ({
    value: `profile:${p.id}`,
    label: p.name,
    dot: p.color || "#34d399"
  }));
  items.push({ value: "direct", label: t.modeDirect, dot: "#94a3b8" });
  return items;
}

function getDefaultTarget(state) {
  if (state.activeMode && state.activeMode.startsWith("profile:")) {
    return state.activeMode;
  }
  const first = (state.profiles || [])[0];
  return first ? `profile:${first.id}` : "direct";
}

function applyTheme(state) {
  document.documentElement.setAttribute("data-theme", state.theme || "betrnet");
  document.documentElement.setAttribute("data-accent", state.accent || "green");
}

function activeModeLabel(state, t) {
  const m = state.activeMode || "direct";
  if (m === "direct") return t.statusDirect;
  if (m === "system") return t.statusSystem;
  if (m === "auto_switch") return t.statusAuto;
  if (m.startsWith("profile:")) {
    const id = m.slice("profile:".length);
    const p = (state.profiles || []).find((x) => x.id === id);
    return p ? `${t.statusProfile} ${p.name}` : t.modeProfiles;
  }
  return t.statusDirect;
}

function renderFailedBox(state, t) {
  const box = document.getElementById("failed-box");
  if (!tabFailures || tabFailures.length === 0) {
    box.classList.add("hidden");
    return;
  }
  box.classList.remove("hidden");
  document.getElementById("failed-summary-text").textContent = `${tabFailures.length} ${t.failedResources}`;
  document.getElementById("btn-failed-apply").textContent = t.addAndReload;

  const list = document.getElementById("failed-list");
  list.innerHTML = "";
  const seenBase = new Set();
  for (const item of tabFailures) {
    if (seenBase.has(item.basePattern)) continue;
    seenBase.add(item.basePattern);
    const row = document.createElement("label");
    row.className = "failed-item";
    row.innerHTML = `
      <input type="checkbox" checked data-pattern="" />
      <span class="failed-host mono"></span>
      <span class="failed-count mono">×${item.count}</span>
    `;
    row.querySelector("input").dataset.pattern = item.basePattern;
    row.querySelector(".failed-host").textContent = item.basePattern;
    list.appendChild(row);
  }

  const targetItems = getTargetItems(state, t);
  if (!selectedFailedTarget || !targetItems.some((i) => i.value === selectedFailedTarget)) {
    selectedFailedTarget = getDefaultTarget(state);
  }

  const ddSlot = document.getElementById("dd-failed-target");
  ddSlot.innerHTML = "";
  ddSlot.appendChild(
    createDropdown({
      items: targetItems,
      value: selectedFailedTarget,
      onChange: (val) => {
        selectedFailedTarget = val;
        renderFailedBox(currentState, applyLang(currentState.lang || "fa"));
      }
    })
  );
}

function render(state) {
  currentState = state;
  applyTheme(state);
  const t = applyLang(state.lang || "fa");

  document.getElementById("active-status-text").textContent = activeModeLabel(state, t);
  document.getElementById("lbl-main-modes").textContent = t.mainModes;
  document.getElementById("lbl-direct").textContent = t.modeDirect;
  document.getElementById("lbl-system").textContent = t.modeSystem;
  document.getElementById("lbl-auto").textContent = t.modeAuto;
  document.getElementById("lbl-profiles").textContent = t.modeProfiles;
  document.getElementById("btn-add-profile").textContent = t.newProfile;
  document.getElementById("btn-quick-apply").textContent = t.addRule;

  // Built-in mode buttons
  document.querySelectorAll(".mode-row[data-mode]").forEach((btn) => {
    const isActive = btn.dataset.mode === state.activeMode;
    btn.classList.toggle("active", isActive);
    btn.setAttribute("aria-checked", isActive ? "true" : "false");
  });

  // Compact Auto Switch rule count
  const rulesCount = (state.autoSwitch.rules || []).length;
  document.getElementById("auto-switch-sub").textContent = `${rulesCount} ${t.rulesCount}`;

  // Custom profiles list (single-line compact)
  const list = document.getElementById("profiles-list");
  list.innerHTML = "";
  if (!state.profiles || state.profiles.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty-profiles-hint";
    empty.textContent = t.emptyProfiles;
    list.appendChild(empty);
  }
  for (const prof of state.profiles || []) {
    const modeKey = `profile:${prof.id}`;
    const isActive = state.activeMode === modeKey;
    const btn = document.createElement("button");
    btn.className = "mode-row" + (isActive ? " active" : "");
    btn.setAttribute("role", "menuitemradio");
    btn.setAttribute("aria-checked", isActive ? "true" : "false");
    btn.innerHTML = `
      <span class="mode-icon" aria-hidden="true">
        <span class="profile-dot" style="background:${prof.color || "#34d399"}"></span>
      </span>
      <span class="mode-title"></span>
      <span class="mode-meta mono"></span>
      <span class="mode-check" aria-hidden="true">${CHECK_SVG}</span>
    `;
    btn.querySelector(".mode-title").textContent = prof.name;
    btn.querySelector(".mode-meta").textContent = `:${prof.port}`;
    btn.addEventListener("click", () => setActiveMode(modeKey));
    list.appendChild(btn);
  }

  // Failed resources box
  renderFailedBox(state, t);

  // Quick current-site strip (choose ANY profile + Add)
  const quickCard = document.getElementById("quick-site-card");
  if (currentHost) {
    quickCard.classList.remove("hidden");
    document.getElementById("quick-host").textContent = currentHost;
    const evalRes = evaluateRouteForHost(state, currentHost, currentTab && currentTab.url);
    const badge = document.getElementById("quick-route-badge");
    if (evalRes.target === "direct") {
      badge.textContent = evalRes.reason === "iran_direct" ? t.routeIranDirect : t.routeDirect;
    } else if (evalRes.target && evalRes.target.startsWith("profile:")) {
      const id = evalRes.target.slice("profile:".length);
      const p = (state.profiles || []).find((x) => x.id === id);
      badge.textContent = p ? p.name : t.openWithProxy;
    } else {
      badge.textContent = t.routeDirect;
    }

    const targetItems = getTargetItems(state, t);
    if (!selectedQuickTarget || !targetItems.some((i) => i.value === selectedQuickTarget)) {
      selectedQuickTarget = getDefaultTarget(state);
    }

    const quickDdSlot = document.getElementById("dd-quick-target");
    quickDdSlot.innerHTML = "";
    quickDdSlot.appendChild(
      createDropdown({
        items: targetItems,
        value: selectedQuickTarget,
        openUp: true,
        onChange: (val) => {
          selectedQuickTarget = val;
          render(currentState);
        }
      })
    );
  } else {
    quickCard.classList.add("hidden");
  }
}

async function setActiveMode(mode) {
  const res = await chrome.runtime.sendMessage({ type: "SET_ACTIVE", mode });
  if (res && res.ok) {
    render(res.state);
  }
}

async function quickRoute(target) {
  if (!currentHost || !target) return;
  const parts = currentHost.split(".");
  const baseDomain = parts.length >= 2 ? parts.slice(-2).join(".") : currentHost;
  const pattern = `*.${baseDomain}`;
  const res = await chrome.runtime.sendMessage({
    type: "QUICK_ADD_RULE",
    pattern,
    target,
    tabId: currentTab ? currentTab.id : undefined
  });
  if (res && res.ok) {
    tabFailures = [];
    render(res.state);
    if (currentTab && currentTab.id) {
      chrome.tabs.reload(currentTab.id);
    }
  }
}

async function applyFailedRules() {
  const checked = Array.from(document.querySelectorAll("#failed-list input[type='checkbox']:checked"))
    .map((el) => el.dataset.pattern)
    .filter(Boolean);
  if (checked.length === 0) return;

  const target = selectedFailedTarget || getDefaultTarget(currentState);
  const res = await chrome.runtime.sendMessage({
    type: "BATCH_ADD_RULES",
    patterns: checked,
    target,
    switchToAuto: true,
    tabId: currentTab ? currentTab.id : undefined
  });
  if (res && res.ok) {
    tabFailures = [];
    render(res.state);
    if (currentTab && currentTab.id) {
      chrome.tabs.reload(currentTab.id);
    }
  }
}

async function init() {
  // Bind static UI listeners immediately so Settings / Add Profile always work
  document.querySelectorAll(".mode-row[data-mode]").forEach((btn) => {
    btn.addEventListener("click", () => setActiveMode(btn.dataset.mode));
  });

  document.getElementById("btn-options").addEventListener("click", () => {
    if (chrome.runtime.openOptionsPage) {
      chrome.runtime.openOptionsPage();
    } else {
      chrome.tabs.create({ url: chrome.runtime.getURL("options.html") });
    }
  });

  document.getElementById("btn-add-profile").addEventListener("click", () => {
    chrome.tabs.create({ url: chrome.runtime.getURL("options.html#new-profile") });
  });

  document.getElementById("btn-quick-apply").addEventListener("click", () => {
    const target = selectedQuickTarget || getDefaultTarget(currentState);
    quickRoute(target);
  });

  document.getElementById("btn-toggle-failed").addEventListener("click", () => {
    const box = document.getElementById("failed-box");
    const drawer = document.getElementById("failed-drawer");
    const trig = document.getElementById("btn-toggle-failed");
    const opening = drawer.classList.contains("hidden");
    drawer.classList.toggle("hidden", !opening);
    box.classList.toggle("open", opening);
    trig.setAttribute("aria-expanded", String(opening));
  });

  document.getElementById("btn-failed-apply").addEventListener("click", () => {
    applyFailedRules();
  });

  try {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tabs && tabs[0] && tabs[0].url) {
      currentTab = tabs[0];
      const u = new URL(tabs[0].url);
      if (u.protocol === "http:" || u.protocol === "https:") {
        currentHost = u.hostname;
      }
    }
  } catch {}

  if (currentTab && typeof currentTab.id === "number") {
    try {
      const fRes = await chrome.runtime.sendMessage({ type: "GET_TAB_FAILURES", tabId: currentTab.id });
      if (fRes && fRes.ok && Array.isArray(fRes.failures)) {
        tabFailures = fRes.failures;
      }
    } catch {}
  }

  try {
    const res = await chrome.runtime.sendMessage({ type: "GET_STATE" });
    if (res && res.ok && res.state) {
      render(res.state);
      return;
    }
  } catch {}

  // Fallback directly to storage/default if service worker was waking up
  try {
    const data = await chrome.storage.local.get("bternet_proxy_state_v1");
    const fallback = (data && data.bternet_proxy_state_v1) || globalThis.BTERNET_SHARED.DEFAULT_STATE;
    render(fallback);
  } catch {
    render(globalThis.BTERNET_SHARED.DEFAULT_STATE);
  }
}

init();
