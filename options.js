const { DEFAULT_STATE, POPULAR_VPN_PRESET, buildPacScript, importBackupData, exportBackupData } = globalThis.BTERNET_SHARED;
const { applyLang } = globalThis.BTERNET_I18N;

const PROFILE_COLORS = ["#6ee7b7", "#7dd3fc", "#fcd34d", "#c4b5fd", "#fda4af", "#5eead4"];

const SVG = {
  caret: `<svg class="ax-menu-caret" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>`,
  check: `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`,
  up: `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 15l-6-6-6 6"/></svg>`,
  down: `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>`,
  trash: `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 7h15M9.5 7V5a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v2M6.5 7l1 12.5a1.5 1.5 0 0 0 1.5 1.5h6a1.5 1.5 0 0 0 1.5-1.5L17.5 7"/></svg>`,
  plus: `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>`,
  globe: `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>`
};

let state = null;
let activeTab = "routing";
let selectedProfileId = null;
let isDirty = false;
let newRuleType = "host_wildcard";
let newRuleTarget = null;
let selectedRuleIds = new Set();
let bulkTarget = null;

function tr() {
  return applyLang((state && state.lang) || "fa");
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function showToast(msg, isError = false) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.style.color = isError ? "var(--danger)" : "var(--ink)";
  el.classList.remove("hidden");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.add("hidden"), 2200);
}

function closeAllMenus(except = null) {
  document.querySelectorAll(".ax-menu-wrap.open").forEach((el) => {
    if (el !== except) el.classList.remove("open");
  });
}

document.addEventListener("click", () => closeAllMenus());
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeAllMenus();
});

/** Astryx-style DropdownMenu component (role="menu" / role="menuitem") */
function createDropdown({ options, value, onChange, small = false, leadingHtml = "" }) {
  const wrap = document.createElement("div");
  wrap.className = "ax-menu-wrap";

  const selected = options.find((o) => o.value === value) || options[0];

  const trigger = document.createElement("button");
  trigger.type = "button";
  trigger.className = "ax-menu-trigger" + (small ? " ax-menu-trigger--sm" : "");
  trigger.setAttribute("aria-haspopup", "menu");
  trigger.setAttribute("aria-expanded", "false");

  const lead = selected && selected.dot
    ? `<span class="dot" style="background:${selected.dot}"></span>`
    : leadingHtml;

  trigger.innerHTML = `
    <span class="ax-menu-trigger-label">${lead}<span>${escapeHtml(selected ? selected.label : "")}</span></span>
    ${SVG.caret}
  `;

  const popover = document.createElement("div");
  popover.className = "ax-menu-popover";
  popover.setAttribute("role", "menu");

  for (const opt of options) {
    const item = document.createElement("button");
    item.type = "button";
    item.className = "ax-menu-item" + (opt.value === value ? " selected" : "");
    item.setAttribute("role", "menuitem");
    const optDot = opt.dot ? `<span class="dot" style="background:${opt.dot}"></span>` : "";
    item.innerHTML = `
      <span class="ax-menu-item-lead">${optDot}<span>${escapeHtml(opt.label)}</span></span>
      ${opt.value === value ? SVG.check : ""}
    `;
    item.addEventListener("click", (e) => {
      e.stopPropagation();
      wrap.classList.remove("open");
      trigger.setAttribute("aria-expanded", "false");
      if (opt.value !== value) onChange(opt.value);
    });
    popover.appendChild(item);
  }

  trigger.addEventListener("click", (e) => {
    e.stopPropagation();
    const willOpen = !wrap.classList.contains("open");
    closeAllMenus(wrap);
    wrap.classList.toggle("open", willOpen);
    trigger.setAttribute("aria-expanded", String(willOpen));
  });

  wrap.appendChild(trigger);
  wrap.appendChild(popover);
  return wrap;
}

function targetOptions() {
  const t = tr();
  const opts = [{ value: "direct", label: t.modeDirect, dot: "#94a3b8" }];
  for (const p of state.profiles || []) {
    opts.push({ value: `profile:${p.id}`, label: p.name, dot: p.color || "#6ee7b7" });
  }
  return opts;
}

