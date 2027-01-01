// BterNet Proxy Switcher — Shared state schema, Iran direct bypass list, and PAC compiler
(() => {
const IRAN_RAW_STRING =
  typeof globalThis.BTERNET_IRAN_DOMAINS_RAW === "string" && globalThis.BTERNET_IRAN_DOMAINS_RAW.length > 0
    ? globalThis.BTERNET_IRAN_DOMAINS_RAW
    : [
        "digikala.com", "aparat.com", "filimo.com", "torob.com", "basalam.com",
        "behpardakht.com", "zarinpal.com", "blubank.com", "varzesh3.com", "digiato.com",
        "eitaa.com", "bale.ai", "gap.im", "igap.net", "neshan.org", "arvancloud.com"
      ].join("\n");

let _iranDomainSet = null;
function getIranDomainSet() {
  if (!_iranDomainSet) {
    _iranDomainSet = new Set(IRAN_RAW_STRING.split("\n"));
  }
  return _iranDomainSet;
}

function isIranDomain(host) {
  const h = (host || "").toLowerCase();
  if (!h) return false;
  if (h === "ir" || h.endsWith(".ir")) return true;
  const set = getIranDomainSet();
  let cur = h;
  while (cur.indexOf(".") !== -1) {
    if (set.has(cur)) return true;
    cur = cur.slice(cur.indexOf(".") + 1);
  }
  return false;
}

const POPULAR_VPN_PRESET = [
  "*.youtube.com",
  "*.youtu.be",
  "*.googlevideo.com",
  "*.ytimg.com",
  "*.x.com",
  "*.twitter.com",
  "*.twimg.com",
  "*.instagram.com",
  "*.cdninstagram.com",
  "*.facebook.com",
  "*.fbcdn.net",
  "*.telegram.org",
  "*.t.me",
  "*.openai.com",
  "*.chatgpt.com",
  "*.claude.ai",
  "*.gemini.google.com",
  "*.discord.com",
  "*.discord.gg",
  "*.discordapp.com",
  "*.tiktok.com",
  "*.reddit.com",
  "*.twitch.tv",
  "*.kick.com",
  "*.spotify.com",
  "*.netflix.com",
  "*.medium.com",
  "*.bbc.com",
  "*.bbc.co.uk"
];

const DEFAULT_STATE = {
  activeMode: "direct",      // "direct" | "system" | "auto_switch" | "profile:<id>"
  theme: "betrnet",          // "betrnet" | "dark" | "light"
  accent: "green",           // "green" | "cyan" | "amber"
  lang: "fa",                // "fa" | "en" | "ru" | "zh"
  profiles: [],
  autoSwitch: {
    iranDirect: true,
    defaultTarget: "direct", // "direct" | "profile:<id>"
    rules: []
  }
};

function proxyObjToPacDirective(spec) {
  if (!spec || !spec.host || !spec.port) return "DIRECT";
  const scheme = (spec.scheme || "socks5").toLowerCase();
  if (scheme === "direct") return "DIRECT";
  if (scheme === "socks5") return `SOCKS5 ${spec.host}:${spec.port}; SOCKS ${spec.host}:${spec.port}; DIRECT`;
  if (scheme === "socks4") return `SOCKS ${spec.host}:${spec.port}; DIRECT`;
  if (scheme === "https") return `HTTPS ${spec.host}:${spec.port}; DIRECT`;
  return `PROXY ${spec.host}:${spec.port}; DIRECT`;
}

function profileToPacDirectives(target, profiles) {
  if (!target || target === "direct") return { def: "DIRECT" };
  if (target.startsWith("profile:")) {
    const id = target.slice("profile:".length);
    const p = profiles.find((x) => x.id === id);
    if (!p) return { def: "DIRECT" };
    const def = proxyObjToPacDirective({ scheme: p.scheme, host: p.host, port: p.port });
    const sc = p.schemes || {};
    const out = { def };
    if (sc.http && sc.http.scheme) out.http = proxyObjToPacDirective(sc.http);
    if (sc.https && sc.https.scheme) out.https = proxyObjToPacDirective(sc.https);
    if (sc.ftp && sc.ftp.scheme) out.ftp = proxyObjToPacDirective(sc.ftp);
    return out;
  }
  return { def: "DIRECT" };
}

function profileToPacDirective(target, profiles) {
  return profileToPacDirectives(target, profiles).def;
}

function wildcardToRegexSource(pattern) {
  const escaped = pattern
    .trim()
    .replace(/[.+?^${}()|[\]\\]/g, "\\$&")
    .replace(/\*/g, ".*");
  return `^${escaped}$`;
}

function hostWildcardMatches(host, pattern) {
  const h = (host || "").toLowerCase();
  const p = (pattern || "").trim().toLowerCase();
  if (!p) return false;
  if (p.startsWith("*.")) {
    const base = p.slice(2);
    return h === base || h.endsWith("." + base);
  }
  try {
    return new RegExp(wildcardToRegexSource(p), "i").test(h);
  } catch {
    return false;
  }
}

function evaluateRouteForHost(state, host, url) {
  const h = (host || "").toLowerCase();
  if (!h || h === "localhost" || h === "127.0.0.1" || h === "::1") {
    return { target: "direct", matchedRule: null, reason: "local" };
  }
  for (const rule of state.autoSwitch.rules || []) {
    const pat = (rule.pattern || "").trim();
    if (!pat) continue;
    let matched = false;
    if (rule.type === "host_wildcard") {
      matched = hostWildcardMatches(h, pat);
    } else if (rule.type === "url_wildcard") {
      try {
        matched = new RegExp(wildcardToRegexSource(pat), "i").test(url || "");
      } catch {}
    } else if (rule.type === "regex") {
      try {
        matched = new RegExp(pat, "i").test(url || h);
      } catch {}
    }
    if (matched) {
      return { target: rule.target, matchedRule: rule, reason: "rule" };
    }
  }
  if (state.autoSwitch.iranDirect && isIranDomain(h)) {
    return { target: "direct", matchedRule: null, reason: "iran_direct" };
  }
  return {
    target: state.autoSwitch.defaultTarget || "direct",
    matchedRule: null,
    reason: "default"
  };
}

function buildPacScript(state) {
  const profiles = state.profiles || [];
  const rules = (state.autoSwitch && state.autoSwitch.rules) || [];
  const iranDirect = !!(state.autoSwitch && state.autoSwitch.iranDirect);
  const defaultDirs = profileToPacDirectives(
    state.autoSwitch && state.autoSwitch.defaultTarget,
    profiles
  );

  const compiledRules = rules
    .filter((r) => r && r.pattern && r.pattern.trim().length > 0)
    .map((r) => ({
      type: r.type || "host_wildcard",
      pattern: r.pattern.trim(),
      dirs: profileToPacDirectives(r.target, profiles)
    }));

  const iranPayload = iranDirect ? IRAN_RAW_STRING : "";

  return `// Generated by BterNet Proxy Switcher (bootmortis/iran-hosted-domains)
var RULES = ${JSON.stringify(compiledRules)};
var IRAN_DIRECT = ${iranDirect ? "true" : "false"};
var IRAN_RAW = ${JSON.stringify(iranPayload)};
var IRAN_MAP = null;
var DEFAULT_DIRS = ${JSON.stringify(defaultDirs)};

function isIranHost(host) {
  var h = host.toLowerCase();
  if (h === "ir" || (h.length > 3 && h.slice(-3) === ".ir")) return true;
  if (!IRAN_RAW) return false;
  if (!IRAN_MAP) {
    IRAN_MAP = Object.create(null);
    var parts = IRAN_RAW.split("\\n");
    for (var k = 0; k < parts.length; k++) {
      if (parts[k]) IRAN_MAP[parts[k]] = 1;
    }
  }
  var cur = h;
  while (cur.indexOf(".") !== -1) {
    if (IRAN_MAP[cur]) return true;
    cur = cur.slice(cur.indexOf(".") + 1);
  }
  return false;
}

function pickDir(dirs, url) {
  if (!dirs) return "DIRECT";
  if (dirs.https && url.indexOf("https://") === 0) return dirs.https;
  if (dirs.http && url.indexOf("http://") === 0) return dirs.http;
  if (dirs.ftp && url.indexOf("ftp://") === 0) return dirs.ftp;
  return dirs.def || "DIRECT";
}

function matchHostWildcard(host, pattern) {
  var h = host.toLowerCase();
  var p = pattern.toLowerCase();
  if (p.indexOf("*.") === 0) {
    var base = p.slice(2);
    return h === base || (h.length > base.length && h.slice(-(base.length + 1)) === "." + base);
  }
  return shExpMatch(h, p);
}

function FindProxyForURL(url, host) {
  if (!host || isPlainHostName(host) || host === "localhost" || host === "127.0.0.1" || host === "::1") {
    return "DIRECT";
  }
  if (
    isInNet(host, "10.0.0.0", "255.0.0.0") ||
    isInNet(host, "172.16.0.0", "255.240.0.0") ||
    isInNet(host, "192.168.0.0", "255.255.0.0") ||
    isInNet(host, "127.0.0.0", "255.0.0.0")
  ) {
    return "DIRECT";
  }

  for (var i = 0; i < RULES.length; i++) {
    var r = RULES[i];
    var matched = false;
    if (r.type === "host_wildcard") {
      matched = matchHostWildcard(host, r.pattern);
    } else if (r.type === "url_wildcard") {
      matched = shExpMatch(url, r.pattern);
    } else if (r.type === "regex") {
      try {
        matched = new RegExp(r.pattern, "i").test(url);
      } catch (e) {}
    }
    if (matched) return pickDir(r.dirs, url);
  }

  if (IRAN_DIRECT && isIranHost(host)) {
    return "DIRECT";
  }

  return pickDir(DEFAULT_DIRS, url);
}
`;
}

function slugifyProfileId(name, used) {
  const base = String(name || "proxy")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "proxy";
  let id = base;
  let n = 2;
  while (used.has(id)) {
    id = `${base}-${n++}`;
  }
  used.add(id);
  return id;
}

function normalizeOmegaColor(color) {
  if (!color || typeof color !== "string") return "#6ee7b7";
  const c = color.trim();
  if (/^#[0-9a-f]{3}$/i.test(c)) {
    return "#" + c[1] + c[1] + c[2] + c[2] + c[3] + c[3];
  }
  return c;
}

function isSwitchyOmegaBackup(obj) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return false;
  if (typeof obj.schemaVersion === "number") return true;
  return Object.keys(obj).some((k) => k.startsWith("+") && obj[k] && typeof obj[k].profileType === "string");
}

function importBackupData(parsed, currentState) {
  if (!parsed || typeof parsed !== "object") {
    throw new Error("Invalid backup object");
  }

  // Case 1: SwitchyOmega .bak (or BterNet .bak in SwitchyOmega-compatible format)
  if (isSwitchyOmegaBackup(parsed)) {
    const usedIds = new Set();
    const nameToId = new Map();
    const profiles = [];
    let switchProfile = null;

    for (const [key, val] of Object.entries(parsed)) {
      if (!key.startsWith("+") || !val || typeof val !== "object") continue;
      if (val.profileType === "FixedProfile") {
        const name = (val.name || key.slice(1)).trim();
        const id = slugifyProfileId(name, usedIds);
        nameToId.set(name.toLowerCase(), id);

        const fallback = val.fallbackProxy || val.proxyForHttps || val.proxyForHttp || {};
        const defScheme = (fallback.scheme || "socks5").toLowerCase();
        const defHost = fallback.host || "127.0.0.1";
        const defPort = Number(fallback.port) || 10808;

        const sameAsDef = (spec) =>
          !spec ||
          ((spec.scheme || "").toLowerCase() === defScheme &&
            (spec.host || "") === defHost &&
            Number(spec.port) === defPort);

        const schemes = {};
        if (!sameAsDef(val.proxyForHttp)) {
          schemes.http = {
            scheme: (val.proxyForHttp.scheme || "socks5").toLowerCase(),
            host: val.proxyForHttp.host || defHost,
            port: Number(val.proxyForHttp.port) || defPort
          };
        }
        if (!sameAsDef(val.proxyForHttps)) {
          schemes.https = {
            scheme: (val.proxyForHttps.scheme || "socks5").toLowerCase(),
            host: val.proxyForHttps.host || defHost,
            port: Number(val.proxyForHttps.port) || defPort
          };
        }
        if (!sameAsDef(val.proxyForFtp)) {
          schemes.ftp = {
            scheme: (val.proxyForFtp.scheme || "socks5").toLowerCase(),
            host: val.proxyForFtp.host || defHost,
            port: Number(val.proxyForFtp.port) || defPort
          };
        }

        const bypassList = Array.isArray(val.bypassList)
          ? val.bypassList.map((b) => (typeof b === "string" ? b : b && b.pattern)).filter(Boolean)
          : ["127.0.0.1", "[::1]", "localhost", "<local>"];

        profiles.push({
          id,
          name,
          color: normalizeOmegaColor(val.color),
          scheme: defScheme,
          host: defHost,
          port: defPort,
          schemes,
          bypassList
        });
      } else if (val.profileType === "SwitchProfile") {
        if (!switchProfile || key.toLowerCase() === "+auto switch") {
          switchProfile = val;
        }
      }
    }

    const resolveTarget = (profileName) => {
      if (!profileName) return "direct";
      const low = String(profileName).toLowerCase();
      if (low === "direct" || low === "system") return "direct";
      const id = nameToId.get(low);
      return id ? `profile:${id}` : "direct";
    };

    const rules = [];
    if (switchProfile && Array.isArray(switchProfile.rules)) {
      switchProfile.rules.forEach((r, idx) => {
        const cond = r && r.condition;
        if (!cond || !cond.pattern) return;
        let type = "host_wildcard";
        if (cond.conditionType === "UrlWildcardCondition") type = "url_wildcard";
        else if (cond.conditionType === "UrlRegexCondition" || cond.conditionType === "HostRegexCondition") type = "regex";

        rules.push({
          id: "r_imp_" + Date.now() + "_" + idx,
          type,
          pattern: String(cond.pattern).trim(),
          target: resolveTarget(r.profileName)
        });
      });
    }

    const meta = parsed["-bternet"] && typeof parsed["-bternet"] === "object" ? parsed["-bternet"] : {};
    const nextState = {
      ...structuredClone(DEFAULT_STATE),
      theme: meta.theme || (currentState && currentState.theme) || DEFAULT_STATE.theme,
      accent: meta.accent || (currentState && currentState.accent) || DEFAULT_STATE.accent,
      lang: meta.lang || (currentState && currentState.lang) || DEFAULT_STATE.lang,
      activeMode: meta.activeMode || (rules.length > 0 ? "auto_switch" : (profiles[0] ? `profile:${profiles[0].id}` : "direct")),
      profiles,
      autoSwitch: {
        iranDirect: typeof meta.iranDirect === "boolean" ? meta.iranDirect : (currentState && currentState.autoSwitch ? currentState.autoSwitch.iranDirect : true),
        defaultTarget: switchProfile ? resolveTarget(switchProfile.defaultProfileName) : "direct",
        rules
      }
    };
    return nextState;
  }

  // Case 2: Legacy BterNet JSON backup
  if (Array.isArray(parsed.profiles)) {
    return {
      ...structuredClone(DEFAULT_STATE),
      ...parsed,
      autoSwitch: {
        ...structuredClone(DEFAULT_STATE.autoSwitch),
        ...(parsed.autoSwitch || {})
      }
    };
  }

  throw new Error("Unsupported backup format");
}

function exportBackupData(state) {
  const out = {};
  const idToName = new Map();

  for (const p of state.profiles || []) {
    const name = (p.name || p.id || "proxy").trim();
    idToName.set(p.id, name);
    const defObj = {
      host: p.host || "127.0.0.1",
      port: Number(p.port) || 10808,
      scheme: (p.scheme || "socks5").toLowerCase()
    };
    const sc = p.schemes || {};
    const toSpec = (s) =>
      s && s.scheme && s.host && s.port
        ? { host: s.host, port: Number(s.port), scheme: s.scheme.toLowerCase() }
        : defObj;
    out[`+${name}`] = {
      name,
      color: p.color || "#6ee7b7",
      profileType: "FixedProfile",
      fallbackProxy: defObj,
      proxyForHttp: toSpec(sc.http),
      proxyForHttps: toSpec(sc.https),
      proxyForFtp: toSpec(sc.ftp),
      bypassList: (p.bypassList || ["127.0.0.1", "[::1]", "localhost"]).map((pat) => ({
        conditionType: "BypassCondition",
        pattern: pat
      }))
    };
  }

  const targetToName = (target) => {
    if (!target || target === "direct") return "direct";
    if (target.startsWith("profile:")) {
      return idToName.get(target.slice("profile:".length)) || "direct";
    }
    return "direct";
  };

  out["+auto switch"] = {
    name: "auto switch",
    color: "#99dd99",
    profileType: "SwitchProfile",
    defaultProfileName: targetToName(state.autoSwitch && state.autoSwitch.defaultTarget),
    rules: ((state.autoSwitch && state.autoSwitch.rules) || []).map((r) => {
      let conditionType = "HostWildcardCondition";
      if (r.type === "url_wildcard") conditionType = "UrlWildcardCondition";
      else if (r.type === "regex") conditionType = "UrlRegexCondition";
      return {
        condition: {
          conditionType,
          pattern: r.pattern || ""
        },
        profileName: targetToName(r.target)
      };
    })
  };

  out["-bternet"] = {
    theme: state.theme || "betrnet",
    accent: state.accent || "green",
    lang: state.lang || "fa",
    activeMode: state.activeMode || "direct",
    iranDirect: !!(state.autoSwitch && state.autoSwitch.iranDirect)
  };
  out["schemaVersion"] = 2;
  return out;
}

if (typeof globalThis !== "undefined") {
  globalThis.BTERNET_SHARED = {
    POPULAR_VPN_PRESET,
    DEFAULT_STATE,
    isIranDomain,
    profileToPacDirective,
    hostWildcardMatches,
    evaluateRouteForHost,
    buildPacScript,
    importBackupData,
    exportBackupData
  };
}
})();
