(() => {
  var __create = Object.create;
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __getProtoOf = Object.getPrototypeOf;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __commonJS = (cb, mod) => function __require() {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
    // If the importer is in node compatibility mode or this is not an ESM
    // file that has been converted to a CommonJS file using a Babel-
    // compatible transform (i.e. "__esModule" has not been set), then set
    // "default" to the CommonJS "module.exports" for node compatibility.
    isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
    mod
  ));

  // g:react
  var require_react = __commonJS({
    "g:react"(exports, module) {
      module.exports = window.React;
    }
  });

  // g:react-dom
  var require_react_dom = __commonJS({
    "g:react-dom"(exports, module) {
      module.exports = window.ReactDOM;
    }
  });

  // src/app.jsx
  var import_react3 = __toESM(require_react(), 1);
  var import_client = __toESM(require_react_dom(), 1);

  // src/core.js
  var KEY = "peakflow-data-v2";
  var KEY_V1 = "peakflow-data-v1";
  var SCHEMA = 4;
  var PHASE_DAYS = 14;
  var SLOTS = [{ id: "morgens", label: "Morgens" }, { id: "mittags", label: "Mittags" }, { id: "abends", label: "Abends" }];
  var SLOT_INDEX = { morgens: 0, mittags: 1, abends: 2 };
  var SYMPTOMS = ["Husten", "Engegefühl", "Pfeifen/Giemen", "Atemnot", "Nachts aufgewacht"];
  var TRIGGERS = ["Pollen", "Infekt", "Sport", "Kälte", "Stress", "Rauch/Staub", "Tiere"];
  var ATTEMPT_LIMIT = 40;
  var MIN_V = 50;
  var MAX_V = 900;
  var p2 = (n) => String(n).padStart(2, "0");
  var isoOf = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  var timeOf = (d) => `${p2(d.getHours())}:${p2(d.getMinutes())}`;
  var clock = () => /* @__PURE__ */ new Date();
  var now = () => clock();
  var todayISO = () => isoOf(now());
  var addDays = (iso, n) => {
    const [y, m, d] = iso.split("-").map(Number);
    return isoOf(new Date(y, m - 1, d + n));
  };
  var daysAgoISO = (n) => addDays(todayISO(), -n);
  var daysBetween = (a, b) => {
    const f = (s) => {
      const [y, m, d] = s.split("-").map(Number);
      return Date.UTC(y, m - 1, d);
    };
    return Math.round((f(b) - f(a)) / 864e5);
  };
  var fmtDate = (iso) => {
    const [y, m, d] = iso.split("-");
    return `${d}.${m}.${y.slice(2)}`;
  };
  var fmtDay = (iso) => {
    const [, m, d] = iso.split("-");
    return `${+d}.${+m}.`;
  };
  var WD = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
  var weekday = (iso) => {
    const [y, m, d] = iso.split("-").map(Number);
    return WD[new Date(y, m - 1, d).getDay()];
  };
  var slotFromHour = (h) => h < 11 ? "morgens" : h < 17 ? "mittags" : "abends";
  var SLOT_TIME = { morgens: "07:00", mittags: "13:00", abends: "19:00" };
  var minutesOf = (e) => {
    const t = e.time || SLOT_TIME[e.slot] || "12:00";
    const [h, m] = t.split(":").map(Number);
    return h * 60 + m;
  };
  var stampOf = (e) => {
    const [y, m, d] = e.date.split("-").map(Number);
    const mi = minutesOf(e);
    return new Date(y, m - 1, d, Math.floor(mi / 60), mi % 60).getTime();
  };
  var newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  var mean = (a) => a.length ? a.reduce((s, v) => s + v, 0) / a.length : null;
  var median = (a) => {
    if (!a.length) return null;
    const s = [...a].sort((x, y) => x - y), m = s.length >> 1;
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  };
  var wrightToEU = (w) => 50.356 + 0.4 * w + 8814e-7 * w * w - 1116e-10 * w * w * w;
  var refWright = (age, height, sex) => {
    if (age < 16) return (height - 100) * 5 + 100;
    const a = Math.min(Math.max(age, 15), 85);
    return sex === "m" ? Math.exp(0.544 * Math.log(a) - 0.0151 * a - 74.7 / height + 5.48) : Math.exp(0.376 * Math.log(a) - 0.012 * a - 58.8 / height + 5.63);
  };
  var refValue = (age, height, sex) => {
    const a = parseInt(age, 10), h = parseInt(height, 10);
    if (!a || !h || a < 6 || a > 100 || h < 100 || h > 220 || a >= 16 && sex !== "m" && sex !== "w") return null;
    const v = Math.round(wrightToEU(refWright(a, h, sex)));
    return v >= 100 && v <= 900 ? v : null;
  };
  var makeProfile = (name) => ({
    id: newId(),
    name,
    best: null,
    provisional: true,
    refBased: false,
    bestLog: [],
    child: false,
    entries: [],
    bestPhase: null,
    actionPlan: { green: "", yellow: "", red: "", contacts: "" },
    meds: [],
    medLog: {},
    medLogU: {},
    region: "",
    pollenLog: {},
    questions: "",
    tomb: {},
    u: Date.now()
  });
  var bestAt = (p, iso) => {
    const log = p.bestLog || [];
    if (!log.length) return null;
    let hit = log[0];
    for (const b of log) if (b.from <= iso) hit = b;
    return hit;
  };
  var bestNow = (p) => {
    const log = p.bestLog || [];
    return log.length ? log[log.length - 1] : null;
  };
  var syncLegacyBest = (p) => {
    const b = bestNow(p);
    p.best = b ? b.best : null;
    p.provisional = !b || b.kind === "sollwert";
    p.refBased = !!b && b.kind === "sollwert";
    return p;
  };
  var setBest = (p, best, kind, from = todayISO()) => {
    const log = (p.bestLog || []).filter((b) => b.from < from);
    log.push({ from: log.length ? from : (p.bestLog || []).length ? from : "2000-01-01", best, kind, u: Date.now() });
    return syncLegacyBest({ ...p, bestLog: log, u: Date.now() });
  };
  var KIND_LABEL = { gemessen: "aus der Bestwert-Ermittlung", eingabe: "selbst eingetragen", praxis: "von der Praxis", sollwert: "geschätzter Sollwert, vorläufig" };
  var sortEntries = (list) => [...list].sort((a, b) => a.date === b.date ? SLOT_INDEX[a.slot] - SLOT_INDEX[b.slot] || minutesOf(a) - minutesOf(b) : a.date.localeCompare(b.date));
  var ALERT_SYMPTOMS = ["Atemnot", "Pfeifen/Giemen", "Engegefühl", "Nachts aufgewacht"];
  var zoneOfValue = (v, best) => !best ? null : v >= 0.8 * best ? "green" : v >= 0.5 * best ? "yellow" : "red";
  var assess = (e, p) => {
    const b = bestAt(p, e.date), byValue = b ? zoneOfValue(e.value, b.best) : null;
    const why = [...(e.symptoms || []).filter((s) => ALERT_SYMPTOMS.includes(s))];
    if (e.spray) why.push("Notfallspray");
    let zone = byValue, raised = false;
    if (e.severe) {
      raised = zone !== "red";
      zone = "red";
    } else if (why.length && zone !== "red" && zone !== "yellow") {
      zone = "yellow";
      raised = true;
    }
    return { zone: zone || "none", byValue, raised, severe: !!e.severe, why: e.severe ? ["Atemnot in Ruhe oder Sprechen fällt schwer"] : why, pct: b ? Math.round(e.value / b.best * 100) : null, best: b ? b.best : null, kind: b ? b.kind : null };
  };
  var ZONE_RANK = { none: 0, green: 1, yellow: 2, red: 3 };
  var checkAttempts = (vals) => {
    const v = vals.filter((x) => x >= MIN_V && x <= MAX_V), s = [...v].sort((a, b) => b - a), diff = s.length > 1 ? s[0] - s[1] : null;
    return { n: v.length, max: s[0] || null, diff, again: v.length >= 3 && v.length < 5 && diff > ATTEMPT_LIMIT, unsure: v.length >= 5 && diff > ATTEMPT_LIMIT, ok: v.length >= 3 && diff <= ATTEMPT_LIMIT };
  };
  var looksTooHigh = (v, p) => {
    const vals = p.entries.map((e) => e.value), top = vals.length ? Math.max(...vals) : 0, b = bestNow(p), ref = Math.max(top, b ? b.best : 0);
    if (!ref) return v > 800 ? { ref: null } : null;
    return v > ref * 1.25 && v - ref > 60 ? { ref } : null;
  };
  var before = (e) => e.phase !== "nach";
  var variability = (entries, days = 14, end = todayISO()) => {
    const from = addDays(end, -(days - 1)), by = {};
    entries.filter((e) => e.date >= from && e.date <= end && before(e)).forEach((e) => (by[e.date] = by[e.date] || []).push(e.value));
    const list = Object.values(by).filter((v) => v.length > 1).map((v) => {
      const hi = Math.max(...v), lo = Math.min(...v);
      return (hi - lo) / ((hi + lo) / 2) * 100;
    });
    return { days: list.length, need: 4, pct: list.length ? mean(list) : null, enough: list.length >= 4 };
  };
  var varLimit = (p) => p.child ? 13 : 10;
  var earlyWarning = (entries, end = todayISO()) => {
    let worst = null;
    SLOTS.forEach(({ id }) => {
      const s = entries.filter((e) => e.slot === id && before(e) && e.date <= end);
      const a = s.filter((e) => e.date > addDays(end, -3)).map((e) => e.value), b = s.filter((e) => e.date <= addDays(end, -3) && e.date > addDays(end, -14)).map((e) => e.value);
      if (a.length < 2 || b.length < 3) return;
      const ma = mean(a), mb = median(b), drop = (mb - ma) / mb * 100;
      if (drop >= 10 && (!worst || drop > worst.drop)) worst = { slot: id, drop, now: Math.round(ma), before: Math.round(mb) };
    });
    return worst;
  };
  var lowStreak = (p) => {
    let n = 0;
    for (let i = p.entries.length - 1; i >= 0; i--) {
      const z = assess(p.entries[i], p).byValue;
      if (z === "yellow" || z === "red") n++;
      else break;
    }
    return n;
  };
  var measureStreak = (entries) => {
    const d = new Set(entries.map((e) => e.date));
    let i = d.has(todayISO()) ? 0 : 1, n = 0;
    while (d.has(daysAgoISO(i))) {
      n++;
      i++;
    }
    return n;
  };
  var periodStats = (p, from, to) => {
    const list = p.entries.filter((e) => e.date >= from && e.date <= to), v = list.map((e) => e.value), days = new Set(list.map((e) => e.date));
    const z = { green: 0, yellow: 0, red: 0, none: 0 };
    list.forEach((e) => z[assess(e, p).zone]++);
    const m = mean(list.filter((e) => e.slot === "morgens" && before(e)).map((e) => e.value)), a = mean(list.filter((e) => e.slot === "abends" && before(e)).map((e) => e.value));
    const sym = {};
    list.forEach((e) => (e.symptoms || []).forEach((s) => sym[s] = (sym[s] || 0) + 1));
    return {
      list,
      n: list.length,
      days: days.size,
      avg: mean(v),
      min: v.length ? Math.min(...v) : null,
      max: v.length ? Math.max(...v) : null,
      zones: z,
      morning: m,
      evening: a,
      dip: m && a ? (a - m) / a * 100 : null,
      spray: list.filter((e) => e.spray).length,
      sprayDays: new Set(list.filter((e) => e.spray).map((e) => e.date)).size,
      severe: list.filter((e) => e.severe).length,
      nights: list.filter((e) => (e.symptoms || []).includes("Nachts aufgewacht")).length,
      symDays: new Set(list.filter((e) => (e.symptoms || []).length || e.severe).map((e) => e.date)).size,
      sym
    };
  };
  var TRIGGER_MIN = 5;
  var triggerStats = (entries, has) => {
    const base = {};
    SLOTS.forEach(({ id }) => {
      base[id] = mean(entries.filter((e) => e.slot === id && before(e)).map((e) => e.value));
    });
    const rel = (e) => (e.value - base[e.slot]) / base[e.slot] * 100, ok = entries.filter((e) => before(e) && base[e.slot]);
    const a = ok.filter(has).map(rel), b = ok.filter((e) => !has(e)).map(rel);
    return { n: a.length, rest: b.length, enough: a.length >= TRIGGER_MIN && b.length >= TRIGGER_MIN, diff: a.length && b.length ? Math.round(mean(a) - mean(b)) : null };
  };
  var medSince = (m, medLog) => m.since || Object.keys(medLog || {}).filter((d) => (medLog[d] || []).includes(m.id)).sort()[0] || todayISO();
  var adherence = (p, days = 14, end = todayISO()) => {
    let due = 0, done = 0;
    (p.meds || []).forEach((m) => {
      const s = medSince(m, p.medLog);
      for (let i = 0; i < days; i++) {
        const d = addDays(end, -i);
        if (d < s) break;
        if (d === end && !(p.medLog[d] || []).includes(m.id)) continue;
        due++;
        if ((p.medLog[d] || []).includes(m.id)) done++;
      }
    });
    return { due, done, pct: due ? Math.round(done / due * 100) : null };
  };
  var phaseInfo = (p) => {
    if (!p.bestPhase) return null;
    const start = p.bestPhase.start, list = p.entries.filter((e) => e.date >= start && before(e)), day = daysBetween(start, todayISO()) + 1;
    return { start, day: Math.min(day, PHASE_DAYS), done: day > PHASE_DAYS || day === PHASE_DAYS && list.length > 0, days: new Set(list.map((e) => e.date)).size, max: list.length ? Math.max(...list.map((e) => e.value)) : null };
  };
  var higherBest = (p) => {
    const b = bestNow(p);
    if (!b || p.bestPhase) return null;
    const over = p.entries.filter((e) => e.date >= daysAgoISO(29) && e.date >= b.from && e.value > b.best && before(e));
    if (new Set(over.map((e) => e.date)).size < 2) return null;
    const s = over.map((e) => e.value).sort((x, y) => y - x);
    return s[1];
  };
  var migrate = (raw) => {
    const notes = [];
    if (!raw || !Array.isArray(raw.profiles) || !raw.profiles.length) return { data: null, notes };
    const data = { ...raw, schema: SCHEMA, tombP: raw.tombP || {}, profiles: raw.profiles.map((q) => {
      const p = { ...makeProfile(q.name || "Profil"), ...q };
      p.actionPlan = { green: "", yellow: "", red: "", contacts: "", ...q.actionPlan || {} };
      p.medLog = q.medLog || {};
      p.medLogU = q.medLogU || {};
      p.pollenLog = q.pollenLog || {};
      p.tomb = q.tomb || {};
      p.meds = q.meds || [];
      if (!Array.isArray(q.bestLog)) {
        p.bestLog = [];
        if (q.best && !q.provisional) p.bestLog = [{ from: "2000-01-01", best: q.best, kind: "eingabe", u: 1 }];
        else if (q.best && q.refBased) {
          const eu = Math.round(wrightToEU(q.best));
          p.bestLog = [{ from: "2000-01-01", best: eu, kind: "sollwert", u: 1 }];
          notes.push({ type: "sollwert", name: p.name, alt: q.best, neu: eu });
        } else if (q.best) notes.push({ type: "ohne", name: p.name, alt: q.best });
      }
      p.entries = sortEntries((q.entries || []).filter((e) => e && e.date && e.value).map((e) => ({ symptoms: [], triggers: [], attempts: [e.value], note: "", ...e, value: +e.value, slot: SLOT_INDEX[e.slot] == null ? "morgens" : e.slot, id: e.id || newId() })));
      return syncLegacyBest(p);
    }) };
    if (!data.profiles.some((p) => p.id === data.activeId)) data.activeId = data.profiles[0].id;
    return { data, notes };
  };
  var fresh = () => {
    const p = makeProfile("Profil 1");
    return { schema: SCHEMA, profiles: [p], activeId: p.id, onboarded: false, tombP: {} };
  };
  var sig = (e) => [e.date, e.slot, e.time || "", e.value].join("|");
  var newer = (a, b) => {
    const x = a.u || 0, y = b.u || 0;
    return y > x ? b : x > y ? a : stable({ ...b, id: 0 }) > stable({ ...a, id: 0 }) ? b : a;
  };
  var unionKeys = (a, b) => [.../* @__PURE__ */ new Set([...Object.keys(a || {}), ...Object.keys(b || {})])];
  var mergeProfile = (a, b, id = a.id) => {
    const tomb = {};
    unionKeys(a.tomb, b.tomb).forEach((k) => {
      tomb[k] = Math.max(a.tomb?.[k] || 0, b.tomb?.[k] || 0);
    });
    const map = /* @__PURE__ */ new Map(), by = /* @__PURE__ */ new Map();
    [...a.entries, ...b.entries || []].forEach((e) => {
      const o = map.get(e.id);
      map.set(e.id, o ? newer(o, e) : e);
    });
    Object.entries(tomb).forEach(([k, t]) => {
      const e = map.get(k);
      if (e && (e.u || 0) <= t) map.delete(k);
    });
    map.forEach((e) => {
      const s = sig(e), o = by.get(s);
      by.set(s, o ? { ...newer(o, e), id: o.id < e.id ? o.id : e.id } : e);
    });
    const entries = sortEntries([...by.values()].sort((x, y) => x.id < y.id ? -1 : 1)), old = new Map(a.entries.map((e) => [e.id, e])), had = new Set(a.entries.map(sig)), st = { added: 0, updated: 0 };
    entries.forEach((e) => {
      const o = old.get(e.id);
      if (o ? stable(o) !== stable(e) : had.has(sig(e))) st.updated += o ? 1 : 0;
      else if (!o) st.added++;
    });
    const bare = ({ entries: _e, ...r }) => r, base = newer(bare(a), bare(b)), other = base.id === a.id && base.u === a.u && stable(base) === stable(bare(a)) ? bare(b) : bare(a);
    const bl = /* @__PURE__ */ new Map();
    [...other.bestLog || [], ...base.bestLog || []].forEach((x) => {
      const o = bl.get(x.from);
      bl.set(x.from, o ? newer(o, x) : x);
    });
    const medLog = {}, medLogU = {};
    unionKeys(a.medLog, b.medLog).sort().forEach((d) => {
      const x = a.medLog?.[d], y = b.medLog?.[d], ua = a.medLogU?.[d] || 0, ub = b.medLogU?.[d] || 0;
      medLog[d] = !y ? x : !x ? y : ua > ub ? x : ub > ua ? y : [.../* @__PURE__ */ new Set([...x, ...y])].sort();
      if (ua || ub) medLogU[d] = Math.max(ua, ub);
    });
    const pollenLog = {};
    unionKeys(a.pollenLog, b.pollenLog).forEach((d) => {
      const x = a.pollenLog?.[d], y = b.pollenLog?.[d];
      pollenLog[d] = !y ? x : !x ? y : newer(x, y);
    });
    const meds = /* @__PURE__ */ new Map();
    [...other.meds || [], ...base.meds || []].forEach((m) => meds.set(m.id, m));
    if ((base.u || 0) > (other.u || 0)) [...meds.keys()].forEach((k) => {
      if (!(base.meds || []).some((m) => m.id === k)) meds.delete(k);
    });
    return { p: syncLegacyBest({ ...other, ...base, id, entries, bestLog: [...bl.values()].sort((x, y) => x.from.localeCompare(y.from)), medLog, medLogU, pollenLog, tomb, meds: [...meds.values()].sort((x, y) => x.id < y.id ? -1 : 1) }), ...st };
  };
  var mergeData = (a, b, { byName = false } = {}) => {
    const st = { added: 0, updated: 0, profiles: 0 }, tombP = {}, ren = {}, key = (p) => p.name.trim().toLowerCase();
    unionKeys(a.tombP, b.tombP).forEach((k) => {
      tombP[k] = Math.max(a.tombP?.[k] || 0, b.tombP?.[k] || 0);
    });
    const dead = (p) => !!tombP[p.id] && tombP[p.id] >= (p.u || 0), list = [...a.profiles];
    b.profiles.forEach((q) => {
      let i = list.findIndex((p) => p.id === q.id), id = q.id;
      if (i < 0 && byName && !dead(q)) {
        i = list.findIndex((p) => key(p) === key(q) && !dead(p) && !b.profiles.some((x) => x.id === p.id));
        if (i >= 0) {
          id = list[i].id < q.id ? list[i].id : q.id;
          if (dead({ id, u: Math.max(list[i].u || 0, q.u || 0) })) id = id === q.id ? list[i].id : q.id;
          ren[list[i].id] = id;
          ren[q.id] = id;
        }
      }
      if (i >= 0) {
        const r = mergeProfile(list[i], q, id);
        list[i] = r.p;
        st.added += r.added;
        st.updated += r.updated;
      } else if (!dead(q)) {
        list.push(q);
        st.profiles++;
        st.added += q.entries.length;
      }
    });
    let out = list.filter((p) => !dead(p));
    if (out.length > 1) {
      const t = out.filter((p) => !(p.name === "Profil 1" && !p.entries.length && !p.bestLog.length && !p.meds.length));
      if (t.length) out = t;
    }
    if (!out.length) {
      const k = [...list].sort((x, y) => x.id < y.id ? -1 : 1)[0];
      out = [{ ...k, u: tombP[k.id] + 1 }];
    }
    const pick = (x) => {
      const k = ren[x] || x;
      return out.some((p) => p.id === k) ? k : null;
    }, rc = a.recheck && { ...a.recheck, pid: ren[a.recheck.pid] || a.recheck.pid };
    return { data: { ...a, ...a.recheck ? { recheck: rc } : {}, schema: SCHEMA, tombP, profiles: out, activeId: pick(a.activeId) || pick(b.activeId) || out[0].id, onboarded: !!(a.onboarded || b.onboarded), largeText: !!(a.largeText || b.largeText) }, ...st };
  };
  var quarterOf = (iso) => `${iso.slice(0, 4)}-${Math.ceil(+iso.slice(5, 7) / 3)}`;
  var toDocs = (data) => {
    const docs = { meta: { art: "meta", schema: SCHEMA, onboarded: !!data.onboarded, tombP: data.tombP || {} } };
    data.profiles.forEach((p) => {
      const { entries, ...rest } = p;
      docs[`p-${p.id}`] = { art: "profil", ...rest };
      const q = {};
      entries.forEach((e) => (q[quarterOf(e.date)] = q[quarterOf(e.date)] || []).push(e));
      Object.entries(q).forEach(([k, l]) => {
        docs[`e-${p.id}-${k}`] = { art: "werte", pid: p.id, entries: l };
      });
    });
    return docs;
  };
  var fromDocs = (docs) => {
    const meta = docs.meta || {}, profiles = Object.values(docs).filter((d) => d.art === "profil").map((d) => {
      const { art, ...p } = d;
      return { ...makeProfile(p.name), ...p, entries: [] };
    });
    Object.values(docs).filter((d) => d.art === "werte").forEach((d) => {
      const p = profiles.find((x) => x.id === d.pid);
      if (p) p.entries = sortEntries([...p.entries, ...d.entries]);
    });
    return profiles.length ? { schema: SCHEMA, profiles, activeId: null, onboarded: !!meta.onboarded, tombP: meta.tombP || {} } : null;
  };
  var stable = (o) => JSON.stringify(o, (k, v) => v && typeof v === "object" && !Array.isArray(v) ? Object.keys(v).sort().reduce((r, x) => {
    if (v[x] !== void 0) r[x] = v[x];
    return r;
  }, {}) : v);
  var backupDue = (data) => {
    const n = data.profiles.reduce((s, p) => s + p.entries.length, 0);
    if (n < 5) return null;
    const b = data.backup;
    if (!b || !b.at) return { days: null, fresh: n };
    const days = daysBetween(isoOf(new Date(b.at)), todayISO()), neu = data.profiles.reduce((s, p) => s + p.entries.filter((e) => (e.u || 0) > b.at).length, 0);
    return days >= 7 && neu > 0 ? { days, fresh: neu } : null;
  };
  var WORDS = { morgens: "morgens", morgen: "morgens", früh: "morgens", frueh: "morgens", mo: "morgens", m: "morgens", mittags: "mittags", mittag: "mittags", mi: "mittags", abends: "abends", abend: "abends", ab: "abends", a: "abends", nachts: "abends" };
  var slotWord = (w) => WORDS[String(w || "").toLowerCase()] || null;
  var normDate = (d, m, y) => {
    const t = now();
    let yy = y == null ? t.getFullYear() : y < 100 ? 2e3 + y : y;
    const mk = (yr) => `${yr}-${p2(m)}-${p2(d)}`;
    let iso = mk(yy);
    if (y == null && iso > todayISO()) iso = mk(yy - 1);
    const c = new Date(+iso.slice(0, 4), m - 1, d);
    return c.getDate() !== +d || c.getMonth() !== m - 1 ? null : iso;
  };
  var parseLines = (text) => {
    const rows = [];
    let last = null;
    String(text || "").split(/\r?\n/).forEach((raw) => {
      let line = raw.trim();
      if (!line) return;
      let date = null, bad = false, time = null, slot = null;
      line = line.replace(/l\s*\/\s*min/gi, " ");
      const iso = line.match(/(\d{4})-(\d{2})-(\d{2})/), de = line.match(/(\d{1,2})\.(\d{1,2})\.?(\d{4}|\d{2}(?!\d|:))?/);
      if (iso) {
        date = normDate(+iso[3], +iso[2], +iso[1]);
        bad = !date;
        line = line.replace(iso[0], " ");
      } else if (de) {
        date = normDate(+de[1], +de[2], de[3] != null ? +de[3] : null);
        bad = !date;
        line = line.replace(de[0], " ");
      }
      if (!date && !bad) date = last;
      if (date) last = date;
      const tm = line.match(/\b(\d{1,2})[:.](\d{2})\b\s*(uhr)?/i);
      if (tm && +tm[1] < 24 && +tm[2] < 60) {
        slot = slotFromHour(+tm[1]);
        time = `${p2(tm[1])}:${tm[2]}`;
        line = line.replace(tm[0], " ");
      }
      const words = line.split(/[\s,;|/]+/).filter(Boolean);
      words.forEach((w) => {
        const s = slotWord(w);
        if (!slot && s) slot = s;
      });
      const nums = (line.match(/\b\d{2,3}\b/g) || []).map(Number).filter((n) => n >= MIN_V && n <= MAX_V), sprayRe = /spray|salbutamol|notfall|bedarf/i;
      const note = words.filter((w) => !slotWord(w) && !/^\d+$/.test(w) && !sprayRe.test(w) && !/^uhr$/i.test(w)).join(" ");
      rows.push({ key: newId(), date: date || "", time, slot: slot || "morgens", value: nums.length ? Math.max(...nums) : "", attempts: nums.slice(0, 5), spray: sprayRe.test(line), note, include: !!(date && nums.length), invalid: !(date && nums.length) });
    });
    return rows;
  };
  var csvOf = (p) => {
    const head = ["Datum", "Uhrzeit", "Tageszeit", "Peak Flow (l/min)", "Versuche", "Vor/nach Spray", "% vom Bestwert", "Bestwert", "Ampel", "Beschwerden", "Notfallspray", "Auslöser", "Notiz"], Z = { green: "Grün", yellow: "Gelb", red: "Rot", none: "ohne Bestwert" };
    const rows = p.entries.map((e) => {
      const a = assess(e, p);
      return [fmtDate(e.date), e.time || "", e.slot, e.value, (e.attempts || []).join(" / "), e.phase === "nach" ? "nach" : "vor", a.pct == null ? "" : a.pct + " %", a.best || "", Z[a.zone], e.noSymptoms ? "keine" : [...e.symptoms || [], ...e.severe ? ["Atemnot in Ruhe"] : []].join("; "), e.spray ? "ja" : "nein", (e.triggers || []).join("; "), e.note || ""];
    });
    return "\uFEFF" + [head, ...rows].map((r) => r.map((c) => {
      let s = String(c).replace(/"/g, "'").replace(/\r?\n/g, " ");
      if (/^[=+@-]/.test(s) && !/^-?\d/.test(s)) s = "'" + s;
      return `"${s}"`;
    }).join(";")).join("\r\n");
  };
  var icsOf = (times) => {
    const d = todayISO().replace(/-/g, ""), st = (/* @__PURE__ */ new Date()).toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
    const ev = times.map(([label, t]) => {
      const h = t.replace(":", ""), [hh, mm] = t.split(":").map(Number), e = new Date(2e3, 0, 1, hh, mm + 5);
      return ["BEGIN:VEVENT", `UID:peakflow-${label}-${h}@peak-flow-tagebuch`, `DTSTAMP:${st}`, `DTSTART:${d}T${h}00`, `DTEND:${d}T${p2(e.getHours())}${p2(e.getMinutes())}00`, "RRULE:FREQ=DAILY", `SUMMARY:Peak Flow messen (${label})`, "DESCRIPTION:Vor dem Inhalieren\\, drei Versuche\\, der beste zählt.", "TRANSP:TRANSPARENT", "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Peak Flow messen", "TRIGGER:PT0M", "END:VALARM", "END:VEVENT"];
    });
    return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Peak-Flow-Tagebuch//DE", "CALSCALE:GREGORIAN", ...ev.flat(), "END:VCALENDAR"].join("\r\n");
  };
  var POLLEN_KINDS = { alder: ["Erle", 11, 70], birch: ["Birke", 11, 70], grass: ["Gräser", 20, 50], mugwort: ["Beifuß", 6, 15], ragweed: ["Ambrosia", 6, 11] };
  var POLLEN_LABEL = ["keine Belastung", "geringe Belastung", "mittlere Belastung", "hohe Belastung"];
  var pollenFrom = (hourly) => {
    let level = 0;
    const main = [];
    Object.entries(POLLEN_KINDS).forEach(([k, [name, mid, high]]) => {
      const v = (hourly[`${k}_pollen`] || []).slice(0, 24).filter((x) => typeof x === "number");
      if (!v.length) return;
      const m = mean(v), l = m >= high ? 3 : m >= mid ? 2 : m >= 1 ? 1 : 0;
      if (l) main.push([l, m, name]);
      level = Math.max(level, l);
    });
    return { level, main: main.sort((a, b) => b[0] - a[0] || b[1] - a[1]).map((x) => x[2]).join(", ") };
  };

  // src/chart.js
  var COL = { green: "#1F8A5D", yellow: "#B57A00", red: "#C6403C", none: "#7C8B94", morgens: "#0E6E6B", mittags: "#8A97A0", abends: "#4B5BB5", grid: "#CBD6DA", text: "#5F6E77", spray: "#C6403C" };
  var day0 = (iso) => {
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(y, m - 1, d).getTime();
  };
  var chartGeo = (p, from, to, W, H, o = {}) => {
    const fs = o.font || 10, padL = o.padL || 34, padR = 8, padT = 8, padB = fs + 12, list = p.entries.filter((e) => e.date >= from && e.date <= to), out = [], pts = [];
    const x0 = day0(from), x1 = day0(addDays(to, 1)), span = daysBetween(from, to) + 1, X = (t) => padL + (t - x0) / (x1 - x0) * (W - padL - padR);
    const vals = list.map((e) => e.value), bs = (p.bestLog || []).filter((b) => b.from <= to), bests = bs.length ? bs.map((b) => b.best) : (p.bestLog || []).slice(0, 1).map((b) => b.best);
    const bMax = bests.length ? Math.max(...bests) : 0, bMin = bests.length ? Math.min(...bests) : 0;
    let lo = Math.min(...vals.length ? vals : [200], bMin ? bMin * 0.45 : 9e9) - 20, hi = Math.max(...vals.length ? vals : [400], bMax * 1.06) + 15;
    lo = Math.max(0, Math.floor(lo / 50) * 50);
    hi = Math.ceil(hi / 50) * 50;
    const Y = (v) => padT + (H - padT - padB) * (1 - (v - lo) / (hi - lo)), clampY = (v) => Y(Math.max(lo, Math.min(hi, v)));
    const cuts = [from, ...bs.map((b) => b.from).filter((d) => d > from && d <= to), addDays(to, 1)];
    for (let i = 0; i < cuts.length - 1; i++) {
      const b = bestAt(p, cuts[i]);
      if (!b) continue;
      const a = X(day0(cuts[i])), c = X(day0(cuts[i + 1]));
      [[b.best * 0.8, hi, COL.green], [b.best * 0.5, b.best * 0.8, COL.yellow], [lo, b.best * 0.5, COL.red]].forEach(([f, t, col]) => {
        const y = clampY(t), h = clampY(f) - y;
        if (h > 0.5) out.push({ t: "rect", x: a, y, w: c - a, h, fill: col, op: 0.1 });
      });
      out.push({ t: "line", x1: a, x2: c, y1: Y(b.best), y2: Y(b.best), stroke: COL.green, w: 1, dash: [4, 3] });
      if (i === cuts.length - 2) out.push({ t: "text", x: W - padR - 2, y: Y(b.best) - 3, s: `Bestwert ${b.best}`, size: fs - 1, fill: COL.green, anchor: "end" });
    }
    const stepV = hi - lo > 500 ? 200 : hi - lo > 220 ? 100 : 50;
    for (let v = Math.ceil(lo / stepV) * stepV; v <= hi; v += stepV) {
      out.push({ t: "line", x1: padL, x2: W - padR, y1: Y(v), y2: Y(v), stroke: COL.grid, w: 0.6 });
      out.push({ t: "text", x: padL - 5, y: Y(v) + fs * 0.35, s: String(v), size: fs, fill: COL.text, anchor: "end" });
    }
    const every = span <= 8 ? 1 : span <= 16 ? 2 : span <= 31 ? 5 : span <= 65 ? 10 : span <= 130 ? 20 : Math.ceil(span / 6);
    let lx = -99;
    for (let i = 0; i < span; i += every) {
      const d = addDays(from, i), x = X(day0(d));
      out.push({ t: "line", x1: x, x2: x, y1: H - padB, y2: H - padB + 3, stroke: COL.grid, w: 0.8 });
      if (x < W - padR - fs * 1.6 && x - lx > fs * 4.4) {
        out.push({ t: "text", x, y: H - 4, s: fmtDay(d), size: fs, fill: COL.text, anchor: i ? "middle" : "start" });
        lx = i ? x : x + fs * 1.4;
      }
    }
    ["mittags", "morgens", "abends"].forEach((slot) => {
      const s = list.filter((e) => e.slot === slot && e.phase !== "nach");
      let run = [];
      const flush = () => {
        if (run.length > 1) out.push({ t: "poly", pts: run.map((e) => [X(stampOf(e)), Y(e.value)]), stroke: COL[slot], w: o.line || 2 });
        run = [];
      };
      s.forEach((e) => {
        if (run.length && daysBetween(run[run.length - 1].date, e.date) > (span > 70 ? 14 : 4)) flush();
        run.push(e);
      });
      flush();
    });
    const r = o.r || (list.length > 120 ? 2 : list.length > 50 ? 2.8 : 3.8);
    list.forEach((e) => {
      const x = X(stampOf(e)), y = Y(e.value), a = assess(e, p);
      pts.push({ x, y, e, a });
      out.push({ t: "dot", x, y, r, fill: e.phase === "nach" ? "#FFFFFF" : COL[a.zone], stroke: e.phase === "nach" ? COL[a.zone] : "#FFFFFF", w: 1.2, square: e.slot === "abends" });
      if (e.spray) out.push({ t: "tri", x, y: H - padB - 3, r: Math.max(3, r), fill: COL.spray });
    });
    return { prims: out, pts, W, H, list, padL, padR };
  };
  var f1 = (n) => Math.round(n * 10) / 10;
  var toSVG = (g) => g.prims.map((q) => q.t === "rect" ? `<rect x="${f1(q.x)}" y="${f1(q.y)}" width="${f1(q.w)}" height="${f1(q.h)}" fill="${q.fill}" opacity="${q.op}"/>` : q.t === "line" ? `<line x1="${f1(q.x1)}" x2="${f1(q.x2)}" y1="${f1(q.y1)}" y2="${f1(q.y2)}" stroke="${q.stroke}" stroke-width="${q.w}"${q.dash ? ` stroke-dasharray="${q.dash.join(" ")}"` : ""}/>` : q.t === "poly" ? `<polyline points="${q.pts.map((a) => a.map(f1).join(",")).join(" ")}" fill="none" stroke="${q.stroke}" stroke-width="${q.w}" stroke-linejoin="round" stroke-linecap="round" opacity=".75"/>` : q.t === "dot" ? q.square ? `<rect x="${f1(q.x - q.r * 0.9)}" y="${f1(q.y - q.r * 0.9)}" width="${f1(q.r * 1.8)}" height="${f1(q.r * 1.8)}" rx="1" fill="${q.fill}" stroke="${q.stroke}" stroke-width="${q.w}"/>` : `<circle cx="${f1(q.x)}" cy="${f1(q.y)}" r="${q.r}" fill="${q.fill}" stroke="${q.stroke}" stroke-width="${q.w}"/>` : q.t === "tri" ? `<path d="M${f1(q.x)} ${f1(q.y - q.r)}l${q.r} ${f1(q.r * 1.7)}h${-2 * q.r}z" fill="${q.fill}"/>` : `<text x="${f1(q.x)}" y="${f1(q.y)}" font-size="${q.size}" fill="${q.fill}" text-anchor="${q.anchor}">${q.s}</text>`).join("");
  var rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  var toPDF = (doc, g, ox, oy, k) => g.prims.forEach((q) => {
    if (q.t === "rect") {
      doc.setFillColor(...rgb(q.fill).map((c) => Math.round(255 - (255 - c) * (q.op + 0.02))));
      doc.rect(ox + q.x * k, oy + q.y * k, q.w * k, q.h * k, "F");
    } else if (q.t === "line") {
      doc.setDrawColor(...rgb(q.stroke));
      doc.setLineWidth(q.w * k * 0.8);
      doc.setLineDashPattern(q.dash ? q.dash.map((d) => d * k) : [], 0);
      doc.line(ox + q.x1 * k, oy + q.y1 * k, ox + q.x2 * k, oy + q.y2 * k);
      doc.setLineDashPattern([], 0);
    } else if (q.t === "poly") {
      doc.setDrawColor(...rgb(q.stroke));
      doc.setLineWidth(q.w * k * 0.7);
      for (let i = 1; i < q.pts.length; i++) doc.line(ox + q.pts[i - 1][0] * k, oy + q.pts[i - 1][1] * k, ox + q.pts[i][0] * k, oy + q.pts[i][1] * k);
    } else if (q.t === "dot") {
      doc.setFillColor(...rgb(q.fill));
      doc.setDrawColor(...rgb(q.stroke));
      doc.setLineWidth(q.w * k * 0.6);
      if (q.square) doc.rect(ox + (q.x - q.r * 0.9) * k, oy + (q.y - q.r * 0.9) * k, q.r * 1.8 * k, q.r * 1.8 * k, "FD");
      else doc.circle(ox + q.x * k, oy + q.y * k, q.r * k, "FD");
    } else if (q.t === "tri") {
      doc.setFillColor(...rgb(q.fill));
      doc.triangle(ox + q.x * k, oy + (q.y - q.r) * k, ox + (q.x + q.r) * k, oy + (q.y + q.r * 0.7) * k, ox + (q.x - q.r) * k, oy + (q.y + q.r * 0.7) * k, "F");
    } else {
      doc.setFontSize(q.size * k * 2.8346 * 0.98);
      doc.setTextColor(...rgb(q.fill));
      doc.text(q.s, ox + q.x * k, oy + q.y * k, { align: q.anchor === "end" ? "right" : q.anchor === "middle" ? "center" : "left" });
    }
  });

  // src/report.js
  var reportModel = (p, from, to) => {
    const s = periodStats(p, from, to), v = variability(p.entries.filter((e) => e.date >= from), Math.min(28, daysBetween(from, to) + 1), to), b = bestAt(p, to), lim = varLimit(p), weeks = [];
    for (let end = to, i = 0; end >= from && i < 13; end = addDays(end, -7), i++) {
      const a = addDays(end, -6) < from ? from : addDays(end, -6), w = periodStats(p, a, end);
      if (!w.n) continue;
      const wv = variability(p.entries, daysBetween(a, end) + 1, end);
      weeks.push([`${fmtDay(a)} bis ${fmtDay(end)}`, String(w.n), w.morning ? String(Math.round(w.morning)) : "–", w.evening ? String(Math.round(w.evening)) : "–", String(w.min), wv.days >= 2 ? `${Math.round(wv.pct)} %` : "–", String(w.sprayDays), String(w.nights)]);
    }
    const nice = (o) => Object.entries(o).sort((a, b2) => b2[1] - a[1]).map(([k, n]) => `${k} (${n})`).join(", "), trig = {};
    s.list.forEach((e) => (e.triggers || []).forEach((t) => trig[t] = (trig[t] || 0) + 1));
    const ad = adherence(p, Math.min(28, daysBetween(from, to) + 1), to), rows = [];
    rows.push(["Beschwerden", (nice(s.sym) || (s.list.some((e) => e.noSymptoms) ? "keine eingetragen" : "nicht dokumentiert")) + (s.severe ? `, Atemnot in Ruhe (${s.severe})` : "")]);
    if (Object.keys(trig).length) rows.push(["Auslöser", nice(trig)]);
    if (p.meds.length) rows.push(["Medikamente", p.meds.map((m) => m.name).join(", ") + (ad.pct != null ? ` · eingenommen an ${ad.pct} % der Tage` : "")]);
    if ((p.bestLog || []).length > 1) rows.push(["Bestwert bisher", p.bestLog.slice(-4).map((x) => `${x.best}${x.from > "2000-01-01" ? ` ab ${fmtDate(x.from)}` : ""}`).join(" · ")]);
    let oddN = 0;
    const odd = s.list.map((e) => ({ e, a: assess(e, p) })).filter((x) => ["yellow", "red"].includes(x.a.zone) && (oddN++, true)).sort((x, y) => ZONE_RANK[y.a.zone] - ZONE_RANK[x.a.zone] || x.e.value - y.e.value).slice(0, 6).sort((x, y) => stampOf(x.e) - stampOf(y.e)).map(({ e, a }) => ({ zone: a.zone, text: `${weekday(e.date)} ${fmtDate(e.date)}${e.time ? " " + e.time : ", " + e.slot}: ${e.value} l/min${a.pct != null ? ` (${a.pct} %)` : ""}${[...e.symptoms || [], ...e.severe ? ["Atemnot in Ruhe"] : [], ...e.spray ? ["Notfallspray"] : [], ...e.triggers || [], e.note].filter(Boolean).length ? " · " + [...e.symptoms || [], ...e.severe ? ["Atemnot in Ruhe"] : [], ...e.spray ? ["Notfallspray"] : [], ...e.triggers || [], e.note].filter(Boolean).join(", ") : ""}` }));
    return { p, from, to, s, b, days: daysBetween(from, to) + 1, weeks, rows, odd, oddHead: `Auffällige Messungen${oddN > odd.length ? ` (die ${odd.length} stärksten von ${oddN})` : ""}`, questions: (p.questions || "").trim(), facts: [
      ["Bestwert", b ? `${b.best} l/min` : "nicht ermittelt", b ? KIND_LABEL[b.kind] || "" : "keine Ampel möglich"],
      ["Messungen", String(s.n), `an ${s.days} von ${daysBetween(from, to) + 1} Tagen`],
      ["Mittelwert", s.avg ? `${Math.round(s.avg)} l/min` : "–", b && s.avg ? `${Math.round(s.avg / b.best * 100)} % vom Bestwert` : ""],
      ["Niedrigster / höchster", s.n ? `${s.min} / ${s.max}` : "–", b && s.n ? `${Math.round(s.min / b.best * 100)} % / ${Math.round(s.max / b.best * 100)} %` : "l/min"],
      ["Schwankung am Tag", v.enough ? `${Math.round(v.pct)} %` : "–", v.enough ? `nach GINA, auffällig über ${lim} %` : `zu wenige Tage (${v.days} von 4)`],
      ["Notfallspray", `an ${s.sprayDays} ${s.sprayDays === 1 ? "Tag" : "Tagen"}`, `${s.nights}× nachts aufgewacht`]
    ] };
  };
  var FOOT = "Selbstdokumentation, ersetzt keine ärztliche Beurteilung. Ampel: grün ab 80 %, gelb 50 bis 80 %, rot unter 50 % des persönlichen Bestwerts; Beschwerden und Notfallspray heben auf mindestens Gelb. Schwankung: (höchster minus niedrigster Tageswert) geteilt durch deren Mittel, gemittelt über alle Tage mit mindestens zwei Messungen (GINA).";
  var reportText = (m) => [`PEAK-FLOW-VERLAUF · ${m.p.name}`, `${fmtDate(m.from)} bis ${fmtDate(m.to)}, erstellt am ${fmtDate(todayISO())}`, "", ...m.facts.map((f) => `${f[0]}: ${f[1]}${f[2] ? ` (${f[2]})` : ""}`), `Ampel: ${m.s.zones.green}× grün, ${m.s.zones.yellow}× gelb, ${m.s.zones.red}× rot${m.s.zones.none ? `, ${m.s.zones.none}× ohne Bestwert` : ""}`, ...m.rows.map((r) => `${r[0]}: ${r[1]}`), ...m.odd.length ? ["", m.oddHead, ...m.odd.map((o) => "- " + o.text)] : [], ...m.questions ? ["", "Meine Fragen", m.questions] : [], "", FOOT].join("\n");
  var loadPDF = () => new Promise((ok, no) => {
    if (window.jspdf && window.jspdf.jsPDF && window.jspdf.jsPDF.API.autoTable) return ok(window.jspdf.jsPDF);
    const add = (src) => new Promise((a, b) => {
      const s = document.createElement("script");
      s.src = src;
      s.onload = a;
      s.onerror = () => b(new Error("PDF-Baustein nicht geladen"));
      document.head.appendChild(s);
    });
    add("lib/jspdf.umd.min.js").then(() => add("lib/jspdf.plugin.autotable.min.js")).then(() => ok(window.jspdf.jsPDF), no);
  });
  var rgb2 = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  var clean = (s) => String(s).replace(/≥/g, "ab ").replace(/≤/g, "bis ").replace(/[^\u0009\u000A\u0020-\u007E\u00A0-\u00FF–—‘’“”„•…€]/g, "");
  var buildPDF = (jsPDF, m, all) => {
    const doc = new jsPDF({ unit: "mm", format: "a4", compress: true }), W = 210, H = 297, M = 15, ink = rgb2("#16232B"), mut = rgb2("#5F6E77"), acc = rgb2("#0E6E6B"), line = rgb2("#DDE5E8");
    let y = 14;
    const T = (s, x2, yy, o = {}) => {
      doc.setFont("helvetica", o.b ? "bold" : "normal");
      doc.setFontSize(o.z || 9);
      doc.setTextColor(...o.c || ink);
      doc.text(clean(s), x2, yy, o.a ? { align: o.a } : void 0);
    };
    const head = (s) => {
      T(s, M, y, { b: 1, z: 9.5, c: acc });
      y += 4.6;
    };
    doc.setProperties({ title: `Peak-Flow-Verlauf ${m.p.name}`, author: "Peak-Flow-Tagebuch" });
    T("Peak-Flow-Verlauf", M, y + 3, { b: 1, z: 17 });
    T(m.p.name, M, y + 9, { b: 1, z: 11, c: acc });
    T(`${fmtDate(m.from)} bis ${fmtDate(m.to)} (${m.days} Tage)`, W - M, y + 3, { a: "right", z: 10, b: 1 });
    T(`erstellt am ${fmtDate(todayISO())}`, W - M, y + 8.4, { a: "right", z: 8.5, c: mut });
    y += 12.5;
    doc.setDrawColor(...acc);
    doc.setLineWidth(0.6);
    doc.line(M, y, W - M, y);
    y += 4;
    const cw = (W - 2 * M - 10) / 3;
    m.facts.forEach((f, i) => {
      const x2 = M + i % 3 * (cw + 5), yy = y + Math.floor(i / 3) * 17.5;
      doc.setFillColor(243, 246, 247);
      doc.roundedRect(x2, yy, cw, 15.5, 2, 2, "F");
      T(f[0], x2 + 3, yy + 4.6, { z: 8, c: mut });
      T(f[1], x2 + 3, yy + 9.8, { b: 1, z: 12 });
      T(f[2] || "", x2 + 3, yy + 13.4, { z: 7.2, c: mut });
    });
    y += 37;
    const z = m.s.zones, tot = m.s.n || 1;
    let x = M;
    const bw = W - 2 * M;
    [["green", "grün"], ["yellow", "gelb"], ["red", "rot"], ["none", "ohne Bestwert"]].forEach(([k, l]) => {
      if (!z[k]) return;
      const w = z[k] / tot * bw;
      doc.setFillColor(...rgb2(COL[k]));
      doc.rect(x, y, w, 5, "F");
      const s = `${z[k]}× ${l}`;
      if (w > s.length * 1.9) T(s, x + 2, y + 3.6, { z: 7.5, c: [255, 255, 255], b: 1 });
      x += w;
    });
    y += 10;
    head("Verlauf");
    const g = chartGeo(m.p, m.from, m.to, 720, 250, { font: 11, padL: 38, r: m.s.n > 90 ? 2.4 : 3.6 });
    toPDF(doc, g, M, y - 2, (W - 2 * M) / 720);
    y += 250 * ((W - 2 * M) / 720) + 1;
    T("Punkte: morgens und mittags, Quadrate: abends, leer: nach dem Spray, rote Dreiecke: Notfallspray. Farbe = Ampel.", M, y, { z: 7.2, c: mut });
    y += 6;
    if (m.weeks.length) {
      head("Wochenübersicht");
      doc.autoTable({ startY: y - 2, margin: { left: M, right: M }, head: [["Woche", "Messungen", "morgens ø", "abends ø", "niedrigster", "Schwankung", "Spray-Tage", "Nächte"]], body: m.weeks.slice(0, 8), styles: { font: "helvetica", fontSize: 8, cellPadding: 1.1, textColor: ink, lineColor: line, lineWidth: 0.15, halign: "right" }, headStyles: { fillColor: [243, 246, 247], textColor: mut, fontStyle: "bold", fontSize: 7.4, halign: "right" }, columnStyles: { 0: { halign: "left" } }, didParseCell: (d) => {
        if (d.section === "head" && d.column.index === 0) d.cell.styles.halign = "left";
      } });
      y = doc.lastAutoTable.finalY + 6;
    }
    const para = (k, v) => {
      const l = doc.setFontSize(8.8) && doc.splitTextToSize(clean(v), W - 2 * M - 30);
      if (y + l.length * 3.9 > H - 22) return;
      T(k, M, y, { b: 1, z: 8.8 });
      doc.setFont("helvetica", "normal");
      doc.text(l, M + 30, y);
      y += l.length * 3.9 + 1.4;
    };
    m.rows.forEach(([k, v]) => para(k, v));
    y += 1.5;
    if (m.odd.length && y < H - 45) {
      head(m.oddHead);
      m.odd.forEach((o) => {
        const l = doc.splitTextToSize(clean(o.text), W - 2 * M - 5).slice(0, 2);
        if (y + l.length * 3.8 > H - 24) return;
        doc.setFillColor(...rgb2(COL[o.zone]));
        doc.circle(M + 1.3, y - 1.1, 1.1, "F");
        T("", 0, 0);
        doc.setFontSize(8.4);
        doc.setTextColor(...ink);
        doc.text(l, M + 5, y);
        y += l.length * 3.8 + 0.8;
      });
      y += 2;
    }
    if (m.questions && y < H - 36) {
      head("Meine Fragen");
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(...ink);
      const l = doc.splitTextToSize(clean(m.questions), W - 2 * M).slice(0, Math.max(1, Math.floor((H - 24 - y) / 4)));
      doc.text(l, M, y);
    }
    if (all && m.s.n) {
      doc.addPage();
      y = 18;
      head("Alle Einzelwerte");
      const Z = { green: "Grün", yellow: "Gelb", red: "Rot", none: "–" };
      doc.autoTable({
        startY: y - 2,
        margin: { left: M, right: M, bottom: 20, top: 16 },
        head: [["Datum", "Zeit", "l/min", "Versuche", "% Best", "Ampel", "Beschwerden", "Spray", "Auslöser, Notiz"]],
        body: [...m.s.list].map((e) => {
          const a = assess(e, m.p);
          return [fmtDate(e.date), (e.time || e.slot) + (e.phase === "nach" ? " (n. Spray)" : ""), String(e.value), (e.attempts || []).join("/"), a.pct == null ? "–" : `${a.pct} %`, Z[a.zone], clean(e.noSymptoms ? "keine" : [...e.symptoms || [], ...e.severe ? ["Atemnot in Ruhe"] : []].join(", ") || "–"), e.spray ? "ja" : "–", clean([(e.triggers || []).join(", "), e.note].filter(Boolean).join(" · "))];
        }),
        styles: { font: "helvetica", fontSize: 7.6, cellPadding: 1.1, textColor: ink, lineColor: line, lineWidth: 0.15, overflow: "linebreak" },
        headStyles: { fillColor: [243, 246, 247], textColor: mut, fontStyle: "bold", fontSize: 7 },
        columnStyles: { 0: { cellWidth: 16 }, 1: { cellWidth: 17 }, 2: { cellWidth: 11, fontStyle: "bold" }, 3: { cellWidth: 22 }, 4: { cellWidth: 12 }, 5: { cellWidth: 12 }, 7: { cellWidth: 11 } },
        didParseCell: (d) => {
          if (d.section === "body" && d.column.index === 5) {
            const k = { Grün: "green", Gelb: "yellow", Rot: "red" }[d.cell.raw];
            if (k) {
              d.cell.styles.textColor = rgb2(COL[k]);
              d.cell.styles.fontStyle = "bold";
            }
          }
        }
      });
    }
    const n = doc.internal.getNumberOfPages();
    for (let i = 1; i <= n; i++) {
      doc.setPage(i);
      doc.setDrawColor(...line);
      doc.setLineWidth(0.2);
      doc.line(M, H - 17, W - M, H - 17);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(6.8);
      doc.setTextColor(...mut);
      doc.text(doc.splitTextToSize(clean(FOOT), W - 2 * M - 22), M, H - 13.4);
      doc.text(`Seite ${i} von ${n}`, W - M, H - 13.4, { align: "right" });
    }
    return doc;
  };

  // src/sync.js
  var createSync = ({ getData, setData, onState }) => {
    let db = null, uid = null, col = null, stop = null, remote = {}, busy = false, again = false, timer = 0, ready = false, dead = false, loadT = 0;
    const say = (s) => onState({ at: Date.now(), ...s });
    const useC = async (n) => {
      try {
        return window.claude && window.claude.use ? await window.claude.use(n) : null;
      } catch {
        return null;
      }
    };
    const open = async () => {
      if (db && uid) return true;
      const [d, u] = await Promise.all([useC("db"), useC("user")]);
      if (!d || !u) return false;
      const id = await u.id();
      if (!id) return false;
      db = d;
      uid = id;
      col = db.collection("data/users/" + uid);
      return true;
    };
    const push = async () => {
      if (!ready || dead) return;
      if (busy) {
        again = true;
        return;
      }
      busy = true;
      say({ s: "läuft" });
      try {
        const docs = toDocs(getData());
        let n = 0;
        for (const [id, body] of Object.entries(docs)) {
          const t = stable(body);
          if (remote[id] === t) continue;
          await col.doc(id).set(JSON.parse(t));
          remote[id] = t;
          n++;
        }
        for (const id of Object.keys(remote)) if (!docs[id] && (id.startsWith("p-") || id.startsWith("e-"))) {
          await col.doc(id).delete();
          delete remote[id];
        }
        say({ s: "ok", n });
      } catch (e) {
        const c = e && e.code;
        if (c === "invalid_argument" || c === "not_granted" || c === "revoked" || c === "capability_disabled") {
          dead = true;
          say({ s: "gesperrt", code: c });
        } else say({ s: c === "quota_exceeded" ? "voll" : "fehler", code: c });
      }
      busy = false;
      if (again) {
        again = false;
        schedule(400);
      }
    };
    const schedule = (ms = 1800) => {
      clearTimeout(timer);
      timer = setTimeout(push, ms);
    };
    const take = (snap) => {
      if (snap.metadata && (snap.metadata.fromCache || snap.metadata.hasPendingWrites)) return;
      clearTimeout(loadT);
      const docs = {};
      snap.docs.forEach((d) => {
        docs[d.id] = d.data();
      });
      remote = {};
      Object.entries(docs).forEach(([k, v]) => {
        remote[k] = stable(v);
      });
      const far = fromDocs(JSON.parse(JSON.stringify(docs)));
      ready = true;
      if (far) {
        const m = mergeData(getData(), migrate(far).data, { byName: true });
        if (stable(toDocs(m.data)) !== stable(toDocs(getData()))) setData(m.data);
      }
      say({ s: "ok" });
      schedule(200);
    };
    return {
      available: async () => {
        const [d, u] = await Promise.all([useC("db"), useC("user")]);
        if (!d || !u) return false;
        return !!await u.id();
      },
      start: async () => {
        dead = false;
        say({ s: "läuft" });
        if (!await open()) {
          say({ s: "fehlt" });
          return false;
        }
        if (stop) stop();
        loadT = setTimeout(() => {
          if (!ready) say({ s: "offline" });
        }, 1e4);
        stop = col.onSnapshot(take, (e) => {
          clearTimeout(loadT);
          dead = true;
          say({ s: "gesperrt", code: e && e.code });
        });
        return true;
      },
      stop: () => {
        if (stop) stop();
        stop = null;
        ready = false;
        clearTimeout(timer);
      },
      changed: () => {
        if (ready) schedule();
      },
      now: () => {
        if (ready) schedule(0);
      },
      wipe: async () => {
        if (!await open()) return false;
        const s = await col.get();
        for (const d of s.docs) await col.doc(d.id).delete();
        remote = {};
        return true;
      }
    };
  };

  // src/texts.js
  var FAQ = [
    ["Warum schwanken die Werte über den Tag?", "Die Atemwege folgen einem Tagesrhythmus. Morgens sind die Werte meist am niedrigsten, am späten Nachmittag am höchsten. Die App vergleicht deshalb Morgenwerte nur mit Morgenwerten. Als auffällig gilt nach GINA eine Schwankung von mehr als 10 Prozent bei Erwachsenen und mehr als 13 Prozent bei Kindern von 6 bis 11 Jahren, gemittelt über ein bis zwei Wochen."],
    ["Was ist ein normaler Wert?", "Tabellenwerte nach Alter, Größe und Geschlecht sind grob. Zwei gesunde Menschen mit gleichen Maßen können deutlich verschieden pusten. Entscheiden soll der Vergleich mit deinem persönlichen Bestwert aus einer stabilen Zeit."],
    ["Warum drei Versuche?", "Undichte Lippen oder ein zögerlicher Stoß drücken den Wert. Der beste Versuch kommt deiner Leistung am nächsten. Liegen die beiden besten mehr als 40 l/min auseinander, bittet die App um einen weiteren Versuch, höchstens zwei zusätzliche."],
    ["Warum wird die Ampel gelb, obwohl der Wert grün ist?", "Atemnot, Pfeifen, Engegefühl, nächtliches Aufwachen oder das Notfallspray zählen mit. Dann zeigt die Ampel mindestens Gelb. Atemnot in Ruhe oder erschwertes Sprechen ist immer Rot, egal was das Gerät anzeigt."],
    ["Wann kommt die Frühwarnung?", "Wenn du drei Tage lang zur gleichen Tageszeit im Schnitt mindestens 10 Prozent weniger pustest als in den elf Tagen davor. Die Grenze ist eine Faustregel dieser App und steht in keiner Leitlinie. Entscheidend bleibt, wie es dir geht und was in deinem Notfallplan steht."],
    ["Vor oder nach dem Spray messen?", "Für den Verlauf vor dem Inhalieren. Werte nach dem Spray kannst du extra markieren, sie fließen nicht in Schwankung, Frühwarnung und Bestwert ein."],
    ["Wann soll ich den Bestwert neu ermitteln?", "Nach einer Therapieänderung, nach einem neuen Gerät und sonst etwa einmal im Jahr, in einer Zeit ohne Beschwerden. Alte Einträge behalten ihre Farbe, weil die App sich merkt, ab wann welcher Bestwert galt."],
    ["Ersetzt das die Lungenfunktion in der Praxis?", "Nein. Peak Flow zeigt den Verlauf zu Hause. Die Spirometrie misst mehr und bleibt die Grundlage für Diagnose und Behandlung."]
  ];
  var HOW = ["Stell dich hin oder setz dich aufrecht. Schieb den Zeiger auf null.", "Atme so tief ein, wie du kannst. Schließ die Lippen fest um das Mundstück.", "Puste kurz und kräftig, wie beim Kerzenausblasen. Lies den Wert ab.", "Mach das dreimal. Der beste Wert zählt.", "Miss vor dem Inhalieren und möglichst immer zur gleichen Zeit, morgens und abends."];
  var QUELLEN = ["Global Initiative for Asthma (GINA), Global Strategy for Asthma Management and Prevention, 2022, Box 1-2 (Tagesschwankung)", "Kassenärztliche Vereinigung Baden-Württemberg, Asthma-Selbstmanagementplan, ohne Jahr (Ampel 50 und 80 Prozent, Verhalten unter 50 Prozent)", "Miller u. a., Standardisation of spirometry, 2005 (drei Versuche, Abstand höchstens 40 l/min)", "Nunn und Gregg, New regression equations for predicting peak expiratory flow in adults, BMJ 1989, umgerechnet auf die EU-Skala nach EN 13826", "MeteoSchweiz, Belastungsklassen allergener Pollenarten, 2024 (Pollenstufen in der Web-App)"];

  // src/film.js
  var FILM = { src: "film/startfilm.mp4", poster: "film/startfilm.jpg", key: "pf-film-gesehen", ready: true };
  var FILM_CUES = [[1.2, 3.32, "Willkommen im Peak-Flow-Tagebuch!"], [3.45, 7.76, "In einer Minute siehst du, wie du richtig misst und was dir die App abnimmt."], [8.6, 11.95, "Stell dich aufrecht hin und schieb den Zeiger ganz nach unten."], [12.3, 13.66, "Atme tief ein."], [14.9, 17.05, "Schließ die Lippen fest um das Mundstück."], [17.4, 20.16, "Und dann: kurz und kräftig pusten!"], [21.6, 22.77, "Mach das dreimal."], [22.98, 24.36, "Der beste Wert zählt."], [25.5, 27.03, "Tippe die drei Zahlen ein."], [27.2, 30.65, "Liegen sie weit auseinander, bittet dich die App um einen weiteren Versuch."], [31.9, 33.63, "Danach sagst du, wie es dir geht."], [33.8, 35.34, "Und schon siehst du die Ampel."], [35.4, 38.42, "Sie vergleicht jede Messung mit deinem persönlichen Bestwert."], [39.5, 41.82, "Grün heißt: Alles läuft nach Plan."], [42.3, 45.31, "Gelb heißt: Schone dich und miss bald noch einmal."], [45.8, 49.19, "Rot heißt: sofort handeln, nach deinem Notfallplan."], [50.3, 53.35, "Im Verlauf erkennst du, ob deine Atemwege stabil sind."], [53.6, 56.46, "Werden die Morgenwerte schlechter, warnt dich die App früh."], [57.6, 62.15, "Und für den nächsten Termin in der Praxis gibt es ein Arztblatt, alles auf einer Seite."], [63.3, 64.85, "Leg am besten gleich los."], [64.95, 67.43, "Deine erste Messung dauert keine zwei Minuten."]];

  // src/ui.jsx
  var import_react = __toESM(require_react(), 1);
  var P = { heute: "M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5h-5v5H5a1 1 0 0 1-1-1z", verlauf: "M4 5v14h16M7.5 14.5l3.5-4 3 2.5 5-6", plus: "M12 5v14M5 12h14", rat: "M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-7l-4.5 3.5V16H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM8 9.5h8M8 12.5h5", mehr: "M4 7h16M4 12h16M4 17h16", ok: "m5 12.5 4.5 4.5L19 7.5", warn: "M12 4 3 19.5h18zM12 10v4.5M12 17v.4", stop: "M8.3 3.5h7.4l4.8 4.8v7.4l-4.8 4.8H8.3l-4.8-4.8V8.3zM9 9l6 6M15 9l-6 6", frage: "M9.3 9.4a2.8 2.8 0 1 1 3.6 2.7c-.6.2-.9.7-.9 1.3v.6M12 17v.3", x: "M6 6l12 12M18 6 6 18", weg: "M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13", stift: "M4 20l1-4L16 5l3 3L8 19zM14 7l3 3", person: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20a7.5 7.5 0 0 1 15 0", plan: "M7 3.5h7l4 4V20H7a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1zM14 3.5V8h4M9 12h6M9 15.5h6", pille: "M10 20.5a4.95 4.95 0 0 1-7-7l7-7a4.95 4.95 0 0 1 7 7zM7 10l7 7", wolke: "M7 18.5a4 4 0 0 1-.5-7.97 5.5 5.5 0 0 1 10.7-1.2A4.6 4.6 0 0 1 17 18.5zM12 11v5M9.7 13.7 12 11.3l2.3 2.4", glocke: "M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5h4", hilfe: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9.5a2.5 2.5 0 1 1 3.3 2.4c-.5.2-.8.6-.8 1.1v.7M12 16.5v.2", film: "M4 6h16v12H4zM10 9.3v5.4l4.5-2.7z", stern: "M12 4l2.4 5 5.5.7-4 3.8 1 5.5-4.9-2.7L7.1 19l1-5.5-4-3.8 5.5-.7z", pollen: "M12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM12 9.5V5M12 19v-4.5M9.8 10.8 6 8.5M18 15.5l-3.8-2.3M14.2 10.8 18 8.5M6 15.5l3.8-2.3", chev: "m9 5 7 7-7 7", laut: "M4 9.5v5h3.5L13 19V5L7.5 9.5zM16.5 9a4.5 4.5 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11", stumm: "M4 9.5v5h3.5L13 19V5L7.5 9.5zM16.5 9.5l5 5M21.5 9.5l-5 5", teilen: "M12 15V4M8 7.5 12 3.5l4 4M5 12v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7", geraet: "M8.5 3h7a1 1 0 0 1 1 1v13h-9V4a1 1 0 0 1 1-1zM10 17v4h4v-4M13.5 6v7.5M11 6.5h2.5M11 9.5h2.5M11 12.5h2.5", kalender: "M5 6h14v14H5zM5 10.5h14M8.5 4v3.5M15.5 4v3.5" };
  var I = ({ n }) => /* @__PURE__ */ import_react.default.createElement("svg", { className: "i", viewBox: "0 0 24 24", "aria-hidden": "true" }, /* @__PURE__ */ import_react.default.createElement("path", { d: P[n] }));
  var ZONE = { green: { l: "Grün", i: "ok", c: "#1F8A5D" }, yellow: { l: "Gelb", i: "warn", c: "#E0A528" }, red: { l: "Rot", i: "stop", c: "#C6403C" }, none: { l: "Noch ohne Ampel", i: "frage", c: "#9FB0B8" } };
  var Zone = ({ z }) => /* @__PURE__ */ import_react.default.createElement("span", { className: `zone z-${z}` }, /* @__PURE__ */ import_react.default.createElement(I, { n: ZONE[z].i }), ZONE[z].l);
  var Logo = ({ s = 38 }) => /* @__PURE__ */ import_react.default.createElement("svg", { width: s, height: s, viewBox: "0 0 48 48", "aria-hidden": "true", style: { flex: "none" } }, /* @__PURE__ */ import_react.default.createElement("rect", { x: "1", y: "1", width: "46", height: "46", rx: "13", fill: "#0E6E6B" }), /* @__PURE__ */ import_react.default.createElement("path", { d: "M9 30C15 30 15 15 21 15S27 34 33 34 39 21 39 21", fill: "none", stroke: "#FFFFFF", strokeWidth: "3.4", strokeLinecap: "round" }), /* @__PURE__ */ import_react.default.createElement("circle", { cx: "39", cy: "21", r: "3.4", fill: "#A8DECF" }));
  var Card = ({ children, k = "", ...r }) => /* @__PURE__ */ import_react.default.createElement("section", { className: `card ${k}`, ...r }, children);
  var Lab = ({ children, r }) => /* @__PURE__ */ import_react.default.createElement("div", { className: "lab" }, /* @__PURE__ */ import_react.default.createElement("span", null, children), r != null && /* @__PURE__ */ import_react.default.createElement("span", { className: "r" }, r));
  var Chip = ({ on, k = "", children, ...r }) => /* @__PURE__ */ import_react.default.createElement("button", { type: "button", className: `chip ${k} ${on ? "on" : ""}`, "aria-pressed": !!on, ...r }, children);
  var Seg = ({ v, set, opts, label }) => /* @__PURE__ */ import_react.default.createElement("div", { className: "seg", role: "group", "aria-label": label }, opts.map(([k, l]) => /* @__PURE__ */ import_react.default.createElement("button", { type: "button", key: k, className: v === k ? "on" : "", "aria-pressed": v === k, onClick: () => set(k) }, l)));
  var Switch = ({ on, set, children, disabled }) => /* @__PURE__ */ import_react.default.createElement("button", { type: "button", className: `sw ${on ? "on" : ""}`, role: "switch", "aria-checked": !!on, disabled, onClick: () => set(!on) }, /* @__PURE__ */ import_react.default.createElement("span", null, children), /* @__PURE__ */ import_react.default.createElement("i", null));
  var Note = ({ k = "in", i, children }) => /* @__PURE__ */ import_react.default.createElement("div", { className: `note ${k}` }, /* @__PURE__ */ import_react.default.createElement(I, { n: i || { ok: "ok", am: "warn", rd: "stop", in: "hilfe" }[k] }), /* @__PURE__ */ import_react.default.createElement("div", null, children));
  var Acc = ({ open, set, icon, title, st, children }) => /* @__PURE__ */ import_react.default.createElement("div", { className: `acc ${open ? "open" : ""}` }, /* @__PURE__ */ import_react.default.createElement("button", { type: "button", "aria-expanded": !!open, onClick: () => set(!open) }, icon && /* @__PURE__ */ import_react.default.createElement(I, { n: icon }), /* @__PURE__ */ import_react.default.createElement("span", null, title), st && /* @__PURE__ */ import_react.default.createElement("span", { className: "st" }, st), /* @__PURE__ */ import_react.default.createElement("span", { className: "ch" }, /* @__PURE__ */ import_react.default.createElement(I, { n: "chev" }))), open && /* @__PURE__ */ import_react.default.createElement("div", { className: "in" }, children));
  function Sheet({ title, close, children, full, head }) {
    const ref = (0, import_react.useRef)(null), last = (0, import_react.useRef)(null);
    (0, import_react.useEffect)(() => {
      last.current = document.activeElement;
      const k = (e) => {
        if (e.key === "Escape") close();
      };
      document.addEventListener("keydown", k);
      document.body.style.overflow = "hidden";
      ref.current && ref.current.focus({ preventScroll: true });
      return () => {
        document.removeEventListener("keydown", k);
        document.body.style.overflow = "";
        try {
          last.current && last.current.focus({ preventScroll: true });
        } catch {
        }
      };
    }, []);
    return /* @__PURE__ */ import_react.default.createElement("div", { className: "ov", onClick: (e) => {
      if (e.target === e.currentTarget) close();
    } }, /* @__PURE__ */ import_react.default.createElement("div", { className: `sheet ${full ? "full" : ""}`, role: "dialog", "aria-modal": "true", "aria-label": title, tabIndex: -1, ref, style: { outline: "none" } }, /* @__PURE__ */ import_react.default.createElement("div", { className: "sh" }, /* @__PURE__ */ import_react.default.createElement("h2", null, title), head, /* @__PURE__ */ import_react.default.createElement("button", { type: "button", className: "ico", "aria-label": "Schließen", onClick: close }, /* @__PURE__ */ import_react.default.createElement(I, { n: "x" }))), children));
  }
  function Attempts({ vals, set, cur, setCur }) {
    const n = Math.max(3, vals.length), nums = vals.map((v) => parseInt(v, 10)).filter((v) => v >= MIN_V), max = nums.length ? Math.max(...nums) : null;
    const put = (d) => {
      const i = cur, v = [...vals];
      while (v.length < n) v.push("");
      const old = v[i] || "";
      v[i] = old.length >= 3 ? d : old === "" && d === "0" ? "" : old + d;
      set(v);
      if (v[i].length === 3 && i < n - 1 && !v[i + 1]) setTimeout(() => setCur(i + 1), 120);
    };
    const del = () => {
      const v = [...vals];
      if (!v[cur] && cur > 0) {
        setCur(cur - 1);
        return;
      }
      v[cur] = (v[cur] || "").slice(0, -1);
      set(v);
    };
    (0, import_react.useEffect)(() => {
      const k = (e) => {
        if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
        if (/^[0-9]$/.test(e.key)) {
          e.preventDefault();
          put(e.key);
        } else if (e.key === "Backspace") {
          e.preventDefault();
          del();
        }
      };
      document.addEventListener("keydown", k);
      return () => document.removeEventListener("keydown", k);
    });
    return /* @__PURE__ */ import_react.default.createElement(import_react.default.Fragment, null, /* @__PURE__ */ import_react.default.createElement("div", { className: "att" }, Array.from({ length: n }, (_, i) => /* @__PURE__ */ import_react.default.createElement("button", { type: "button", key: i, className: `${cur === i ? "on" : ""} ${max && +vals[i] === max ? "best" : ""}`, onClick: () => setCur(i), "aria-label": `Versuch ${i + 1}: ${vals[i] || "leer"}` }, /* @__PURE__ */ import_react.default.createElement("small", null, i + 1, ". Versuch"), vals[i] || "–"))), /* @__PURE__ */ import_react.default.createElement("div", { className: "keys" }, ["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => /* @__PURE__ */ import_react.default.createElement("button", { type: "button", key: d, onClick: () => put(d) }, d)), /* @__PURE__ */ import_react.default.createElement("button", { type: "button", className: "fn", onClick: del, "aria-label": "Ziffer löschen" }, "Löschen"), /* @__PURE__ */ import_react.default.createElement("button", { type: "button", onClick: () => put("0") }, "0"), /* @__PURE__ */ import_react.default.createElement("button", { type: "button", className: "fn", disabled: cur >= n - 1, onClick: () => setCur(Math.min(n - 1, cur + 1)) }, "Nächster")));
  }
  var AttemptNote = ({ chk }) => !chk.n ? null : chk.again ? /* @__PURE__ */ import_react.default.createElement(Note, { k: "am" }, "Die beiden besten Versuche liegen ", /* @__PURE__ */ import_react.default.createElement("b", null, chk.diff, " l/min"), " auseinander. Puste bitte noch einmal, dann ist der Wert verlässlicher.") : chk.unsure ? /* @__PURE__ */ import_react.default.createElement(Note, { k: "am" }, "Auch nach fünf Versuchen liegen die besten Werte ", chk.diff, " l/min auseinander. Achte auf fest geschlossene Lippen und einen kurzen, kräftigen Stoß. Du kannst trotzdem speichern.") : chk.ok ? /* @__PURE__ */ import_react.default.createElement(Note, { k: "ok" }, "Gute Messung: Die beiden besten Versuche liegen nur ", chk.diff, " l/min auseinander. Es zählt ", /* @__PURE__ */ import_react.default.createElement("b", null, chk.max, " l/min"), ".") : /* @__PURE__ */ import_react.default.createElement(Note, null, "Es zählt der beste Versuch, zurzeit ", /* @__PURE__ */ import_react.default.createElement("b", null, chk.max, " l/min"), ". Drei Versuche machen die Messung verlässlicher.");

  // src/entry.jsx
  var import_react2 = __toESM(require_react(), 1);
  var ADVICE = {
    green: "Alles wie geplant weiter: Medikamente und Bewegung nach deinem Plan.",
    yellow: "Schone dich und miss in ein paar Stunden noch einmal. Halte dich an deinen Notfallplan. Bleibt es gelb oder werden die Beschwerden stärker, ruf in der Praxis an.",
    none: "Die Farbe fehlt, weil noch kein persönlicher Bestwert eingetragen ist. Bei Beschwerden zählt immer, wie es dir geht."
  };
  var Spray = ({ plan }) => /* @__PURE__ */ import_react2.default.createElement("li", null, /* @__PURE__ */ import_react2.default.createElement("span", null, /* @__PURE__ */ import_react2.default.createElement("b", null, "Notfallspray"), " nehmen, so wie es in deinem Notfallplan steht.", plan && /* @__PURE__ */ import_react2.default.createElement(import_react2.default.Fragment, null, /* @__PURE__ */ import_react2.default.createElement("br", null), /* @__PURE__ */ import_react2.default.createElement("span", { style: { whiteSpace: "pre-wrap" } }, "Dein Plan: ", plan))));
  var Tel = ({ tel }) => tel ? /* @__PURE__ */ import_react2.default.createElement("span", { className: "mut", style: { whiteSpace: "pre-wrap" } }, tel) : null;
  function RedSteps({ p, a, onRecheck, recheck }) {
    const plan = ((p.actionPlan || {}).red || "").trim(), tel = ((p.actionPlan || {}).contacts || "").trim();
    if (a && a.severe) return /* @__PURE__ */ import_react2.default.createElement(import_react2.default.Fragment, null, /* @__PURE__ */ import_react2.default.createElement("p", { style: { marginBottom: 12 } }, /* @__PURE__ */ import_react2.default.createElement("b", null, "Atemnot in Ruhe ist immer Rot,"), " egal, was das Gerät anzeigt."), /* @__PURE__ */ import_react2.default.createElement("a", { className: "btn red w", href: "tel:112", style: { minHeight: 58, fontSize: 18 } }, "112 anrufen"), /* @__PURE__ */ import_react2.default.createElement("ol", { className: "steps", style: { marginTop: 14 } }, /* @__PURE__ */ import_react2.default.createElement("li", null, /* @__PURE__ */ import_react2.default.createElement("span", null, /* @__PURE__ */ import_react2.default.createElement("b", null, "Ruf jetzt 112 an"), ", wenn dir das Sprechen schwerfällt, die Lippen blau werden oder du dir unsicher bist.")), /* @__PURE__ */ import_react2.default.createElement(Spray, { plan }), /* @__PURE__ */ import_react2.default.createElement("li", null, /* @__PURE__ */ import_react2.default.createElement("span", null, /* @__PURE__ */ import_react2.default.createElement("b", null, "Aufrecht hinsetzen"), ", Arme abstützen, mit Lippenbremse ausatmen.")), /* @__PURE__ */ import_react2.default.createElement("li", null, /* @__PURE__ */ import_react2.default.createElement("span", null, /* @__PURE__ */ import_react2.default.createElement("b", null, "Bleib nicht allein."), " Wird es nach dem Spray nicht schnell besser, ruf spätestens dann 112 an."))), tel && /* @__PURE__ */ import_react2.default.createElement("div", { style: { marginTop: 12 } }, /* @__PURE__ */ import_react2.default.createElement(Tel, { tel })));
    return /* @__PURE__ */ import_react2.default.createElement(import_react2.default.Fragment, null, /* @__PURE__ */ import_react2.default.createElement("ol", { className: "steps" }, /* @__PURE__ */ import_react2.default.createElement("li", null, /* @__PURE__ */ import_react2.default.createElement("span", null, /* @__PURE__ */ import_react2.default.createElement("b", null, "Ruhig aufrecht hinsetzen"), ", Arme abstützen, mit Lippenbremse ausatmen.")), /* @__PURE__ */ import_react2.default.createElement(Spray, { plan }), /* @__PURE__ */ import_react2.default.createElement("li", null, /* @__PURE__ */ import_react2.default.createElement("span", null, /* @__PURE__ */ import_react2.default.createElement("b", null, "Nach 10 Minuten noch einmal messen."), onRecheck && !recheck && /* @__PURE__ */ import_react2.default.createElement(import_react2.default.Fragment, null, /* @__PURE__ */ import_react2.default.createElement("br", null), /* @__PURE__ */ import_react2.default.createElement("button", { type: "button", className: "btn s quiet", style: { marginTop: 6 }, onClick: onRecheck }, "10-Minuten-Uhr starten")))), /* @__PURE__ */ import_react2.default.createElement("li", null, /* @__PURE__ */ import_react2.default.createElement("span", null, /* @__PURE__ */ import_react2.default.createElement("b", null, "Sofort 112 anrufen"), ", wenn es nicht besser wird, das Sprechen schwerfällt, die Lippen blau werden oder du dir unsicher bist."))), /* @__PURE__ */ import_react2.default.createElement("div", { className: "row", style: { marginTop: 12 } }, /* @__PURE__ */ import_react2.default.createElement("a", { className: "btn red", href: "tel:112" }, "112 anrufen"), /* @__PURE__ */ import_react2.default.createElement(Tel, { tel })));
  }
  function Advice({ p, a, onRecheck, recheck }) {
    if (a.zone === "red") return /* @__PURE__ */ import_react2.default.createElement(RedSteps, { p, a, onRecheck, recheck });
    const plan = ((p.actionPlan || {})[a.zone] || "").trim();
    return /* @__PURE__ */ import_react2.default.createElement(import_react2.default.Fragment, null, a.raised && /* @__PURE__ */ import_react2.default.createElement("p", { style: { marginBottom: 6 } }, /* @__PURE__ */ import_react2.default.createElement("b", null, a.byValue === "green" ? "Der Wert allein wäre grün." : "Wegen deiner Beschwerden gelb."), " ", a.why.join(", "), " ", a.why.length > 1 ? "heben" : "hebt", " die Ampel auf Gelb."), /* @__PURE__ */ import_react2.default.createElement("p", { style: { whiteSpace: "pre-wrap" } }, plan || ADVICE[a.zone]), plan && /* @__PURE__ */ import_react2.default.createElement("p", { className: "mut", style: { marginTop: 4 } }, "Aus deinem Notfallplan", (p.actionPlan.contacts || "").trim() ? ` · ${p.actionPlan.contacts.trim()}` : ""));
  }
  function EntrySheet({ p, edit, preset, close, save, pollen }) {
    const t0 = (0, import_react2.useMemo)(() => now(), []), e0 = edit || {};
    const [vals, setVals] = (0, import_react2.useState)(edit ? [...(e0.attempts && e0.attempts.length ? e0.attempts : [e0.value]).map(String)] : preset ? preset.map(String) : ["", "", ""]), [cur, setCur] = (0, import_react2.useState)(edit || preset ? Math.min(2, (preset || e0.attempts || [1]).length) % 3 : 0);
    const [step, setStep] = (0, import_react2.useState)(preset ? 2 : 1), [date, setDate] = (0, import_react2.useState)(e0.date || isoOf(t0)), [time, setTime] = (0, import_react2.useState)(edit ? e0.time || "" : timeOf(t0)), [slot, setSlot] = (0, import_react2.useState)(e0.slot || slotFromHour(t0.getHours())), [when, setWhen] = (0, import_react2.useState)(false);
    const [phase, setPhase] = (0, import_react2.useState)(e0.phase || "vor"), [sym, setSym] = (0, import_react2.useState)(e0.symptoms || []), [none, setNone] = (0, import_react2.useState)(!!e0.noSymptoms), [severe, setSevere] = (0, import_react2.useState)(!!e0.severe), [spray, setSpray] = (0, import_react2.useState)(!!e0.spray), [trig, setTrig] = (0, import_react2.useState)(e0.triggers || (pollen && pollen.level >= 2 ? ["Pollen"] : [])), [note, setNote] = (0, import_react2.useState)(e0.note || ""), [more, setMore] = (0, import_react2.useState)(!!(edit && (e0.note || (e0.triggers || []).length))), [sure, setSure] = (0, import_react2.useState)(false), [err, setErr] = (0, import_react2.useState)("");
    const nums = vals.map((v) => parseInt(v, 10)).filter((v) => v >= MIN_V && v <= MAX_V), chk = checkAttempts(nums), high = chk.max ? looksTooHigh(chk.max, edit ? { ...p, entries: p.entries.filter((x) => x.id !== edit.id) } : p) : null;
    const fin = (v, i) => !!v && (v.length >= 3 || i !== cur), live = checkAttempts(vals.filter(fin).map((v) => parseInt(v, 10))), wrong = vals.some((v, i) => fin(v, i) && (parseInt(v, 10) < MIN_V || parseInt(v, 10) > MAX_V));
    (0, import_react2.useEffect)(() => {
      if (live.again && vals.length < 5 && vals.every(fin)) {
        const v = [...vals, ""];
        setVals(v);
        setCur(v.length - 1);
      }
    }, [live.again, vals, cur]);
    const next = () => {
      if (!chk.max) {
        setErr("Trag mindestens einen Versuch zwischen 50 und 900 l/min ein.");
        return;
      }
      if (high && !sure) {
        setErr("hoch");
        return;
      }
      setErr("");
      setStep(2);
    };
    const done = (o = {}) => {
      const s = { symptoms: none ? [] : sym, noSymptoms: none, severe, spray, ...o };
      if (s.noSymptoms) {
        s.symptoms = [];
        s.severe = false;
      }
      save({ ...e0, id: e0.id || newId(), date, time: time || void 0, slot, value: chk.max, attempts: nums, phase, ...s, triggers: trig, note: note.trim(), u: Date.now() });
    };
    const togg = (s) => {
      setNone(false);
      setSym(sym.includes(s) ? sym.filter((x) => x !== s) : [...sym, s]);
    }, today = todayISO(), when0 = date === today ? "heute" : date === daysAgoISO(1) ? "gestern" : fmtDate(date);
    return /* @__PURE__ */ import_react2.default.createElement(Sheet, { title: edit ? "Messung ändern" : step === 1 ? "Messung eintragen" : "Wie geht es dir?", close, full: true }, step === 1 ? /* @__PURE__ */ import_react2.default.createElement("div", { className: "stack" }, /* @__PURE__ */ import_react2.default.createElement(Attempts, { vals, set: (v) => {
      setVals(v);
      setErr("");
      setSure(false);
    }, cur, setCur }), wrong && /* @__PURE__ */ import_react2.default.createElement(Note, { k: "am" }, "Peak-Flow-Werte liegen zwischen 50 und 900 l/min. Schau noch einmal auf die Skala."), /* @__PURE__ */ import_react2.default.createElement(AttemptNote, { chk: live }), err === "hoch" ? /* @__PURE__ */ import_react2.default.createElement(Note, { k: "am" }, /* @__PURE__ */ import_react2.default.createElement("b", null, chk.max, " l/min"), " liegt weit über deinen bisherigen Werten", high && high.ref ? ` (höchstens ${high.ref})` : "", ". Vertippt?", /* @__PURE__ */ import_react2.default.createElement("div", { className: "row", style: { marginTop: 8 } }, /* @__PURE__ */ import_react2.default.createElement("button", { type: "button", className: "btn s", onClick: () => {
      setErr("");
      setCur(vals.findIndex((v) => +v === chk.max));
    } }, "Korrigieren"), /* @__PURE__ */ import_react2.default.createElement("button", { type: "button", className: "btn s ghost", onClick: () => {
      setSure(true);
      setErr("");
      setStep(2);
    } }, "Stimmt so"))) : err && /* @__PURE__ */ import_react2.default.createElement(Note, { k: "rd" }, err), /* @__PURE__ */ import_react2.default.createElement(Seg, { label: "Zeitpunkt zum Spray", v: phase, set: setPhase, opts: [["vor", "vor dem Spray"], ["nach", "nach dem Spray"]] }), /* @__PURE__ */ import_react2.default.createElement("button", { type: "button", className: "link", style: { textAlign: "left" }, "aria-expanded": when, onClick: () => setWhen(!when) }, when0, time ? `, ${time} Uhr` : "", ", ", slot, " · ändern"), when && /* @__PURE__ */ import_react2.default.createElement("div", { className: "stack" }, /* @__PURE__ */ import_react2.default.createElement("div", { style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 } }, /* @__PURE__ */ import_react2.default.createElement("label", { className: "fld" }, /* @__PURE__ */ import_react2.default.createElement("span", null, "Datum"), /* @__PURE__ */ import_react2.default.createElement("input", { className: "inp", type: "date", max: today, value: date, onChange: (e) => e.target.value && setDate(e.target.value) })), /* @__PURE__ */ import_react2.default.createElement("label", { className: "fld" }, /* @__PURE__ */ import_react2.default.createElement("span", null, "Uhrzeit"), /* @__PURE__ */ import_react2.default.createElement("input", { className: "inp", type: "time", value: time, onChange: (e) => {
      setTime(e.target.value);
      if (e.target.value) setSlot(slotFromHour(+e.target.value.slice(0, 2)));
    } }))), /* @__PURE__ */ import_react2.default.createElement(Seg, { label: "Tageszeit", v: slot, set: setSlot, opts: SLOTS.map((s) => [s.id, s.label]) })), /* @__PURE__ */ import_react2.default.createElement("button", { type: "button", className: "btn w", onClick: next, disabled: !chk.max }, "Weiter")) : /* @__PURE__ */ import_react2.default.createElement("div", { className: "stack" }, /* @__PURE__ */ import_react2.default.createElement("div", { className: "row" }, /* @__PURE__ */ import_react2.default.createElement("b", { style: { fontSize: 22 } }, chk.max, " l/min"), /* @__PURE__ */ import_react2.default.createElement(Zone, { z: assess({ date, value: chk.max, symptoms: none ? [] : sym, severe: severe && !none, spray }, p).zone }), !edit && /* @__PURE__ */ import_react2.default.createElement("button", { type: "button", className: "link", style: { marginLeft: "auto" }, onClick: () => setStep(1) }, "Wert ändern")), !edit && !sym.length && !severe && !spray && /* @__PURE__ */ import_react2.default.createElement("button", { type: "button", className: "btn green w", style: { minHeight: 58, fontSize: 17 }, onClick: () => done({ noSymptoms: true, symptoms: [], severe: false }) }, /* @__PURE__ */ import_react2.default.createElement(I, { n: "ok" }), "Keine Beschwerden, speichern"), edit && /* @__PURE__ */ import_react2.default.createElement(Chip, { on: none, onClick: () => {
      setNone(!none);
      setSym([]);
      setSevere(false);
    } }, "Keine Beschwerden"), /* @__PURE__ */ import_react2.default.createElement("div", null, /* @__PURE__ */ import_react2.default.createElement("p", { className: "mut", style: { marginBottom: 8 } }, "Oder antippen, was zutrifft:"), /* @__PURE__ */ import_react2.default.createElement("div", { className: "row" }, SYMPTOMS.map((s) => /* @__PURE__ */ import_react2.default.createElement(Chip, { key: s, k: "amber", on: sym.includes(s), onClick: () => togg(s) }, s)))), /* @__PURE__ */ import_react2.default.createElement("div", { className: "row" }, /* @__PURE__ */ import_react2.default.createElement(Chip, { k: "red", on: spray, onClick: () => setSpray(!spray) }, "Notfallspray gebraucht"), /* @__PURE__ */ import_react2.default.createElement(Chip, { k: "red", on: severe, onClick: () => {
      setNone(false);
      setSevere(!severe);
    } }, "Atemnot in Ruhe, Sprechen fällt schwer")), severe && /* @__PURE__ */ import_react2.default.createElement(Note, { k: "rd" }, /* @__PURE__ */ import_react2.default.createElement("b", null, "Das ist ein Notfallzeichen."), " Fällt dir das Sprechen schwer, ruf jetzt an. Eintragen kannst du später.", /* @__PURE__ */ import_react2.default.createElement("div", { style: { marginTop: 10 } }, /* @__PURE__ */ import_react2.default.createElement("a", { className: "btn red", href: "tel:112" }, "112 anrufen"))), !more ? /* @__PURE__ */ import_react2.default.createElement("button", { type: "button", className: "link", style: { textAlign: "left" }, onClick: () => setMore(true) }, "Auslöser oder Notiz hinzufügen", trig.length ? ` (${trig.join(", ")})` : "") : /* @__PURE__ */ import_react2.default.createElement(import_react2.default.Fragment, null, /* @__PURE__ */ import_react2.default.createElement("div", null, /* @__PURE__ */ import_react2.default.createElement("p", { className: "mut", style: { marginBottom: 8 } }, "Möglicher Auslöser"), /* @__PURE__ */ import_react2.default.createElement("div", { className: "row" }, TRIGGERS.map((t) => /* @__PURE__ */ import_react2.default.createElement(Chip, { key: t, k: "s", on: trig.includes(t), onClick: () => setTrig(trig.includes(t) ? trig.filter((x) => x !== t) : [...trig, t]) }, t)))), /* @__PURE__ */ import_react2.default.createElement("label", { className: "fld" }, /* @__PURE__ */ import_react2.default.createElement("span", null, "Notiz"), /* @__PURE__ */ import_react2.default.createElement("textarea", { className: "inp", rows: 2, value: note, onChange: (e) => setNote(e.target.value), placeholder: "zum Beispiel: nach dem Treppensteigen" }))), (edit || sym.length > 0 || severe || spray) && /* @__PURE__ */ import_react2.default.createElement("button", { type: "button", className: "btn w", onClick: () => done() }, "Speichern")));
  }
  function Begleiter({ close, done, voice, setVoice }) {
    const [n, setN] = (0, import_react2.useState)(0), [st, setSt] = (0, import_react2.useState)("bereit"), [vals, setVals] = (0, import_react2.useState)([]), [cur, setCur] = (0, import_react2.useState)(""), au = (0, import_react2.useRef)(null), tm = (0, import_react2.useRef)([]);
    const say = (k) => {
      if (!voice) return;
      try {
        const a = au.current || (au.current = new Audio());
        a.src = `ton/${k}.mp3`;
        const r = a.play();
        if (r && r.catch) r.catch(() => {
        });
      } catch {
      }
    };
    const later = (ms, f) => tm.current.push(setTimeout(f, ms)), clear = () => {
      tm.current.forEach(clearTimeout);
      tm.current = [];
    };
    (0, import_react2.useEffect)(() => {
      document.body.style.overflow = "hidden";
      const k = (e) => {
        if (e.key === "Escape") close();
      };
      document.addEventListener("keydown", k);
      say("start");
      let wl;
      try {
        navigator.wakeLock && navigator.wakeLock.request("screen").then((w) => {
          wl = w;
        }, () => {
        });
      } catch {
      }
      return () => {
        clear();
        document.body.style.overflow = "";
        document.removeEventListener("keydown", k);
        try {
          au.current && au.current.pause();
          wl && wl.release();
        } catch {
        }
      };
    }, []);
    (0, import_react2.useEffect)(() => {
      if (!voice && au.current) au.current.pause();
    }, [voice]);
    const blow = () => {
      clear();
      setSt("ein");
      say("ein");
      later(3300, () => {
        setSt("lippen");
        say("lippen");
      });
      later(5600, () => {
        setSt("los");
        say("los");
      });
      later(8300, () => {
        setSt("wert");
        setCur("");
        say("wert");
      });
    };
    const put = (d) => setCur((c) => c.length >= 3 ? d : c + d), v = parseInt(cur, 10), ok = v >= MIN_V && v <= MAX_V;
    const take = () => {
      const l = [...vals, v];
      setVals(l);
      const c = checkAttempts(l);
      if (l.length >= 3 && !c.again) {
        say("fertig");
        setSt("fertig");
        return;
      }
      setN(l.length);
      setSt("bereit");
      say(l.length === 1 ? "zwei" : l.length === 2 ? "drei" : "noch");
    };
    const chk = checkAttempts(vals), T = { bereit: [n > 2 ? "Noch einmal pusten" : "Zeiger auf null", n > 2 ? `Die besten Werte liegen ${chk.diff} l/min auseinander. Zeiger auf null und noch ein Versuch.` : "Stell dich aufrecht hin oder setz dich gerade. Schieb den Zeiger ganz nach unten."], ein: ["Tief einatmen", "So tief du kannst."], lippen: ["Lippen fest schließen", "Das Mundstück liegt zwischen den Zähnen, die Zunge versperrt es nicht."], los: ["Kurz und kräftig pusten!", "Ein schneller Stoß, wie beim Kerzenausblasen."], wert: ["Welcher Wert steht am Zeiger?", ""], fertig: ["Geschafft!", `Es zählt der beste Wert: ${chk.max} l/min.`] }[st];
    return /* @__PURE__ */ import_react2.default.createElement("div", { className: "gd", role: "dialog", "aria-modal": "true", "aria-label": "Messbegleiter" }, /* @__PURE__ */ import_react2.default.createElement("div", { className: "hd" }, /* @__PURE__ */ import_react2.default.createElement("b", null, st === "fertig" ? "Fertig" : `Versuch ${Math.min(5, vals.length + 1)}${vals.length < 3 ? " von 3" : ""}`), /* @__PURE__ */ import_react2.default.createElement("button", { type: "button", className: "ico", style: { marginLeft: "auto" }, "aria-label": voice ? "Stimme ausschalten" : "Stimme einschalten", "aria-pressed": voice, onClick: () => setVoice(!voice) }, /* @__PURE__ */ import_react2.default.createElement(I, { n: voice ? "laut" : "stumm" })), /* @__PURE__ */ import_react2.default.createElement("button", { type: "button", className: "ico", "aria-label": "Messbegleiter schließen", onClick: close }, /* @__PURE__ */ import_react2.default.createElement(I, { n: "x" }))), /* @__PURE__ */ import_react2.default.createElement("div", { className: "mid", "aria-live": "polite" }, st === "bereit" && /* @__PURE__ */ import_react2.default.createElement("img", { className: "gm", src: "bild/geraet-null.webp", alt: "" }), st === "ein" && /* @__PURE__ */ import_react2.default.createElement("div", { className: "blow in", key: "e" }, /* @__PURE__ */ import_react2.default.createElement("i", null)), st === "lippen" && /* @__PURE__ */ import_react2.default.createElement("img", { className: "gm", src: "bild/geraet-mund.webp", alt: "" }), st === "los" && /* @__PURE__ */ import_react2.default.createElement("div", { className: "blow out", key: "l" }, /* @__PURE__ */ import_react2.default.createElement("i", null), /* @__PURE__ */ import_react2.default.createElement("b", null, "Pffft!")), st === "fertig" && /* @__PURE__ */ import_react2.default.createElement("div", { className: "blow" }, /* @__PURE__ */ import_react2.default.createElement("i", { style: { opacity: 0.4 } }), /* @__PURE__ */ import_react2.default.createElement("b", null, chk.max)), /* @__PURE__ */ import_react2.default.createElement("h2", null, T[0]), T[1] && /* @__PURE__ */ import_react2.default.createElement("p", null, T[1])), st === "bereit" && /* @__PURE__ */ import_react2.default.createElement("div", null, /* @__PURE__ */ import_react2.default.createElement("button", { type: "button", className: "btn", onClick: blow }, n ? "Weiter" : "Los geht’s"), vals.length > 0 && /* @__PURE__ */ import_react2.default.createElement("p", { style: { marginTop: 10 } }, "Bisher: ", vals.join(", "), " l/min")), st === "wert" && /* @__PURE__ */ import_react2.default.createElement("div", { className: "pnl" }, /* @__PURE__ */ import_react2.default.createElement("div", { className: "att", style: { gridTemplateColumns: "1fr" } }, /* @__PURE__ */ import_react2.default.createElement("button", { type: "button", className: "on", tabIndex: -1 }, /* @__PURE__ */ import_react2.default.createElement("small", null, vals.length + 1, ". Versuch, l/min"), cur || "–")), /* @__PURE__ */ import_react2.default.createElement("div", { className: "keys" }, ["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => /* @__PURE__ */ import_react2.default.createElement("button", { type: "button", key: d, onClick: () => put(d) }, d)), /* @__PURE__ */ import_react2.default.createElement("button", { type: "button", className: "fn", onClick: () => setCur(cur.slice(0, -1)) }, "Löschen"), /* @__PURE__ */ import_react2.default.createElement("button", { type: "button", onClick: () => put("0") }, "0"), /* @__PURE__ */ import_react2.default.createElement("button", { type: "button", className: "fn", onClick: blow }, "Neu pusten")), /* @__PURE__ */ import_react2.default.createElement("button", { type: "button", className: "btn w", style: { marginTop: 10, maxWidth: "none" }, disabled: !ok, onClick: take }, "Übernehmen")), st === "fertig" && /* @__PURE__ */ import_react2.default.createElement("div", null, /* @__PURE__ */ import_react2.default.createElement("button", { type: "button", className: "btn", onClick: () => done(vals) }, "Weiter"), chk.unsure && /* @__PURE__ */ import_react2.default.createElement("p", { style: { marginTop: 10 } }, "Die besten Werte liegen noch ", chk.diff, " l/min auseinander.")), (st === "ein" || st === "lippen" || st === "los") && /* @__PURE__ */ import_react2.default.createElement("button", { type: "button", className: "btn sec", onClick: () => {
      clear();
      setSt("wert");
      setCur("");
    } }, "Ich habe schon gepustet"));
  }

  // src/app.jsx
  var VERSION = "4.1";
  var WEB = !!document.querySelector('link[rel="manifest"]');
  var WEBAPP_URL = "https://ufrefat-svg.github.io/efmu12/peakflow/";
  var CLAUDE_URL = "https://claude.ai/artifact/QpGUjjVpYjWtQPfwg6UPxh";
  var ls = { get: (k) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  }, set: (k, v) => {
    try {
      localStorage.setItem(k, v);
      return true;
    } catch {
      return false;
    }
  } };
  var pm = (t) => `${t > 0 ? "+" : t < 0 ? "−" : "±"}${Math.abs(t)}`;
  var r0 = Math.round;
  var fileName = (s) => s.replace(/[^\wäöüÄÖÜß-]+/g, "_");
  var loadLocal = () => {
    let raw = null;
    try {
      raw = JSON.parse(ls.get(KEY) || "null");
    } catch {
    }
    if (!raw) {
      try {
        const v = JSON.parse(ls.get(KEY_V1) || "null");
        if (v) raw = { profiles: [{ id: newId(), name: "Uli", best: v.best || null, provisional: !v.best, entries: v.entries || [] }], onboarded: true };
      } catch {
      }
    }
    const m = migrate(raw);
    if (!m.data) return { data: fresh(), notes: [], first: true };
    if (raw.schema !== SCHEMA) ls.set(KEY + "-vor-v4", JSON.stringify(raw));
    return { data: m.data, notes: m.notes, first: false };
  };
  function useClaude(name) {
    const [v, set] = (0, import_react3.useState)(void 0);
    (0, import_react3.useEffect)(() => {
      let on = true;
      (async () => {
        let r = null;
        try {
          r = window.claude && window.claude.use ? await window.claude.use(name) : null;
        } catch {
        }
        if (on) set(r || null);
      })();
      return () => {
        on = false;
      };
    }, [name]);
    return [v, set];
  }
  var since = (e) => {
    const h = (now().getTime() - stampOf(e)) / 36e5;
    if (e.date === todayISO()) return `heute${e.time ? `, ${e.time} Uhr` : `, ${e.slot}`}`;
    if (e.date === daysAgoISO(1)) return `gestern${e.time ? `, ${e.time} Uhr` : `, ${e.slot}`}`;
    return `vor ${Math.max(2, r0(h / 24))} Tagen (${fmtDate(e.date)})`;
  };
  function Ring({ e, a }) {
    const R = 52, len = 2 * Math.PI * R * 0.75, max = 1.1, f = a.pct == null ? 0 : Math.min(max, a.pct / 100) / max, arc = (x, y, col, w = 11, o = 1) => /* @__PURE__ */ import_react3.default.createElement("circle", { cx: "66", cy: "66", r: R, fill: "none", stroke: col, strokeWidth: w, strokeDasharray: `${Math.max(0, (y - x) * len - 1.5)} 999`, strokeDashoffset: -x * len, opacity: o, transform: "rotate(135 66 66)" });
    return /* @__PURE__ */ import_react3.default.createElement("div", { className: "ring", role: "img", "aria-label": `${e.value} Liter pro Minute${a.pct != null ? `, ${a.pct} Prozent vom Bestwert` : ""}` }, /* @__PURE__ */ import_react3.default.createElement("svg", { viewBox: "0 0 132 132" }, a.pct == null ? arc(0, 1, "#DCE5E8") : /* @__PURE__ */ import_react3.default.createElement(import_react3.default.Fragment, null, arc(0, 0.5 / max, "#F0C9C7"), arc(0.5 / max, 0.8 / max, "#F6DFA6"), arc(0.8 / max, 1, "#BFE3D0"), /* @__PURE__ */ import_react3.default.createElement("g", { transform: `rotate(${135 + f * 270} 66 66)` }, /* @__PURE__ */ import_react3.default.createElement("circle", { cx: 66 + R, cy: "66", r: "10", fill: ZONE[a.byValue].c, stroke: "#FFFFFF", strokeWidth: "3.5" })))), /* @__PURE__ */ import_react3.default.createElement("b", null, e.value, /* @__PURE__ */ import_react3.default.createElement("small", null, "l/min")));
  }
  function Status({ p, e, act }) {
    if (!e) return /* @__PURE__ */ import_react3.default.createElement(Card, null, /* @__PURE__ */ import_react3.default.createElement(Lab, null, "Los geht’s"), /* @__PURE__ */ import_react3.default.createElement("p", { style: { fontSize: 15 } }, "Trag deine erste Messung ein oder lass dich vom Messbegleiter führen."));
    const a = assess(e, p), old = daysBetween(e.date, todayISO()) > 2, rc = act.recheck;
    return /* @__PURE__ */ import_react3.default.createElement(Card, { k: a.zone === "red" && !old ? "alarm" : "" }, /* @__PURE__ */ import_react3.default.createElement("div", { className: "stat" }, /* @__PURE__ */ import_react3.default.createElement(Ring, { e, a }), /* @__PURE__ */ import_react3.default.createElement("div", null, /* @__PURE__ */ import_react3.default.createElement(Zone, { z: a.zone }), a.pct != null && /* @__PURE__ */ import_react3.default.createElement("div", { className: "pct" }, a.pct, " % vom Bestwert", a.kind === "sollwert" ? " (geschätzt)" : ""), /* @__PURE__ */ import_react3.default.createElement("div", { className: "when" }, since(e), e.phase === "nach" ? ", nach dem Spray" : ""))), /* @__PURE__ */ import_react3.default.createElement("div", { className: "advice" }, old ? /* @__PURE__ */ import_react3.default.createElement("p", null, "Die letzte Messung ist schon etwas her. Miss jetzt, dann stimmt die Ampel wieder.") : /* @__PURE__ */ import_react3.default.createElement(Advice, { p, a, onRecheck: act.startRecheck, recheck: rc })), a.zone === "none" && /* @__PURE__ */ import_react3.default.createElement("div", { className: "row", style: { marginTop: 12 } }, /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "btn s", onClick: () => act.goBest() }, "Bestwert festlegen")));
  }
  function Recheck({ at, stop, open }) {
    const [, f] = (0, import_react3.useState)(0);
    (0, import_react3.useEffect)(() => {
      const t = setInterval(() => f((x) => x + 1), 1e3);
      return () => clearInterval(t);
    }, []);
    const left = Math.max(0, at - Date.now()), m = Math.floor(left / 6e4), s = Math.floor(left % 6e4 / 1e3);
    return /* @__PURE__ */ import_react3.default.createElement(Card, { k: left ? "warn" : "alarm" }, /* @__PURE__ */ import_react3.default.createElement("div", { className: "row" }, /* @__PURE__ */ import_react3.default.createElement("b", { style: { fontSize: 17 } }, left ? `Nachmessen in ${m}:${String(s).padStart(2, "0")}` : "Jetzt noch einmal messen"), /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "btn s", style: { marginLeft: "auto" }, onClick: open }, "Messen"), /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "mini", "aria-label": "Uhr beenden", onClick: stop }, /* @__PURE__ */ import_react3.default.createElement(I, { n: "x" }))), /* @__PURE__ */ import_react3.default.createElement("p", { className: "mut", style: { marginTop: 6 } }, "Keine Besserung, starke Atemnot oder blaue Lippen: sofort 112 anrufen."));
  }
  function Chart({ p, from, to, h = 260 }) {
    const box = (0, import_react3.useRef)(null), [w, setW] = (0, import_react3.useState)(560), [hit, setHit] = (0, import_react3.useState)(null);
    (0, import_react3.useEffect)(() => {
      const el = box.current;
      if (!el) return;
      const f = () => setW(Math.max(280, el.clientWidth));
      f();
      const ro = new ResizeObserver(f);
      ro.observe(el);
      return () => ro.disconnect();
    }, []);
    const g = (0, import_react3.useMemo)(() => chartGeo(p, from, to, w, h, { font: 11 }), [p, from, to, w, h]), pick = (ev) => {
      const b = box.current.getBoundingClientRect(), x = (ev.clientX - b.left) / b.width * w, y = (ev.clientY - b.top) / b.height * h;
      let q = null, d = 40;
      g.pts.forEach((o) => {
        const k = Math.hypot(o.x - x, (o.y - y) * 0.5);
        if (k < d) {
          d = k;
          q = o;
        }
      });
      setHit(q);
    };
    return /* @__PURE__ */ import_react3.default.createElement("div", { className: "chart", ref: box, onClick: pick }, /* @__PURE__ */ import_react3.default.createElement("svg", { viewBox: `0 0 ${w} ${h}`, role: "img", "aria-label": `Verlauf mit ${g.list.length} Messungen` }, /* @__PURE__ */ import_react3.default.createElement("g", { dangerouslySetInnerHTML: { __html: toSVG(g) } }), hit && /* @__PURE__ */ import_react3.default.createElement("circle", { cx: hit.x, cy: hit.y, r: "9", fill: "none", stroke: "#16232B", strokeWidth: "2" })), hit && /* @__PURE__ */ import_react3.default.createElement("div", { className: "tip" }, /* @__PURE__ */ import_react3.default.createElement("b", null, hit.e.value, " l/min"), hit.a.pct != null && ` · ${hit.a.pct} %`, /* @__PURE__ */ import_react3.default.createElement("br", null), weekday(hit.e.date), " ", fmtDate(hit.e.date), ", ", hit.e.time || hit.e.slot, hit.e.phase === "nach" && ", nach Spray", [...hit.e.symptoms || [], ...hit.e.spray ? ["Notfallspray"] : []].length > 0 && /* @__PURE__ */ import_react3.default.createElement(import_react3.default.Fragment, null, /* @__PURE__ */ import_react3.default.createElement("br", null), [...hit.e.symptoms || [], ...hit.e.spray ? ["Notfallspray"] : []].join(", "))));
  }
  var Legend = () => /* @__PURE__ */ import_react3.default.createElement("div", { className: "leg" }, /* @__PURE__ */ import_react3.default.createElement("span", null, /* @__PURE__ */ import_react3.default.createElement("i", { style: { background: COL.morgens } }), "morgens"), /* @__PURE__ */ import_react3.default.createElement("span", null, /* @__PURE__ */ import_react3.default.createElement("i", { className: "sq", style: { background: COL.abends } }), "abends (Quadrat)"), /* @__PURE__ */ import_react3.default.createElement("span", null, /* @__PURE__ */ import_react3.default.createElement("i", { style: { background: "#FFFFFF", border: "2px solid #7C8B94" } }), "nach dem Spray"), /* @__PURE__ */ import_react3.default.createElement("span", null, /* @__PURE__ */ import_react3.default.createElement("i", { style: { background: COL.spray, clipPath: "polygon(50% 0,100% 100%,0 100%)", borderRadius: 0 } }), "Notfallspray"));
  function Pollen({ p, up, sample, region }) {
    const [busy, setBusy] = (0, import_react3.useState)(false), [msg, setMsg] = (0, import_react3.useState)(""), [hand, setHand] = (0, import_react3.useState)(false), [search, setSearch] = (0, import_react3.useState)(false), t = todayISO(), d = (p.pollenLog || {})[t];
    (0, import_react3.useEffect)(() => {
      let on = true;
      if (sample && sample.limits) sample.limits().then((l) => on && setSearch(!!(l && l.webSearch)), () => {
      });
      return () => {
        on = false;
      };
    }, [sample]);
    const put = (o) => up({ pollenLog: { ...p.pollenLog, [t]: { ...o, u: Date.now() } } });
    const get = async () => {
      if (!region) {
        setMsg("Trag zuerst deinen Ort ein (Mehr, Person).");
        return;
      }
      setBusy(true);
      setMsg("");
      try {
        if (WEB) {
          const g = await (await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(region)}&count=1&language=de&format=json`)).json(), o = g.results && g.results[0];
          if (!o) throw { code: "ort" };
          const kinds = Object.keys(POLLEN_KINDS).map((k) => k + "_pollen").join(","), q = await (await fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${o.latitude.toFixed(2)}&longitude=${o.longitude.toFixed(2)}&hourly=${kinds}&timezone=auto&forecast_days=1`)).json();
          put({ ...pollenFrom(q.hourly || {}), source: "Open-Meteo (Copernicus CAMS)", url: "https://open-meteo.com/" });
        } else {
          const r = await sample.json(`Suche im Netz nach dem aktuellen Pollenflug für ${region} am ${t}. Nimm bevorzugt den Pollenflug-Gefahrenindex des Deutschen Wetterdienstes für diese Region. Antworte nur mit JSON: {"level":0|1|2|3|null,"main":"Pollenarten, durch Komma getrennt","source":"Name der Quelle","url":"https-Adresse der Quelle","asOf":"YYYY-MM-DD"}. level: 0 keine, 1 geringe, 2 mittlere, 3 hohe Belastung (die stärkste Pollenart zählt). Findest du keine Angabe, die für diesen Tag gilt, setze level auf null. Nichts schätzen.`, { webSearch: true, cache: false });
          if (!r || ![0, 1, 2, 3].includes(r.level)) throw { code: "leer" };
          put({ level: r.level, main: String(r.main || "").slice(0, 80), source: String(r.source || "Websuche").slice(0, 60), url: /^https:\/\//.test(r.url || "") ? r.url : "" });
        }
      } catch (e) {
        const c = e && e.code;
        setMsg(c === "leer" ? "Für heute war keine verlässliche Angabe zu finden. Du kannst die Stufe von Hand wählen." : c === "ort" ? "Diesen Ort kennt der Dienst nicht. Prüf die Schreibweise unter Mehr, Person." : c === "rate_limited" ? "Gerade zu viele Anfragen, bitte in einer Minute noch einmal." : c === "not_granted" ? "Dafür braucht die App deine Zustimmung zur Claude-KI." : "Der Pollenflug ließ sich gerade nicht abrufen.");
        setHand(true);
      }
      setBusy(false);
    };
    const can = WEB || sample && search;
    return /* @__PURE__ */ import_react3.default.createElement(Card, { k: "o3" }, /* @__PURE__ */ import_react3.default.createElement(Lab, { r: d ? "heute" : region || "" }, "Pollenflug"), d ? /* @__PURE__ */ import_react3.default.createElement("div", null, /* @__PURE__ */ import_react3.default.createElement("b", { style: { color: ["#17704B", "#17704B", "#855900", "#A8322E"][d.level] } }, POLLEN_LABEL[d.level][0].toUpperCase() + POLLEN_LABEL[d.level].slice(1)), d.main && /* @__PURE__ */ import_react3.default.createElement("span", null, ": ", d.main), /* @__PURE__ */ import_react3.default.createElement("div", { className: "mut" }, d.url ? /* @__PURE__ */ import_react3.default.createElement("a", { href: d.url, target: "_blank", rel: "noopener", style: { color: "#0E6E6B" } }, d.source) : d.source || "von Hand", " · ", /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "link", style: { fontSize: 13.5, padding: 0 }, onClick: () => {
      const l = { ...p.pollenLog };
      delete l[t];
      up({ pollenLog: l });
      setHand(true);
    } }, "ändern"))) : /* @__PURE__ */ import_react3.default.createElement(import_react3.default.Fragment, null, /* @__PURE__ */ import_react3.default.createElement("div", { className: "row" }, can && /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "btn s quiet", disabled: busy, onClick: get }, /* @__PURE__ */ import_react3.default.createElement(I, { n: "pollen" }), busy ? "Wird abgerufen …" : "Heute abrufen"), !hand && /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "link", onClick: () => setHand(true) }, "von Hand wählen")), hand && /* @__PURE__ */ import_react3.default.createElement("div", { className: "row", style: { marginTop: 10 } }, ["keine", "gering", "mittel", "hoch"].map((l, i) => /* @__PURE__ */ import_react3.default.createElement(Chip, { key: l, k: "s", onClick: () => {
      put({ level: i, main: "", source: "von Hand" });
      setHand(false);
      setMsg("");
    } }, l))), msg && /* @__PURE__ */ import_react3.default.createElement("p", { className: "mut", style: { marginTop: 8 } }, msg)));
  }
  function FilmSheet({ close, first }) {
    const v = (0, import_react3.useRef)(null), [on, setOn] = (0, import_react3.useState)(false), [bad, setBad] = (0, import_react3.useState)(false), track = (0, import_react3.useMemo)(() => {
      const f = (s) => new Date(s * 1e3).toISOString().slice(11, 23);
      try {
        return URL.createObjectURL(new Blob(["WEBVTT\n\n" + FILM_CUES.map((c) => `${f(c[0])} --> ${f(c[1])}
${c[2]}
`).join("\n")], { type: "text/vtt" }));
      } catch {
        return "";
      }
    }, []);
    const tried = (0, import_react3.useRef)(false), viaBlob = async () => {
      if (tried.current) {
        setBad(true);
        return;
      }
      tried.current = true;
      try {
        const b = await (await fetch(FILM.src)).blob();
        v.current.src = URL.createObjectURL(new Blob([b], { type: "video/mp4" }));
        await v.current.play();
      } catch {
        setBad(true);
      }
    };
    const play = async () => {
      setOn(true);
      try {
        const r = await fetch(FILM.src, { headers: { Range: "bytes=0-1" } });
        if (r.status !== 206 && r.status !== 0) {
          await viaBlob();
          return;
        }
      } catch {
      }
      try {
        await v.current.play();
      } catch (e) {
        if (e && e.name !== "AbortError") viaBlob();
      }
    };
    return /* @__PURE__ */ import_react3.default.createElement(Sheet, { title: first ? "Willkommen im Peak-Flow-Tagebuch" : "Startfilm", close }, /* @__PURE__ */ import_react3.default.createElement("div", { className: "film" }, /* @__PURE__ */ import_react3.default.createElement("video", { ref: v, src: FILM.src, poster: FILM.poster, preload: "none", playsInline: true, controls: on, onError: () => on && viaBlob() }, track && /* @__PURE__ */ import_react3.default.createElement("track", { kind: "captions", srcLang: "de", label: "Deutsch", src: track, default: true })), !on && /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", "aria-label": "Film abspielen", onClick: play }, /* @__PURE__ */ import_react3.default.createElement("svg", { viewBox: "0 0 24 24" }, /* @__PURE__ */ import_react3.default.createElement("path", { d: "M7 4.5v15l12.5-7.5z" })))), bad ? /* @__PURE__ */ import_react3.default.createElement("p", { className: "mut", style: { marginTop: 10 } }, "Der Film lässt sich hier gerade nicht abspielen. Die Anleitung findest du unter Mehr, Hilfe.") : /* @__PURE__ */ import_react3.default.createElement("p", { className: "mut", style: { marginTop: 10 } }, "So geht das Messen und Eintragen, in gut einer Minute, mit Ton und Untertiteln. Die Stimme ist mit KI erzeugt. Du findest den Film später unter Mehr, Hilfe."), /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "btn w", style: { marginTop: 14 }, onClick: close }, first ? "Weiter" : "Schließen"));
  }
  function RefCalc({ apply }) {
    const [age, setAge] = (0, import_react3.useState)(""), [h, setH] = (0, import_react3.useState)(""), [sex, setSex] = (0, import_react3.useState)(null), v = refValue(age, h, sex), kid = +age && +age < 16;
    return /* @__PURE__ */ import_react3.default.createElement("div", { className: "card soft stack", style: { padding: 14 } }, /* @__PURE__ */ import_react3.default.createElement("div", { style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 } }, /* @__PURE__ */ import_react3.default.createElement("label", { className: "fld" }, /* @__PURE__ */ import_react3.default.createElement("span", null, "Alter"), /* @__PURE__ */ import_react3.default.createElement("input", { className: "inp", inputMode: "numeric", value: age, onChange: (e) => setAge(e.target.value.replace(/\D/g, "").slice(0, 3)) })), /* @__PURE__ */ import_react3.default.createElement("label", { className: "fld" }, /* @__PURE__ */ import_react3.default.createElement("span", null, "Größe in cm"), /* @__PURE__ */ import_react3.default.createElement("input", { className: "inp", inputMode: "numeric", value: h, onChange: (e) => setH(e.target.value.replace(/\D/g, "").slice(0, 3)) }))), !kid && /* @__PURE__ */ import_react3.default.createElement("div", { className: "row" }, /* @__PURE__ */ import_react3.default.createElement(Chip, { k: "s", on: sex === "w", onClick: () => setSex("w") }, "weiblich"), /* @__PURE__ */ import_react3.default.createElement(Chip, { k: "s", on: sex === "m", onClick: () => setSex("m") }, "männlich")), v ? /* @__PURE__ */ import_react3.default.createElement("div", { className: "row" }, /* @__PURE__ */ import_react3.default.createElement("b", { style: { fontSize: 18 } }, "etwa ", v, " l/min"), /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "btn s", onClick: () => apply(v) }, "Vorläufig übernehmen")) : null, /* @__PURE__ */ import_react3.default.createElement("p", { className: "mut" }, "Schätzung nach Nunn und Gregg, umgerechnet auf die Skala europäischer Geräte (EN 13826)", kid ? ", bei Kindern grob über die Körpergröße" : "", ". Sie kann um 80 l/min und mehr danebenliegen. Dein eigener Bestwert ist genauer."));
  }
  function BestBox({ p, up, after }) {
    const [v, setV] = (0, import_react3.useState)(""), [how, setHow] = (0, import_react3.useState)("eingabe"), [calc, setCalc] = (0, import_react3.useState)(false), b = bestNow(p), n = parseInt(v, 10), ok = n >= 100 && n <= 900, ph = phaseInfo(p), set = (val, k) => {
      up((q) => setBest(q, val, k));
      setV("");
      setCalc(false);
      after && after();
    };
    return /* @__PURE__ */ import_react3.default.createElement("div", { className: "stack" }, b ? /* @__PURE__ */ import_react3.default.createElement("p", { style: { fontSize: 15 } }, "Zurzeit gilt ", /* @__PURE__ */ import_react3.default.createElement("b", null, b.best, " l/min"), ", ", KIND_LABEL[b.kind] || "", b.from > "2000-01-01" ? `, seit ${fmtDate(b.from)}` : "", ". Grün ab ", Math.ceil(b.best * 0.8), ", gelb ab ", Math.ceil(b.best * 0.5), ", darunter rot.") : /* @__PURE__ */ import_react3.default.createElement(Note, { k: "am" }, "Ohne Bestwert zeigt die App keine Farbe aus der Zahl. So kann sie nicht fälschlich Grün zeigen."), /* @__PURE__ */ import_react3.default.createElement("label", { className: "fld" }, /* @__PURE__ */ import_react3.default.createElement("span", null, "Bestwert eintragen (l/min)"), /* @__PURE__ */ import_react3.default.createElement("div", { className: "row", style: { flexWrap: "nowrap" } }, /* @__PURE__ */ import_react3.default.createElement("input", { className: "inp", inputMode: "numeric", value: v, onChange: (e) => setV(e.target.value.replace(/\D/g, "").slice(0, 3)), placeholder: "zum Beispiel 480" }), /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "btn", disabled: !ok, onClick: () => set(n, how) }, "Speichern"))), /* @__PURE__ */ import_react3.default.createElement("div", { className: "row" }, /* @__PURE__ */ import_react3.default.createElement(Chip, { k: "s", on: how === "praxis", onClick: () => setHow("praxis") }, "aus der Praxis"), /* @__PURE__ */ import_react3.default.createElement(Chip, { k: "s", on: how === "eingabe", onClick: () => setHow("eingabe") }, "selbst gemessen")), !ph ? /* @__PURE__ */ import_react3.default.createElement("div", null, /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "btn quiet w", onClick: () => {
      up({ bestPhase: { start: todayISO() } });
      after && after();
    } }, "Bestwert in 14 Tagen ermitteln"), /* @__PURE__ */ import_react3.default.createElement("p", { className: "mut", style: { marginTop: 6 } }, "In einer Zeit ohne Beschwerden morgens und abends messen. Die App merkt sich den höchsten Wert.")) : /* @__PURE__ */ import_react3.default.createElement(Note, null, "Die Ermittlung läuft, Tag ", ph.day, " von ", PHASE_DAYS, ph.max ? `, bisher höchster Wert ${ph.max} l/min` : "", "."), /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "link", style: { textAlign: "left" }, onClick: () => setCalc(!calc) }, "Sollwert aus Alter und Größe schätzen"), calc && /* @__PURE__ */ import_react3.default.createElement(RefCalc, { apply: (x) => set(x, "sollwert") }), (p.bestLog || []).length > 1 && /* @__PURE__ */ import_react3.default.createElement("p", { className: "mut" }, "Früher: ", p.bestLog.slice(0, -1).reverse().map((x) => `${x.best}${x.from > "2000-01-01" ? ` (ab ${fmtDate(x.from)})` : ""}`).join(", "), ". Alte Einträge behalten ihre damalige Farbe."));
  }
  function Start({ data, done, film }) {
    const [s, setS] = (0, import_react3.useState)(0), [name, setName] = (0, import_react3.useState)(""), [kid, setKid] = (0, import_react3.useState)(false), [v, setV] = (0, import_react3.useState)(""), [calc, setCalc] = (0, import_react3.useState)(false), n = parseInt(v, 10), end = (o) => done({ name: name.trim() || "Ich", child: kid, ...o });
    return /* @__PURE__ */ import_react3.default.createElement(Sheet, { title: s ? "Dein Bestwert" : "Wer misst?", close: () => end({}) }, s === 0 ? /* @__PURE__ */ import_react3.default.createElement("div", { className: "stack" }, /* @__PURE__ */ import_react3.default.createElement("label", { className: "fld" }, /* @__PURE__ */ import_react3.default.createElement("span", null, "Name"), /* @__PURE__ */ import_react3.default.createElement("input", { className: "inp", autoComplete: "off", value: name, onChange: (e) => setName(e.target.value.slice(0, 24)), placeholder: "Vorname" })), /* @__PURE__ */ import_react3.default.createElement(Switch, { on: kid, set: setKid }, "Kind von 6 bis 11 Jahren"), /* @__PURE__ */ import_react3.default.createElement("p", { className: "mut" }, "Weitere Personen kannst du später anlegen. Jede hat eigene Werte und eine eigene Ampel. Alles bleibt auf diesem Gerät, solange du keinen Abgleich einschaltest."), /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "btn w", onClick: () => setS(1) }, "Weiter")) : /* @__PURE__ */ import_react3.default.createElement("div", { className: "stack" }, /* @__PURE__ */ import_react3.default.createElement("p", { style: { fontSize: 15 } }, "Die Ampel vergleicht jede Messung mit deinem persönlichen Bestwert. Kennst du ihn?"), /* @__PURE__ */ import_react3.default.createElement("label", { className: "fld" }, /* @__PURE__ */ import_react3.default.createElement("span", null, "Bestwert (l/min)"), /* @__PURE__ */ import_react3.default.createElement("div", { className: "row", style: { flexWrap: "nowrap" } }, /* @__PURE__ */ import_react3.default.createElement("input", { className: "inp", inputMode: "numeric", value: v, onChange: (e) => setV(e.target.value.replace(/\D/g, "").slice(0, 3)), placeholder: "zum Beispiel 480" }), /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "btn", disabled: !(n >= 100 && n <= 900), onClick: () => end({ best: n, kind: "eingabe" }) }, "Fertig"))), /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "btn quiet w", onClick: () => end({ phase: true }) }, "Nein, in 14 Tagen ermitteln"), /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "link", style: { textAlign: "left" }, onClick: () => setCalc(!calc) }, "Bis dahin mit einem Schätzwert beginnen"), calc && /* @__PURE__ */ import_react3.default.createElement(RefCalc, { apply: (x) => end({ best: x, kind: "sollwert", phase: true }) })));
  }
  function Import({ p, up, sample, toast }) {
    const [mode, setMode] = (0, import_react3.useState)("text"), [text, setText] = (0, import_react3.useState)(""), [rows, setRows] = (0, import_react3.useState)([]), [busy, setBusy] = (0, import_react3.useState)(false), [err, setErr] = (0, import_react3.useState)(""), [lim, setLim] = (0, import_react3.useState)(null);
    (0, import_react3.useEffect)(() => {
      let on = true;
      if (sample && sample.limits) sample.limits().then((l) => on && setLim(l && l.images ? l.images : null), () => {
      });
      return () => {
        on = false;
      };
    }, [sample]);
    const upd = (key, o) => setRows((c) => c.map((r) => {
      if (r.key !== key) return r;
      const n2 = { ...r, ...o }, v = parseInt(n2.value, 10);
      n2.invalid = !(n2.date && v >= MIN_V && v <= MAX_V);
      if (n2.invalid) n2.include = false;
      else if (o.value !== void 0 || o.date !== void 0) n2.include = true;
      return n2;
    }));
    const photo = async (files) => {
      const l = Array.from(files || []).slice(0, lim ? lim.maxCount || 1 : 1);
      if (!l.length) return;
      setBusy(true);
      setErr("");
      try {
        const r = await sample.json(`Auf den Bildern ist ein Peak-Flow-Tagebuch, eine Tabelle oder ein Zettel mit Messwerten in Liter pro Minute (meist 100 bis 800). Lies alle Messungen aus. Heute ist der ${todayISO()}; fehlt das Jahr, nimm das passende zurückliegende. Antworte nur mit einem JSON-Array aus {"date":"YYYY-MM-DD","time":"HH:MM"|null,"slot":"morgens"|"mittags"|"abends"|null,"attempts":[number],"spray":true|false,"note":string|null}. attempts: alle Versuche dieser Messung. Unleserliches weglassen, nichts raten.`, { images: l, cache: false });
        const arr = Array.isArray(r) ? r : r && r.entries || [];
        const out = arr.map((x) => {
          const a = (Array.isArray(x.attempts) ? x.attempts : [x.value]).map(Number).filter((v) => v >= MIN_V && v <= MAX_V).slice(0, 5), ok = /^\d{4}-\d{2}-\d{2}$/.test(x.date || "") && a.length, tm = /^\d{2}:\d{2}$/.test(x.time || "") ? x.time : null;
          return { key: newId(), date: ok ? x.date : "", time: tm, slot: slotWord(x.slot) || (tm ? slotFromHour(+tm.slice(0, 2)) : "morgens"), value: a.length ? Math.max(...a) : "", attempts: a, spray: x.spray === true, note: x.note ? String(x.note).slice(0, 120) : "", include: !!ok, invalid: !ok, foto: true };
        });
        if (!out.length) setErr("Auf dem Bild waren keine Werte zu erkennen. Fotografier näher und gerade oder tipp die Werte ein.");
        setRows((c) => [...c, ...out]);
      } catch (e) {
        setErr(e && e.code === "not_granted" ? "Das Auslesen braucht deine Zustimmung zur Claude-KI." : e && e.code === "image_rejected" ? "Dieses Bild wurde nicht angenommen. Nimm ein JPG oder PNG." : "Das Auslesen hat gerade nicht geklappt. Versuch es noch einmal oder tipp die Werte ein.");
      }
      setBusy(false);
    };
    const take = () => {
      const ch = rows.filter((r) => r.include && !r.invalid);
      if (!ch.length) return;
      let neu = 0, da = 0;
      up((q) => {
        const l = [...q.entries];
        ch.forEach((r) => {
          const v = parseInt(r.value, 10);
          if (l.some((e) => e.date === r.date && e.slot === r.slot && e.value === v)) {
            da++;
            return;
          }
          l.push({ id: newId(), date: r.date, time: r.time || void 0, slot: r.slot, value: v, attempts: r.attempts.length && Math.max(...r.attempts) === v ? r.attempts : [v], symptoms: [], noSymptoms: false, spray: !!r.spray, note: (r.note || "").trim(), triggers: [], phase: "vor", imported: r.foto ? "photo" : "text", u: Date.now() });
          neu++;
        });
        return { ...q, entries: sortEntries(l) };
      });
      setRows([]);
      setText("");
      toast(`${neu} ${neu === 1 ? "Messung" : "Messungen"} eingetragen${da ? `, ${da} schon vorhanden` : ""}`);
    };
    const n = rows.filter((r) => r.include && !r.invalid).length;
    return /* @__PURE__ */ import_react3.default.createElement("div", { className: "stack" }, sample && lim && /* @__PURE__ */ import_react3.default.createElement(Seg, { label: "Art", v: mode, set: setMode, opts: [["text", "Tippen oder einfügen"], ["foto", "Foto auslesen"]] }), mode === "text" ? /* @__PURE__ */ import_react3.default.createElement(import_react3.default.Fragment, null, /* @__PURE__ */ import_react3.default.createElement("textarea", { className: "inp", rows: 4, value: text, onChange: (e) => setText(e.target.value), placeholder: "18.09. morgens 420\n18.09. 19:30 450 430 440\n19.09. 07:10 410 Spray" }), /* @__PURE__ */ import_react3.default.createElement("p", { className: "mut" }, "Eine Messung pro Zeile: Datum, Tageszeit oder Uhrzeit, bis zu fünf Versuche. Fehlt das Datum, gilt das der Zeile davor."), /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "btn s", disabled: !text.trim(), onClick: () => {
      setRows((c) => [...c, ...parseLines(text)]);
      setText("");
    } }, "Prüfen")) : /* @__PURE__ */ import_react3.default.createElement(import_react3.default.Fragment, null, /* @__PURE__ */ import_react3.default.createElement("p", { className: "mut" }, "Tagebuchseite gerade, hell und nah fotografieren oder ein Bild auswählen. Das Bild geht zum Auslesen an die Claude-KI. Du prüfst alles, bevor es gespeichert wird."), /* @__PURE__ */ import_react3.default.createElement("label", { className: "btn s", style: { cursor: "pointer", opacity: busy ? 0.6 : 1 } }, busy ? "Wird ausgelesen …" : "Bild wählen oder aufnehmen", /* @__PURE__ */ import_react3.default.createElement("input", { type: "file", hidden: true, accept: lim && lim.mediaTypes ? lim.mediaTypes.join(",") : "image/*", multiple: !!lim && lim.maxCount > 1, disabled: busy, onChange: (e) => {
      photo(e.target.files);
      e.target.value = "";
    } }))), err && /* @__PURE__ */ import_react3.default.createElement(Note, { k: "rd" }, err), rows.length > 0 && /* @__PURE__ */ import_react3.default.createElement(import_react3.default.Fragment, null, /* @__PURE__ */ import_react3.default.createElement("div", { className: "imp" }, rows.map((r) => /* @__PURE__ */ import_react3.default.createElement("div", { key: r.key, className: `ln ${r.invalid ? "bad" : ""}` }, /* @__PURE__ */ import_react3.default.createElement("input", { type: "checkbox", "aria-label": "Übernehmen", style: { width: 22, height: 22 }, checked: !!r.include, disabled: r.invalid, onChange: (e) => upd(r.key, { include: e.target.checked }) }), /* @__PURE__ */ import_react3.default.createElement("input", { className: "inp", "aria-label": "Datum", type: "date", value: r.date, onChange: (e) => upd(r.key, { date: e.target.value }) }), /* @__PURE__ */ import_react3.default.createElement("select", { className: "inp", "aria-label": "Tageszeit", value: r.slot, onChange: (e) => upd(r.key, { slot: e.target.value, time: null }) }, SLOTS.map((s) => /* @__PURE__ */ import_react3.default.createElement("option", { key: s.id, value: s.id }, s.label))), /* @__PURE__ */ import_react3.default.createElement("input", { className: "inp", "aria-label": "Wert", inputMode: "numeric", style: { width: 64 }, value: r.value, onChange: (e) => upd(r.key, { value: e.target.value.replace(/\D/g, "").slice(0, 3) }) }), r.time && /* @__PURE__ */ import_react3.default.createElement("span", { className: "mut" }, r.time), r.spray && /* @__PURE__ */ import_react3.default.createElement("span", { className: "mut" }, "Spray"), r.note && /* @__PURE__ */ import_react3.default.createElement("span", { className: "mut" }, r.note), /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "mini", style: { marginLeft: "auto" }, "aria-label": "Zeile entfernen", onClick: () => setRows((c) => c.filter((x) => x.key !== r.key)) }, /* @__PURE__ */ import_react3.default.createElement(I, { n: "x" }))))), /* @__PURE__ */ import_react3.default.createElement("div", { className: "row" }, /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "btn", disabled: !n, onClick: take }, n, " ", n === 1 ? "Messung" : "Messungen", " eintragen"), /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "link", onClick: () => setRows([]) }, "Verwerfen"))));
  }
  function Report({ p, up, close, out, toast }) {
    const last = p.entries.length ? p.entries[p.entries.length - 1].date : todayISO(), end = last > todayISO() ? last : todayISO(), [d, setD] = (0, import_react3.useState)("28"), [all, setAll] = (0, import_react3.useState)(false), [busy, setBusy] = (0, import_react3.useState)(false), [msg, setMsg] = (0, import_react3.useState)("");
    const from = d === "alle" ? (p.entries[0] || { date: daysAgoISO(27) }).date : addDays(end, -(+d - 1)), m = (0, import_react3.useMemo)(() => reportModel(p, from, end), [p, from, end]), g = (0, import_react3.useMemo)(() => chartGeo(p, from, end, 640, 230, { font: 11 }), [p, from, end]), z = m.s.zones, name = `Peak-Flow_${fileName(p.name)}_${todayISO()}`;
    const pdf = async () => {
      setBusy(true);
      setMsg("");
      try {
        const J = await loadPDF(), doc = buildPDF(J, m, all);
        setMsg(await out.save(`${name}.pdf`, doc.output("blob"), "application/pdf", "Peak-Flow-Verlauf"));
      } catch (e) {
        setMsg("Die PDF ließ sich nicht erstellen. „Als Text“ geht immer.");
      }
      setBusy(false);
    };
    return /* @__PURE__ */ import_react3.default.createElement(Sheet, { title: "Arztblatt", close, full: true }, /* @__PURE__ */ import_react3.default.createElement("div", { className: "stack" }, /* @__PURE__ */ import_react3.default.createElement(Seg, { label: "Zeitraum", v: d, set: setD, opts: [["28", "4 Wochen"], ["91", "3 Monate"], ["182", "6 Monate"], ["alle", "alles"]] }), /* @__PURE__ */ import_react3.default.createElement("label", { className: "fld" }, /* @__PURE__ */ import_react3.default.createElement("span", null, "Meine Fragen an die Praxis"), /* @__PURE__ */ import_react3.default.createElement("textarea", { className: "inp", rows: 2, value: p.questions || "", onChange: (e) => up({ questions: e.target.value }), placeholder: "zum Beispiel: Soll ich vor dem Sport inhalieren?" })), /* @__PURE__ */ import_react3.default.createElement(Switch, { on: all, set: setAll }, "Alle Einzelwerte anhängen"), /* @__PURE__ */ import_react3.default.createElement("div", { className: "row" }, /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "btn", disabled: busy || !m.s.n, onClick: pdf }, /* @__PURE__ */ import_react3.default.createElement(I, { n: "teilen" }), busy ? "Wird erstellt …" : "PDF sichern"), /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "btn ghost", disabled: !m.s.n, onClick: async () => setMsg(await out.copy(reportText(m))) }, "Als Text kopieren"), WEB && /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "btn ghost", onClick: () => window.print() }, "Drucken")), msg && /* @__PURE__ */ import_react3.default.createElement(Note, null, msg), !m.s.n ? /* @__PURE__ */ import_react3.default.createElement(Note, { k: "am" }, "In diesem Zeitraum gibt es keine Messungen.") : /* @__PURE__ */ import_react3.default.createElement("div", { className: "a4" }, /* @__PURE__ */ import_react3.default.createElement("div", { style: { display: "flex", justifyContent: "space-between", gap: 10, borderBottom: "2px solid #0E6E6B", paddingBottom: 8 } }, /* @__PURE__ */ import_react3.default.createElement("div", null, /* @__PURE__ */ import_react3.default.createElement("h3", null, "Peak-Flow-Verlauf"), /* @__PURE__ */ import_react3.default.createElement("b", { style: { color: "#0E6E6B" } }, p.name)), /* @__PURE__ */ import_react3.default.createElement("div", { style: { textAlign: "right" } }, /* @__PURE__ */ import_react3.default.createElement("b", null, fmtDate(from), " bis ", fmtDate(end)), /* @__PURE__ */ import_react3.default.createElement("br", null), /* @__PURE__ */ import_react3.default.createElement("span", { className: "mut", style: { fontSize: 11 } }, "erstellt am ", fmtDate(todayISO())))), /* @__PURE__ */ import_react3.default.createElement("div", { className: "fx", style: { marginTop: 10 } }, m.facts.map((f) => /* @__PURE__ */ import_react3.default.createElement("div", { key: f[0] }, /* @__PURE__ */ import_react3.default.createElement("span", null, f[0]), /* @__PURE__ */ import_react3.default.createElement("b", null, f[1]), /* @__PURE__ */ import_react3.default.createElement("em", null, f[2])))), /* @__PURE__ */ import_react3.default.createElement("div", { className: "bar" }, [["green", "grün"], ["yellow", "gelb"], ["red", "rot"], ["none", "ohne"]].filter(([k]) => z[k]).map(([k, l]) => /* @__PURE__ */ import_react3.default.createElement("span", { key: k, style: { width: `${z[k] / m.s.n * 100}%`, background: COL[k] } }, z[k], "× ", l))), /* @__PURE__ */ import_react3.default.createElement("h4", null, "Verlauf"), /* @__PURE__ */ import_react3.default.createElement("svg", { viewBox: "0 0 640 230", width: "100%", dangerouslySetInnerHTML: { __html: toSVG(g) } }), m.weeks.length > 0 && /* @__PURE__ */ import_react3.default.createElement(import_react3.default.Fragment, null, /* @__PURE__ */ import_react3.default.createElement("h4", null, "Wochenübersicht"), /* @__PURE__ */ import_react3.default.createElement("div", { style: { overflowX: "auto" } }, /* @__PURE__ */ import_react3.default.createElement("table", null, /* @__PURE__ */ import_react3.default.createElement("thead", null, /* @__PURE__ */ import_react3.default.createElement("tr", null, ["Woche", "n", "morgens ø", "abends ø", "min.", "Schwank.", "Spray-Tage", "Nächte"].map((h) => /* @__PURE__ */ import_react3.default.createElement("th", { key: h }, h)))), /* @__PURE__ */ import_react3.default.createElement("tbody", null, m.weeks.slice(0, 8).map((w, i) => /* @__PURE__ */ import_react3.default.createElement("tr", { key: i }, w.map((c, j) => /* @__PURE__ */ import_react3.default.createElement("td", { key: j }, c)))))))), /* @__PURE__ */ import_react3.default.createElement("dl", null, m.rows.map(([k, v]) => /* @__PURE__ */ import_react3.default.createElement(import_react3.default.Fragment, { key: k }, /* @__PURE__ */ import_react3.default.createElement("dt", null, k), /* @__PURE__ */ import_react3.default.createElement("dd", null, v)))), m.odd.length > 0 && /* @__PURE__ */ import_react3.default.createElement(import_react3.default.Fragment, null, /* @__PURE__ */ import_react3.default.createElement("h4", null, m.oddHead), /* @__PURE__ */ import_react3.default.createElement("ul", null, m.odd.map((o, i) => /* @__PURE__ */ import_react3.default.createElement("li", { key: i }, /* @__PURE__ */ import_react3.default.createElement("i", { style: { background: COL[o.zone] } }), /* @__PURE__ */ import_react3.default.createElement("span", null, o.text))))), m.questions && /* @__PURE__ */ import_react3.default.createElement(import_react3.default.Fragment, null, /* @__PURE__ */ import_react3.default.createElement("h4", null, "Meine Fragen"), /* @__PURE__ */ import_react3.default.createElement("p", { style: { whiteSpace: "pre-wrap" } }, m.questions)), /* @__PURE__ */ import_react3.default.createElement("footer", null, FOOT))));
  }
  var aiContext = (p) => {
    const b = bestNow(p), v = variability(p.entries), w = earlyWarning(p.entries), s = periodStats(p, daysAgoISO(13), todayISO()), ad = adherence(p), pl = p.actionPlan || {};
    return `Du beantwortest Fragen zu den Messwerten in einem Peak-Flow-Tagebuch. Person: "${p.name}"${p.child ? " (Kind, 6 bis 11 Jahre)" : ""}.
Regeln: Deutsch, Du-Form, kurz (höchstens acht Sätze, keine Überschriften). Beziehe dich auf die Daten unten. Keine Diagnosen, keine Dosierungen, keine Änderungen an Medikamenten empfehlen, das klärt die Praxis. Bei Rot oder starker Atemnot zuerst: Notfallplan, bei fehlender Besserung 112. Sag offen, wenn die Daten für eine Aussage nicht reichen.
Bestwert: ${b ? `${b.best} l/min (${KIND_LABEL[b.kind]})` : "noch keiner, deshalb keine Ampel aus der Zahl"}. Ampel: grün ab 80 %, gelb 50 bis 80 %, rot darunter; Atemnot, Pfeifen, Engegefühl, nächtliches Aufwachen oder Notfallspray heben auf mindestens Gelb.
Letzte 14 Tage: ${s.n} Messungen an ${s.days} Tagen, Mittel ${s.avg ? r0(s.avg) : "–"}, Tagesschwankung ${v.enough ? `${r0(v.pct)} % (nach GINA auffällig über ${varLimit(p)} %)` : "noch nicht berechenbar"}, Spray an ${s.sprayDays} Tagen, ${s.nights}× nachts aufgewacht.${w ? ` Frühwarnung: ${w.slot} ${r0(w.drop)} % niedriger als in den elf Tagen davor.` : ""}
${p.meds.length ? `Medikamente: ${p.meds.map((m) => m.name).join(", ")}${ad.pct != null ? `, eingenommen zu ${ad.pct} %` : ""}.
` : ""}${pl.yellow || pl.red ? `Notfallplan der Praxis: Gelb: ${pl.yellow || "–"}; Rot: ${pl.red || "–"}. Verweise darauf.
` : ""}Heute ist ${weekday(todayISO())}, ${fmtDate(todayISO())}. Messungen (älteste zuerst):
${p.entries.slice(-45).map((e) => {
      const a = assess(e, p);
      return `${fmtDate(e.date)} ${e.time || e.slot}${e.phase === "nach" ? " nach Spray" : ""}: ${e.value}${a.pct != null ? ` (${a.pct} %)` : ""}${[...e.symptoms || [], ...e.severe ? ["Atemnot in Ruhe"] : [], ...e.spray ? ["Notfallspray"] : [], ...e.triggers || [], e.note].filter(Boolean).length ? " · " + [...e.symptoms || [], ...e.severe ? ["Atemnot in Ruhe"] : [], ...e.spray ? ["Notfallspray"] : [], ...e.triggers || [], e.note].filter(Boolean).join(", ") : ""}`;
    }).join("\n") || "keine"}`;
  };
  function Chat({ p, sample, off }) {
    const [log, setLog] = (0, import_react3.useState)([]), [q, setQ] = (0, import_react3.useState)(""), [draft, setDraft] = (0, import_react3.useState)(null), [err, setErr] = (0, import_react3.useState)(""), ctl = (0, import_react3.useRef)(null);
    (0, import_react3.useEffect)(() => {
      setLog([]);
      setErr("");
    }, [p.id]);
    const ask = async (t) => {
      t = t.trim();
      if (!t || draft != null) return;
      const l = [...log, { role: "user", content: t }];
      setLog(l);
      setQ("");
      setErr("");
      setDraft("");
      ctl.current = new AbortController();
      try {
        const r = await sample([{ role: "user", content: aiContext(p) }, { role: "assistant", content: "Verstanden. Ich halte mich an die Regeln und beziehe mich auf diese Daten." }, ...l.slice(-10)], { cache: false, signal: ctl.current.signal, onText: (o) => setDraft(o.text) });
        const a = (r.text || "").trim();
        if (!a) throw { code: "leer" };
        setLog([...l, { role: "assistant", content: a }]);
      } catch (e) {
        const c = e && e.code;
        if (c === "cancelled" && e.text) setLog([...l, { role: "assistant", content: e.text + " …" }]);
        else {
          setLog(l.slice(0, -1));
          setQ(t);
          if (c !== "cancelled") setErr(c === "rate_limited" ? "Gerade zu viele Anfragen, bitte in einer Minute noch einmal." : c === "not_granted" ? "Dafür braucht die App deine Zustimmung zur Claude-KI." : "Die KI ist gerade nicht erreichbar.");
          if (c === "not_granted" || c === "capability_disabled") off();
        }
      }
      setDraft(null);
    };
    return /* @__PURE__ */ import_react3.default.createElement(Card, null, /* @__PURE__ */ import_react3.default.createElement(Lab, null, "Frag die KI"), !log.length && /* @__PURE__ */ import_react3.default.createElement(import_react3.default.Fragment, null, /* @__PURE__ */ import_react3.default.createElement("p", { className: "mut", style: { marginBottom: 10 } }, "Sie kennt die letzten 45 Messungen dieses Profils. Dafür gehen die Werte an die Claude-KI, beim ersten Mal fragt Claude nach deiner Zustimmung."), /* @__PURE__ */ import_react3.default.createElement("div", { className: "row", style: { marginBottom: 12 } }, ["Wie ist mein Trend?", "Was soll ich in der Praxis ansprechen?", "Wie stabil sind meine Werte?"].map((x) => /* @__PURE__ */ import_react3.default.createElement(Chip, { key: x, k: "s", onClick: () => ask(x) }, x)))), (log.length > 0 || draft != null) && /* @__PURE__ */ import_react3.default.createElement("div", { className: "stack", style: { marginBottom: 12 } }, log.map((m, i) => /* @__PURE__ */ import_react3.default.createElement("div", { key: i, className: `msg ${m.role === "user" ? "me" : ""}` }, m.content)), draft != null && /* @__PURE__ */ import_react3.default.createElement("div", { className: "msg" }, draft || "denkt nach …", /* @__PURE__ */ import_react3.default.createElement("br", null), /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "link", onClick: () => ctl.current && ctl.current.abort() }, "Stopp"))), err && /* @__PURE__ */ import_react3.default.createElement(Note, { k: "rd" }, err), /* @__PURE__ */ import_react3.default.createElement("form", { className: "row", style: { flexWrap: "nowrap", marginTop: err ? 10 : 0 }, onSubmit: (e) => {
      e.preventDefault();
      ask(q);
    } }, /* @__PURE__ */ import_react3.default.createElement("input", { className: "inp", "aria-label": "Frage", value: q, onChange: (e) => setQ(e.target.value), placeholder: "Frage zu deinen Werten" }), /* @__PURE__ */ import_react3.default.createElement("button", { className: "btn", disabled: !q.trim() || draft != null }, "Senden")), log.length > 0 && draft == null && /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "link", onClick: () => setLog([]) }, "Gespräch leeren"));
  }
  function App({ boot: boot2 }) {
    const [data, setD] = (0, import_react3.useState)(boot2.data), ref = (0, import_react3.useRef)(boot2.data), [tab, setTab] = (0, import_react3.useState)("heute"), [sheet, setSheet] = (0, import_react3.useState)(boot2.first ? FILM.ready && !ls.get(FILM.key) ? { k: "film", first: true } : { k: "start" } : null), [err, setErr] = (0, import_react3.useState)(false), [toastV, setToast] = (0, import_react3.useState)(null), [notes, setNotes] = (0, import_react3.useState)(boot2.notes), [sect, setSect] = (0, import_react3.useState)(""), [range, setRange] = (0, import_react3.useState)("30"), [syncSt, setSync] = (0, import_react3.useState)({ s: "aus" }), [upd, setUpd] = (0, import_react3.useState)(false), [, tick] = (0, import_react3.useState)(0);
    const [filmCard, setFilmCard] = (0, import_react3.useState)(() => !boot2.first && FILM.ready && !ls.get(FILM.key)), filmSeen = () => {
      ls.set(FILM.key, "1");
      setFilmCard(false);
    };
    const [sample, setSample] = useClaude("sample"), [dl] = useClaude("downloads"), tt = (0, import_react3.useRef)(0), sync = (0, import_react3.useRef)(null);
    const write = (0, import_react3.useCallback)((d) => {
      ref.current = d;
      setD(d);
      setErr(!ls.set(KEY, JSON.stringify(d)));
    }, []), save = (0, import_react3.useCallback)((d) => {
      write(d);
      if (sync.current && d.sync) sync.current.changed();
    }, []);
    const toast = (t, undo) => {
      clearTimeout(tt.current);
      setToast({ t, undo });
      tt.current = setTimeout(() => setToast(null), undo ? 8e3 : 3200);
    };
    const p = data.profiles.find((x) => x.id === data.activeId) || data.profiles[0], upP = (0, import_react3.useCallback)((o) => {
      const d = ref.current, id = d.activeId;
      save({ ...d, profiles: d.profiles.map((x) => x.id !== id ? x : { ...typeof o === "function" ? o(x) : { ...x, ...o }, u: Date.now() }) });
    }, []);
    (0, import_react3.useEffect)(() => {
      const f = () => {
        if (document.visibilityState === "visible") tick((x) => x + 1);
        else if (sync.current && ref.current.sync) sync.current.now();
      };
      document.addEventListener("visibilitychange", f);
      const iv = setInterval(() => tick((x) => x + 1), 6e4);
      return () => {
        document.removeEventListener("visibilitychange", f);
        clearInterval(iv);
      };
    }, []);
    (0, import_react3.useEffect)(() => {
      const s = sync.current = createSync({ getData: () => ref.current, setData: write, onState: setSync });
      if (ref.current.sync) s.start();
      return () => s.stop();
    }, []);
    (0, import_react3.useEffect)(() => {
      if (WEB) {
        try {
          navigator.storage && navigator.storage.persist && navigator.storage.persist();
        } catch {
        }
        window.addEventListener("pf-update", () => setUpd(true));
      }
      window.scrollTo(0, 0);
    }, []);
    (0, import_react3.useEffect)(() => {
      window.scrollTo(0, 0);
    }, [tab]);
    const latest = p.entries[p.entries.length - 1], today = todayISO(), rc = data.recheck && data.recheck.pid === p.id && Date.now() - data.recheck.at < 36e5 ? data.recheck : null;
    const out = {
      save: async (filename, blob, type, title) => {
        if (dl) {
          try {
            await dl.save({ filename, data: blob });
            return "Gesichert.";
          } catch (e) {
            const c = e && e.code;
            if (c === "declined") return "";
            if (c === "rate_limited") return "Es ist noch eine Speicherabfrage offen.";
          }
        }
        try {
          const f = new File([blob], filename, { type });
          if (navigator.canShare && navigator.canShare({ files: [f] })) {
            await navigator.share({ files: [f], title });
            return "Weitergegeben.";
          }
        } catch (e) {
          if (e && e.name === "AbortError") return "";
        }
        if (WEB || !window.claude) {
          const a = document.createElement("a");
          a.href = URL.createObjectURL(blob instanceof Blob ? blob : new Blob([blob], { type }));
          a.download = filename;
          document.body.appendChild(a);
          a.click();
          a.remove();
          return "Gesichert.";
        }
        return "Speichern geht in dieser Ansicht nicht.";
      },
      copy: async (t) => {
        try {
          await navigator.clipboard.writeText(t);
          return "Kopiert. Du kannst den Text jetzt einfügen, zum Beispiel in Mail oder Notizen.";
        } catch {
          setSheet({ k: "text", text: t });
          return "";
        }
      }
    };
    const saveEntry = (e) => {
      const was = sheet && sheet.edit;
      upP((q) => ({ ...q, entries: sortEntries([...q.entries.filter((x) => x.id !== e.id), e]) }));
      if (ref.current.recheck) save({ ...ref.current, recheck: null });
      if (was) {
        setSheet(null);
        toast("Geändert");
      } else setSheet({ k: "ergebnis", e });
    };
    const del = (e) => {
      const t = Date.now();
      upP((q) => ({ ...q, entries: q.entries.filter((x) => x.id !== e.id), tomb: { ...q.tomb, [e.id]: t } }));
      toast("Messung gelöscht", () => {
        upP((q) => {
          const tomb = { ...q.tomb };
          delete tomb[e.id];
          return { ...q, tomb, entries: sortEntries([...q.entries, { ...e, u: Date.now() }]) };
        });
        setToast(null);
      });
    };
    const med = (id) => upP((q) => {
      const c = q.medLog[today] || [];
      return { ...q, medLog: { ...q.medLog, [today]: c.includes(id) ? c.filter((x) => x !== id) : [...c, id] }, medLogU: { ...q.medLogU, [today]: Date.now() } };
    });
    const backup = async () => {
      const { sync: _s, backup: _b, recheck: _r, ...d } = ref.current, blob = new Blob([JSON.stringify({ app: "Peak-Flow-Tagebuch", version: VERSION, stand: (/* @__PURE__ */ new Date()).toISOString(), ...d })], { type: "application/json" }), r = await out.save(`Peak-Flow_Sicherung_${today}.json`, blob, "application/json", "Sicherung Peak-Flow-Tagebuch");
      if (/^(Gesichert|Weitergegeben)/.test(r)) {
        save({ ...ref.current, backup: { at: Date.now() } });
        toast("Sicherung gespeichert");
      } else if (r) toast(r);
    };
    const restore = (txt) => {
      let r;
      try {
        r = JSON.parse(String(txt || "").trim());
      } catch {
        toast("Das ist keine Sicherung dieser App.");
        return false;
      }
      const m = migrate(r);
      if (!m.data) {
        toast("Das ist keine Sicherung dieser App.");
        return false;
      }
      const before2 = ref.current, x = mergeData(before2, m.data, { byName: true });
      save({ ...x.data, onboarded: true });
      toast(x.added || x.updated || x.profiles ? `${x.added} ergänzt${x.updated ? `, ${x.updated} aktualisiert` : ""}, nichts gelöscht` : "Alles war schon da", () => {
        save(before2);
        setToast(null);
      });
      return true;
    };
    const setSyncOn = async (on) => {
      if (!on) {
        save({ ...ref.current, sync: false });
        sync.current.stop();
        setSync({ s: "aus" });
        return;
      }
      const ok = await sync.current.start();
      if (ok) write({ ...ref.current, sync: true });
    };
    const act = { recheck: rc, startRecheck: () => save({ ...ref.current, recheck: { pid: p.id, at: Date.now() + 6e5 } }), goBest: () => {
      setTab("mehr");
      setSect("best");
    } };
    const warn = earlyWarning(p.entries), low = lowStreak(p), va = variability(p.entries), lim = varLimit(p), ph = phaseInfo(p), hi = higherBest(p), due = backupDue(data), s14 = periodStats(p, daysAgoISO(13), today), s7 = periodStats(p, daysAgoISO(6), today), prev = periodStats(p, daysAgoISO(13), daysAgoISO(7)), streak = measureStreak(p.entries), ad = adherence(p), pt = (p.pollenLog || {})[today];
    const spanFrom = range === "alle" ? (p.entries[0] || { date: daysAgoISO(29) }).date : daysAgoISO(+range - 1), rs = periodStats(p, spanFrom, today);
    const newProfile = (name) => {
      const n = makeProfile(name);
      save({ ...ref.current, profiles: [...ref.current.profiles, n], activeId: n.id });
      setSheet(null);
      setTab("mehr");
      setSect("best");
      toast(`${name} angelegt`);
    };
    const Heute = /* @__PURE__ */ import_react3.default.createElement("main", { className: "wrap two" }, /* @__PURE__ */ import_react3.default.createElement("div", { className: "col" }, notes.map((n, i) => /* @__PURE__ */ import_react3.default.createElement(Card, { k: "warn", key: i }, /* @__PURE__ */ import_react3.default.createElement("p", { style: { fontSize: 15 } }, n.type === "sollwert" ? /* @__PURE__ */ import_react3.default.createElement(import_react3.default.Fragment, null, /* @__PURE__ */ import_react3.default.createElement("b", null, "Sollwert von ", n.name, " korrigiert:"), " ", n.alt, " war auf der alten Wright-Skala gerechnet. Auf der Skala europäischer Geräte sind es ", n.neu, " l/min.") : /* @__PURE__ */ import_react3.default.createElement(import_react3.default.Fragment, null, /* @__PURE__ */ import_react3.default.createElement("b", null, n.name, " hat noch keinen Bestwert."), " Bisher rechnete die App dann mit ", n.alt, " l/min und konnte fälschlich Grün zeigen. Jetzt fehlt die Farbe, bis ein Bestwert eingetragen ist.")), /* @__PURE__ */ import_react3.default.createElement("div", { className: "row", style: { marginTop: 10 } }, n.type !== "sollwert" && /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "btn s", onClick: () => {
      const q = data.profiles.find((x) => x.name === n.name);
      if (q) save({ ...ref.current, activeId: q.id });
      act.goBest();
      setNotes(notes.filter((x) => x !== n));
    } }, "Bestwert festlegen"), /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "link", onClick: () => {
      setNotes(notes.filter((x) => x !== n));
      if (notes.length < 2) save({ ...ref.current });
    } }, "Verstanden")))), err && /* @__PURE__ */ import_react3.default.createElement(Note, { k: "rd" }, "Dieses Gerät konnte nicht speichern. Sichere deine Daten jetzt als Datei (Mehr, Speichern)."), upd && /* @__PURE__ */ import_react3.default.createElement(Note, null, "Eine neue Fassung ist da. ", /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "link", onClick: () => location.reload() }, "Neu laden")), rc && /* @__PURE__ */ import_react3.default.createElement(Recheck, { at: rc.at, stop: () => save({ ...ref.current, recheck: null }), open: () => setSheet({ k: "eintrag" }) }), /* @__PURE__ */ import_react3.default.createElement(Status, { p, e: latest, act }), /* @__PURE__ */ import_react3.default.createElement("div", { className: "big2" }, /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "act", onClick: () => setSheet({ k: "eintrag" }) }, /* @__PURE__ */ import_react3.default.createElement(I, { n: "stift" }), /* @__PURE__ */ import_react3.default.createElement("b", null, "Werte eintragen"), /* @__PURE__ */ import_react3.default.createElement("small", null, "Drei Zahlen tippen, fertig")), /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "act alt", onClick: () => setSheet({ k: "begleiter" }) }, /* @__PURE__ */ import_react3.default.createElement(I, { n: "geraet" }), /* @__PURE__ */ import_react3.default.createElement("b", null, "Mit Anleitung messen"), /* @__PURE__ */ import_react3.default.createElement("small", null, "Eine Stimme führt dich durch"))), warn && /* @__PURE__ */ import_react3.default.createElement(Card, { k: "warn" }, /* @__PURE__ */ import_react3.default.createElement("p", { style: { fontSize: 15 } }, /* @__PURE__ */ import_react3.default.createElement("b", null, "Frühwarnung:"), " ", warn.slot === "morgens" ? "Morgens" : warn.slot === "abends" ? "Abends" : "Mittags", " pustest du seit drei Tagen im Schnitt ", warn.now, " l/min, davor waren es meist um ", warn.before, ". Das sind ", r0(warn.drop), " % weniger. Achte auf Beschwerden und ruf in der Praxis an, wenn es nicht besser wird.")), !warn && low >= 3 && /* @__PURE__ */ import_react3.default.createElement(Note, { k: "am" }, /* @__PURE__ */ import_react3.default.createElement("b", null, low, " Messungen in Folge unter 80 %."), " Sprich das zeitnah in der Praxis an."), filmCard && /* @__PURE__ */ import_react3.default.createElement(Card, { k: "soft" }, /* @__PURE__ */ import_react3.default.createElement("div", { className: "row", style: { flexWrap: "nowrap", gap: 12 } }, /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "fthumb", "aria-label": "Startfilm ansehen", onClick: () => setSheet({ k: "film" }) }, /* @__PURE__ */ import_react3.default.createElement("img", { src: FILM.poster, alt: "" }), /* @__PURE__ */ import_react3.default.createElement("svg", { viewBox: "0 0 24 24" }, /* @__PURE__ */ import_react3.default.createElement("path", { d: "M7 4.5v15l12.5-7.5z" }))), /* @__PURE__ */ import_react3.default.createElement("div", null, /* @__PURE__ */ import_react3.default.createElement("b", { style: { fontSize: 16 } }, "Neu: der Startfilm"), /* @__PURE__ */ import_react3.default.createElement("p", { className: "mut", style: { margin: "2px 0 6px" } }, "Richtig messen und eintragen, in gut einer Minute."), /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "link", style: { padding: 0 }, onClick: filmSeen }, "Ausblenden")))), ph && /* @__PURE__ */ import_react3.default.createElement(Card, { k: "soft" }, /* @__PURE__ */ import_react3.default.createElement(Lab, { r: `Tag ${ph.day} von ${PHASE_DAYS}` }, "Bestwert-Ermittlung"), /* @__PURE__ */ import_react3.default.createElement("div", { style: { height: 8, borderRadius: 9, background: "#CFE1E0", overflow: "hidden" } }, /* @__PURE__ */ import_react3.default.createElement("div", { style: { width: `${ph.day / PHASE_DAYS * 100}%`, height: "100%", background: "#0E6E6B" } })), /* @__PURE__ */ import_react3.default.createElement("p", { style: { fontSize: 15, marginTop: 10 } }, ph.max ? /* @__PURE__ */ import_react3.default.createElement(import_react3.default.Fragment, null, "Höchster Wert bisher: ", /* @__PURE__ */ import_react3.default.createElement("b", null, ph.max, " l/min"), ", gemessen an ", ph.days, " ", ph.days === 1 ? "Tag" : "Tagen", ".") : "Miss morgens und abends, am besten ohne Beschwerden."), ph.done && ph.max && (ph.days >= 7 ? /* @__PURE__ */ import_react3.default.createElement("div", { className: "row", style: { marginTop: 10 } }, /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "btn s", onClick: () => {
      upP((q) => ({ ...setBest(q, ph.max, "gemessen"), bestPhase: null }));
      toast(`Bestwert ${ph.max} l/min gilt ab heute`);
    } }, ph.max, " l/min übernehmen"), /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "link", onClick: () => upP({ bestPhase: null }) }, "Beenden")) : /* @__PURE__ */ import_react3.default.createElement("p", { className: "mut", style: { marginTop: 6 } }, "Für einen verlässlichen Bestwert fehlen noch Messtage (mindestens 7)."))), hi && /* @__PURE__ */ import_react3.default.createElement(Note, { k: "ok" }, "Du hast an mehreren Tagen mehr gepustet als dein Bestwert. ", /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "link", style: { padding: 0 }, onClick: () => {
      upP((q) => setBest(q, hi, "gemessen"));
      toast(`Bestwert ${hi} l/min gilt ab heute`);
    } }, "Auf ", hi, " l/min anheben")), p.entries.length > 1 && /* @__PURE__ */ import_react3.default.createElement(Card, { k: "o2" }, /* @__PURE__ */ import_react3.default.createElement(Lab, { r: "14 Tage" }, "Verlauf"), /* @__PURE__ */ import_react3.default.createElement(Chart, { p, from: daysAgoISO(13), to: today, h: 190 }))), /* @__PURE__ */ import_react3.default.createElement("div", { className: "col" }, /* @__PURE__ */ import_react3.default.createElement(Card, { k: "o1" }, /* @__PURE__ */ import_react3.default.createElement(Lab, { r: streak > 1 ? `${streak} Tage in Folge` : "" }, "Heute"), SLOTS.filter((s) => s.id !== "mittags" || p.entries.some((e) => e.date === today && e.slot === "mittags")).map((s) => {
      const l = p.entries.filter((e2) => e2.date === today && e2.slot === s.id), e = l[l.length - 1];
      return /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", key: s.id, className: `tick ${e ? "on" : ""}`, onClick: () => setSheet(e ? { k: "eintrag", edit: e } : { k: "eintrag" }) }, /* @__PURE__ */ import_react3.default.createElement("span", { className: "bx" }, e && /* @__PURE__ */ import_react3.default.createElement(I, { n: "ok" })), /* @__PURE__ */ import_react3.default.createElement("span", null, s.label, " messen"), e && /* @__PURE__ */ import_react3.default.createElement("span", { className: "v", style: { color: ZONE[assess(e, p).zone].c } }, e.value));
    }), p.meds.map((m) => {
      const on = (p.medLog[today] || []).includes(m.id);
      return /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", key: m.id, className: `tick ${on ? "on" : ""}`, "aria-pressed": on, onClick: () => med(m.id) }, /* @__PURE__ */ import_react3.default.createElement("span", { className: "bx" }, on && /* @__PURE__ */ import_react3.default.createElement(I, { n: "ok" })), /* @__PURE__ */ import_react3.default.createElement("span", null, m.name));
    })), /* @__PURE__ */ import_react3.default.createElement(Pollen, { p, up: upP, sample, region: (p.region || "").trim() }), due && /* @__PURE__ */ import_react3.default.createElement(Card, { k: "o4" }, /* @__PURE__ */ import_react3.default.createElement(Lab, null, "Sicherung"), /* @__PURE__ */ import_react3.default.createElement("p", { style: { fontSize: 15 } }, due.days == null ? "Deine Werte liegen nur auf diesem Gerät." : `Die letzte Sicherung ist ${due.days} Tage her.`, " ", due.fresh, " ", due.fresh === 1 ? "Messung ist" : "Messungen sind", " noch nicht gesichert."), /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "btn s quiet", style: { marginTop: 10 }, onClick: backup }, /* @__PURE__ */ import_react3.default.createElement(I, { n: "teilen" }), "Jetzt sichern"))));
    const cal = Array.from({ length: 35 }, (_, i) => {
      const mon = addDays(today, -(((/* @__PURE__ */ new Date()).getDay() + 6) % 7)), d = addDays(mon, i - 28), l = p.entries.filter((e) => e.date === d), z = l.length ? l.map((e) => assess(e, p).zone).sort((a, b) => ZONE_RANK[b] - ZONE_RANK[a])[0] : null;
      return { d, z, n: l.length };
    });
    const Verlauf = /* @__PURE__ */ import_react3.default.createElement("main", { className: "wrap two" }, /* @__PURE__ */ import_react3.default.createElement("div", { className: "col" }, /* @__PURE__ */ import_react3.default.createElement(Card, null, /* @__PURE__ */ import_react3.default.createElement(Seg, { label: "Zeitraum", v: range, set: setRange, opts: [["7", "7 Tage"], ["30", "30 Tage"], ["90", "90 Tage"], ["alle", "alles"]] }), rs.n ? /* @__PURE__ */ import_react3.default.createElement("div", { style: { marginTop: 12 } }, /* @__PURE__ */ import_react3.default.createElement(Chart, { p, from: spanFrom, to: today, h: 270 }), /* @__PURE__ */ import_react3.default.createElement(Legend, null)) : /* @__PURE__ */ import_react3.default.createElement("p", { className: "mut", style: { padding: "22px 0 8px" } }, "In diesem Zeitraum gibt es noch keine Messungen.")), rs.n > 0 && /* @__PURE__ */ import_react3.default.createElement(Card, null, /* @__PURE__ */ import_react3.default.createElement(Lab, { r: `${rs.n} Messungen` }, "In Zahlen"), /* @__PURE__ */ import_react3.default.createElement("div", { className: "kpi" }, /* @__PURE__ */ import_react3.default.createElement("div", null, /* @__PURE__ */ import_react3.default.createElement("span", null, "Mittelwert"), /* @__PURE__ */ import_react3.default.createElement("b", null, r0(rs.avg)), /* @__PURE__ */ import_react3.default.createElement("em", null, p.best ? `${r0(rs.avg / p.best * 100)} % vom Bestwert` : "l/min")), /* @__PURE__ */ import_react3.default.createElement("div", null, /* @__PURE__ */ import_react3.default.createElement("span", null, "Niedrigster, höchster"), /* @__PURE__ */ import_react3.default.createElement("b", null, rs.min, " · ", rs.max), /* @__PURE__ */ import_react3.default.createElement("em", null, "l/min")), /* @__PURE__ */ import_react3.default.createElement("div", null, /* @__PURE__ */ import_react3.default.createElement("span", null, "Morgens, abends ø"), /* @__PURE__ */ import_react3.default.createElement("b", null, rs.morning ? r0(rs.morning) : "–", " · ", rs.evening ? r0(rs.evening) : "–"), /* @__PURE__ */ import_react3.default.createElement("em", null, rs.dip != null && rs.dip >= 5 ? `morgens ${r0(rs.dip)} % niedriger` : "l/min")), /* @__PURE__ */ import_react3.default.createElement("div", { className: va.enough && va.pct > lim ? "bad" : "" }, /* @__PURE__ */ import_react3.default.createElement("span", null, "Schwankung am Tag"), /* @__PURE__ */ import_react3.default.createElement("b", null, va.enough ? `${r0(va.pct)} %` : "–"), /* @__PURE__ */ import_react3.default.createElement("em", null, va.enough ? va.pct > lim ? `auffällig, über ${lim} %` : `unauffällig, bis ${lim} %` : `braucht 4 Tage mit je 2 Messungen (${va.days})`)))), /* @__PURE__ */ import_react3.default.createElement(Card, null, /* @__PURE__ */ import_react3.default.createElement(Lab, { r: "5 Wochen" }, "Ampel-Kalender"), /* @__PURE__ */ import_react3.default.createElement("div", { className: "cal" }, ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map((d) => /* @__PURE__ */ import_react3.default.createElement("span", { className: "hd", key: d }, d)), cal.map((c) => /* @__PURE__ */ import_react3.default.createElement("span", { key: c.d, className: `${c.z ? { green: "g", yellow: "y", red: "r", none: "n" }[c.z] : ""} ${c.d === today ? "td" : ""}`, "aria-label": `${fmtDate(c.d)}: ${c.z ? ZONE[c.z].l : "keine Messung"}`, style: c.d > today ? { opacity: 0.35 } : null }, +c.d.slice(8)))), /* @__PURE__ */ import_react3.default.createElement("p", { className: "mut", style: { marginTop: 8 } }, "Es zählt die schlechteste Messung des Tages."))), /* @__PURE__ */ import_react3.default.createElement("div", { className: "col" }, /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "btn w", onClick: () => setSheet({ k: "arzt" }), disabled: !p.entries.length }, /* @__PURE__ */ import_react3.default.createElement(I, { n: "plan" }), "Arztblatt erstellen"), /* @__PURE__ */ import_react3.default.createElement(Card, null, /* @__PURE__ */ import_react3.default.createElement(Acc, { open: sect === "imp", set: (o) => setSect(o ? "imp" : ""), icon: "plus", title: "Alte Werte nachtragen" }, /* @__PURE__ */ import_react3.default.createElement(Import, { p, up: upP, sample, toast }))), /* @__PURE__ */ import_react3.default.createElement(Card, null, /* @__PURE__ */ import_react3.default.createElement(Lab, { r: p.entries.length ? /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "link", style: { padding: 0, fontSize: 13.5 }, onClick: async () => {
      const r = await out.save(`Peak-Flow_${fileName(p.name)}_${today}.csv`, new Blob([csvOf(p)], { type: "text/csv" }), "text/csv", "Peak-Flow-Werte");
      r && toast(r);
    } }, "als Tabelle (CSV)") : "" }, "Alle Messungen"), !p.entries.length && /* @__PURE__ */ import_react3.default.createElement("p", { className: "mut" }, "Noch leer."), /* @__PURE__ */ import_react3.default.createElement(List, { p, edit: (e) => setSheet({ k: "eintrag", edit: e }), del }))));
    const tr = TRIGGERS.map((t) => [t, triggerStats(p.entries, (e) => (e.triggers || []).includes(t))]).filter(([, s]) => s.n), ps = triggerStats(p.entries.filter((e) => p.pollenLog[e.date]), (e) => p.pollenLog[e.date].level >= 2);
    const Rat = /* @__PURE__ */ import_react3.default.createElement("main", { className: "wrap two" }, /* @__PURE__ */ import_react3.default.createElement("div", { className: "col" }, /* @__PURE__ */ import_react3.default.createElement(Card, null, /* @__PURE__ */ import_react3.default.createElement(Lab, { r: "letzte 14 Tage" }, "So steht es"), s14.n ? /* @__PURE__ */ import_react3.default.createElement("div", { className: "kpi" }, /* @__PURE__ */ import_react3.default.createElement("div", null, /* @__PURE__ */ import_react3.default.createElement("span", null, "Trend zur Vorwoche"), /* @__PURE__ */ import_react3.default.createElement("b", null, s7.avg && prev.avg ? `${pm(r0((s7.avg - prev.avg) / prev.avg * 100))} %` : "–"), /* @__PURE__ */ import_react3.default.createElement("em", null, s7.avg && prev.avg ? `${r0(prev.avg)} auf ${r0(s7.avg)} l/min` : "braucht zwei Wochen")), /* @__PURE__ */ import_react3.default.createElement("div", { className: va.enough && va.pct > lim ? "bad" : "" }, /* @__PURE__ */ import_react3.default.createElement("span", null, "Schwankung am Tag"), /* @__PURE__ */ import_react3.default.createElement("b", null, va.enough ? `${r0(va.pct)} %` : "–"), /* @__PURE__ */ import_react3.default.createElement("em", null, va.enough ? va.pct > lim ? `über ${lim} %: in der Praxis ansprechen` : `bis ${lim} % gilt als unauffällig` : `noch ${Math.max(1, 4 - va.days)} Tage mit 2 Messungen`)), /* @__PURE__ */ import_react3.default.createElement("div", { className: s14.sprayDays >= 4 ? "bad" : "" }, /* @__PURE__ */ import_react3.default.createElement("span", null, "Notfallspray"), /* @__PURE__ */ import_react3.default.createElement("b", null, "an ", s14.sprayDays, " ", s14.sprayDays === 1 ? "Tag" : "Tagen"), /* @__PURE__ */ import_react3.default.createElement("em", null, s14.sprayDays >= 4 ? "öfter als zweimal pro Woche: ansprechen" : "in zwei Wochen")), /* @__PURE__ */ import_react3.default.createElement("div", { className: s14.nights ? "bad" : "" }, /* @__PURE__ */ import_react3.default.createElement("span", null, "Nachts aufgewacht"), /* @__PURE__ */ import_react3.default.createElement("b", null, s14.nights, "×"), /* @__PURE__ */ import_react3.default.createElement("em", null, s14.nights ? "in der Praxis ansprechen" : "gut so"))) : /* @__PURE__ */ import_react3.default.createElement("p", { className: "mut" }, "Mit der ersten Messung beginnt hier die Auswertung.")), sample ? /* @__PURE__ */ import_react3.default.createElement(Chat, { p, sample, off: () => setSample(null) }) : WEB ? /* @__PURE__ */ import_react3.default.createElement(Card, null, /* @__PURE__ */ import_react3.default.createElement(Lab, null, "Frag die KI"), /* @__PURE__ */ import_react3.default.createElement("p", { className: "mut" }, "Die KI-Beratung gibt es nur in der Fassung innerhalb von Claude. Deine Werte bringst du mit der Sicherungsdatei dorthin.")) : null, /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "btn w quiet", onClick: () => setSheet({ k: "arzt" }), disabled: !p.entries.length }, /* @__PURE__ */ import_react3.default.createElement(I, { n: "plan" }), "Arztblatt für den Termin")), /* @__PURE__ */ import_react3.default.createElement("div", { className: "col" }, tr.length > 0 && /* @__PURE__ */ import_react3.default.createElement(Card, null, /* @__PURE__ */ import_react3.default.createElement(Lab, null, "Auslöser"), /* @__PURE__ */ import_react3.default.createElement("div", { className: "stack", style: { gap: 8 } }, tr.map(([t, s]) => /* @__PURE__ */ import_react3.default.createElement("div", { key: t, className: "row", style: { fontSize: 15 } }, /* @__PURE__ */ import_react3.default.createElement("b", { style: { minWidth: 104 } }, t), s.enough ? /* @__PURE__ */ import_react3.default.createElement("span", { style: { fontWeight: 600, color: s.diff <= -8 ? "#A8322E" : "#33454F" } }, pm(s.diff), " %") : /* @__PURE__ */ import_react3.default.createElement("span", { className: "mut" }, "noch zu wenige Messungen"), /* @__PURE__ */ import_react3.default.createElement("span", { className: "mut", style: { marginLeft: "auto" } }, s.n, "×")))), /* @__PURE__ */ import_react3.default.createElement("p", { className: "mut", style: { marginTop: 8 } }, "Abweichung von deinem Mittel zur gleichen Tageszeit, ab fünf Messungen mit und ohne Auslöser. Ein Zusammenhang ist damit noch nicht bewiesen.")), ps.enough && /* @__PURE__ */ import_react3.default.createElement(Card, null, /* @__PURE__ */ import_react3.default.createElement(Lab, null, "Pollen und Werte"), /* @__PURE__ */ import_react3.default.createElement("p", { style: { fontSize: 15 } }, "An Tagen mit mittlerer oder hoher Belastung liegen deine Werte ", /* @__PURE__ */ import_react3.default.createElement("b", null, pm(ps.diff), " %"), " gegenüber den übrigen Tagen (", ps.n, " und ", ps.rest, " Messungen).")), p.meds.length > 0 && ad.pct != null && /* @__PURE__ */ import_react3.default.createElement(Card, null, /* @__PURE__ */ import_react3.default.createElement(Lab, { r: "14 Tage" }, "Medikamente"), /* @__PURE__ */ import_react3.default.createElement("p", { style: { fontSize: 15 } }, "Eingenommen: ", /* @__PURE__ */ import_react3.default.createElement("b", null, ad.done, " von ", ad.due), " (", ad.pct, " %). Gezählt wird ab dem Tag, an dem du ein Medikament eingetragen hast.")), /* @__PURE__ */ import_react3.default.createElement(Card, null, /* @__PURE__ */ import_react3.default.createElement(Lab, null, "Häufige Fragen"), FAQ.map(([q, a], i) => /* @__PURE__ */ import_react3.default.createElement(Acc, { key: i, open: sect === "f" + i, set: (o) => setSect(o ? "f" + i : ""), title: q }, /* @__PURE__ */ import_react3.default.createElement("p", { style: { fontSize: 15, color: "#33454F" } }, a))))));
    const [canSync, setCanSync] = (0, import_react3.useState)(void 0);
    (0, import_react3.useEffect)(() => {
      if (tab === "mehr" && canSync === void 0) {
        if (WEB) setCanSync(false);
        else sync.current.available().then(setCanSync);
      }
    }, [tab]);
    const S = (k) => ({ open: sect === k, set: (o) => setSect(o ? k : "") });
    const syncText = { aus: "", "läuft": "Wird abgeglichen …", ok: "Abgeglichen", offline: "Der Speicher ist gerade nicht erreichbar. Es geht weiter, sobald die Verbindung steht.", fehler: "Der letzte Abgleich hat nicht geklappt und wird bei der nächsten Änderung wiederholt.", voll: "Der Speicher im Claude-Konto ist voll.", gesperrt: "In dieser Ansicht ist der Abgleich nicht erlaubt.", fehlt: "Der Abgleich braucht eine Anmeldung bei Claude." }[syncSt.s] || "";
    const Mehr = /* @__PURE__ */ import_react3.default.createElement("main", { className: "wrap two" }, /* @__PURE__ */ import_react3.default.createElement("div", { className: "col" }, /* @__PURE__ */ import_react3.default.createElement(Card, null, /* @__PURE__ */ import_react3.default.createElement(Acc, { ...S("best"), icon: "stern", title: "Bestwert", st: p.best ? `${p.best} l/min` : "fehlt" }, /* @__PURE__ */ import_react3.default.createElement(BestBox, { p, up: upP, after: () => toast("Gespeichert") })), /* @__PURE__ */ import_react3.default.createElement(Acc, { ...S("person"), icon: "person", title: "Person", st: p.name }, /* @__PURE__ */ import_react3.default.createElement(Person, { p, up: upP, data, pick: (id) => save({ ...ref.current, activeId: id }), add: () => setSheet({ k: "person" }), del: () => {
      const d = ref.current;
      save({ ...d, tombP: { ...d.tombP, [p.id]: Date.now() }, profiles: d.profiles.filter((x) => x.id !== p.id), activeId: d.profiles.find((x) => x.id !== p.id).id });
      toast(`${p.name} gelöscht`, () => {
        const e = ref.current, t = { ...e.tombP };
        delete t[p.id];
        save({ ...e, tombP: t, profiles: [...e.profiles, { ...p, u: Date.now() }], activeId: p.id });
        setToast(null);
      });
    } })), /* @__PURE__ */ import_react3.default.createElement(Acc, { ...S("plan"), icon: "plan", title: "Notfallplan", st: ["yellow", "red"].every((k) => (p.actionPlan[k] || "").trim()) ? "eingetragen" : "offen" }, /* @__PURE__ */ import_react3.default.createElement(Plan, { p, up: upP, toast })), /* @__PURE__ */ import_react3.default.createElement(Acc, { ...S("med"), icon: "pille", title: "Medikamente", st: p.meds.length ? String(p.meds.length) : "" }, /* @__PURE__ */ import_react3.default.createElement(Meds, { p, up: upP })))), /* @__PURE__ */ import_react3.default.createElement("div", { className: "col" }, /* @__PURE__ */ import_react3.default.createElement(Card, null, /* @__PURE__ */ import_react3.default.createElement(Acc, { ...S("save"), icon: "wolke", title: "Speichern und Abgleich", st: data.sync && !WEB ? "Claude-Konto" : data.backup ? "Datei" : "nur hier" }, /* @__PURE__ */ import_react3.default.createElement("div", { className: "stack" }, /* @__PURE__ */ import_react3.default.createElement("div", null, WEB ? /* @__PURE__ */ import_react3.default.createElement("p", { style: { fontSize: 15 } }, "Deine Werte liegen nur in diesem Browser auf diesem Gerät. Die App funktioniert auch ohne Internet.") : /* @__PURE__ */ import_react3.default.createElement(import_react3.default.Fragment, null, /* @__PURE__ */ import_react3.default.createElement(Switch, { on: !!data.sync, disabled: !canSync && !data.sync, set: setSyncOn }, /* @__PURE__ */ import_react3.default.createElement("b", null, "Im Claude-Konto abgleichen")), /* @__PURE__ */ import_react3.default.createElement("p", { className: "mut" }, canSync === false ? "Dafür musst du bei Claude angemeldet sein und Schreibrechte haben. In dieser Ansicht geht es nicht." : "Deine Werte liegen dann zusätzlich in deinem privaten Bereich dieser App bei Claude und erscheinen auf iPhone, iPad und Mac. Andere Nutzende sehen sie nicht.", " ", data.sync && syncText), data.sync && /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "link", onClick: async () => {
      if (sheet) return;
      setSheet({ k: "wipe" });
    } }, "Abgleich beenden und dort löschen"))), /* @__PURE__ */ import_react3.default.createElement("div", { style: { borderTop: "1px solid #EDF1F3", paddingTop: 12 } }, /* @__PURE__ */ import_react3.default.createElement("b", null, "Sicherungsdatei"), /* @__PURE__ */ import_react3.default.createElement("p", { className: "mut", style: { margin: "4px 0 10px" } }, data.backup ? `Zuletzt am ${fmtDate(isoOf(new Date(data.backup.at)))}.` : "Noch keine Sicherung.", " Einmal pro Woche erinnert dich die App. Beim Einspielen kommt Fehlendes dazu, nichts wird ersetzt."), /* @__PURE__ */ import_react3.default.createElement("div", { className: "row" }, /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "btn s", onClick: backup }, /* @__PURE__ */ import_react3.default.createElement(I, { n: "teilen" }), "Jetzt sichern"), /* @__PURE__ */ import_react3.default.createElement("label", { className: "btn s ghost", style: { cursor: "pointer" } }, "Einspielen", /* @__PURE__ */ import_react3.default.createElement("input", { type: "file", hidden: true, accept: ".json,application/json,text/plain", onChange: (e) => {
      const f = e.target.files[0];
      e.target.value = "";
      if (f) f.text().then(restore);
    } }))), /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "link", onClick: () => setSheet({ k: "kopie" }) }, "Als Text kopieren oder einfügen")), /* @__PURE__ */ import_react3.default.createElement("div", { style: { borderTop: "1px solid #EDF1F3", paddingTop: 12 } }, /* @__PURE__ */ import_react3.default.createElement("b", null, WEB ? "Fassung in Claude" : "Web-App auf dem Startbildschirm"), /* @__PURE__ */ import_react3.default.createElement("p", { className: "mut", style: { margin: "4px 0 8px" } }, WEB ? "Mit KI-Beratung, Foto-Auslesen und Abgleich über das Claude-Konto. Werte bringst du mit der Sicherungsdatei mit." : "Läuft ohne Internet und ohne Anmeldung, dafür ohne KI und ohne Abgleich. In Safari öffnen, Teilen, „Zum Home-Bildschirm“. Werte bringst du mit der Sicherungsdatei mit."), /* @__PURE__ */ import_react3.default.createElement("a", { className: "btn s ghost", href: WEB ? CLAUDE_URL : WEBAPP_URL, target: "_blank", rel: "noopener" }, WEB ? "In Claude öffnen" : "Web-App öffnen")))), /* @__PURE__ */ import_react3.default.createElement(Acc, { ...S("remind"), icon: "glocke", title: "Erinnerung ans Messen" }, /* @__PURE__ */ import_react3.default.createElement(Remind, { out, toast })), /* @__PURE__ */ import_react3.default.createElement(Acc, { ...S("hilfe"), icon: "hilfe", title: "Hilfe und Film" }, /* @__PURE__ */ import_react3.default.createElement("div", { className: "stack" }, FILM.ready && /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "btn quiet", onClick: () => setSheet({ k: "film" }) }, /* @__PURE__ */ import_react3.default.createElement(I, { n: "film" }), "Startfilm ansehen"), /* @__PURE__ */ import_react3.default.createElement("ol", { className: "steps calm" }, HOW.map((h, i) => /* @__PURE__ */ import_react3.default.createElement("li", { key: i }, /* @__PURE__ */ import_react3.default.createElement("span", null, h)))), /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "btn ghost", onClick: () => setSheet({ k: "begleiter" }) }, /* @__PURE__ */ import_react3.default.createElement(I, { n: "geraet" }), "Mit Stimme üben"))), /* @__PURE__ */ import_react3.default.createElement(Acc, { ...S("ansicht"), icon: "stift", title: "Ansicht" }, /* @__PURE__ */ import_react3.default.createElement(Switch, { on: !!data.largeText, set: (v) => save({ ...ref.current, largeText: v }) }, "Größere Schrift"), /* @__PURE__ */ import_react3.default.createElement(Switch, { on: data.voice !== false, set: (v) => save({ ...ref.current, voice: v }) }, "Stimme im Messbegleiter")), /* @__PURE__ */ import_react3.default.createElement(Acc, { ...S("info"), icon: "frage", title: "Über die App, Quellen" }, /* @__PURE__ */ import_react3.default.createElement("div", { className: "stack" }, /* @__PURE__ */ import_react3.default.createElement("p", { style: { fontSize: 15 } }, "Peak-Flow-Tagebuch ", VERSION, ", erstellt von Uli Frefat. Dokumentationswerkzeug, kein Medizinprodukt. Es ersetzt keine ärztliche Beurteilung. Schwellen und Maßnahmen legt deine Praxis fest."), /* @__PURE__ */ import_react3.default.createElement("ul", { className: "mut", style: { margin: 0, paddingLeft: 18, display: "grid", gap: 6 } }, QUELLEN.map((q) => /* @__PURE__ */ import_react3.default.createElement("li", { key: q }, q))))))));
    const nav = [["heute", "Heute"], ["verlauf", "Verlauf"], ["plus", ""], ["rat", "Beratung"], ["mehr", "Mehr"]];
    return /* @__PURE__ */ import_react3.default.createElement("div", { className: `app ${data.largeText ? "big" : ""}` }, /* @__PURE__ */ import_react3.default.createElement("header", { className: "top" }, /* @__PURE__ */ import_react3.default.createElement("div", { className: "wrap" }, /* @__PURE__ */ import_react3.default.createElement(Logo, null), /* @__PURE__ */ import_react3.default.createElement("h1", null, "Peak-Flow-Tagebuch", /* @__PURE__ */ import_react3.default.createElement("small", null, p.best ? `Bestwert ${p.best} l/min${p.refBased ? ", geschätzt" : ""}` : "noch ohne Bestwert")), /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "who", "aria-label": `Person wechseln, zurzeit ${p.name}`, onClick: () => setSheet({ k: "wer" }) }, /* @__PURE__ */ import_react3.default.createElement("i", { className: "ini", style: { fontStyle: "normal" } }, p.name.trim()[0] ? p.name.trim()[0].toUpperCase() : "?"), /* @__PURE__ */ import_react3.default.createElement("span", null, p.name)))), { heute: Heute, verlauf: Verlauf, rat: Rat, mehr: Mehr }[tab], /* @__PURE__ */ import_react3.default.createElement("nav", { className: "nav", "aria-label": "Bereiche" }, /* @__PURE__ */ import_react3.default.createElement("div", null, nav.map(([k, l]) => k === "plus" ? /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", key: k, className: "plus", "aria-label": "Messung eintragen", onClick: () => setSheet({ k: "eintrag" }) }, /* @__PURE__ */ import_react3.default.createElement("span", null, /* @__PURE__ */ import_react3.default.createElement(I, { n: "plus" }))) : /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", key: k, className: tab === k ? "on" : "", "aria-current": tab === k ? "page" : void 0, onClick: () => setTab(k) }, /* @__PURE__ */ import_react3.default.createElement(I, { n: k }), l)))), sheet && sheet.k === "film" && /* @__PURE__ */ import_react3.default.createElement(FilmSheet, { first: sheet.first, close: () => {
      filmSeen();
      setSheet(sheet.first && !data.onboarded ? { k: "start" } : null);
    } }), sheet && sheet.k === "start" && /* @__PURE__ */ import_react3.default.createElement(Start, { done: (o) => {
      const d = ref.current;
      save({ ...d, onboarded: true, profiles: d.profiles.map((x) => {
        if (x.id !== d.activeId) return x;
        let q = { ...x, name: o.name, child: o.child, bestPhase: o.phase ? { start: today } : null, u: Date.now() };
        if (o.best) q = setBest(q, o.best, o.kind);
        return q;
      }) });
      setSheet(null);
    } }), sheet && sheet.k === "eintrag" && /* @__PURE__ */ import_react3.default.createElement(EntrySheet, { key: sheet.edit ? sheet.edit.id : "neu", p, edit: sheet.edit, preset: sheet.vals, pollen: pt, close: () => setSheet(null), save: saveEntry }), sheet && sheet.k === "begleiter" && /* @__PURE__ */ import_react3.default.createElement(Begleiter, { voice: data.voice !== false, setVoice: (v) => save({ ...ref.current, voice: v }), close: () => setSheet(null), done: (v) => setSheet({ k: "eintrag", vals: v }) }), sheet && sheet.k === "ergebnis" && /* @__PURE__ */ import_react3.default.createElement(Result, { p, e: sheet.e, close: () => setSheet(null), act }), sheet && sheet.k === "arzt" && /* @__PURE__ */ import_react3.default.createElement(Report, { p, up: upP, close: () => setSheet(null), out, toast }), sheet && sheet.k === "text" && /* @__PURE__ */ import_react3.default.createElement(Sheet, { title: "Text", close: () => setSheet(null) }, /* @__PURE__ */ import_react3.default.createElement("textarea", { className: "inp", rows: 12, readOnly: true, value: sheet.text, onFocus: (e) => e.target.select() })), sheet && sheet.k === "kopie" && /* @__PURE__ */ import_react3.default.createElement(Copy, { data: ref, out, restore: (t) => restore(t) && setSheet(null), close: () => setSheet(null), done: () => save({ ...ref.current, backup: { at: Date.now() } }) }), sheet && sheet.k === "wipe" && /* @__PURE__ */ import_react3.default.createElement(Sheet, { title: "Abgleich beenden?", close: () => setSheet(null) }, /* @__PURE__ */ import_react3.default.createElement("p", { style: { fontSize: 15 } }, "Die Werte in deinem Claude-Konto werden gelöscht. Auf diesem Gerät bleiben sie erhalten."), /* @__PURE__ */ import_react3.default.createElement("div", { className: "row", style: { marginTop: 14 } }, /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "btn red", onClick: async () => {
      await setSyncOn(false);
      let ok = false;
      try {
        ok = await sync.current.wipe();
      } catch {
      }
      setSheet(null);
      toast(ok ? "Abgleich beendet, dort gelöscht" : "Abgleich beendet, Löschen hat nicht geklappt");
    } }, "Beenden und löschen"), /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "btn ghost", onClick: () => setSheet(null) }, "Abbrechen"))), sheet && sheet.k === "wer" && /* @__PURE__ */ import_react3.default.createElement(Sheet, { title: "Wer misst?", close: () => setSheet(null) }, data.profiles.map((x) => /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", key: x.id, className: `tick ${x.id === p.id ? "on" : ""}`, onClick: () => {
      save({ ...ref.current, activeId: x.id });
      setSheet(null);
    } }, /* @__PURE__ */ import_react3.default.createElement("span", { className: "bx" }, x.id === p.id && /* @__PURE__ */ import_react3.default.createElement(I, { n: "ok" })), /* @__PURE__ */ import_react3.default.createElement("span", null, x.name), /* @__PURE__ */ import_react3.default.createElement("span", { className: "v", style: { fontWeight: 500, fontSize: 13.5, color: "#5F6E77" } }, x.entries.length, " Messungen"))), /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "btn quiet w", style: { marginTop: 10 }, onClick: () => setSheet({ k: "person" }) }, /* @__PURE__ */ import_react3.default.createElement(I, { n: "plus" }), "Person hinzufügen")), sheet && sheet.k === "person" && /* @__PURE__ */ import_react3.default.createElement(NewPerson, { close: () => setSheet(null), add: newProfile }), toastV && /* @__PURE__ */ import_react3.default.createElement("div", { className: "toast", role: "status" }, /* @__PURE__ */ import_react3.default.createElement("span", null, toastV.t), toastV.undo && /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", onClick: toastV.undo }, "Rückgängig")));
  }
  function List({ p, edit, del }) {
    const [n, setN] = (0, import_react3.useState)(12), l = [...p.entries].reverse();
    return /* @__PURE__ */ import_react3.default.createElement(import_react3.default.Fragment, null, l.slice(0, n).map((e) => {
      const a = assess(e, p);
      return /* @__PURE__ */ import_react3.default.createElement("div", { className: "ent", key: e.id }, /* @__PURE__ */ import_react3.default.createElement("i", { style: { background: ZONE[a.zone].c }, "aria-label": ZONE[a.zone].l }), /* @__PURE__ */ import_react3.default.createElement("div", null, /* @__PURE__ */ import_react3.default.createElement("b", null, e.value), a.pct != null && /* @__PURE__ */ import_react3.default.createElement("span", { className: "mut" }, " · ", a.pct, " %"), /* @__PURE__ */ import_react3.default.createElement("div", { className: "sub" }, weekday(e.date), " ", fmtDate(e.date), ", ", e.time || e.slot, e.phase === "nach" ? ", nach Spray" : "", (e.attempts || []).length > 1 ? ` · ${e.attempts.join(", ")}` : ""), (e.noSymptoms || (e.symptoms || []).length > 0 || e.severe || e.spray || (e.triggers || []).length > 0) && /* @__PURE__ */ import_react3.default.createElement("div", { className: "sub" }, e.noSymptoms ? "keine Beschwerden" : (e.symptoms || []).join(", "), e.severe && /* @__PURE__ */ import_react3.default.createElement("u", null, (e.symptoms || []).length ? ", " : "", "Atemnot in Ruhe"), e.spray && /* @__PURE__ */ import_react3.default.createElement("u", null, e.noSymptoms || (e.symptoms || []).length || e.severe ? ", " : "", "Notfallspray"), (e.triggers || []).length > 0 && `${e.noSymptoms || (e.symptoms || []).length || e.spray ? " · " : ""}${e.triggers.join(", ")}`), e.note && /* @__PURE__ */ import_react3.default.createElement("div", { className: "sub", style: { color: "#33454F" } }, e.note)), /* @__PURE__ */ import_react3.default.createElement("div", { className: "row", style: { flexWrap: "nowrap", gap: 6 } }, /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "mini", "aria-label": "Messung ändern", onClick: () => edit(e) }, /* @__PURE__ */ import_react3.default.createElement(I, { n: "stift" })), /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "mini", "aria-label": "Messung löschen", onClick: () => del(e) }, /* @__PURE__ */ import_react3.default.createElement(I, { n: "weg" }))));
    }), l.length > n && /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "link", onClick: () => setN(n + 40) }, "Weitere anzeigen (", l.length - n, ")"));
  }
  function Result({ p, e, close, act }) {
    const a = assess(e, p), t = stampOf(e), pre = e.phase === "nach" ? [...p.entries].reverse().find((x) => x.id !== e.id && x.phase !== "nach" && t - stampOf(x) >= 0 && t - stampOf(x) < 2 * 36e5) : null, gain = pre ? r0((e.value - pre.value) / pre.value * 100) : null;
    return /* @__PURE__ */ import_react3.default.createElement(Sheet, { title: a.zone === "red" ? "Jetzt handeln" : "Gespeichert", close }, /* @__PURE__ */ import_react3.default.createElement("div", { className: "stat" }, /* @__PURE__ */ import_react3.default.createElement(Ring, { e, a }), /* @__PURE__ */ import_react3.default.createElement("div", null, /* @__PURE__ */ import_react3.default.createElement(Zone, { z: a.zone }), a.pct != null && /* @__PURE__ */ import_react3.default.createElement("div", { className: "pct" }, a.pct, " % vom Bestwert"), gain != null && /* @__PURE__ */ import_react3.default.createElement("div", { className: "when" }, pm(gain), " % gegenüber vor dem Spray"))), /* @__PURE__ */ import_react3.default.createElement("div", { className: "advice" }, /* @__PURE__ */ import_react3.default.createElement(Advice, { p, a, recheck: act.recheck, onRecheck: () => {
      act.startRecheck();
      close();
    } })), /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: `btn w ${a.zone === "red" ? "ghost" : ""}`, style: { marginTop: 16 }, onClick: () => {
      close();
      if (a.zone === "none") act.goBest();
    } }, a.zone === "none" ? "Bestwert festlegen" : "Fertig"));
  }
  function Person({ p, up, data, pick, add, del }) {
    const [sure, setSure] = (0, import_react3.useState)(false);
    (0, import_react3.useEffect)(() => setSure(false), [p.id]);
    return /* @__PURE__ */ import_react3.default.createElement("div", { className: "stack" }, data.profiles.length > 1 && /* @__PURE__ */ import_react3.default.createElement("div", { className: "row" }, data.profiles.map((x) => /* @__PURE__ */ import_react3.default.createElement(Chip, { key: x.id, k: "s", on: x.id === p.id, onClick: () => pick(x.id) }, x.name))), /* @__PURE__ */ import_react3.default.createElement("label", { className: "fld" }, /* @__PURE__ */ import_react3.default.createElement("span", null, "Name"), /* @__PURE__ */ import_react3.default.createElement("input", { className: "inp", key: p.id, defaultValue: p.name, onBlur: (e) => {
      const v = e.target.value.trim();
      if (v && v !== p.name) up({ name: v.slice(0, 24) });
    } })), /* @__PURE__ */ import_react3.default.createElement("label", { className: "fld" }, /* @__PURE__ */ import_react3.default.createElement("span", null, "Ort für den Pollenflug"), /* @__PURE__ */ import_react3.default.createElement("input", { className: "inp", key: p.id + "r", defaultValue: p.region || "", placeholder: "zum Beispiel Erfurt", onBlur: (e) => {
      const v = e.target.value.trim();
      if (v !== (p.region || "")) up({ region: v.slice(0, 40) });
    } })), /* @__PURE__ */ import_react3.default.createElement(Switch, { on: !!p.child, set: (v) => up({ child: v }) }, "Kind von 6 bis 11 Jahren"), /* @__PURE__ */ import_react3.default.createElement("div", { className: "row" }, /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "btn s quiet", onClick: add }, /* @__PURE__ */ import_react3.default.createElement(I, { n: "plus" }), "Person hinzufügen"), data.profiles.length > 1 && (sure ? /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "btn s red", onClick: del }, p.name, " mit ", p.entries.length, " Messungen löschen") : /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "link", style: { color: "#A8322E" }, onClick: () => setSure(true) }, p.name, " löschen"))));
  }
  function Plan({ p, up, toast }) {
    const [d, setD] = (0, import_react3.useState)(p.actionPlan);
    (0, import_react3.useEffect)(() => setD(p.actionPlan), [p.id]);
    const F = [["green", "Bei Grün (ab 80 %)", "zum Beispiel: Dauerspray morgens und abends"], ["yellow", "Bei Gelb (50 bis 80 %)", "was die Praxis für Gelb festgelegt hat"], ["red", "Bei Rot (unter 50 %)", "was die Praxis für den Notfall festgelegt hat"], ["contacts", "Telefonnummern", "Praxis, Angehörige"]];
    return /* @__PURE__ */ import_react3.default.createElement("div", { className: "stack" }, /* @__PURE__ */ import_react3.default.createElement("p", { className: "mut" }, "Schreib ab, was in deinem Plan von der Praxis steht. Die App zeigt es, sobald die Ampel wechselt. Ohne Plan gibt sie nur allgemeine Hinweise."), F.map(([k, l, h]) => /* @__PURE__ */ import_react3.default.createElement("label", { className: "fld", key: k }, /* @__PURE__ */ import_react3.default.createElement("span", null, l), /* @__PURE__ */ import_react3.default.createElement("textarea", { className: "inp", rows: 2, value: d[k] || "", placeholder: h, onChange: (e) => setD({ ...d, [k]: e.target.value }) }))), /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "btn", disabled: JSON.stringify(d) === JSON.stringify(p.actionPlan), onClick: () => {
      up({ actionPlan: d });
      toast("Notfallplan gespeichert");
    } }, "Plan speichern"));
  }
  function Meds({ p, up }) {
    const [v, setV] = (0, import_react3.useState)(""), add = () => {
      const n = v.trim();
      if (!n) return;
      up((q) => ({ ...q, meds: [...q.meds, { id: newId(), name: n.slice(0, 60), since: todayISO() }] }));
      setV("");
    };
    return /* @__PURE__ */ import_react3.default.createElement("div", { className: "stack" }, /* @__PURE__ */ import_react3.default.createElement("p", { className: "mut" }, "Die Liste erscheint unter „Heute“ zum Abhaken."), p.meds.map((m) => /* @__PURE__ */ import_react3.default.createElement("div", { className: "row", key: m.id, style: { fontSize: 15.5 } }, /* @__PURE__ */ import_react3.default.createElement("span", null, m.name), /* @__PURE__ */ import_react3.default.createElement("span", { className: "mut" }, "seit ", fmtDate(medSince(m, p.medLog))), /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "mini", style: { marginLeft: "auto" }, "aria-label": `${m.name} entfernen`, onClick: () => up((q) => ({ ...q, meds: q.meds.filter((x) => x.id !== m.id) })) }, /* @__PURE__ */ import_react3.default.createElement(I, { n: "x" })))), /* @__PURE__ */ import_react3.default.createElement("form", { className: "row", style: { flexWrap: "nowrap" }, onSubmit: (e) => {
      e.preventDefault();
      add();
    } }, /* @__PURE__ */ import_react3.default.createElement("input", { className: "inp", "aria-label": "Medikament", value: v, onChange: (e) => setV(e.target.value), placeholder: "Name, zum Beispiel „Dauerspray morgens“" }), /* @__PURE__ */ import_react3.default.createElement("button", { className: "btn", disabled: !v.trim() }, "Dazu")));
  }
  function Remind({ out, toast }) {
    const [a, setA] = (0, import_react3.useState)("07:00"), [b, setB] = (0, import_react3.useState)("19:00");
    return /* @__PURE__ */ import_react3.default.createElement("div", { className: "stack" }, /* @__PURE__ */ import_react3.default.createElement("p", { style: { fontSize: 15 } }, "Diese App kann selbst keine Mitteilungen schicken. Mit einer Kalenderdatei übernimmt das der Kalender auf deinem Gerät, jeden Tag zu diesen Zeiten."), /* @__PURE__ */ import_react3.default.createElement("div", { style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 } }, /* @__PURE__ */ import_react3.default.createElement("label", { className: "fld" }, /* @__PURE__ */ import_react3.default.createElement("span", null, "Morgens"), /* @__PURE__ */ import_react3.default.createElement("input", { className: "inp", type: "time", value: a, onChange: (e) => setA(e.target.value) })), /* @__PURE__ */ import_react3.default.createElement("label", { className: "fld" }, /* @__PURE__ */ import_react3.default.createElement("span", null, "Abends"), /* @__PURE__ */ import_react3.default.createElement("input", { className: "inp", type: "time", value: b, onChange: (e) => setB(e.target.value) }))), /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "btn", disabled: !a && !b, onClick: async () => {
      const r = await out.save("Peak-Flow_Erinnerung.ics", new Blob([icsOf([["morgens", a], ["abends", b]].filter((x) => x[1]))], { type: "text/calendar" }), "text/calendar", "Peak Flow messen");
      r && toast(r === "Gesichert." ? "Datei öffnen, dann in den Kalender übernehmen" : r);
    } }, /* @__PURE__ */ import_react3.default.createElement(I, { n: "kalender" }), "Kalenderdatei erstellen"));
  }
  function Copy({ data, out, restore, close, done }) {
    const [t, setT] = (0, import_react3.useState)(""), [m, setM] = (0, import_react3.useState)("");
    const { sync, backup, recheck, ...d } = data.current;
    return /* @__PURE__ */ import_react3.default.createElement(Sheet, { title: "Daten als Text", close }, /* @__PURE__ */ import_react3.default.createElement("div", { className: "stack" }, /* @__PURE__ */ import_react3.default.createElement("p", { className: "mut" }, "So bringst du deine Werte ohne Datei auf ein anderes Gerät oder in die Web-App: hier kopieren, dort einfügen."), /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "btn", onClick: async () => {
      try {
        await navigator.clipboard.writeText(JSON.stringify(d));
        setM("Kopiert.");
        done();
      } catch {
        setT(JSON.stringify(d));
        setM("Bitte von Hand markieren und kopieren.");
      }
    } }, "Alles kopieren"), m && /* @__PURE__ */ import_react3.default.createElement(Note, { k: "ok" }, m), /* @__PURE__ */ import_react3.default.createElement("label", { className: "fld" }, /* @__PURE__ */ import_react3.default.createElement("span", null, "Hier einfügen"), /* @__PURE__ */ import_react3.default.createElement("textarea", { className: "inp", rows: 5, value: t, onChange: (e) => setT(e.target.value) })), /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "btn ghost", disabled: !t.trim(), onClick: () => restore(t) }, "Fehlendes ergänzen")));
  }
  function NewPerson({ close, add }) {
    const [n, setN] = (0, import_react3.useState)("");
    return /* @__PURE__ */ import_react3.default.createElement(Sheet, { title: "Neue Person", close }, /* @__PURE__ */ import_react3.default.createElement("form", { className: "stack", onSubmit: (e) => {
      e.preventDefault();
      n.trim() && add(n.trim());
    } }, /* @__PURE__ */ import_react3.default.createElement("label", { className: "fld" }, /* @__PURE__ */ import_react3.default.createElement("span", null, "Name"), /* @__PURE__ */ import_react3.default.createElement("input", { className: "inp", value: n, onChange: (e) => setN(e.target.value.slice(0, 24)), placeholder: "Vorname" })), /* @__PURE__ */ import_react3.default.createElement("button", { className: "btn w", disabled: !n.trim() }, "Anlegen")));
  }
  var boot = loadLocal();
  (0, import_client.createRoot)(document.getElementById("root")).render(/* @__PURE__ */ import_react3.default.createElement(App, { boot }));
  window.__pfMounted = true;
})();