function ruleTypeOptions() {
  const t = tr();
  return [
    { value: "host_wildcard", label: t.ruleTypeHost },
    { value: "url_wildcard", label: t.ruleTypeUrl },
    { value: "regex", label: t.ruleTypeRegex }
  ];
}

function markDirty(dirty = true) {
  isDirty = dirty;
  const btn = document.getElementById("btn-save");
  const lbl = document.getElementById("btn-save-label");
  const t = tr();
  lbl.textContent = t.saveBtn;
  // Single primary CTA per view: Save elevates to primary only when there are unsaved changes
  btn.classList.toggle("ax-btn--primary", dirty);
  btn.classList.toggle("ax-btn--secondary", !dirty);
}

function applyTheme() {
  document.documentElement.setAttribute("data-theme", state.theme || "betrnet");
  document.documentElement.setAttribute("data-accent", state.accent || "green");
}

function activeModeLabel() {
  const t = tr();
  const m = state.activeMode || "direct";
  if (m === "direct") return t.modeDirect;
  if (m === "system") return t.modeSystem;
  if (m === "auto_switch") return t.modeAuto;
  if (m.startsWith("profile:")) {
    const id = m.slice("profile:".length);
    const p = (state.profiles || []).find((x) => x.id === id);
    return p ? p.name : t.modeProfiles;
  }
  return t.modeDirect;
}

function renderTopbar() {
  const t = tr();
  document.getElementById("t-app-name").textContent = t.appName;
  document.getElementById("active-label").textContent = activeModeLabel();
  document.getElementById("status-dot").style.background =
    state.activeMode === "system" ? "var(--signal-warn)" : "var(--accent)";

  document.querySelector("#tab-routing .tab-label").textContent = t.tabRouting;
  document.querySelector("#tab-profiles .tab-label").textContent = t.tabProfiles;
  document.querySelector("#tab-appearance .tab-label").textContent = t.tabAppearance;
  document.querySelector("#tab-backup .tab-label").textContent = t.tabBackup;

  document.querySelectorAll("#top-nav .ax-tab").forEach((btn) => {
    const isAct = btn.dataset.tab === activeTab;
    btn.classList.toggle("active", isAct);
    btn.setAttribute("aria-selected", String(isAct));
  });

  const langMount = document.getElementById("lang-menu-mount");
  langMount.innerHTML = "";
  langMount.appendChild(
    createDropdown({
      small: true,
      leadingHtml: SVG.globe,
      value: state.lang || "fa",
      options: [
        { value: "fa", label: "فارسی" },
        { value: "en", label: "English" },
        { value: "ru", label: "Русский" },
        { value: "zh", label: "中文" }
      ],
      onChange: async (lang) => {
        state.lang = lang;
        await saveAll();
      }
    })
  );

  markDirty(isDirty);
}

function renderRouting(main) {
  const t = tr();
  const rules = state.autoSwitch.rules || [];
  const tOpts = targetOptions();
  const rtOpts = ruleTypeOptions();
  if (!newRuleTarget || !tOpts.some((o) => o.value === newRuleTarget)) {
    newRuleTarget = state.profiles[0] ? `profile:${state.profiles[0].id}` : "direct";
  }
  if (!bulkTarget || !tOpts.some((o) => o.value === bulkTarget)) {
    bulkTarget = state.profiles[0] ? `profile:${state.profiles[0].id}` : "direct";
  }
  // Prune stale selected rule IDs
  const validIds = new Set(rules.map((r) => r.id));
  for (const id of Array.from(selectedRuleIds)) {
    if (!validIds.has(id)) selectedRuleIds.delete(id);
  }
  const allSelected = rules.length > 0 && selectedRuleIds.size === rules.length;
  const someSelected = selectedRuleIds.size > 0;

  const isAutoActive = state.activeMode === "auto_switch";

  main.innerHTML = `
    <div class="view-head">
      <div class="view-title">${escapeHtml(t.routingTitle)}</div>
      <div class="btn-row">
        <button class="ax-btn ax-btn--secondary ax-btn--sm" id="btn-add-popular">${escapeHtml(t.addPopular)}</button>
        <button class="ax-btn ${isAutoActive ? "ax-btn--ghost" : "ax-btn--primary"} ax-btn--sm" id="btn-activate-auto">${escapeHtml(t.activateAuto)}</button>
      </div>
    </div>

    <div class="ruled-group">
      <div class="ruled-row">
        <div>
          <div class="row-title">${escapeHtml(t.iranDirectTitle)}</div>
          <div class="row-desc">${escapeHtml(t.iranDirectDesc)}</div>
        </div>
        <label class="switch">
          <input type="checkbox" id="chk-iran-direct" ${state.autoSwitch.iranDirect ? "checked" : ""} />
          <span class="slider"></span>
        </label>
      </div>
      <div class="ruled-row">
        <div>
          <div class="row-title">${escapeHtml(t.defaultRouteTitle)}</div>
          <div class="row-desc">${escapeHtml(t.defaultRouteDesc)}</div>
        </div>
        <div id="default-target-mount" style="width:168px;"></div>
      </div>
    </div>

    <div class="composer">
      <div id="new-rule-type-mount"></div>
      <input type="text" id="new-rule-pattern" class="ax-input mono" placeholder="${escapeHtml(t.patternPlaceholder)}" />
      <div id="new-rule-target-mount"></div>
      <button class="ax-btn ax-btn--secondary" id="btn-add-rule">${SVG.plus}<span>${escapeHtml(t.addRule)}</span></button>
    </div>

    <div class="rules-wrap">
      <div class="rules-bar">
        <div class="rules-bar-left">
          <label class="select-all-lbl">
            <input type="checkbox" class="rule-chk" id="chk-select-all" ${allSelected ? "checked" : ""} ${rules.length === 0 ? "disabled" : ""} />
            <span>${escapeHtml(t.selectAll)}</span>
          </label>
          <span class="rules-count">${escapeHtml(t.rulesHeader)} · ${rules.length}</span>
        </div>
        ${someSelected ? `
          <div class="bulk-bar">
            <span class="bulk-count">${selectedRuleIds.size} ${escapeHtml(t.selectedCount)}</span>
            <div id="bulk-target-mount" style="width:146px;"></div>
            <button class="ax-btn ax-btn--primary ax-btn--sm" id="btn-bulk-apply">${escapeHtml(t.applySelected)}</button>
            <button class="ax-btn ax-btn--ghost-danger ax-btn--sm" id="btn-bulk-del">${escapeHtml(t.deleteSelected)}</button>
          </div>
        ` : `
          <button class="ax-btn ax-btn--ghost-danger ax-btn--sm" id="btn-clear-rules">${escapeHtml(t.clearAll)}</button>
        `}
      </div>
      <div class="rules-list" id="rules-list"></div>
    </div>
  `;

  const selAllEl = document.getElementById("chk-select-all");
  selAllEl.indeterminate = someSelected && !allSelected;
  selAllEl.addEventListener("change", (e) => {
    if (e.target.checked) {
      rules.forEach((r) => selectedRuleIds.add(r.id));
    } else {
      selectedRuleIds.clear();
    }
    renderAll();
  });

  if (someSelected) {
    document.getElementById("bulk-target-mount").appendChild(
      createDropdown({
        small: true,
        value: bulkTarget,
        options: tOpts,
        onChange: (val) => { bulkTarget = val; renderAll(); }
      })
    );
    document.getElementById("btn-bulk-apply").addEventListener("click", () => {
      for (const r of state.autoSwitch.rules) {
        if (selectedRuleIds.has(r.id)) r.target = bulkTarget;
      }
      selectedRuleIds.clear();
      markDirty();
      renderAll();
      showToast(t.bulkApplied);
    });
    document.getElementById("btn-bulk-del").addEventListener("click", () => {
      state.autoSwitch.rules = state.autoSwitch.rules.filter((r) => !selectedRuleIds.has(r.id));
      selectedRuleIds.clear();
      markDirty();
      renderAll();
    });
  }

  document.getElementById("default-target-mount").appendChild(
    createDropdown({
      value: state.autoSwitch.defaultTarget || "direct",
      options: tOpts,
      onChange: (val) => { state.autoSwitch.defaultTarget = val; markDirty(); renderAll(); }
    })
  );

  document.getElementById("new-rule-type-mount").appendChild(
    createDropdown({
      value: newRuleType,
      options: rtOpts,
      onChange: (val) => { newRuleType = val; renderAll(); }
    })
  );

  document.getElementById("new-rule-target-mount").appendChild(
    createDropdown({
      value: newRuleTarget,
      options: tOpts,
      onChange: (val) => { newRuleTarget = val; renderAll(); }
    })
  );

  document.getElementById("chk-iran-direct").addEventListener("change", (e) => {
    state.autoSwitch.iranDirect = e.target.checked;
    markDirty();
  });

  document.getElementById("btn-activate-auto").addEventListener("click", async () => {
    state.activeMode = "auto_switch";
    await saveAll();
  });

  document.getElementById("btn-add-popular").addEventListener("click", () => {
    const target = state.profiles[0] ? `profile:${state.profiles[0].id}` : "direct";
    const existing = new Set(rules.map((r) => r.pattern.toLowerCase()));
    let added = 0;
    for (const dom of POPULAR_VPN_PRESET) {
      if (!existing.has(dom.toLowerCase())) {
        state.autoSwitch.rules.push({
          id: "r_" + Date.now() + "_" + added,
          type: "host_wildcard",
          pattern: dom,
          target
        });
        added++;
      }
    }
    markDirty();
    renderAll();
    showToast(`${added} ${t.popularAdded}`);
  });

  const addRuleFn = () => {
    const pattern = document.getElementById("new-rule-pattern").value.trim();
    if (!pattern) {
      showToast(t.patternRequired, true);
      return;
    }
    state.autoSwitch.rules.unshift({
      id: "r_" + Date.now(),
      type: newRuleType,
      pattern,
      target: newRuleTarget
    });
    markDirty();
    renderAll();
  };

  document.getElementById("btn-add-rule").addEventListener("click", addRuleFn);
  document.getElementById("new-rule-pattern").addEventListener("keydown", (e) => {
    if (e.key === "Enter") addRuleFn();
  });

  const clearBtn = document.getElementById("btn-clear-rules");
  if (clearBtn) {
    clearBtn.addEventListener("click", () => {
      state.autoSwitch.rules = [];
      selectedRuleIds.clear();
      markDirty();
      renderAll();
    });
  }

  const list = document.getElementById("rules-list");
  if (!rules.length) {
    list.innerHTML = `<div class="empty-state">${escapeHtml(t.emptyRules)}</div>`;
    return;
  }

  rules.forEach((rule, idx) => {
    const isSel = selectedRuleIds.has(rule.id);
    const row = document.createElement("div");
    row.className = "rule-item" + (isSel ? " selected" : "");

    const chk = document.createElement("input");
    chk.type = "checkbox";
    chk.className = "rule-chk";
    chk.checked = isSel;
    chk.addEventListener("change", (e) => {
      if (e.target.checked) selectedRuleIds.add(rule.id);
      else selectedRuleIds.delete(rule.id);
      renderAll();
    });

    const typeMount = document.createElement("div");
    typeMount.appendChild(
      createDropdown({
        small: true,
        value: rule.type || "host_wildcard",
        options: rtOpts,
        onChange: (val) => { rule.type = val; markDirty(); renderAll(); }
      })
    );

    const patInput = document.createElement("input");
    patInput.type = "text";
    patInput.className = "ax-input ax-input--sm mono";
    patInput.value = rule.pattern || "";
    patInput.addEventListener("input", (e) => { rule.pattern = e.target.value; markDirty(); });

    const targetMount = document.createElement("div");
    targetMount.appendChild(
      createDropdown({
        small: true,
        value: rule.target || "direct",
        options: tOpts,
        onChange: (val) => { rule.target = val; markDirty(); renderAll(); }
      })
    );

    const actions = document.createElement("div");
    actions.className = "rule-actions";
    actions.innerHTML = `
      <button class="ax-icon-btn ax-icon-btn--sm up" aria-label="Move up">${SVG.up}</button>
      <button class="ax-icon-btn ax-icon-btn--sm down" aria-label="Move down">${SVG.down}</button>
      <button class="ax-icon-btn ax-icon-btn--sm ax-icon-btn--danger del" aria-label="Delete">${SVG.trash}</button>
    `;
    actions.querySelector(".up").addEventListener("click", () => {
      if (idx > 0) {
        [rules[idx - 1], rules[idx]] = [rules[idx], rules[idx - 1]];
        markDirty();
        renderAll();
      }
    });
    actions.querySelector(".down").addEventListener("click", () => {
      if (idx < rules.length - 1) {
        [rules[idx + 1], rules[idx]] = [rules[idx], rules[idx + 1]];
        markDirty();
        renderAll();
      }
    });
    actions.querySelector(".del").addEventListener("click", () => {
      rules.splice(idx, 1);
      markDirty();
      renderAll();
    });

    row.appendChild(chk);
    row.appendChild(typeMount);
    row.appendChild(patInput);
    row.appendChild(targetMount);
    row.appendChild(actions);
    list.appendChild(row);
  });
}

function renderProfiles(main) {
  const t = tr();
  if (!selectedProfileId || !state.profiles.some((p) => p.id === selectedProfileId)) {
    selectedProfileId = state.profiles[0] ? state.profiles[0].id : null;
  }
  const prof = state.profiles.find((p) => p.id === selectedProfileId);
  const isProfActive = prof && state.activeMode === `profile:${prof.id}`;

  main.innerHTML = `
    <div class="view-head">
      <div class="profile-strip" id="profile-strip"></div>
      <button class="ax-btn ax-btn--secondary ax-btn--sm" id="btn-new-prof">${SVG.plus}<span>${escapeHtml(t.newProfile.replace(/^\+\s*/, ""))}</span></button>
    </div>
    <div id="prof-body" style="display:flex;flex-direction:column;gap:14px;"></div>
  `;

  const strip = document.getElementById("profile-strip");
  for (const p of state.profiles) {
    const chip = document.createElement("button");
    chip.className = "prof-chip" + (p.id === selectedProfileId ? " active" : "");
    chip.innerHTML = `<span class="dot" style="background:${p.color || "#6ee7b7"}"></span><span></span>`;
    chip.querySelector("span:last-child").textContent = p.name;
    chip.addEventListener("click", () => {
      selectedProfileId = p.id;
      renderAll();
    });
    strip.appendChild(chip);
  }
  document.getElementById("btn-new-prof").addEventListener("click", createNewProfile);

  if (!prof) {
    const body = document.getElementById("prof-body");
    body.innerHTML = `<div class="empty-state">${escapeHtml(t.emptyProfiles)}</div>`;
    return;
  }
  const body = document.getElementById("prof-body");
  body.innerHTML = `
    <div class="ruled-group">
      <div class="ruled-row">
        <div class="btn-row">
          <button class="ax-btn ax-btn--ghost ax-btn--sm mono" id="preset-socks5">SOCKS5 :10808</button>
          <button class="ax-btn ax-btn--ghost ax-btn--sm mono" id="preset-http">HTTP :10809</button>
        </div>
        <div class="btn-row">
          <button class="ax-btn ax-btn--destructive ax-btn--sm" id="btn-del-prof">${escapeHtml(t.deleteProfile)}</button>
          <button class="ax-btn ${isProfActive ? "ax-btn--ghost" : "ax-btn--primary"} ax-btn--sm" id="btn-use-prof">${escapeHtml(t.activateProfile)}</button>
        </div>
      </div>
    </div>

    <div class="form-grid-2">
      <div class="field">
        <label>${escapeHtml(t.profileName)}</label>
        <input type="text" id="p-name" class="ax-input" value="${escapeHtml(prof.name)}" />
      </div>
      <div class="field">
        <label>${escapeHtml(t.profileColor)}</label>
        <div class="swatches" id="p-colors">
          ${PROFILE_COLORS.map(
            (c) => `<button type="button" class="swatch ${prof.color === c ? "selected" : ""}" data-color="${c}" style="background:${c}"></button>`
          ).join("")}
        </div>
      </div>
    </div>

    <div class="field">
      <label>${escapeHtml(t.proxyServers)}</label>
      <div class="scheme-table" id="p-scheme-table">
        <div class="scheme-head">
          <span>${escapeHtml(t.schemeCol)}</span>
          <span>${escapeHtml(t.protocol)}</span>
          <span>${escapeHtml(t.host)}</span>
          <span>${escapeHtml(t.port)}</span>
        </div>
        <div class="scheme-row" data-scheme-key="default">
          <span class="scheme-label">${escapeHtml(t.schemeDefault)}</span>
          <div id="p-scheme-mount"></div>
          <input type="text" id="p-host" class="ax-input ax-input--sm mono" value="${escapeHtml(prof.host)}" placeholder="127.0.0.1" />
          <input type="number" id="p-port" class="ax-input ax-input--sm mono" value="${escapeHtml(prof.port)}" min="1" max="65535" />
        </div>
        ${["http", "https", "ftp"].map((k) => {
          const ov = prof.schemes && prof.schemes[k];
          const inh = !ov || !ov.scheme;
          return `
            <div class="scheme-row ${inh ? "is-inherited" : ""}" data-scheme-key="${k}">
              <span class="scheme-label mono">${k}://</span>
              <div id="p-scheme-${k}-mount"></div>
              <input type="text" id="p-host-${k}" class="ax-input ax-input--sm mono" value="${inh ? "" : escapeHtml(ov.host || "")}" placeholder="${escapeHtml(prof.host || "127.0.0.1")}" ${inh ? "disabled" : ""} />
              <input type="number" id="p-port-${k}" class="ax-input ax-input--sm mono" value="${inh ? "" : escapeHtml(ov.port || "")}" placeholder="${escapeHtml(prof.port || 10808)}" min="1" max="65535" ${inh ? "disabled" : ""} />
            </div>
          `;
        }).join("")}
      </div>
    </div>

    <div class="field">
      <label>${escapeHtml(t.bypassList)}</label>
      <textarea id="p-bypass" class="ax-textarea mono">${escapeHtml((prof.bypassList || []).join("\n"))}</textarea>
    </div>
  `;

  const protoOpts = [
    { value: "socks5", label: "SOCKS5" },
    { value: "http", label: "HTTP" },
    { value: "https", label: "HTTPS" },
    { value: "socks4", label: "SOCKS4" }
  ];

  document.getElementById("p-scheme-mount").appendChild(
    createDropdown({
      small: true,
      value: (prof.scheme || "socks5").toLowerCase(),
      options: protoOpts,
      onChange: (val) => { prof.scheme = val; markDirty(); renderAll(); }
    })
  );

  ["http", "https", "ftp"].forEach((k) => {
    const ov = prof.schemes && prof.schemes[k];
    const curVal = ov && ov.scheme ? ov.scheme.toLowerCase() : "same";
    document.getElementById(`p-scheme-${k}-mount`).appendChild(
      createDropdown({
        small: true,
        value: curVal,
        options: [{ value: "same", label: t.sameAsDefault }, ...protoOpts],
        onChange: (val) => {
          if (!prof.schemes) prof.schemes = {};
          if (val === "same") {
            delete prof.schemes[k];
          } else {
            prof.schemes[k] = {
              scheme: val,
              host: (ov && ov.host) || prof.host || "127.0.0.1",
              port: (ov && ov.port) || prof.port || 10808
            };
          }
          markDirty();
          renderAll();
        }
      })
    );
    const hEl = document.getElementById(`p-host-${k}`);
    const pEl = document.getElementById(`p-port-${k}`);
    if (hEl) {
      hEl.addEventListener("input", (e) => {
        if (!prof.schemes) prof.schemes = {};
        if (!prof.schemes[k]) prof.schemes[k] = { scheme: prof.scheme || "socks5", host: prof.host, port: prof.port };
        prof.schemes[k].host = e.target.value.trim();
        markDirty();
      });
    }
    if (pEl) {
      pEl.addEventListener("input", (e) => {
        if (!prof.schemes) prof.schemes = {};
        if (!prof.schemes[k]) prof.schemes[k] = { scheme: prof.scheme || "socks5", host: prof.host, port: prof.port };
        prof.schemes[k].port = Number(e.target.value) || prof.port || 10808;
        markDirty();
      });
    }
  });

  document.getElementById("p-name").addEventListener("input", (e) => { prof.name = e.target.value; markDirty(); });
  document.getElementById("p-host").addEventListener("input", (e) => { prof.host = e.target.value.trim(); markDirty(); });
  document.getElementById("p-port").addEventListener("input", (e) => { prof.port = Number(e.target.value) || 10808; markDirty(); });
  document.getElementById("p-bypass").addEventListener("input", (e) => {
    prof.bypassList = e.target.value.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    markDirty();
  });

  document.querySelectorAll("#p-colors .swatch").forEach((sw) => {
    sw.addEventListener("click", () => { prof.color = sw.dataset.color; markDirty(); renderAll(); });
  });
  document.getElementById("preset-socks5").addEventListener("click", () => {
    prof.scheme = "socks5"; prof.host = "127.0.0.1"; prof.port = 10808; markDirty(); renderAll();
  });
  document.getElementById("preset-http").addEventListener("click", () => {
    prof.scheme = "http"; prof.host = "127.0.0.1"; prof.port = 10809; markDirty(); renderAll();
  });
  document.getElementById("btn-use-prof").addEventListener("click", async () => {
    state.activeMode = `profile:${prof.id}`;
    await saveAll();
  });
  document.getElementById("btn-del-prof").addEventListener("click", () => {
    state.profiles = state.profiles.filter((p) => p.id !== prof.id);
    if (state.activeMode === `profile:${prof.id}`) state.activeMode = "direct";
    selectedProfileId = state.profiles[0] ? state.profiles[0].id : null;
    markDirty();
    renderAll();
  });
}

function renderAppearance(main) {
  const t = tr();
  main.innerHTML = `
    <div class="ruled-group">
      <div class="ruled-row">
        <div class="row-title">${escapeHtml(t.themeTitle)}</div>
        <div class="choice-row">
          <button class="choice-pill ${state.theme === "betrnet" ? "active" : ""}" data-theme-pick="betrnet">${escapeHtml(t.themeBetrnet)}</button>
          <button class="choice-pill ${state.theme === "dark" ? "active" : ""}" data-theme-pick="dark">${escapeHtml(t.themeDark)}</button>
          <button class="choice-pill ${state.theme === "light" ? "active" : ""}" data-theme-pick="light">${escapeHtml(t.themeLight)}</button>
        </div>
      </div>
      <div class="ruled-row">
        <div class="row-title">${escapeHtml(t.accentTitle)}</div>
        <div class="choice-row">
          <button class="choice-pill ${state.accent === "green" ? "active" : ""}" data-accent-pick="green">${escapeHtml(t.accentGreen)}</button>
          <button class="choice-pill ${state.accent === "cyan" ? "active" : ""}" data-accent-pick="cyan">${escapeHtml(t.accentCyan)}</button>
          <button class="choice-pill ${state.accent === "amber" ? "active" : ""}" data-accent-pick="amber">${escapeHtml(t.accentAmber)}</button>
        </div>
      </div>
      <div class="ruled-row">
        <div class="row-title">${escapeHtml(t.langTitle)}</div>
        <div class="choice-row">
          <button class="choice-pill ${state.lang === "fa" ? "active" : ""}" data-lang-pick="fa">فارسی</button>
          <button class="choice-pill ${state.lang === "en" ? "active" : ""}" data-lang-pick="en">English</button>
          <button class="choice-pill ${state.lang === "ru" ? "active" : ""}" data-lang-pick="ru">Русский</button>
          <button class="choice-pill ${state.lang === "zh" ? "active" : ""}" data-lang-pick="zh">中文</button>
        </div>
      </div>
    </div>
  `;

  document.querySelectorAll("[data-theme-pick]").forEach((b) =>
    b.addEventListener("click", () => { state.theme = b.dataset.themePick; applyTheme(); markDirty(); renderAll(); })
  );
  document.querySelectorAll("[data-accent-pick]").forEach((b) =>
    b.addEventListener("click", () => { state.accent = b.dataset.accentPick; applyTheme(); markDirty(); renderAll(); })
  );
  document.querySelectorAll("[data-lang-pick]").forEach((b) =>
    b.addEventListener("click", () => { state.lang = b.dataset.langPick; markDirty(); renderAll(); })
  );
}

function renderBackup(main) {
  const t = tr();
  main.innerHTML = `
    <div class="ruled-group">
      <div class="ruled-row">
        <div>
          <div class="row-title">${escapeHtml(t.backupTitle)}</div>
          <div class="row-desc">${escapeHtml(t.backupDesc)}</div>
        </div>
      </div>
      <div class="ruled-row">
        <div class="btn-row">
          <button class="ax-btn ax-btn--primary" id="btn-export-json">${escapeHtml(t.exportJson)}</button>
          <button class="ax-btn ax-btn--secondary" id="btn-import-json">${escapeHtml(t.importJson)}</button>
          <button class="ax-btn ax-btn--secondary" id="btn-export-pac">${escapeHtml(t.exportPac)}</button>
        </div>
        <button class="ax-btn ax-btn--destructive" id="btn-reset-all">${escapeHtml(t.resetDefaults)}</button>
      </div>
    </div>
  `;

  document.getElementById("btn-export-json").addEventListener("click", () => {
    const bakObj = exportBackupData(state);
    downloadText("BterNetProxy.bak", JSON.stringify(bakObj, null, 2), "application/json");
    showToast(t.backupDone);
  });
  document.getElementById("btn-import-json").addEventListener("click", () => {
    document.getElementById("import-file-input").click();
  });
  document.getElementById("btn-export-pac").addEventListener("click", () => {
    downloadText("bternet-autoswitch.pac", buildPacScript(state), "application/x-ns-proxy-autoconfig");
    showToast(t.pacDone);
  });
  document.getElementById("btn-reset-all").addEventListener("click", async () => {
    const keepLang = state.lang;
    state = structuredClone(DEFAULT_STATE);
    state.lang = keepLang;
    activeTab = "routing";
    await saveAll();
    showToast(t.resetDone);
  });
}

function downloadText(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function renderAll() {
  applyTheme();
  renderTopbar();
  const main = document.getElementById("main-content");
  if (activeTab === "routing") renderRouting(main);
  else if (activeTab === "profiles") renderProfiles(main);
  else if (activeTab === "appearance") renderAppearance(main);
  else if (activeTab === "backup") renderBackup(main);
}

async function saveAll() {
  const res = await chrome.runtime.sendMessage({ type: "SAVE_STATE", state });
  if (res && res.ok) {
    state = res.state;
    markDirty(false);
    renderAll();
    showToast(tr().savedToast);
  }
}

function createNewProfile() {
  const id = "prof_" + Date.now();
  state.profiles.push({
    id,
    name: `Proxy ${state.profiles.length + 1}`,
    color: PROFILE_COLORS[state.profiles.length % PROFILE_COLORS.length],
    scheme: "socks5",
    host: "127.0.0.1",
    port: 10808,
    bypassList: ["127.0.0.1", "[::1]", "localhost", "<local>", "*.ir"]
  });
  selectedProfileId = id;
  activeTab = "profiles";
  markDirty();
  renderAll();
}

async function init() {
  document.querySelectorAll("#top-nav .ax-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeTab = btn.dataset.tab;
      renderAll();
    });
  });

  document.getElementById("btn-save").addEventListener("click", saveAll);

  document.getElementById("import-file-input").addEventListener("change", async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      state = importBackupData(parsed, state);
      selectedProfileId = state.profiles[0] ? state.profiles[0].id : null;
      await saveAll();
      showToast(tr().restoreDone);
    } catch {
      showToast(tr().restoreInvalid, true);
    }
    e.target.value = "";
  });

  try {
    const res = await chrome.runtime.sendMessage({ type: "GET_STATE" });
    state = (res && res.ok && res.state) || structuredClone(DEFAULT_STATE);
  } catch {
    state = structuredClone(DEFAULT_STATE);
  }

  if (location.hash === "#new-profile") {
    createNewProfile();
    history.replaceState(null, "", "options.html");
  }

  renderAll();
}

init();
