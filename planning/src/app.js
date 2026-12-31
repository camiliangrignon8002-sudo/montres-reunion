// Interface de l'application « RelayTime » (plannings de l'équipe).
(function (root) {
  "use strict";
  const C = root.PlanningCore, Store = root.PlanningStore, AI = root.PlanningAI, X = root.PlanningExports;
  const CLAUDE_URL = "https://claude.ai/artifact/GqCvGUNogmGmept7ND8mdY";
  const inClaude = () => !!(root.claude && typeof root.claude.use === "function");

  // Données de l'équipe chiffrées dans l'appli publique : déchiffrées sur l'appareil avec le code d'accès.
  async function unlockReference(code) {
    const L = root.PlanningReferenceLocked;
    const b64 = (x) => Uint8Array.from(atob(x), (c) => c.charCodeAt(0));
    const raw = await crypto.subtle.importKey("raw", new TextEncoder().encode(String(code).trim().toLowerCase()), "PBKDF2", false, ["deriveKey"]);
    const key = await crypto.subtle.deriveKey({ name: "PBKDF2", salt: b64(L.salt), iterations: L.iter, hash: "SHA-256" }, raw, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
    const buf = await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64(L.iv) }, key, b64(L.data));
    return JSON.parse(new TextDecoder().decode(buf)).reference;
  }

  // ---------- Apparence ----------
  document.documentElement.classList.add("relay"); // thème RelayTime (clair ou sombre selon l'appareil)

  // Écran de démarrage (logo) : retiré en fondu dès que le planning est affiché.
  function hideSplash() {
    const sp = document.getElementById("splash");
    if (!sp || sp.classList.contains("out")) return;
    sp.classList.add("out");
    setTimeout(() => sp.remove(), 400);
  }

  // ---------- Outils DOM ----------
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (k === "class") el.className = v;
      else if (k === "style" && typeof v === "object") for (const [p, val] of Object.entries(v)) el.style.setProperty(p, val);
      else if (k === "value" && (tag === "input" || tag === "textarea" || tag === "select")) el.value = v;
      else if (k === "checked" || k === "selected" || k === "disabled") el[k] = !!v;
      else el.setAttribute(k, v === true ? "" : v);
    }
    for (const kid of kids.flat(Infinity)) if (kid != null && kid !== false) el.append(kid instanceof Node ? kid : String(kid));
    return el;
  }
  // Jour de cours : un bloc par plage de cours, comme les créneaux de travail.
  function courseTags(ranges, mark) {
    if (!ranges) return [h("span", { class: "tag-cours", title: "Journée au CFA" }, "Cours CFA" + mark)];
    return ranges.filter((x) => !x.lunch).map((x) => h("div", { class: "blk seg-cours", style: { "--z": "var(--cours)" }, title: "Cours au CFA" }, h("span", {}, `${x.s}–${x.e}`), h("small", {}, "CFA" + mark)));
  }
  const ICONS = {
    home: "M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
    week: "M4 5h16v15H4z M4 9.5h16 M8 3v4 M16 3v4 M8 13h2 M12 13h2 M16 13h1 M8 16.5h2 M12 16.5h2",
    month: "M4 5h16v15H4z M4 9.5h16 M8 3v4 M16 3v4 M7.5 13h.01 M10.5 13h.01 M13.5 13h.01 M16.5 13h.01 M7.5 16.5h.01 M10.5 16.5h.01 M13.5 16.5h.01",
    spark: "M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z M18.5 15l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z",
    school: "M2 9.5l10-5 10 5-10 5z M6 11.5V16c3.5 2.4 8.5 2.4 12 0v-4.5 M22 9.5v5",
    leave: "M4 8h16v12H4z M9 8V5h6v3 M4 13h16",
    team: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z M2.5 20c.6-3.6 3.2-6 6.5-6s5.9 2.4 6.5 6 M16 4.3a3.5 3.5 0 0 1 0 6.4 M18 14.2c2 .8 3.2 2.9 3.5 5.8",
    zones: "M12 21a9 9 0 1 1 9-9c0 2.5-2 3-3.5 3H16a2 2 0 0 0-1.4 3.4c.6.6.4 2.6-2.6 2.6z M7.5 11.5h.01 M10 7.5h.01 M14.5 7.5h.01",
    history: "M3.5 12a8.5 8.5 0 1 0 2.6-6.1 M3 4v4.5h4.5 M12 7.5V12l3 2",
    import: "M12 3v12 M7 10l5 5 5-5 M4 20h16",
    export: "M12 15V3 M7 8l5-5 5 5 M4 20h16",
    download: "M12 3.5v11.5 M7 10.5l5 5 5-5 M5 20h14",
    clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 7.5V12l3.5 2",
    refresh: "M20 12a8 8 0 1 1-2.4-5.7 M20 4v5h-5",
    undo: "M9 14L4 9l5-5 M4 9h10.5a5.5 5.5 0 0 1 0 11H11",
    left: "M15 18l-6-6 6-6", right: "M9 6l6 6-6 6",
    close: "M6 6l12 12 M18 6L6 18",
    more: "M5 12h.01 M12 12h.01 M19 12h.01",
    plus: "M12 5v14 M5 12h14",
    link: "M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1 M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1",
    car: "M5 17h14 M3.5 17v-3.5L6 8.5h12l2.5 5V17 M3.5 17v2h3v-2 M17.5 17v2h3v-2 M7 13.5h.01 M17 13.5h.01 M6.5 8.5l1-2.5h9l1 2.5",
    check: "M5 12.5l4.5 4.5L19 7",
    send: "M5 12h14 M13 6l6 6-6 6",
    wand: "M4 20L15 9 M17 3l.9 2.1L20 6l-2.1.9L17 9l-.9-2.1L14 6l2.1-.9z",
    grid: "M4 4h7v7H4z M13 4h7v7h-7z M4 13h7v7H4z M13 13h7v7h-7z",
    list: "M8 6h12 M8 12h12 M8 18h12 M4 6h.01 M4 12h.01 M4 18h.01",
    menu: "M4 7h16 M4 12h16 M4 17h16",
    info: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 11v5 M12 8h.01",
  };
  function icon(name) {
    const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("fill", "none"); s.setAttribute("stroke", "currentColor");
    s.setAttribute("stroke-width", name === "more" ? "3" : "1.8"); s.setAttribute("stroke-linecap", "round"); s.setAttribute("stroke-linejoin", "round"); s.setAttribute("aria-hidden", "true");
    const p = document.createElementNS("http://www.w3.org/2000/svg", "path"); p.setAttribute("d", ICONS[name] || ""); s.append(p);
    return s;
  }
  const btn = (label, onClick, cls, extra) => h("button", { type: "button", class: "btn " + (cls || ""), onClick, ...(extra || {}) }, label);
  const iconBtn = (name, label, onClick, extra) => h("button", { type: "button", class: "icon-btn", "aria-label": label, title: label, onClick, ...(extra || {}) }, icon(name));
  const fmtTime = (d) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

  // ---------- Toasts et fenêtres ----------
  function toast(msg, kind, action) {
    let box = document.querySelector(".toasts");
    if (!box) { box = h("div", { class: "toasts", role: "status", "aria-live": "polite" }); document.body.append(box); }
    const t = h("div", { class: "toast " + (kind || "") }, h("span", {}, msg), action ? h("button", { type: "button", onClick: () => { t.remove(); action.fn(); } }, action.label) : null);
    box.append(t);
    while (box.children.length > 3) box.firstChild.remove();
    setTimeout(() => t.remove(), kind === "err" ? 9000 : 3500);
  }
  function openDialog({ title, body, actions, wide, onClose }) {
    const prevFocus = document.activeElement;
    const close = () => { ov.remove(); document.removeEventListener("keydown", onKey); if (onClose) onClose(); if (prevFocus && prevFocus.focus) prevFocus.focus(); };
    const onKey = (e) => { if (e.key === "Escape") close(); };
    const footer = h("footer", {});
    const dlg = h("div", { class: "dialog" + (wide ? " wide" : ""), role: "dialog", "aria-modal": "true", "aria-label": title },
      h("header", {}, h("h2", {}, title), iconBtn("close", "Fermer", close)),
      h("div", { class: "body" }, typeof body === "function" ? body() : body),
      footer);
    const renderActions = () => {
      footer.replaceChildren(...(actions || []).map((a) => {
        const b = btn(a.label, async () => {
          if (a.onClick) { b.disabled = true; let res; try { res = await a.onClick(); } finally { b.disabled = false; } if (res === false) return; }
          close();
        }, a.primary ? "primary" : a.danger ? "danger" : "", { disabled: a.disabled });
        return b;
      }));
      footer.hidden = !(actions || []).length;
    };
    renderActions();
    const ov = h("div", { class: "overlay", onClick: (e) => { if (e.target === ov) close(); } }, dlg);
    document.body.append(ov);
    document.addEventListener("keydown", onKey);
    setTimeout(() => { const f = dlg.querySelector(".body input, .body select, .body textarea, footer .primary"); if (f) f.focus(); }, 30);
    return { close, el: dlg, body: dlg.querySelector(".body"), setActions: (a) => { actions = a; renderActions(); } };
  }
  function confirmDialog(title, message, okLabel, danger) {
    return new Promise((resolve) => {
      let done = false;
      openDialog({
        title, body: h("p", {}, message),
        actions: [{ label: "Annuler", onClick: () => { done = true; resolve(false); } }, { label: okLabel || "Confirmer", primary: !danger, danger, onClick: () => { done = true; resolve(true); } }],
        onClose: () => { if (!done) resolve(false); },
      });
    });
  }

  // ---------- Rendu des blocs ----------
  function zoneStyle(state, z) {
    const zone = C.zoneById(state, z);
    return { cls: zone && zone.pattern === "hachures" ? "hatch" : zone && zone.pattern === "points" ? "dots" : "", color: zone ? zone.color : "#8e8e93", short: zone ? zone.short : z || "?" };
  }
  function blk(state, g) {
    const zs = zoneStyle(state, g.z);
    return h("div", { class: `blk ${zs.cls}${g.doute ? " doubt" : ""}`, style: { "--z": zs.color }, title: g.doute || `${g.s}–${g.e} · ${(C.zoneById(state, g.z) || {}).name || g.z}` },
      h("span", {}, `${g.s}–${g.e}`), h("small", {}, zs.short));
  }
  function zoneTag(state, z) {
    const zs = zoneStyle(state, z);
    return h("span", { class: `zone-tag blk ${zs.cls}`, style: { "--z": zs.color } }, zs.short);
  }
  function legend(state) {
    return h("details", { class: "legend-fold" }, h("summary", {}, "Légende"), h("div", { class: "legend", "aria-label": "Légende" },
      state.zones.map((z) => h("span", {}, h("span", { class: `blk ${zoneStyle(state, z.id).cls}`, style: { "--z": z.color, width: "34px", "justify-content": "center" } }, h("small", {}, z.short)), z.name)),
      h("span", {}, h("span", { class: "tag-cours" }, "Cours"), "Formation CFA"),
      h("span", {}, h("span", { class: "tag-abs" }, "Absent"), "Congé / absence"),
      h("span", {}, h("span", { class: "tag-unk" }, "?"), "Statut inconnu")));
  }
  const monthName = (k) => `${C.MONTHS[Number(k.slice(5, 7)) - 1]} ${k.slice(0, 4)}`;
  // Le mois en cours puis les précédents (« 2026-10 », « 2026-09 », …)
  const lastMonths = (today, n) => Array.from({ length: n }, (_, i) => { const d = new Date(Date.UTC(+today.slice(0, 4), +today.slice(5, 7) - 1 - i, 1)); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`; });
  function rulesText(e) {
    const r = e.rules || {}, out = [];
    if (e.role === "alternant") out.push(e.calendarId ? "Suit le calendrier du BTS" : "Calendrier d'alternance non défini");
    if (e.onLeave) out.push(`En ${C.ABSENCE_TYPES[e.onLeave.type] ? C.ABSENCE_TYPES[e.onLeave.type].toLowerCase() : "congé"} depuis le ${C.fmtDate(e.onLeave.since, "short")}`);
    if (r.fixedHours) out.push(`Toujours ${r.fixedHours.s}–${r.fixedHours.e}`);
    if (r.maxEnd) out.push(`Jamais après ${r.maxEnd}`);
    if ((r.incompatible || []).length) out.push(`Incompatible avec ${r.incompatible.map((id) => (C.empById(App.state, id) || { name: id }).name).join(", ")}`);
    if (r.weekZone) out.push(r.zoneFlex ? `Préférence ${r.weekZone} (peut changer si besoin)` : `Toujours en ${r.weekZone}`);
    if (r.prefers) out.push(`${r.shiftFlex ? "Préférence" : "Toujours"} ${r.prefers === "matin" ? "le matin" : "le soir"}${r.shiftFlex ? " (peut changer si besoin)" : ""}`);
    if (Array.isArray(r.daysOff) && r.daysOff.length) out.push(`Repos fixe : ${r.daysOff.map((d) => C.DAYS[d].toLowerCase()).join(", ")}`);
    else if (r.sameWeekends) out.push("Mêmes week-ends (jours à préciser)");
    if (r.sameWeekends === false) out.push("Week-ends variables");
    return out.join(" · ");
  }
  const empName = (state, id) => (id === "*" ? "Toute l'équipe" : (C.empById(state, id) || { name: id }).name);

  // ---------- Résumés des opérations (historique) ----------
  function summarize(state, ops) {
    const d = (x) => (x ? `${C.DAYS_SHORT[C.dow(x)].toLowerCase()}. ${C.fmtDate(x, "short")}` : "");
    const n = (x) => { const e = C.empById(state, x) || C.findEmployee(state, x).emp; return e ? e.name : x; };
    return ops.map((o) => {
      switch (o.type) {
        case "setShift": return `${n(o.emp)} · ${d(o.date)} : ${o.segs.map((g) => `${C.normTime(g.s) || g.s}–${C.normTime(g.e) || g.e} ${g.z || ""}`).join(", ")}`;
        case "removeShift": return `${n(o.emp)} · ${d(o.date)} : créneau supprimé`;
        case "moveShift": return `${n(o.emp)} · ${d(o.date)} → ${n(o.toEmp || o.emp)}${o.toDate && o.toDate !== o.date ? " · " + d(o.toDate) : ""}${o.swap ? " (échange)" : ""}`;
        case "copyDay": return `Copie du ${d(o.from)} vers le ${d(o.to)}`;
        case "duplicateWeek": return `Semaine du ${C.fmtDate(o.from, "short")} dupliquée vers le ${C.fmtDate(o.to, "short")}`;
        case "putWeek": return `Semaine du ${C.fmtWeek(o.monday)} remplacée`;
        case "importShifts": return `Import de ${o.shifts.length} créneaux`;
        case "setWeekStatus": return `Semaine du ${C.fmtWeek(o.monday)} ${o.status === "validé" ? "validée" : "repassée en brouillon"}`;
        case "addAbsence": return `${C.ABSENCE_TYPES[o.absence.type]} : ${n(o.absence.emp)} du ${C.fmtDate(o.absence.from, "short")} au ${C.fmtDate(o.absence.to || o.absence.from, "short")}`;
        case "updateAbsence": return `Absence modifiée : ${n(o.absence.emp)}`;
        case "removeAbsence": return "Absence supprimée";
        case "addAdjustment": return `${C.ADJUST_TYPES[o.adjustment.type].label} : ${n(o.adjustment.emp)} ${d(o.adjustment.date)} (${C.ADJUST_TYPES[o.adjustment.type].sign > 0 ? "+" : "−"}${C.fmtHours(Math.round(Number(o.adjustment.minutes)))})`;
        case "removeAdjustment": return "Heures sup / retard supprimé";
        case "addEmployee": return `Ajout de ${o.employee.name}`;
        case "updateEmployee": return `Fiche de ${n(o.id)} modifiée`;
        case "removeEmployee": return `Suppression de ${n(o.id)}`;
        case "setZones": return `Zones de ${n(o.emp)} : ${Object.keys(o.zones).join(", ") || "aucune"}`;
        case "updateZone": return "Zone modifiée";
        case "addZone": return `Zone ${o.zone.id || o.zone.short} ajoutée`;
        case "setSettings": return "Règles modifiées";
        case "setTemplate": return "Planning modèle remplacé";
        case "setCalendarDay": return `Calendrier d'alternance : ${C.fmtDate(o.date, "num")} → ${C.CAL_LABELS[C.CAL_CODES[o.code]]}`;
        case "putCalendar": return `Calendrier « ${o.calendar.name} » enregistré`;
        default: return o.type;
      }
    }).join(" ; ").slice(0, 400);
  }

  // =====================================================================
  const App = {
    state: null, history: [], chat: [], names: {}, ready: false,
    ui: { hoursMode: "week", hoursMonday: null, hoursMonth: null, screen: "dashboard", monday: null, day: null, view: null, aiOpen: false, month: null, calEdit: false, calId: null, absMonth: null },

    today() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; },
    userId() { return Store.userId || (Store.mode === "db" ? "inconnu" : "cet appareil"); },
    narrow() { return root.matchMedia && root.matchMedia("(max-width: 860px)").matches; },

    async boot() {
      const today = this.today();
      this.ui.monday = C.mondayOf(today); this.ui.day = today; this.ui.month = today.slice(0, 7); this.ui.absMonth = today.slice(0, 7);
      this.ui.view = this.narrow() ? "day" : "grid";
      try { const v = localStorage.getItem("planning-equipe:ui"); if (v) { const u = JSON.parse(v); if (u.view) this.ui.view = u.view; if (u.aiOpen && !this.narrow()) this.ui.aiOpen = true; } } catch (e) { /* préférences indisponibles */ }
      const hash = (location.hash || "").slice(1);
      if (SCREENS[hash]) this.ui.screen = hash;
      this.renderShell();
      this.setSync("busy", "Chargement…");
      await Store.init();
      AI.init().then(() => this.renderAI()).catch(() => { AI.status = "absent"; this.renderAI(); });
      try {
        await this.load();
        this.setSync("ok");
      } catch (e) {
        this.setSync("fail", "Chargement impossible");
        this.state = null;
        this.loadError = (e && e.message) || "erreur inconnue";
      }
      this.ready = true;
      // Premier lancement : les calendriers analysés (déjà confirmés) sont importés automatiquement.
      if (!this.state && !this.loadError && root.PlanningReference && Store.canWrite) { await this.importReference(true); return; }
      if (!this.state) this.ui.screen = "import";
      this.render();
      await this.syncReference();
      Store.watch((changes) => this.onRemote(changes));
      this.chat = await Store.loadChat();
      this.renderAI();
      this.installPullToRefresh();
    },
    async load() {
      const data = await Store.loadAll();
      const cfg = data.config;
      if (!cfg.employees) { this.state = null; this.history = []; return; }
      this.state = {
        employees: cfg.employees || [], zones: cfg.zones || [], settings: { ...C.DEFAULT_SETTINGS, ...(cfg.settings || {}) },
        template: cfg.template || { shifts: [] }, calendars: cfg.calendars || [], weeks: data.weeks || {}, absences: data.absences || {}, adjustments: data.adjustments || {},
      };
      this.history = await Store.listLog("history", 150).catch(() => []);
      const ids = [...new Set(this.history.map((x) => x.by).filter((x) => x && x !== "cet appareil" && x !== "inconnu"))];
      Object.assign(this.names, await Store.names(ids));
    },
    async refresh() {
      if (!inClaude() && Store.mode === "local" && location.protocol.startsWith("http")) { location.reload(); return; }
      const b = document.querySelector("#refresh-btn");
      if (b) b.classList.add("spin");
      this.setSync("busy", "Actualisation…");
      try {
        await this.load();
        this.setSync("ok");
        this.render();
        toast(`Planning actualisé à ${fmtTime(new Date())}`);
      } catch (e) {
        this.setSync("fail", "Actualisation impossible");
        toast("Impossible d'actualiser : vérifiez la connexion puis réessayez.", "err", { label: "Réessayer", fn: () => this.refresh() });
      } finally { if (b) b.classList.remove("spin"); }
    },
    onRemote(changes) {
      if (!this.state) { this.refresh(); return; }
      let n = 0;
      for (const c of changes) {
        if (c.col === "weeks") { if (c.removed) delete this.state.weeks[c.id]; else this.state.weeks[c.id] = c.data; n++; }
        else if (c.col === "absences") { if (c.removed) delete this.state.absences[c.id]; else this.state.absences[c.id] = c.data; n++; }
        else if (c.col === "adjustments") { this.state.adjustments = this.state.adjustments || {}; if (c.removed) delete this.state.adjustments[c.id]; else this.state.adjustments[c.id] = c.data; n++; }
        else if (c.col === "config" && C.CONFIG_KEYS.includes(c.id) && !c.removed) { this.state[c.id] = c.id === "settings" ? { ...C.DEFAULT_SETTINGS, ...c.data.value } : c.data.value; n++; }
      }
      if (!n) return;
      this._vwState = null; // données modifiées sur place : vérifications à refaire
      // Plusieurs changements arrivent souvent d'un coup : un seul affichage et un seul message.
      clearTimeout(this._remoteT);
      this._remoteT = setTimeout(() => { this.render(); toast("Le planning vient d'être modifié par une autre personne."); }, 120);
    },
    savePrefs() { try { localStorage.setItem("planning-equipe:ui", JSON.stringify({ view: this.ui.view, aiOpen: this.ui.aiOpen })); } catch (e) { /* ignoré */ } },

    setSync(kind, label) {
      const el = document.querySelector("#sync");
      if (!el) return;
      const where = Store.mode === "db" ? "Enregistré" : Store.mode === "local" ? "Enregistré sur cet appareil" : Store.mode === "memoire" ? "Non enregistré (stockage bloqué)" : "";
      el.className = "sync " + (kind === "busy" ? "busy" : kind === "fail" ? "fail" : "");
      el.replaceChildren(h("span", { class: "dot" }), h("span", { class: "lbl" }, label || (kind === "ok" ? where : kind === "fail" ? "Échec de l'enregistrement" : "Enregistrement…")));
    },

    // ---------- Modifications : vérifiées, enregistrées, historisées ----------
    async commit(ops, o) {
      o = o || {};
      if (!Store.canWrite) { toast(Store.readOnlyReason || "Lecture seule.", "err"); return { ok: false }; }
      const prev = this.state;
      const r = C.applyOps(prev, ops, { now: new Date().toISOString(), by: this.userId(), allowErrors: o.allowErrors });
      if (!r.ok) { if (!o.silent) this.showErrors(r.errors, o.errorTitle); return r; }
      if (!r.changes.length) return r;
      this.state = r.state;
      this.render();
      const ok = await this.persist(r.changes, o.source || "manuel", o.summary || summarize(prev, ops), () => this.commit(ops, o));
      if (!ok) { this.state = C.applyChanges(this.state, r.changes, "before"); this.render(); return { ok: false, errors: ["Échec de l'enregistrement."] }; }
      if (!o.quiet) for (const m of r.messages) toast(m);
      if (r.impacts && r.impacts.length && !o.noImpacts) this.showImpacts(r.impacts, o.impactTitle);
      return r;
    },
    async persist(changes, source, summary, retry) {
      this.setSync("busy");
      const written = [];
      try {
        // Écritures en parallèle (l'ordre est garanti document par document).
        const res = await Promise.allSettled(changes.map((c) => Store.put(c.col, c.id, c.after)));
        res.forEach((x, i) => { if (x.status === "fulfilled") written.push(changes[i]); });
        const bad = res.find((x) => x.status === "rejected");
        if (bad) throw bad.reason;
      } catch (e) {
        for (const c of written.reverse()) { try { await Store.put(c.col, c.id, c.before); } catch (e2) { /* au mieux */ } }
        this.setSync("fail");
        const why = e && e.code === "quota_exceeded" ? "la base de données est pleine (supprimez d'anciennes versions dans l'historique)" : e && e.code === "invalid_argument" ? "vous n'avez pas le droit de modifier ce planning" : "connexion ou service indisponible";
        toast(`Rien n'a été enregistré : ${why}.`, "err", retry ? { label: "Réessayer", fn: retry } : null);
        return false;
      }
      const entry = { id: C.uid("h"), at: new Date().toISOString(), by: this.userId(), source, summary, changes };
      if (JSON.stringify(entry).length > 230000) { entry.changes = changes.map((c) => ({ col: c.col, id: c.id })); entry.tooBig = true; }
      this.history.unshift(entry);
      try { await Store.addLog("history", entry); this.setSync("ok"); }
      catch (e) { this.setSync("ok", "Enregistré (historique incomplet)"); }
      return true;
    },
    showErrors(errors, title) {
      openDialog({
        title: title || "Modification refusée",
        body: h("div", { class: "stack" }, h("p", { class: "muted" }, "Rien n'a été modifié, car cela enfreindrait une règle :"),
          h("div", {}, errors.map((m) => h("div", { class: "issue erreur" }, h("span", { class: "ico" }, "!"), h("span", {}, m))))),
        actions: [{ label: "Compris", primary: true }],
      });
    },
    showImpacts(impacts, title) {
      const list = impacts.filter((x, i, a) => a.findIndex((y) => y.emp === x.emp && y.date === x.date) === i);
      const body = h("div", { class: "stack" },
        h("p", {}, `${list.length} créneau(x) déjà planifié(s) sont concernés. Ils n'ont pas été modifiés : choisissez quoi faire pour chacun.`),
        h("div", { class: "list" }, list.map((x) => {
          const row = h("div", { class: "item" },
            h("div", { class: "grow" }, h("b", {}, empName(this.state, x.emp)), " · ", C.fmtDate(x.date, "day"), h("div", { class: "row", style: { "margin-top": "4px" } }, x.segs.map((g) => blk(this.state, g)))),
            btn("Libérer le créneau", async (e) => {
              const r = await this.commit([{ type: "removeShift", emp: x.emp, date: x.date }], { summary: `${empName(this.state, x.emp)} · ${C.fmtDate(x.date, "short")} : créneau libéré (absence)`, noImpacts: true });
              if (r.ok) { e.target.closest(".item").replaceWith(h("div", { class: "item muted" }, `${empName(this.state, x.emp)} · ${C.fmtDate(x.date, "day")} : libéré. Le poste apparaît dans « Postes à pourvoir ».`)); }
            }, "sm"));
          return row;
        })));
      openDialog({ title: title || "Créneaux concernés", body, wide: true, actions: [{ label: "Voir le planning", onClick: () => { this.ui.monday = C.mondayOf(list[0].date); this.ui.day = list[0].date; this.go("week"); } }, { label: "Plus tard", primary: true }] });
    },

    // ---------- Annulation ----------
    // Vérifications d'une semaine, gardées tant que les données ne changent pas (chaque modification crée un nouvel état).
    vw(st, monday) {
      if (st !== this.state) return C.validateWeek(st, monday);
      if (this._vwState !== st) { this._vwState = st; this._vw = {}; }
      return this._vw[monday] || (this._vw[monday] = C.validateWeek(st, monday));
    },
    describeUndo() { return this.history.find((e) => !e.undone && !e.tooBig && e.source !== "annulation" && e.changes && e.changes.length && "after" in e.changes[0]) || null; },
    async undo(entry) {
      entry = entry || this.describeUndo();
      if (!entry) { toast("Rien à annuler."); return; }
      if (!Store.canWrite) { toast(Store.readOnlyReason, "err"); return; }
      const current = (c) => (c.col === "weeks" ? this.state.weeks[c.id] : c.col === "absences" ? this.state.absences[c.id] : c.col === "adjustments" ? (this.state.adjustments || {})[c.id] : this.state[c.id]) || null;
      const drift = entry.changes.some((c) => JSON.stringify(current(c)) !== JSON.stringify(c.after));
      if (drift && !(await confirmDialog("Modifié depuis", "Ces éléments ont été modifiés après cette action. Revenir à l'état d'avant effacera aussi ces modifications plus récentes (elles restent dans l'historique). Continuer ?", "Revenir quand même", true))) return;
      const changes = entry.changes.map((c) => ({ col: c.col, id: c.id, before: current(c), after: c.before }));
      const prev = this.state;
      this.state = C.applyChanges(this.state, changes, "after");
      this.render();
      const ok = await this.persist(changes, "annulation", `Annulation : ${entry.summary}`);
      if (!ok) { this.state = prev; this.render(); return; }
      entry.undone = true;
      Store.updateLog("history", entry.id, { undone: true }).catch(() => {});
      toast(`Annulé : ${entry.summary.slice(0, 80)}`, "", { label: "Rétablir", fn: () => this.undo(this.history[0]) });
      this.render();
    },
    async saveVersion(monday, label) {
      const w = C.getWeek(this.state, monday);
      if (!w) return;
      const v = { id: C.uid("v"), at: new Date().toISOString(), by: this.userId(), week: monday, label: label || "Version enregistrée", data: C.clone(w) };
      try { await Store.addLog("versions", v); return true; } catch (e) { toast("La version n'a pas pu être enregistrée.", "err"); return false; }
    },

    // ---------- Navigation ----------
    go(screen) {
      this.ui.screen = screen;
      try { history.replaceState(null, "", "#" + screen); } catch (e) { /* ignoré */ }
      this.render();
      // Changement d'écran : apparition en fondu (animation légère, faite par la carte graphique).
      const ct = document.querySelector("#content");
      // Animation par la carte graphique, sans forcer un calcul de mise en page.
      if (ct && ct.animate && !(root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches)) ct.animate([{ opacity: 0.4, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { duration: 160, easing: "ease-out" });
      // Retour en haut au prochain affichage (évite un calcul de mise en page forcé).
      requestAnimationFrame(() => { const c = document.querySelector(".content"); if (c && c.scrollTop) c.scrollTop = 0; if (root.scrollY) root.scrollTo({ top: 0, behavior: "instant" }); });
    },
    toggleAI(open) {
      this.ui.aiOpen = open == null ? !this.ui.aiOpen : open;
      this.savePrefs();
      document.querySelector(".app").classList.toggle("with-ai", this.ui.aiOpen);
      this.renderAI();
      if (this.ui.aiOpen) setTimeout(() => { const t = document.querySelector("#ai-input"); if (t) t.focus(); }, 50);
    },

    renderShell() {
      const nav = (id, label, ic) => h("button", { type: "button", class: "nav", "data-screen": id, onClick: () => this.go(id) }, icon(ic), h("span", {}, label));
      const side = h("nav", { class: "side", "aria-label": "Navigation" },
        h("div", { class: "brand" }, root.RELAYTIME_LOGO ? h("img", { class: "brand-logo", src: root.RELAYTIME_LOGO, alt: "", width: "40", height: "40" }) : null, h("div", { class: "brand-txt" }, h("b", { class: "wordmark" }, h("span", { class: "wm-relay" }, "RELAY"), h("span", { class: "wm-time" }, "TIME")), h("span", { class: "tiny muted" }, "Plannings de l'équipe"))),
        nav("dashboard", "Tableau de bord", "home"), nav("week", "Planning semaine", "week"), nav("month", "Planning du mois", "month"), nav("hours", "Heures par personne", "clock"),
        h("div", { class: "nav-group" }, "Organisation"),
        nav("absences", "Congés et absences", "leave"), nav("alternants", "Calendrier alternants", "school"), nav("team", "Équipe", "team"), nav("zones", "Zones et règles", "zones"),
        h("div", { class: "nav-group" }, "Données"),
        nav("history", "Historique", "history"), nav("import", "Importation", "import"), nav("export", "Exportation", "export"),
        h("p", { class: "tiny muted copyright" }, "© 2026 RelayTime · Tous droits réservés"));
      const tab = (id, label, ic, fn) => h("button", { type: "button", "data-screen": id, onClick: fn || (() => this.go(id)) }, icon(ic), label);
      const tabbar = h("nav", { class: "tabbar", "aria-label": "Navigation" },
        tab("dashboard", "Accueil", "home"), tab("week", "Planning", "week"), tab("absences", "Absences", "leave"),
        tab("ai", "Assistant", "spark", () => this.toggleAI(true)), tab("more", "Plus", "menu", () => this.openMore()));
      const top = h("header", { class: "topbar" },
        root.RELAYTIME_LOGO ? h("img", { class: "top-logo hide-lg", src: root.RELAYTIME_LOGO, alt: "RelayTime", width: "30", height: "30" }) : null,
        h("div", { class: "title", id: "screen-title" }, ""),
        h("div", { class: "spacer" }),
        h("span", { id: "sync", class: "sync" }),
        iconBtn("undo", "Annuler la dernière modification", () => this.undo(), { id: "undo-btn" }),
        iconBtn("refresh", "Actualiser", () => this.refresh(), { id: "refresh-btn" }),
        h("button", { type: "button", class: "btn sm hide-sm", onClick: () => this.toggleAI() }, icon("spark"), "Assistant"));
      const shell = h("div", { class: "app" + (this.ui.aiOpen ? " with-ai" : "") },
        side,
        h("main", { class: "main" }, top, h("div", { class: "ptr", id: "ptr" }, "Relâchez pour actualiser"), h("div", { class: "content", id: "content" })),
        h("aside", { class: "ai", id: "ai", "aria-label": "Assistant IA", hidden: !this.ui.aiOpen }),
        tabbar);
      let mount = document.getElementById("app-root");
      if (!mount) { mount = h("div", { id: "app-root" }); document.body.append(mount); }
      mount.replaceChildren(shell);
    },
    openMore() {
      const items = [["hours", "Heures par personne", "clock"], ["month", "Planning du mois", "month"], ["alternants", "Calendrier alternants", "school"], ["team", "Équipe", "team"], ["zones", "Zones et règles", "zones"], ["history", "Historique", "history"], ["import", "Importation", "import"], ["export", "Exportation", "export"]];
      const d = openDialog({ title: "Plus", body: h("div", { class: "list" }, items.map(([id, label, ic]) => h("button", { type: "button", class: "nav", onClick: () => { d.close(); this.go(id); } }, icon(ic), label)), h("p", { class: "tiny muted copyright" }, "© 2026 RelayTime · Tous droits réservés")), actions: [] });
    },

    render() {
      if (!document.querySelector("#content")) this.renderShell();
      const screen = SCREENS[this.ui.screen] ? this.ui.screen : "dashboard";
      document.querySelectorAll("[data-screen]").forEach((b) => b.setAttribute("aria-current", b.dataset.screen === screen ? "page" : "false"));
      const def = SCREENS[screen];
      document.querySelector("#screen-title").textContent = def.title;
      document.title = "RelayTime";
      const undo = document.querySelector("#undo-btn"); if (undo) undo.disabled = !this.describeUndo() || !Store.canWrite;
      const content = document.querySelector("#content");
      const nodes = [];
      if (this.loadError) nodes.push(h("div", { class: "banner" }, `Les données n'ont pas pu être chargées (${this.loadError}). Vérifiez la connexion puis touchez Actualiser.`));
      if (!Store.canWrite) nodes.push(h("div", { class: "banner info" }, Store.readOnlyReason || "Lecture seule."));
      if (Store.mode === "local" && this.state) nodes.push(h("div", { class: "banner info small" }, "Données enregistrées sur ce téléphone. L'assistant IA et le partage avec l'équipe sont dans la ", h("a", { href: CLAUDE_URL, target: "_blank", rel: "noopener" }, "version Claude"), "."));
      if (Store.mode === "memoire") nodes.push(h("div", { class: "banner" }, "Le navigateur bloque l'enregistrement : vos modifications seront perdues en fermant la page."));
      for (const p of this.pendingRef || []) nodes.push(h("div", { class: "banner info row between" },
        h("span", {}, `Le planning papier de la semaine du ${C.fmtWeek(p.x.monday)} est disponible, mais cette semaine contient déjà des horaires.`),
        h("span", { class: "row" }, btn("Voir", () => { this.ui.monday = p.x.monday; this.go("week"); }, "sm ghost"), btn("Remplacer par le planning papier", () => this.applyRefWeek(p, true), "sm primary"), btn("Ignorer", () => { this.pendingRef = this.pendingRef.filter((y) => y !== p); this.render(); }, "sm"))));
      if (!this.ready) nodes.push(h("div", { class: "empty" }, "Chargement du planning…"));
      else if (!this.state && screen !== "import") nodes.push(h("div", { class: "empty" }, "Aucune donnée. ", btn("Importer les calendriers", () => this.go("import"), "primary")));
      else nodes.push(def.render.call(this));
      content.replaceChildren(...nodes);
      // Grandes cartes (tableau, mois, formulaire) : marquées une fois ici plutôt qu'avec un sélecteur CSS coûteux au survol.
      for (const c of content.querySelectorAll(".card")) if (c.querySelector("table, .month, form, textarea")) c.classList.add("big");
      if (this.ready) hideSplash();
      // Compteur d'erreurs sur la semaine en cours
      const wb = document.querySelector('.side [data-screen="week"]');
      if (wb && this.state) {
        const n = this.vw(this.state, C.mondayOf(this.today())).filter((i) => i.level === "erreur").length;
        wb.querySelector(".count") && wb.querySelector(".count").remove();
        if (n) wb.append(h("span", { class: "count", title: `${n} erreur(s) cette semaine` }, n));
      }
    },

    installPullToRefresh() {
      let y0 = null, dy = 0;
      const ptr = document.querySelector("#ptr");
      root.addEventListener("touchstart", (e) => { y0 = (root.scrollY || document.documentElement.scrollTop) <= 0 && !document.querySelector(".overlay") ? e.touches[0].clientY : null; dy = 0; }, { passive: true });
      root.addEventListener("touchmove", (e) => { if (y0 == null) return; dy = e.touches[0].clientY - y0; if (ptr) { ptr.style.height = Math.max(0, Math.min(56, dy / 2)) + "px"; ptr.textContent = dy > 110 ? "Relâchez pour actualiser" : "Tirez pour actualiser"; } }, { passive: true });
      root.addEventListener("touchend", () => { if (ptr) ptr.style.height = "0px"; if (y0 != null && dy > 110) this.refresh(); y0 = null; });
    },
  };

  // =====================================================================
  // Écrans
  // =====================================================================
  const SCREENS = {};

  // ---------- Tableau de bord ----------
  SCREENS.dashboard = { title: "Tableau de bord", render() {
    const s = this.state, today = this.today(), monday = C.mondayOf(today), next = C.addDays(monday, 7);
    const w = C.getWeek(s, monday), wn = C.getWeek(s, next);
    const dismissedSet = new Set((w && w.dismissed) || []);
    const iss = this.vw(s, monday).filter((i) => !dismissedSet.has(C.dismissKey(i))); // points pris en compte masqués
    const errs = iss.filter((i) => i.level === "erreur"), alerts = iss.filter((i) => i.level === "alerte");
    const open = C.uncoveredPosts(s, monday);
    const totalMin = w ? w.shifts.reduce((a, x) => a + C.shiftMinutes(x.segs), 0) : 0;
    const todayShifts = w ? w.shifts.filter((x) => x.date === today).sort((a, b) => a.segs[0].s.localeCompare(b.segs[0].s)) : [];
    const nowMin = new Date().getHours() * 60 + new Date().getMinutes();
    const isNow = (x) => C.shiftRanges(x.segs).some(([a, b]) => a <= nowMin && nowMin < b);
    const statusChip = (wk) => !wk || !wk.shifts.length ? h("span", { class: "chip" }, "Pas encore créée") : wk.status === "validé" ? h("span", { class: "chip ok" }, "Validée") : h("span", { class: "chip warn" }, "Brouillon");
    const absUp = Object.values(s.absences).filter((a) => a.to >= today && a.from <= C.addDays(today, 30)).sort((a, b) => a.from.localeCompare(b.from));
    const altern = s.employees.filter((e) => e.role === "alternant" && e.active !== false);
    const pending = s.employees.filter((e) => e.active !== false && !e.onLeave && (Object.values(e.zones || {}).includes("incertain") || !Object.keys(e.zones || {}).length)).length;

    return h("div", { class: "stack", style: { gap: "20px" } },
      h("div", { class: "stack", style: { gap: "4px" } }, h("h1", {}, C.fmtDate(today, "day").replace(/^./, (c) => c.toUpperCase())), h("p", { class: "muted" }, `Semaine ${C.isoWeekNumber(today)} · ${C.fmtWeek(monday)}`)),
      (pending || !s.settings.rulesConfirmed) ? h("div", { class: "card", style: { "border-color": "var(--warn)" } }, h("div", { class: "row between" },
        h("div", { class: "stack", style: { gap: "4px" } }, h("h3", {}, "Informations à confirmer"),
          h("p", { class: "small muted" }, `${pending ? `Zones à confirmer ou inconnues : ${s.employees.filter((e) => e.active !== false && !e.onLeave && (Object.values(e.zones || {}).includes("incertain") || !Object.keys(e.zones || {}).length)).map((e) => e.name).join(", ")}. ` : ""}${!s.settings.rulesConfirmed ? "Les règles de repos et de durée sont des valeurs par défaut." : ""}`)),
        h("div", { class: "row" }, btn("Voir les questions", () => this.go("import"), "sm"), btn("Zones et règles", () => this.go("zones"), "sm")))) : null,
      this.paxCard(today),
      h("div", { class: "cards" },
        h("section", { class: "card" }, h("div", { class: "row between" }, h("h2", {}, "Aujourd'hui"), h("span", { class: "chip" }, `${todayShifts.length} personne(s)`)),
          !w ? h("div", { class: "stack" }, h("p", { class: "muted" }, "Aucun planning cette semaine."), btn("Générer la semaine", () => this.openGenerate(), "primary")) :
            todayShifts.length ? h("div", { class: "list" }, todayShifts.map((x) => h("div", { class: "item", style: { cursor: "pointer" }, onClick: () => this.openEditor(x.emp, x.date) },
              h("div", { class: "grow today-who" }, h("b", {}, empName(s, x.emp)), isNow(x) ? h("span", { class: "chip ok" }, "en poste") : null),
              h("div", { class: "stack", style: { gap: "3px" } }, x.segs.map((g) => blk(s, g)))))) : h("p", { class: "muted" }, "Personne n'est planifié aujourd'hui.")),
        h("section", { class: "card" }, h("div", { class: "row between" }, h("h2", {}, "Cette semaine"), statusChip(w)),
          h("div", { class: "kpis" },
            h("div", { class: "kpi" }, h("b", {}, C.fmtHours(totalMin)), h("span", {}, "heures planifiées")),
            h("div", { class: "kpi" }, h("b", { style: { color: errs.length ? "var(--danger)" : "inherit" } }, errs.length), h("span", {}, "erreurs")),
            h("div", { class: "kpi" }, h("b", {}, alerts.length), h("span", {}, "alertes")),
            h("div", { class: "kpi" }, h("b", {}, open.length), h("span", {}, "postes à pourvoir"))),
          errs.slice(0, 3).map((i) => h("div", { class: "issue erreur" }, h("span", { class: "ico" }, "!"), h("span", { class: "small" }, i.msg))),
          h("div", { class: "row", style: { "margin-top": "12px" } }, btn("Ouvrir le planning", () => { this.ui.monday = monday; this.go("week"); }, "primary"))),
        (() => {
          const months = lastMonths(today, 3).slice(1);
          return h("section", { class: "card" }, h("h2", {}, "Les 2 derniers mois"),
            h("div", { class: "list" }, months.map((k) => {
              const [yy, mm] = k.split("-").map(Number);
              const to = `${k}-${String(new Date(Date.UTC(yy, mm, 0)).getUTCDate()).padStart(2, "0")}`;
              const tot = s.employees.reduce((a, e) => a + C.hoursSummary(s, e.id, `${k}-01`, to).total, 0);
              return h("button", { type: "button", class: "item name-btn", style: { display: "flex" }, onClick: () => { this.ui.month = k; this.go("month"); } },
                h("b", { class: "grow", style: { "text-transform": "capitalize" } }, monthName(k)),
                h("span", { class: "small muted num" }, tot ? `${C.fmtHours(tot)} au total` : "aucun planning enregistré"), icon("right"));
            })),
            h("p", { class: "small muted", style: { "margin-top": "8px" } }, "Plannings, horaires, heures sup et retards restent consultables sans limite de durée."));
        })(),
        h("section", { class: "card" }, h("div", { class: "row between" }, h("h2", {}, "Semaine prochaine"), statusChip(wn)),
          h("p", { class: "muted small" }, C.fmtWeek(next)),
          h("div", { class: "row", style: { "margin-top": "12px" } },
            wn && wn.shifts.length ? btn("Ouvrir", () => { this.ui.monday = next; this.go("week"); }, "primary") : btn("Générer à partir du modèle", () => { this.ui.monday = next; this.openGenerate(); }, "primary"))),
        h("section", { class: "card" }, h("div", { class: "row between" }, h("h2", {}, "Absences à venir"), btn("Gérer", () => this.go("absences"), "sm ghost")),
          absUp.length ? h("div", { class: "list" }, absUp.slice(0, 6).map((a) => h("div", { class: "item" }, h("div", { class: "grow" }, h("b", {}, empName(s, a.emp)), h("div", { class: "small muted" }, C.ABSENCE_TYPES[a.type])), h("span", { class: "small num" }, a.from === a.to ? C.fmtDate(a.from, "short") : `${C.fmtDate(a.from, "short")} → ${C.fmtDate(a.to, "short")}`)))) : h("p", { class: "muted" }, "Aucune absence enregistrée dans les 30 prochains jours.")),
        h("section", { class: "card" }, h("div", { class: "row between" }, h("h2", {}, "Alternants"), btn("Calendrier", () => this.go("alternants"), "sm ghost")),
          h("div", { class: "list" }, altern.map((e) => {
            const days = Array.from({ length: 14 }, (_, i) => C.addDays(today, i)).filter((d) => C.calStatus(s, e, d) === "formation");
            const unk = Array.from({ length: 14 }, (_, i) => C.addDays(today, i)).some((d) => C.calStatus(s, e, d) === "inconnu");
            // Prénom sur sa propre ligne, jours de CFA en dessous : le prénom n'est jamais coupé.
            return h("div", { class: "item alt-item" }, h("b", {}, e.name),
              h("span", { class: "small" }, days.length ? h("span", { class: "chip cours" }, `CFA : ${days.map((d) => C.DAYS_SHORT[C.dow(d)].toLowerCase() + " " + C.fmtDate(d, "short")).join(", ")}`) : unk ? h("span", { class: "chip warn" }, "Calendrier incomplet") : h("span", { class: "muted" }, "Pas de cours sous 14 jours")));
          })))));
  } };

  // ---------- Planning de la semaine (et édition) ----------
  SCREENS.week = { title: "Planning semaine", render() {
    const s = this.state, monday = this.ui.monday, today = this.today();
    const w = C.getWeek(s, monday);
    const grid = C.weekGrid(s, monday);
    const issues = this.vw(s, monday);
    const open = C.uncoveredPosts(s, monday);
    const errs = issues.filter((i) => i.level === "erreur"), alerts = issues.filter((i) => i.level === "alerte");
    const cellIssue = {}; for (const i of issues) if (i.emp && i.date && i.level !== "info") { const k = i.emp + "|" + i.date; cellIssue[k] = cellIssue[k] === "erreur" ? "erreur" : i.level; }
    const canEdit = Store.canWrite;
    if (!grid.days.includes(this.ui.day)) this.ui.day = grid.days.includes(today) ? today : monday;

    const status = !w || !w.shifts.length ? h("span", { class: "chip" }, "Vide") : w.status === "validé" ? h("span", { class: "chip ok" }, "Validée") : h("span", { class: "chip warn" }, "Brouillon");
    // Saison de la semaine (horaires d'ouverture) : été / hiver, modifiable d'un clic.
    const wSeason = w && (w.season === "ete" || w.season === "hiver") ? w.season : C.seasonOf(monday, s);
    const seasonToggle = w && w.shifts.length ? h("div", { class: "seg-ctl", role: "group", "aria-label": "Saison de la semaine", title: "Horaires des points de vente utilisés pour cette semaine" },
      [["ete", "☀︎ Été"], ["hiver", "❄︎ Hiver"]].map(([v, l]) => h("button", { type: "button", "aria-pressed": String(wSeason === v), disabled: !canEdit, onClick: () => { if (wSeason !== v) this.commit([{ type: "setWeekSeason", monday, season: v }], { summary: `Semaine du ${C.fmtWeek(monday)} : horaires ${v === "ete" ? "d'été" : "d'hiver"}` }); } }, l))) : null;
    const head = h("div", { class: "week-head" },
      h("div", { class: "when" }, iconBtn("left", "Semaine précédente", () => { this.ui.monday = C.addDays(monday, -7); this.render(); }), iconBtn("right", "Semaine suivante", () => { this.ui.monday = C.addDays(monday, 7); this.render(); })),
      h("div", { class: "stack", style: { gap: "0" } }, h("h1", {}, C.fmtWeek(monday)), h("span", { class: "small muted" }, `Semaine ${C.isoWeekNumber(monday)}${w && w.source ? " · " + w.source : ""}`)),
      iconBtn("download", "Télécharger le planning de la semaine en PDF", () => this.downloadPDF([monday], `planning-semaine-${monday}.pdf`), { class: "icon-btn dl-btn", id: "dl-week" }),
      status, seasonToggle,
      monday !== C.mondayOf(today) ? btn("Aujourd'hui", () => { this.ui.monday = C.mondayOf(today); this.ui.day = today; this.render(); }, "sm ghost") : null,
      h("div", { style: { flex: "1" } }),
      h("div", { class: "seg-ctl", role: "group", "aria-label": "Affichage" },
        h("button", { type: "button", "aria-pressed": String(this.ui.view === "grid"), onClick: () => { this.ui.view = "grid"; this.savePrefs(); this.render(); } }, "Semaine"),
        h("button", { type: "button", "aria-pressed": String(this.ui.view === "day"), onClick: () => { this.ui.view = "day"; this.savePrefs(); this.render(); } }, "Jour")));
    const actions = h("div", { class: "row" },
      canEdit ? btn([icon("wand"), "Générer"], () => this.openGenerate(), "primary sm") : null,
      canEdit ? btn([icon("plus"), "Créneau"], () => this.openEditor(null, this.ui.day), "sm") : null,
      canEdit && w && w.shifts.length ? btn([icon("check"), w.status === "validé" ? "Repasser en brouillon" : "Valider"], () => this.openValidate(), "sm") : null,
      canEdit ? null : btn("Exporter", () => this.go("export"), "sm ghost"),
      canEdit ? h("button", { type: "button", class: "btn sm ghost", onClick: (e) => this.weekMenu(e.currentTarget) }, icon("more"), "Plus") : null);

    // Grille
    let dragFrom = null;
    const table = h("table", { class: "plan" },
      h("thead", {}, h("tr", {}, h("th", { class: "name" }, "Équipe"),
        grid.days.map((d) => {
          const shifts = w ? w.shifts.filter((x) => x.date === d) : [];
          const byZone = {}; for (const x of shifts) for (const z of new Set(x.segs.map((g) => g.z))) byZone[z] = (byZone[z] || 0) + 1;
          const need = (s.settings.staffing || []).filter((r) => d >= r.from && d <= r.to);
          return h("th", { class: (d === today ? "today" : "") + (canEdit ? " day-click" : ""), title: canEdit ? "Toucher pour fixer le nombre de personnes ce jour-là" : null, onClick: canEdit ? () => this.openDayStaffing(d) : null },
            h("span", {}, C.DAYS[C.dow(d)]), h("span", { class: "d" }, C.fmtDate(d, "short"), d === today ? h("span", { class: "today-pill" }, "Aujourd'hui") : null),
            (() => { const p = C.paxOf(s, d); return p ? h("span", { class: "need pax", title: p.slots ? `Passagers attendus : ${p.m} le matin (05:30–13:00), ${p.a} entre 13:00 et 18:00, ${p.s} le soir (après 18:00)` : `${p.total} passagers attendus` }, `✈︎ ${p.total.toLocaleString("fr-FR")}`) : null; })(),
            (() => { const p = C.paxOf(s, d), st = s.settings; return p && p.slots && p.s > st.paxThreshold ? h("span", { class: "pax-alert", title: `Soir : ${p.s} passagers attendus (plus de ${st.paxThreshold}). Pensez à une ${st.paxStaff}e personne en ${st.paxZone}${p.s <= st.paxCloseRelief ? ` ; jusqu'à ${st.paxCloseRelief} passagers, elle peut partir avant la fermeture` : ""}.` }, `🌙 3e en ${st.paxZone}`) : null; })(),
            h("span", { class: "cnt-line", title: s.zones.filter((z) => byZone[z.id]).map((z) => `${byZone[z.id]} en ${z.name}`).join(", ") + (need.length ? "\nNombre de personnes : " + need.map((r) => `${r.s}–${r.e} ${r.zone || "ZP+ZR"} : ${r.min ?? "?"}–${r.max ?? "?"}`).join(", ") : "") }, s.zones.filter((z) => byZone[z.id]).map((z) => `${z.short} ${byZone[z.id]}`).join(" · ")));
        }),
        h("th", { class: "tot" }, "Total"))),
      h("tbody", {}, grid.rows.map((row) => h("tr", { class: row.emp.active === false ? "inactive" : "" },
        h("td", { class: "name" }, canEdit ? h("button", { type: "button", class: "abs-plus", title: `Ajouter une absence pour ${row.emp.name}`, "aria-label": `Ajouter une absence pour ${row.emp.name}`, onClick: () => this.openAbsenceDialog(row.emp.id, grid.days[0] >= this.today() ? grid.days[0] : this.today()) }, "+") : null, h("button", { type: "button", class: "name-btn", onClick: () => this.openPerson(row.emp.id, "week"), title: `Heures de ${row.emp.name}` }, h("b", {}, row.emp.name), h("span", {}, row.emp.role === "alternant" ? C.genderize("Alternant(e)", row.emp.gender) : Object.keys(row.emp.zones || {}).join(" · ") || "zone ?"), C.weekDates(grid.monday).some((d) => C.inTraining(row.emp, d)) ? h("span", { class: "chip warn tiny-chip", title: "Jamais seule, à aucun moment" }, "En formation") : null),
          (s.settings.links || []).filter((l) => l.kind === "trajet" && l.emps.includes(row.emp.id)).map((l) => this.carToggle(l, false))),
        row.cells.map((cell) => {
          const k = row.emp.id + "|" + cell.date, lvl = cellIssue[k];
          const kids = [];
          if (cell.shift) {
            kids.push(h("div", { class: "stack" }, cell.shift.segs.map((g) => blk(s, g)), cell.shift.office ? h("span", { class: "tag-office", title: "Jour de bureau" }, "Bureau") : null));
          } else {
            if (cell.absences.length) kids.push(h("span", { class: "tag-abs", title: cell.absences.map(C.absLabel).join(", ") }, C.absLabel(cell.absences[0])));
            if (cell.cal === "formation") kids.push(...courseTags(cell.course, ""));
            else if (cell.cal === "inconnu") kids.push(h("span", { class: "tag-unk", title: "Statut d'alternance inconnu ce jour-là" }, "?"));
            if (canEdit && !cell.absences.some((a) => !C.absPartial(a)) && (cell.cal !== "formation" || cell.course)) kids.push(h("span", { class: "add", "aria-hidden": "true" }, "+"));
          }
          if (cell.shift && cell.cal === "formation") kids.push(...courseTags(cell.course, " !"));
          if (cell.shift && cell.absences.length) { const ab = cell.absences.find((a) => C.absOverlaps(a, cell.shift.segs)) || cell.absences[0]; kids.push(h("span", { class: "tag-abs", title: C.absLabel(ab) }, C.absLabel(ab) + (C.absOverlaps(ab, cell.shift.segs) ? " !" : ""))); }
          if (lvl) kids.push(h("span", { class: "flag" + (lvl === "alerte" ? " warn" : ""), title: issues.filter((i) => i.emp === row.emp.id && i.date === cell.date).map((i) => i.msg).join("\n") }, lvl === "erreur" ? "!" : "?"));
          const td = h("td", {
            class: `cell${cell.date === today ? " today" : ""}${lvl === "erreur" ? " has-err" : ""}`,
            tabindex: "0", role: "button",
            "aria-label": `${row.emp.name}, ${C.fmtDate(cell.date, "day")} : ${cell.shift ? C.segLabel(cell.shift.segs) : "libre"}`,
            draggable: canEdit && cell.shift ? "true" : null,
            onClick: () => { if (canEdit || cell.shift) this.openEditor(row.emp.id, cell.date); },
            onKeydown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); this.openEditor(row.emp.id, cell.date); } },
            onDragstart: (e) => { dragFrom = { emp: row.emp.id, date: cell.date }; e.dataTransfer.effectAllowed = "move"; try { e.dataTransfer.setData("text/plain", k); } catch (er) { /* ignoré */ } },
            onDragover: (e) => { if (dragFrom) { e.preventDefault(); td.classList.add("drop"); } },
            onDragleave: () => td.classList.remove("drop"),
            onDrop: async (e) => {
              e.preventDefault(); td.classList.remove("drop");
              const from = dragFrom; dragFrom = null;
              if (!from || (from.emp === row.emp.id && from.date === cell.date)) return;
              if (cell.shift) {
                const ok = await confirmDialog("Échanger les créneaux ?", `${row.emp.name} travaille déjà le ${C.fmtDate(cell.date, "day")}. Échanger les deux créneaux ?`, "Échanger");
                if (!ok) return;
                this.commit([{ type: "moveShift", emp: from.emp, date: from.date, toEmp: row.emp.id, toDate: cell.date, swap: true }]);
              } else this.commit([{ type: "moveShift", emp: from.emp, date: from.date, toEmp: row.emp.id, toDate: cell.date }]);
            },
          }, kids);
          return td;
        }),
        h("td", { class: "tot" }, row.courseMinutes ? h("span", { title: `${C.fmtHours(row.minutes)} de travail + ${C.fmtHours(row.courseMinutes)} de cours` }, C.fmtHours(row.minutes + row.courseMinutes), h("div", { class: "small muted", style: { "font-weight": "400" } }, `dont ${C.fmtHours(row.courseMinutes)} cours`)) : row.minutes ? C.fmtHours(row.minutes) : "—")))));

    // Vue jour
    const dayView = () => {
      const d = this.ui.day;
      const shifts = (w ? w.shifts.filter((x) => x.date === d) : []).sort((a, b) => a.segs[0].s.localeCompare(b.segs[0].s));
      const off = s.employees.filter((e) => e.active !== false && !shifts.some((x) => x.emp === e.id));
      const absent = off.filter((e) => C.absencesOn(s, e.id, d).length || C.calStatus(s, e, d) === "formation");
      const posts = open.filter((u) => u.date === d);
      const groups = s.zones.map((z) => ({ z, list: shifts.filter((x) => x.segs[0].z === z.id) })).filter((g) => g.list.length);
      return h("div", { class: "stack" },
        h("div", { class: "daybar", role: "group", "aria-label": "Jour" }, grid.days.map((x) => h("button", { type: "button", "aria-pressed": String(x === d), onClick: () => { this.ui.day = x; this.render(); } }, C.DAYS_SHORT[C.dow(x)], h("b", {}, Number(x.slice(8))), h("span", { class: "tiny" }, `${w ? w.shifts.filter((y) => y.date === x).length : 0} pers.`)))),
        h("div", { class: "card", style: { padding: "0" } },
          shifts.length ? groups.map((g) => [
            h("div", { class: "zone-title" }, zoneTag(s, g.z.id), g.z.name, h("span", { class: "muted small" }, `· début de service`)),
            g.list.map((x) => {
              const lvl = cellIssue[x.emp + "|" + d];
              const p = C.pauses(x.segs);
              return h("div", { class: "shift-row", role: "button", tabindex: "0", onClick: () => this.openEditor(x.emp, d), onKeydown: (e) => { if (e.key === "Enter") this.openEditor(x.emp, d); } },
                h("div", { class: "who" }, h("button", { type: "button", class: "name-btn inline", onClick: (ev) => { ev.stopPropagation(); this.openPerson(x.emp, "week"); }, title: "Heures de la semaine" }, empName(s, x.emp)), lvl ? h("span", { class: "chip " + (lvl === "erreur" ? "err" : "warn"), style: { "margin-left": "6px" } }, lvl === "erreur" ? "!" : "?") : null),
                h("div", { class: "blocks" }, x.segs.map((g) => blk(s, g)), p.length ? h("span", { class: "pause" }, `Pause ${p.map((y) => `${y.s}–${y.e}`).join(", ")}`) : null),
                h("span", { class: "small num muted" }, C.fmtHours(C.shiftMinutes(x.segs))));
            })]) : h("div", { class: "empty", style: { border: "0" } }, w ? "Personne ce jour-là." : "Aucun planning pour cette semaine.")),
        absent.length ? h("div", { class: "card" }, h("h3", {}, "Absents ou en cours"), h("div", { class: "row", style: { "margin-top": "8px" } }, absent.map((e) => h("span", { class: C.calStatus(s, e, d) === "formation" ? "chip cours" : "chip" }, `${e.name} · ${C.absencesOn(s, e.id, d)[0] ? C.ABSENCE_TYPES[C.absencesOn(s, e.id, d)[0].type] : "CFA"}`)))) : null,
        posts.length ? h("div", { class: "card" }, h("h3", {}, "Postes à pourvoir ce jour"), this.postsList(posts)) : null);
    };

    const shown = issues.filter((i) => (i.level !== "info" || i.code === "LINK_TRIP") && i.code !== "UNCOVERED");
    const dism = new Set((w && w.dismissed) || []);
    const visible = shown.filter((i) => !dism.has(C.dismissKey(i)));
    const hidden = shown.length - visible.length;
    const setDismissed = (keys, summary) => this.commit([{ type: "setDismissed", monday, keys }], { summary, quiet: true });
    const vErr = visible.filter((i) => i.level === "erreur").length, vAl = visible.filter((i) => i.level === "alerte").length;
    const issuesCard = h("section", { class: "card" },
      h("div", { class: "row between" }, h("h2", {}, "Points à vérifier"), h("div", { class: "row" }, vErr ? h("span", { class: "chip err" }, `${vErr} erreur(s)`) : h("span", { class: "chip ok" }, "Aucune erreur"), vAl ? h("span", { class: "chip warn" }, `${vAl} alerte(s)`) : null,
        canEdit && visible.length > 1 ? btn("Tout masquer", () => setDismissed([...dism, ...visible.map(C.dismissKey)], `Semaine du ${C.fmtWeek(monday)} : ${visible.length} point(s) pris en compte`), "sm ghost") : null)),
      visible.length ? h("div", {}, visible.slice(0, 60).map((i) => h("div", { class: "issue " + i.level },
        h("span", { class: "ico" }, i.level === "erreur" ? "!" : i.code === "LINK_TRIP" ? "🚗" : "?"),
        h("span", { class: "grow", role: i.emp && i.date ? "button" : null, style: { cursor: i.emp && i.date ? "pointer" : "default" }, onClick: () => { if (i.emp && i.date) this.openEditor(i.emp, i.date); } }, i.msg),
        canEdit ? h("button", { type: "button", class: "issue-x", "aria-label": "Masquer ce point (pris en compte)", title: "Masquer : j'en ai pris connaissance", onClick: (ev) => { ev.stopPropagation(); setDismissed([...dism, C.dismissKey(i)], `Point pris en compte : ${i.msg.slice(0, 80)}`); } }, "✕") : null)))
        : h("p", { class: "muted" }, !w ? "Rien à vérifier : la semaine est vide." : hidden ? "Tous les points ont été pris en compte." : "Tout est cohérent avec les règles enregistrées."),
      hidden ? h("p", { class: "small muted", style: { "margin-top": "8px" } }, `${hidden} point(s) masqué(s). `, canEdit ? h("a", { href: "#", onClick: (ev) => { ev.preventDefault(); setDismissed([], `Semaine du ${C.fmtWeek(monday)} : points masqués réaffichés`); } }, "Tout réafficher") : null,
        vErr < errs.length ? " Les erreurs masquées empêchent toujours de valider la semaine." : null) : null,
      issues.some((i) => i.level === "info" && i.code !== "LINK_TRIP") ? h("details", { style: { "margin-top": "10px" } }, h("summary", { class: "small muted" }, `${issues.filter((i) => i.level === "info" && i.code !== "LINK_TRIP").length} information(s)`), issues.filter((i) => i.level === "info" && i.code !== "LINK_TRIP").map((i) => h("div", { class: "small muted", style: { padding: "3px 0" } }, i.msg))) : null);
    const postsCard = open.length ? h("section", { class: "card" }, h("div", { class: "row between" }, h("h2", {}, "Postes à pourvoir"), h("span", { class: "chip warn" }, open.length)),
      h("p", { class: "small muted" }, "Postes du planning modèle sans personne cette semaine. Les remplaçants proposés respectent zones, cours, absences, repos et durée : rien n'est attribué sans votre clic."),
      this.postsList(open)) : null;

    return h("div", { class: "stack", style: { gap: "16px" } },
      head, actions, legend(s),
      !w || !w.shifts.length ? h("div", { class: "empty" }, h("p", {}, "Aucun horaire pour cette semaine."), canEdit ? h("div", { class: "row", style: { "justify-content": "center", "margin-top": "12px" } }, btn("Générer à partir du modèle", () => this.openGenerate(), "primary"), btn("Dupliquer la semaine précédente", () => this.duplicateFrom(C.addDays(monday, -7), monday), ""), btn([icon("import"), "Importer un planning (photo ou fichier)"], () => this.openImportWeek(monday), "")) : null) : null,
      this.ui.view === "grid" ? h("div", { class: "grid-wrap" }, table) : dayView(),
      postsCard, issuesCard);
  } };

  App.postsList = function (posts) {
    const s = this.state;
    return h("div", {}, posts.map((u) => {
      const cands = C.findCandidates(s, u.date, u.segs, { exclude: [u.templateEmp] }).filter((c) => !c.notes.length && c.restOk).slice(0, 4); // seulement des remplaçants qui respectent toutes les règles
      return h("div", { class: "post" },
        h("div", { class: "row between" }, h("div", {}, h("b", {}, C.fmtDate(u.date, "day")), h("div", { class: "small muted" }, `Habituellement ${empName(s, u.templateEmp)} — ${u.reason}`)), h("div", { class: "row" }, u.segs.map((g) => blk(s, g)))),
        cands.length ? h("div", { class: "row" }, h("span", { class: "small muted" }, "Remplaçants possibles :"), cands.map((c) => btn(`${c.name} · ${C.fmtHours(c.weekMinutes)}${c.notes.length ? " ⚠" : ""}`, async () => {
          const ok = await confirmDialog(`Attribuer à ${c.name} ?`, `${c.name} travaillera le ${C.fmtDate(u.date, "day")} de ${C.segLabel(u.segs)}. Cette semaine : ${C.fmtHours(c.weekMinutes)} actuellement, ${C.fmtHours(c.refMinutes)} dans le modèle.${c.notes.length ? "\nÀ noter : " + c.notes.join(", ") + "." : ""}`, "Attribuer");
          if (ok) this.commit([{ type: "setShift", emp: c.emp, date: u.date, segs: u.segs }], { summary: `${c.name} remplace ${empName(s, u.templateEmp)} le ${C.fmtDate(u.date, "short")}` });
        }, "sm", { title: c.notes.join(", ") || "Aucune remarque" }))) : h("p", { class: "small", style: { color: "var(--danger)" } }, "Personne ne peut prendre ce poste sans enfreindre une règle. Pistes : vérifier les zones autorisées (écran Zones), ajouter une personne, ou modifier les horaires."));
    }));
  };

  App.weekMenu = function (anchor) {
    const monday = this.ui.monday, s = this.state, w = C.getWeek(s, monday);
    const sz = C.seasonOf(monday, s), wsz = (w && w.season) || sz;
    const items = [
      ["🎯 Critères du planning", () => this.openCriteria()],
      ["Importer un planning (photo ou fichier)", () => this.openImportWeek(monday)],
      ["Exporter (PDF, Excel)", () => this.go("export")],
      ["Dupliquer cette semaine vers…", () => this.openDuplicate()],
      ["Copier un jour vers un autre…", () => this.openCopyDay()],
      ["Enregistrer une version", async () => { if (await this.saveVersion(monday, "Version enregistrée manuellement")) toast("Version enregistrée. Retrouvez-la dans Historique."); }],
      ["Utiliser cette semaine comme modèle", () => this.useAsTemplate()],
      ["Vider la semaine", async () => {
        if (!w || !w.shifts.length) return;
        if (!(await confirmDialog("Vider la semaine ?", `Les ${w.shifts.length} créneaux de la semaine du ${C.fmtWeek(monday)} seront supprimés. Une version est enregistrée avant, et l'action peut être annulée.`, "Vider", true))) return;
        await this.saveVersion(monday, "Avant suppression de la semaine");
        this.commit([{ type: "putWeek", monday, week: { ...C.emptyWeek(monday), source: "vidée" } }], { summary: `Semaine du ${C.fmtWeek(monday)} vidée` });
      }],
    ];
    const d = openDialog({ title: "Actions sur la semaine", body: h("div", { class: "list" }, items.map(([label, fn]) => h("button", { type: "button", class: "nav", onClick: () => { d.close(); fn(); } }, label))), actions: [] });
    void anchor;
  };

  App.duplicateFrom = async function (from, to) {
    const src = C.getWeek(this.state, from);
    if (!src || !src.shifts.length) { toast("La semaine précédente est vide."); return; }
    const r = await this.commit([{ type: "duplicateWeek", from, to, replace: false }], { errorTitle: "Duplication impossible telle quelle" });
    if (r.ok) toast("Semaine dupliquée en brouillon.");
    else if (r.errors && r.errors.some((m) => /formation|absent/.test(m))) toast("Certains créneaux tombent sur des cours ou absences : utilisez plutôt « Générer », qui les écarte et les signale.", "err");
  };
  App.openDuplicate = function () {
    const monday = this.ui.monday;
    const input = h("input", { type: "date", class: "input", value: C.addDays(monday, 7), id: "dup-to" });
    const rep = h("input", { type: "checkbox", id: "dup-rep" });
    openDialog({ title: "Dupliquer la semaine", body: h("div", { class: "stack" },
      h("p", { class: "muted small" }, `Copie tous les créneaux de la semaine du ${C.fmtWeek(monday)} vers la semaine choisie (en brouillon). Les créneaux qui tomberaient sur des cours, des absences ou une zone interdite bloquent la copie : utilisez alors « Générer ».`),
      h("label", { class: "f" }, "Vers la semaine du", input), h("label", { class: "check" }, rep, "Remplacer les horaires déjà présents (une version est enregistrée avant)")),
      actions: [{ label: "Annuler" }, { label: "Dupliquer", primary: true, onClick: async () => {
        if (!C.isISO(input.value)) { toast("Date invalide.", "err"); return false; }
        const to = C.mondayOf(input.value);
        if (rep.checked && C.getWeek(this.state, to)) await this.saveVersion(to, "Avant duplication");
        const r = await this.commit([{ type: "duplicateWeek", from: monday, to, replace: rep.checked }], { errorTitle: "Duplication impossible" });
        if (r.ok) { this.ui.monday = to; this.render(); toast("Semaine dupliquée."); }
        return r.ok;
      } }] });
  };
  App.openCopyDay = function () {
    const days = C.weekDates(this.ui.monday);
    const opt = (d) => h("option", { value: d }, C.fmtDate(d, "day"));
    const from = h("select", { class: "input", id: "cp-from" }, days.map(opt));
    const to = h("input", { type: "date", class: "input", id: "cp-to", value: days[1] });
    const rep = h("input", { type: "checkbox", id: "cp-rep" });
    from.value = this.ui.day;
    openDialog({ title: "Copier un jour", body: h("div", { class: "form-grid" }, h("label", { class: "f" }, "Copier le", from), h("label", { class: "f" }, "Vers le", to), h("label", { class: "check" }, rep, "Remplacer les créneaux existants ce jour-là")),
      actions: [{ label: "Annuler" }, { label: "Copier", primary: true, onClick: async () => { const r = await this.commit([{ type: "copyDay", from: from.value, to: to.value, replace: rep.checked }], { errorTitle: "Copie impossible" }); return r.ok; } }] });
  };
  App.useAsTemplate = async function () {
    const w = C.getWeek(this.state, this.ui.monday);
    if (!w || !w.shifts.length) { toast("Semaine vide."); return; }
    if (!(await confirmDialog("Remplacer le planning modèle ?", `Le modèle actuel (« ${this.state.template.label || "modèle"} ») sera remplacé par la semaine du ${C.fmtWeek(this.ui.monday)}. Les futures générations s'en serviront. L'ancien modèle reste dans l'historique.`, "Remplacer le modèle"))) return;
    const template = { label: `Semaine du ${C.fmtWeek(this.ui.monday)}`, referenceWeek: this.ui.monday, shifts: w.shifts.map((x) => ({ emp: x.emp, dow: C.dow(x.date), segs: x.segs.map(({ s, e, z }) => ({ s, e, z })) })) };
    this.commit([{ type: "setTemplate", template }]);
  };

  // ---------- Éditeur de créneau ----------
  App.openEditor = function (empId, date) {
    const s = this.state, canEdit = Store.canWrite;
    let emp = empId ? C.empById(s, empId) : null;
    const w = C.getWeek(s, C.mondayOf(date));
    let existing = emp && w ? w.shifts.find((x) => x.emp === emp.id && x.date === date) : null;
    let segs = existing ? existing.segs.map((g) => ({ ...g })) : [];
    let note = existing && existing.note || "";
    let office = !!(existing && existing.office);
    const body = h("div", { class: "stack" });
    let dlg;
    const presetsFor = () => {
      const keys = new Map();
      for (const t of s.template.shifts) if (t.dow === C.dow(date) && (!emp || t.segs.every((g) => C.zoneLevel(emp, g.z)))) keys.set(C.segKey(t.segs), t.segs);
      if (emp) for (const t of s.template.shifts) if (t.emp === emp.id) keys.set(C.segKey(t.segs), t.segs);
      return [...keys.values()].map((x) => x.map(({ s: a, e, z }) => ({ s: a, e, z }))).slice(0, 8);
    };
    const draw = () => {
      const kids = [];
      if (!emp) {
        const sel = h("select", { class: "input", id: "ed-emp", onChange: () => { emp = C.empById(s, sel.value); existing = emp && w ? w.shifts.find((x) => x.emp === emp.id && x.date === date) : null; segs = existing ? existing.segs.map((g) => ({ ...g })) : []; draw(); } },
          h("option", { value: "" }, "Choisir une personne…"), s.employees.filter((e) => e.active !== false).map((e) => h("option", { value: e.id }, e.name)));
        const dateIn = h("input", { type: "date", class: "input", id: "ed-date", value: date, onChange: () => { if (C.isISO(dateIn.value)) { date = dateIn.value; draw(); } } });
        kids.push(h("div", { class: "form-grid" }, h("label", { class: "f" }, "Personne", sel), h("label", { class: "f" }, "Date", dateIn)));
        // Ou bien : fixer combien de personnes il faut ce jour-là, sur une plage horaire.
        kids.push(h("div", { class: "card flat row between", style: { "flex-wrap": "wrap", gap: "8px" } },
          h("span", { class: "small" }, "👥 Ou fixer le ", h("b", {}, "nombre de personnes"), ` voulu le ${C.fmtDate(date, "day")} (plage horaire, zone, minimum et maximum).`),
          btn("Nombre de personnes", () => { dlg && dlg.close(); this.openDayStaffing(date); }, "sm primary")));
        body.replaceChildren(...kids);
        dlg && dlg.setActions([{ label: "Fermer" }]);
        return;
      }
      const cs = C.calStatus(s, emp, date), abs = C.absencesOn(s, emp.id, date);
      const zones = C.allowedZones(emp);
      kids.push(h("div", { class: "row" },
        emp.role === "alternant" ? h("span", { class: cs === "formation" ? "chip cours" : cs === "inconnu" ? "chip warn" : "chip" }, C.CAL_LABELS[cs]) : null,
        abs.map((a) => h("span", { class: "chip err" }, `${C.ABSENCE_TYPES[a.type]} (${C.absenceDates(a)})`)),
        h("span", { class: "small muted" }, "Zones autorisées :"), zones.length ? zones.map((z) => zoneTag(s, z)) : h("span", { class: "chip warn" }, "aucune — à définir dans Zones")));
      if (!canEdit) {
        kids.push(segs.length ? h("div", { class: "stack" }, segs.map((g) => blk(s, g))) : h("p", { class: "muted" }, "Pas de créneau."));
        body.replaceChildren(...kids); return;
      }
      // Blocs
      segs.forEach((g, i) => {
        const sIn = h("input", { type: "time", class: "input", value: g.s, step: "300", "aria-label": `Début du bloc ${i + 1}`, onChange: (e) => { g.s = e.target.value; refreshCheck(); } });
        const eIn = h("input", { type: "time", class: "input", value: g.e, step: "300", "aria-label": `Fin du bloc ${i + 1}`, onChange: (e) => { g.e = e.target.value; refreshCheck(); } });
        const zp = h("div", { class: "zone-pick", role: "group", "aria-label": "Zone" }, s.zones.map((z) => h("button", {
          type: "button", style: { "--z": z.color }, "aria-pressed": String(g.z === z.id), disabled: !C.zoneLevel(emp, z.id),
          title: C.zoneLevel(emp, z.id) ? z.name + (C.zoneLevel(emp, z.id) === "incertain" ? " (à confirmer)" : "") : `${emp.name} n'est pas autorisé(e) en ${z.name}. Modifiez la règle dans l'écran Zones.`,
          onClick: () => { g.z = z.id; draw(); },
        }, z.short)));
        kids.push(h("div", { class: "seg-edit" }, h("label", { class: "f" }, i ? `Reprise ${i}` : "Début", sIn), h("label", { class: "f" }, "Fin", eIn), h("div", { class: "f" }, h("span", {}, "Zone"), zp), iconBtn("close", "Retirer ce bloc", () => { segs.splice(i, 1); draw(); })));
      });
      kids.push(h("div", { class: "row" }, btn([icon("plus"), segs.length ? "Ajouter un bloc après une pause" : "Ajouter un horaire"], () => {
        const last = segs[segs.length - 1];
        const st = last && C.isTime(last.e) ? C.fromMin(C.toMin(last.e) + 30) : "09:00";
        segs.push({ s: st, e: C.fromMin(C.toMin(st) + 180), z: zones.length === 1 ? zones[0] : (last && last.z) || zones[0] || "" });
        draw();
      }, "sm"),
        // Administratif : met le créneau en bureau (ADM) ; la compétence est ajoutée si besoin.
        C.zoneById(s, "ADM") ? btn("🗂 Administratif", async () => {
          if (!C.zoneLevel(emp, "ADM")) {
            const r = await this.commit([{ type: "setZones", emp: emp.id, zones: { ...(emp.zones || {}), ADM: "confirme" } }], { summary: `${emp.name} : compétence « Administratif » ajoutée`, quiet: true });
            if (!r.ok) return;
            emp = C.empById(this.state, emp.id);
            toast(`${emp.name} peut maintenant être en administratif.`);
          }
          if (segs.length) segs.forEach((g) => { g.z = "ADM"; });
          else segs.push({ s: "09:00", e: "12:30", z: "ADM" }, { s: "13:00", e: "16:30", z: "ADM" });
          draw();
        }, "sm" + (segs.length && segs.every((g) => g.z === "ADM") ? " primary" : "")) : null));
      const presets = presetsFor();
      if (presets.length) kids.push(h("div", { class: "stack", style: { gap: "6px" } }, h("span", { class: "small muted" }, "Horaires habituels (modèle) :"), h("div", { class: "suggest" }, presets.map((p) => h("button", { type: "button", onClick: () => { segs = p.map((g) => ({ ...g })); draw(); } }, `${C.segLabel(p)} ${[...new Set(p.map((g) => g.z))].join("/")}`)))));
      if (emp.rules && emp.rules.officeMinDays) kids.push(h("label", { class: "check" }, h("input", { type: "checkbox", id: "ed-office", checked: office, onChange: (e) => { office = e.target.checked; refreshCheck(); } }), `Jour de bureau (${emp.name} : au moins ${emp.rules.officeMinDays} par semaine)`));
      kids.push(h("label", { class: "f" }, "Note (facultatif, non transmise à l'IA)", h("input", { class: "input", id: "ed-note", value: note, maxlength: "200", onInput: (e) => { note = e.target.value; } })));
      const check = h("div", { id: "ed-check" });
      kids.push(check);
      // Déplacer / copier
      if (existing) {
        const toEmp = h("select", { class: "input", id: "ed-move-emp" }, s.employees.filter((e) => e.active !== false).map((e) => h("option", { value: e.id, selected: e.id === emp.id }, e.name)));
        const toDate = h("input", { type: "date", class: "input", id: "ed-move-date", value: date });
        kids.push(h("details", {}, h("summary", { class: "small" }, "Déplacer ou copier ce créneau"),
          h("div", { class: "form-grid", style: { "margin-top": "10px" } }, h("label", { class: "f" }, "Vers", toEmp), h("label", { class: "f" }, "Le", toDate),
            h("div", { class: "row" },
              btn("Déplacer", async () => { const r = await this.commit([{ type: "moveShift", emp: emp.id, date, toEmp: toEmp.value, toDate: toDate.value }], { errorTitle: "Déplacement impossible" }); if (r.ok) dlg.close(); }, "sm"),
              btn("Copier", async () => { const r = await this.commit([{ type: "setShift", emp: toEmp.value, date: toDate.value, segs: existing.segs.map(({ s: a, e, z }) => ({ s: a, e, z })) }], { errorTitle: "Copie impossible" }); if (r.ok) toast("Créneau copié."); }, "sm")))));
      }
      body.replaceChildren(...kids);
      refreshCheck();
    };
    const refreshCheck = () => {
      const box = body.querySelector("#ed-check");
      if (!box || !emp) return;
      const ops = segs.length ? [{ type: "setShift", emp: emp.id, date, segs, note, office }] : existing ? [{ type: "removeShift", emp: emp.id, date }] : [];
      if (!ops.length) { box.replaceChildren(); return; }
      const r = C.applyOps(this.state, ops, {});
      const total = C.shiftMinutes(segs.filter((g) => C.isTime(g.s) && C.isTime(g.e)));
      const p = segs.every((g) => C.isTime(g.s) && C.isTime(g.e)) ? C.pauses(segs) : [];
      const lines = [h("div", { class: "row small" }, h("b", {}, `Total ${C.fmtHours(total)}`), p.length ? h("span", { class: "muted" }, `· pause ${p.map((x) => `${x.s}–${x.e} (${x.min} min)`).join(", ")}`) : null)];
      if (!r.ok) lines.push(...r.errors.map((m) => h("div", { class: "issue erreur" }, h("span", { class: "ico" }, "!"), h("span", {}, m))));
      else lines.push(...r.issues.filter((i) => i.emp === emp.id && (i.date === date || !i.date) && i.level === "alerte").map((i) => h("div", { class: "issue alerte" }, h("span", { class: "ico" }, "?"), h("span", {}, i.msg))));
      box.replaceChildren(...lines);
      dlg && dlg.setActions([
        existing ? { label: "Supprimer le créneau", danger: true, onClick: async () => { const r2 = await this.commit([{ type: "removeShift", emp: emp.id, date }]); return r2.ok; } } : null,
        { label: "Annuler" },
        { label: "Enregistrer", primary: true, disabled: !r.ok || !segs.length, onClick: async () => { const r2 = await this.commit(ops); if (r2.ok) toast("Enregistré."); return r2.ok; } },
      ].filter(Boolean));
    };
    dlg = openDialog({ title: emp ? `${emp.name} · ${C.fmtDate(date, "day")}` : "Nouveau créneau", body, actions: [{ label: "Fermer" }] });
    draw();
  };

  // ---------- Génération ----------
  // Critères du planning (sans générer) : même contenu que la fenêtre « Générer », réuni sous un seul bouton.
  App.openCriteria = function () { this.openGenerate({ criteriaOnly: true }); };
  App.openGenerate = function (gopts) {
    const only = !!(gopts && gopts.criteriaOnly);
    const s = this.state;
    let mode = "semaine";
    const weekIn = h("input", { type: "date", class: "input", id: "gen-week", value: this.ui.monday });
    const monthIn = h("input", { type: "month", class: "input", id: "gen-month", value: this.ui.monday.slice(0, 7) });
    const fromIn = h("input", { type: "date", class: "input", id: "gen-from", value: this.ui.monday });
    const toIn = h("input", { type: "date", class: "input", id: "gen-to", value: C.addDays(this.ui.monday, 13) });
    const checks = s.employees.filter((e) => e.active !== false).map((e) => h("label", { class: "check" }, h("input", { type: "checkbox", value: e.id, checked: true }), e.name, e.role === "alternant" ? h("span", { class: "chip cours" }, "alternant") : null));
    const overwrite = h("input", { type: "checkbox", id: "gen-over" });
    const extra = [];
    const extraBox = h("div", { class: "stack" });
    const drawExtra = () => extraBox.replaceChildren(...extra.map((x, i) => h("div", { class: "row" }, h("span", {}, `${empName(s, x.emp)} indisponible le ${C.fmtDate(x.date, "day")}`), iconBtn("close", "Retirer", () => { extra.splice(i, 1); drawExtra(); }))));
    const xEmp = h("select", { class: "input" }, s.employees.map((e) => h("option", { value: e.id }, e.name)));
    const xDate = h("input", { type: "date", class: "input", value: this.ui.monday });
    const periodBox = h("div", {});
    const seg = h("div", { class: "seg-ctl", role: "group" }, ["semaine", "mois", "période"].map((m) => h("button", { type: "button", "aria-pressed": String(m === mode), onClick: () => { mode = m; seg.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.textContent.toLowerCase() === m))); drawPeriod(); } }, m[0].toUpperCase() + m.slice(1))));
    const drawPeriod = () => periodBox.replaceChildren(mode === "semaine" ? h("label", { class: "f" }, "Semaine contenant le", weekIn) : mode === "mois" ? h("label", { class: "f" }, "Mois", monthIn) : h("div", { class: "form-grid" }, h("label", { class: "f" }, "Du", fromIn), h("label", { class: "f" }, "Au", toIn)));
    drawPeriod();
    const range = () => {
      if (mode === "semaine") { const m = C.mondayOf(weekIn.value); return { from: m, to: C.addDays(m, 6) }; }
      if (mode === "mois") { const [y, mo] = monthIn.value.split("-").map(Number); const last = new Date(Date.UTC(y, mo, 0)).getUTCDate(); return { from: `${monthIn.value}-01`, to: `${monthIn.value}-${String(last).padStart(2, "0")}` }; }
      return { from: fromIn.value, to: toIn.value };
    };
    const absN = Object.values(s.absences).length;
    // Saison des horaires d'ouverture pour cette génération (cochée d'après la période été, modifiable).
    let season = C.seasonOf(this.ui.monday, s);
    const seasonBox = h("div", { class: "row" });
    const drawSeason = () => seasonBox.replaceChildren(h("span", { class: "small muted" }, "Horaires des points de vente :"),
      ...[["ete", "Été"], ["hiver", "Hiver"]].map(([v, l]) => h("label", { class: "check" }, h("input", { type: "checkbox", id: `gen-season-${v}`, checked: season === v, onChange: () => { season = v; drawSeason(); } }), `${l} (ZP ${s.settings[`hoursZP_${v}`]}, ZR ${s.settings[`hoursZR_${v}`]})`)));
    drawSeason();
    // Effectif min / max par période et plage horaire (enregistré, repris à chaque génération).
    const range0 = (() => { const m = C.mondayOf(this.ui.monday); return { from: m, to: C.addDays(m, 6) }; })();
    const stFrom = h("input", { type: "date", class: "input", id: "staff-from", value: range0.from }), stTo = h("input", { type: "date", class: "input", id: "staff-to", value: range0.to });
    const stS = h("input", { type: "time", class: "input", id: "staff-s", value: "11:00" }), stE = h("input", { type: "time", class: "input", id: "staff-e", value: "14:00" });
    const stZone = h("select", { class: "input", id: "staff-zone" }, h("option", { value: "" }, "ZP + ZR"), s.zones.filter((z) => z.id !== "ADM").map((z) => h("option", { value: z.id }, z.short)));
    const stMin = h("input", { type: "number", class: "input", id: "staff-min", min: "0", max: "30", placeholder: "—" }), stMax = h("input", { type: "number", class: "input", id: "staff-max", min: "0", max: "30", placeholder: "—" });
    const staffBox = h("div", { class: "stack", style: { gap: "6px" } });
    const staffText = (r) => `${r.from === r.to ? C.fmtDate(r.from, "short") : `${C.fmtDate(r.from, "short")} → ${C.fmtDate(r.to, "short")}`}, ${r.s}–${r.e}, ${r.zone || "ZP + ZR"} : ${[r.min != null ? `au moins ${r.min}` : null, r.max != null ? `au plus ${r.max}` : null].filter(Boolean).join(", ")} personne(s)`;
    const drawStaff = () => {
      const list = this.state.settings.staffing || [];
      staffBox.replaceChildren(...(list.length ? list.map((r) => h("div", { class: "item" }, h("span", { class: "grow" }, "👥 ", staffText(r)),
        Store.canWrite ? iconBtn("close", "Retirer ce critère", async () => { const res = await this.commit([{ type: "setSettings", patch: { staffing: (this.state.settings.staffing || []).filter((x) => x.id !== r.id) } }], { quiet: true, summary: `Effectif retiré : ${staffText(r)}` }); if (res.ok) drawStaff(); }) : null))
        : [h("p", { class: "small muted" }, "Aucun critère d'effectif.")]));
    };
    drawStaff();
    const addStaff = async () => {
      const r = { id: C.uid("eff"), from: stFrom.value, to: stTo.value || stFrom.value, s: stS.value, e: stE.value, zone: stZone.value, min: stMin.value === "" ? null : Number(stMin.value), max: stMax.value === "" ? null : Number(stMax.value) };
      const res = await this.commit([{ type: "setSettings", patch: { staffing: [...(this.state.settings.staffing || []), r] } }], { quiet: true, summary: `Effectif : ${staffText(r)}` });
      if (res.ok) { stMin.value = ""; stMax.value = ""; drawStaff(); }
    };
    // Conditions : personnes liées (enregistrées, reprises à chaque génération).
    const linkBox = h("div", { class: "stack", style: { gap: "8px" } });
    const linkPick = s.employees.filter((e) => e.active !== false).map((e) => h("label", { class: "check" }, h("input", { type: "checkbox", value: e.id }), e.name));
    const lHours = h("input", { type: "checkbox", id: "link-hours", checked: true });
    const lZone = h("input", { type: "checkbox", id: "link-zone" });
    const lWe = h("input", { type: "checkbox", id: "link-we", checked: true });
    const linkText = (l) => this.linkText(l);
    const drawLinks = () => {
      const links = this.state.settings.links || [];
      linkBox.replaceChildren(...(links.length ? links.map((l) => h("div", { class: "item" },
        Store.canWrite ? h("input", { type: "checkbox", checked: l.active !== false, "aria-label": "Activer cette condition", onChange: async (ev) => { const r = await this.commit([{ type: "setSettings", patch: { links: (this.state.settings.links || []).map((x) => (x.id === l.id ? { ...x, active: ev.target.checked } : x)) } }], { quiet: true, summary: `Condition ${ev.target.checked ? "activée" : "désactivée"} : ${linkText(l)}` }); if (r.ok) drawLinks(); } }) : null,
        h("span", { class: "grow", style: { opacity: l.active === false ? ".5" : "1" } }, "🔗 ", linkText(l)),
        Store.canWrite ? iconBtn("close", "Retirer cette condition", async () => { const r = await this.commit([{ type: "setSettings", patch: { links: (this.state.settings.links || []).filter((x) => x.id !== l.id) } }], { summary: `Condition retirée : ${linkText(l)}` }); if (r.ok) drawLinks(); }) : null))
        : [h("p", { class: "small muted" }, "Aucune condition pour l'instant.")]));
    };
    drawLinks();
    const addLink = async () => {
      const emps = linkPick.map((c) => c.querySelector("input")).filter((i) => i.checked).map((i) => i.value);
      if (emps.length < 2) { toast("Cochez au moins deux personnes à lier.", "err"); return; }
      if (!lHours.checked && !lWe.checked) { toast("Choisissez « mêmes horaires » ou « mêmes week-ends ».", "err"); return; }
      const l = { id: C.uid("lien"), emps, sameHours: lHours.checked, sameZone: lHours.checked && lZone.checked, sameWeekends: lWe.checked, since: C.mondayOf(this.today()) };
      const r = await this.commit([{ type: "setSettings", patch: { links: [...(this.state.settings.links || []), l] } }], { summary: `Condition ajoutée : ${linkText(l)}` });
      if (r.ok) { linkPick.forEach((c) => (c.querySelector("input").checked = false)); drawLinks(); }
    };
    // Passagers prévus pour chaque jour de la semaine affichée.
    const wkDays = C.weekDates(C.mondayOf(this.ui.monday));
    const paxInputs = wkDays.map((d) => h("div", { class: "pax-day" }, h("b", { class: "small" }, `${C.DAYS[C.dow(d)]} ${C.fmtDate(d, "short")}`), this.paxEditor(d)));
    const paxSection = h("section", { class: "card flat", id: "gen-pax" }, h("h3", {}, "Critère : passagers attendus"),
      h("p", { class: "small muted" }, `Au-delà de ${s.settings.paxThreshold} passagers : ${s.settings.paxStaff} personnes en ${s.settings.paxZone} le matin et le soir ; jusqu'à ${s.settings.paxCloseRelief}, une personne peut partir pour la fermeture. Semaine du ${C.fmtWeek(wkDays[0])}.`),
      h("div", { class: "stack", style: { gap: "10px" } }, paxInputs));
    const rulesLink = h("section", { class: "card flat" }, h("h3", {}, "Autres critères"),
      h("p", { class: "small muted" }, "Règles par personne (zone, matin/soir, horaires liés, incompatibilités, jours de bureau…) : fiche de chaque personne dans « Équipe ». Droit du travail, horaires d'ouverture, 42 h : « Zones et règles »."),
      h("div", { class: "row" }, btn("Équipe", () => { this._dlgClose && this._dlgClose(); this.go("team"); }, "sm"), btn("Zones et règles", () => { this._dlgClose && this._dlgClose(); this.go("zones"); }, "sm")));
    // Importer un planning déjà fait (papier ou autre outil) : photo ou fichier
    const importSection = only || !Store.canWrite ? null : h("section", { class: "card flat", id: "gen-import" }, h("h3", {}, "Importer un planning déjà fait"),
      h("p", { class: "small muted" }, "Fait sur papier ou dans un autre outil ? Ajoutez une photo ou le fichier : l'appli le lit, vous vérifiez, puis il est mis dans la semaine choisie ci-dessous."),
      h("div", { class: "row", style: { "flex-wrap": "wrap", "margin-top": "8px" } },
        h("label", { class: "btn primary" }, icon("import"), "Ajouter une photo", h("input", { type: "file", id: "gen-imp-photo", accept: "image/*", hidden: true, onChange: (e) => { const f = e.target.files[0]; e.target.value = ""; if (f) { dlg.close(); this.importWeekFile(f, C.mondayOf(weekIn.value || this.ui.monday)); } } })),
        h("label", { class: "btn" }, icon("import"), "Ajouter un fichier", h("input", { type: "file", id: "gen-imp-file", accept: "image/*,.csv,.txt,.xlsx,.xlsm,.ods,.pdf,text/csv,text/plain,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", hidden: true, onChange: (e) => { const f = e.target.files[0]; e.target.value = ""; if (f) { dlg.close(); this.importWeekFile(f, C.mondayOf(weekIn.value || this.ui.monday)); } } }))),
      h("p", { class: "small muted", style: { "margin-top": "6px" } }, `Fichiers acceptés : photo ou capture (JPEG, PNG, HEIC…), Excel (.xlsx), CSV, texte.${AI.imagesOk ? "" : " La lecture des photos et des tableaux libres utilise l'assistant Claude : ouvrez l'application dans Claude pour l'utiliser (le CSV de l'appli marche partout)."}`));
    // Fenêtre simple : l'essentiel en haut, tous les réglages repliés (facultatifs)
    const wrapGen = (el) => {
      if (only) return el;
      const det = h("details", { class: "gen-more" }, h("summary", {}, "Réglages (facultatif) : personnes, saison, critères, conditions, import"));
      const inner = h("div", { class: "stack", style: { "margin-top": "12px" } });
      for (const c of Array.from(el.children)) if (!c.dataset || !c.dataset.keep) inner.append(c);
      det.append(inner); el.append(det);
      return el;
    };
    const curW = C.getWeek(s, C.mondayOf(this.ui.monday));
    if (curW && curW.shifts.length) overwrite.checked = false;
    const condIn = h("textarea", { class: "input", id: "gen-cond", rows: "3", placeholder: "Ex. : Sophie en repos mercredi. Eric de 07:00 à 14:30 lundi. Lana toujours le matin. Mathilde en ZR toute la semaine." });
    const genParts = only ? [] : [
      h("div", { class: "banner info", "data-keep": "1" }, h("b", {}, "Rien à remplir : l'appli prépare tout le planning. "), "Chaque personne de l'équipe reçoit son poste (ZP ou ZR) et ses horaires : journées de 7 h 30 sur les horaires possibles, 2 jours de repos au maximum (les cours comptent comme travaillés), ses heures de contrat, d'après le modèle, son contrat, ses cours, ses absences et toutes les règles. Choisissez juste la période, puis vérifiez la proposition avant d'enregistrer."),
      h("div", { class: "row", "data-keep": "1" }, seg), (periodBox.dataset.keep = "1", periodBox),
      h("label", { class: "f", "data-keep": "1" }, "Conditions pour ce planning (facultatif)", condIn,
        h("span", { class: "small muted" }, AI.sample ? "Écrivez vos conditions comme vous les diriez : le planning les respecte et se construit autour." : "La lecture des conditions écrites utilise l'assistant Claude (application ouverte dans Claude).")),
      h("h3", {}, "Personnes concernées"), h("div", { class: "form-grid" }, checks),
      h("p", { class: "small muted" }, `${absN} congé(s) ou absence(s) enregistré(s) et le calendrier d'alternance sont pris en compte automatiquement.`)];
    const dlg = openDialog({ title: only ? "Critères du planning" : "Générer un planning", wide: true, body: wrapGen(h("div", { class: "stack" }, ...genParts, only ? paxSection : null,
      only ? null : h("section", { class: "card flat", id: "gen-season" }, h("h3", {}, "Saison"), seasonBox,
        h("p", { class: "small muted" }, `Cochée d'après la période été (${C.fmtDate(s.settings.summerFrom || "2026-10-25", "short")} → ${C.fmtDate(s.settings.summerTo || "2027-03-27", "short")}) ; hiver en dehors. Les postes qui dépassent l'ouverture sont décalés pour y tenir.`)),
      h("section", { class: "card flat", id: "gen-staff" }, h("h3", {}, "Critère : nombre de personnes"),
        h("p", { class: "small muted" }, "Minimum et/ou maximum de personnes présentes sur une période et une plage horaire (dans une zone, ou ZP + ZR ensemble). Vérifié dans le planning ; les remplaçants ne dépassent jamais le maximum."),
        staffBox,
        Store.canWrite ? h("div", { class: "stack", style: { gap: "8px", "margin-top": "8px" } },
          h("div", { class: "form-grid" }, h("label", { class: "f" }, "Du", stFrom), h("label", { class: "f" }, "Au (inclus)", stTo), h("label", { class: "f" }, "De", stS), h("label", { class: "f" }, "À", stE)),
          h("div", { class: "form-grid" }, h("label", { class: "f" }, "Zone", stZone), h("label", { class: "f" }, "Minimum", stMin), h("label", { class: "f" }, "Maximum", stMax), h("div", { class: "f" }, h("span", {}, " "), btn("Ajouter", addStaff, "sm primary")))) : null),
      h("section", { class: "card flat", id: "gen-max" }, h("h3", {}, "Critère : durée par semaine"),
        h("p", { class: "small" }, `Temps plein : dépassement possible au-delà de ${s.settings.maxWeekHours} h, mais jamais plus de `, h("b", {}, `${s.settings.hardMaxWeekHours || 42} h par semaine`), ` (cours et heures sup compris). Temps partiel : jamais plus que le contrat + ${s.settings.partTimeExtraPercent ?? 10} %${(() => { const pt = s.employees.filter((e) => e.active !== false && C.weekCap(s, e).partTime); return pt.length ? ` (${pt.map((e) => `${e.name} ${C.fmtHours(C.weekCap(s, e).minutes)}`).join(", ")})` : ""; })()}. Réglable dans « Zones et règles ».`),
        Store.canWrite ? h("div", { class: "row" }, h("span", { class: "small muted" }, "Maximum :"), h("input", { type: "number", class: "input", id: "gen-hardmax", min: "1", max: "60", step: "0.5", value: s.settings.hardMaxWeekHours || 42, style: { width: "90px" }, onChange: (ev) => this.commit([{ type: "setSettings", patch: { hardMaxWeekHours: ev.target.value } }], { summary: `Maximum par semaine : ${ev.target.value} h`, quiet: true }) }), h("span", { class: "small muted" }, "heures")) : null),
      h("section", { class: "card flat", id: "gen-links" }, h("h3", {}, "Conditions : personnes liées"),
        h("p", { class: "small muted" }, "Les personnes liées travaillent aux mêmes horaires (dans la même zone ou non, au choix) et/ou ont les mêmes week-ends. Les conditions restent enregistrées pour les prochaines générations."),
        linkBox,
        Store.canWrite ? h("div", { class: "stack", style: { gap: "8px", "margin-top": "10px" } },
          h("span", { class: "small muted" }, "Nouvelle condition — cochez les personnes à lier :"), h("div", { class: "row", style: { "flex-wrap": "wrap" } }, linkPick),
          h("div", { class: "row", style: { "flex-wrap": "wrap" } }, h("label", { class: "check" }, lHours, "Mêmes horaires"), h("label", { class: "check" }, lZone, "Dans la même zone"), h("label", { class: "check" }, lWe, "Mêmes week-ends")),
          h("div", {}, btn("Ajouter la condition", addLink, "sm primary"))) : null),
      only ? null : paxSection,
      only ? rulesLink : null,
      only ? null : h("details", {}, h("summary", { class: "small" }, "Contraintes particulières pour cette génération"),
        h("div", { class: "stack", style: { "margin-top": "8px" } }, h("div", { class: "form-grid" }, h("label", { class: "f" }, "Personne", xEmp), h("label", { class: "f" }, "Indisponible le", xDate), btn("Ajouter", () => { if (C.isISO(xDate.value)) { extra.push({ emp: xEmp.value, date: xDate.value }); drawExtra(); } }, "sm")), extraBox)),
      only ? null : h("label", { class: "check", "data-keep": "1" }, overwrite, "Remplacer les semaines qui contiennent déjà des horaires (une version de chacune est enregistrée avant)"), importSection)),
      actions: only ? [{ label: "Générer avec ces critères", onClick: () => { setTimeout(() => this.openGenerate(), 0); } }, { label: "Fermer", primary: true, onClick: () => { this.render(); } }] : [{ label: "Annuler" }, { label: "Générer le planning", primary: true, onClick: () => {
        const { from, to } = range();
        if (!C.isISO(from) || !C.isISO(to) || to < from) { toast("Période invalide.", "err"); return false; }
        if (C.daysBetween(from, to) > 92) { toast("Trois mois maximum à la fois.", "err"); return false; }
        const employees = checks.map((c) => c.querySelector("input")).filter((i) => i.checked).map((i) => i.value);
        const cond = condIn.value.trim();
        if (cond) {
          if (!AI.sample) { toast("La lecture des conditions écrites n'est possible que dans l'application ouverte dans Claude.", "err"); return false; }
          this.applyConditions(cond, { from, to, employees, unavailable: extra, overwrite: overwrite.checked, season });
          return;
        }
        this.previewGeneration({ from, to, employees, unavailable: extra, overwrite: overwrite.checked, season });
      } }] });
    this._dlgClose = () => dlg && dlg.close && dlg.close();
  };
  // Conditions écrites : Claude les traduit en repos, horaires imposés et règles, puis la génération se fait autour.
  App.applyConditions = async function (text, base) {
    const d = openDialog({ title: "Lecture des conditions…", body: h("p", { class: "muted" }, "Claude lit vos conditions, puis le planning se construit autour."), actions: [] });
    let data;
    try { data = await AI.readConditions(text, this, base.from, base.to); } catch (e) { d.close(); toast(AI.errorText(e), "err"); return; }
    d.close();
    const s = this.state, ok = (id) => !!C.empById(s, id);
    const unavailable = [...(base.unavailable || []), ...((data && data.repos) || []).filter((r) => ok(r.id) && C.isISO(r.date)).map((r) => ({ emp: r.id, date: r.date }))];
    const fixed = ((data && data.horaires) || []).filter((r) => ok(r.id) && C.isISO(r.date) && C.isTime(C.normTime(r.debut)) && C.isTime(C.normTime(r.fin))).map((r) => {
      const a = C.toMin(C.normTime(r.debut)), b = C.toMin(C.normTime(r.fin)), z = String(r.zone || "ZP").toUpperCase(), span = b - a;
      const h1 = span > 360 ? Math.round((span - 30) / 2 / 30) * 30 : span;
      const segs = span > 360 ? [{ s: C.fromMin(a), e: C.fromMin(a + h1), z }, { s: C.fromMin(a + h1 + 30), e: C.fromMin(b), z }] : [{ s: C.fromMin(a), e: C.fromMin(b), z }];
      return { emp: r.id, date: r.date, segs, office: !!r.bureau };
    });
    const rulesOverride = {};
    for (const r of (data && data.regles) || []) {
      if (!ok(r.id)) continue;
      const o = rulesOverride[r.id] = rulesOverride[r.id] || {};
      if (r.zone === "ZP" || r.zone === "ZR") { o.weekZone = r.zone; o.zoneFlex = false; }
      if (r.service === "matin" || r.service === "soir") { o.prefers = r.service; o.shiftFlex = false; }
      if (r.fin_max && C.isTime(C.normTime(r.fin_max))) o.maxEnd = C.normTime(r.fin_max);
    }
    this.previewGeneration({ ...base, unavailable, fixed, rulesOverride, conditions: { text, compris: (data && data.compris) || [], nonCompris: (data && data.non_compris) || [] } });
  };
  App.previewGeneration = function (opts) {
    const s = this.state;
    const weeks = []; for (let m = C.mondayOf(opts.from); m <= opts.to; m = C.addDays(m, 7)) weeks.push(m);
    const results = [];
    let tmp = s;
    for (const m of weeks) {
      const exists = C.getWeek(s, m) && C.getWeek(s, m).shifts.some((x) => x.date >= opts.from && x.date <= opts.to);
      if (exists && !opts.overwrite) { results.push({ monday: m, skipped: true }); continue; }
      const g = C.generateWeek(tmp, m, { employees: opts.employees, from: opts.from > m ? opts.from : m, to: opts.to < C.addDays(m, 6) ? opts.to : C.addDays(m, 6), unavailable: opts.unavailable, season: opts.season, fixed: opts.fixed, rulesOverride: opts.rulesOverride, now: new Date().toISOString() });
      if (exists) { g.week.status = "brouillon"; }
      tmp = { ...tmp, weeks: { ...tmp.weeks, [m]: g.week } };
      results.push({ monday: m, week: g.week, report: g.report, exists });
    }
    const todo = results.filter((r) => !r.skipped);
    const body = h("div", { class: "stack" },
      h("p", { class: "muted small" }, "Proposition non enregistrée. Vérifiez puis enregistrez en brouillon : la validation se fait ensuite semaine par semaine."),
      opts.conditions ? h("section", { class: "card flat" }, h("h3", {}, "Vos conditions"),
        h("ul", { class: "cond-list" }, opts.conditions.compris.map((c) => h("li", {}, "✓ ", c))),
        opts.conditions.nonCompris.length ? h("div", { class: "banner small" }, "Pas compris (non appliqué) : ", opts.conditions.nonCompris.join(" ; ")) : null) : null,
      results.map((r) => h("section", { class: "card flat" },
        h("div", { class: "row between" }, h("h3", {}, `Semaine du ${C.fmtWeek(r.monday)}`), r.skipped ? h("span", { class: "chip" }, "Déjà remplie : non modifiée") : h("span", { class: "chip info" }, `${r.report.placed} créneaux`)),
        r.skipped ? null : h("div", { class: "stack", style: { gap: "6px", "margin-top": "8px" } },
          (() => { // Qui travaille : chacun avec ses jours et ses heures
            const ids = (opts.employees || s.employees.map((e) => e.id)).filter((id) => { const e = C.empById(s, id); return e && e.active !== false; });
            const tmpS = { ...s, weeks: { ...s.weeks, [r.monday]: r.week } };
            const rows = ids.map((id) => { const mine = r.week.shifts.filter((x) => x.emp === id && x.date >= opts.from && x.date <= opts.to); const e = C.empById(s, id); return { id, n: mine.length, min: mine.reduce((a, x) => a + C.shiftMinutes(x.segs), 0), cours: C.weekCourseMinutes(tmpS, r.monday, id), cj: C.weekDates(r.monday).filter((d) => !mine.some((x) => x.date === d) && C.courseMinutesOn(tmpS, e, d) > 0).length }; });
            const zero = rows.filter((x) => !x.n && !x.cj);
            return h("div", { class: "gen-who" }, h("b", { class: "small" }, zero.length ? `${rows.length - zero.length} personne(s) sur ${rows.length} ont des horaires :` : `Tout le monde a son poste et ses horaires (${rows.length} personnes) :`),
              h("div", { class: "row", style: { "flex-wrap": "wrap", gap: "6px", "margin-top": "6px" } }, rows.map((x) => h("span", { class: `chip ${x.n ? "ok" : x.cj ? "cours" : "err"}` }, `${empName(s, x.id)} · ${x.n ? `${x.n} j · ${C.fmtHours(x.min)}` : x.cj ? "CFA toute la semaine" : "aucun horaire"}${x.n && x.cj ? ` + ${x.cj} j de CFA` : ""}`))),
              (r.report.tooManyOff || []).map((x) => h("div", { class: "issue alerte" }, h("span", { class: "ico" }, "!"), h("span", { class: "small" }, `${empName(s, x.emp)} : ${x.reason}.`))),
              zero.length ? h("p", { class: "small muted", style: { "margin-top": "6px" } }, "Sans horaire : absent(e) toute la période, zone de travail non renseignée dans sa fiche, ou aucune place possible avec les règles (voir les alertes après enregistrement).") : null);
          })(),
          r.report.notPlaced.filter((n) => !n.trim).length ? h("div", {}, h("b", { class: "small" }, `${r.report.notPlaced.filter((n) => !n.trim).length} poste(s) non attribué(s) :`), r.report.notPlaced.filter((n) => !n.trim).map((n) => h("div", { class: "issue alerte" }, h("span", { class: "ico" }, "?"), h("span", { class: "small" }, `${empName(s, n.emp)} · ${C.fmtDate(n.date, "day")} ${C.segLabel(n.segs)} — ${n.reason}. `, n.candidates.length ? `Remplaçants possibles : ${n.candidates.map((c) => c.name).join(", ")}.` : "Aucun remplaçant possible. Ce qui bloque :", n.candidates.length || !(n.blockers || []).length ? null : h("ul", { class: "blockers" }, n.blockers.map((b) => h("li", {}, h("b", {}, b.reason), ` : ${b.names.join(", ")}`))))))) : h("p", { class: "small", style: { color: "var(--ok)" } }, "Tous les postes du modèle sont attribués."),
(() => { const st = r.report.issues.filter((i) => i.code === "STAFF_MIN" || i.code === "STAFF_MAX"); return st.length ? h("div", {}, h("b", { class: "small" }, "Nombre de personnes :"), st.map((i) => h("div", { class: "issue alerte" }, h("span", { class: "ico" }, "👥"), h("span", {}, i.msg)))) : null; })(),
                    (() => { const e = r.report.issues.filter((i) => i.level === "erreur"); const a = r.report.issues.filter((i) => i.level === "alerte" && i.code !== "UNCOVERED"); return h("p", { class: "small muted" }, `${e.length} erreur(s), ${a.length} alerte(s) à vérifier après enregistrement.`); })()))));
    openDialog({ title: "Proposition de planning", wide: true, body, actions: [{ label: "Fermer" }, { label: `Enregistrer ${todo.length} semaine(s) en brouillon`, primary: true, disabled: !todo.length, onClick: async () => {
      for (const r of todo) if (r.exists) await this.saveVersion(r.monday, "Avant régénération");
      const res = await this.commit(todo.map((r) => ({ type: "putWeek", monday: r.monday, week: r.week })), { source: "générateur", summary: `Génération : ${todo.map((r) => C.fmtDate(r.monday, "short")).join(", ")}` });
      if (res.ok) { this.ui.monday = todo[0].monday; this.go("week"); toast("Planning généré en brouillon."); }
      return res.ok;
    } }] });
  };

  // ---------- Validation ----------
  App.openValidate = function () {
    const monday = this.ui.monday, w = C.getWeek(this.state, monday);
    if (w && w.status === "validé") { this.commit([{ type: "setWeekStatus", monday, status: "brouillon" }]); return; }
    const iss = C.validateWeek(this.state, monday);
    const errs = iss.filter((i) => i.level === "erreur"), alerts = iss.filter((i) => i.level === "alerte");
    const ack = h("input", { type: "checkbox", id: "val-ack" });
    const d = openDialog({ title: `Valider la semaine du ${C.fmtWeek(monday)}`, body: h("div", { class: "stack" },
      errs.length ? h("div", {}, h("p", { style: { color: "var(--danger)" } }, `${errs.length} erreur(s) bloquante(s) : corrigez-les avant de valider.`), errs.map((i) => h("div", { class: "issue erreur" }, h("span", { class: "ico" }, "!"), h("span", { class: "small" }, i.msg)))) : h("p", { style: { color: "var(--ok)" } }, "Aucune erreur bloquante."),
      alerts.length ? h("div", {}, h("p", {}, `${alerts.length} alerte(s) à vérifier :`), alerts.map((i) => h("div", { class: "issue alerte" }, h("span", { class: "ico" }, "?"), h("span", { class: "small" }, i.msg)))) : null,
      alerts.length && !errs.length ? h("label", { class: "check" }, ack, "J'ai vérifié ces alertes") : null),
      actions: [{ label: "Fermer" }, { label: "Valider la semaine", primary: true, disabled: !!errs.length, onClick: async () => {
        if (alerts.length && !ack.checked) { toast("Cochez « J'ai vérifié ces alertes ».", "err"); return false; }
        const r = await this.commit([{ type: "setWeekStatus", monday, status: "validé", acknowledge: true }], { summary: `Semaine du ${C.fmtWeek(monday)} validée` });
        if (r.ok) { await this.saveVersion(monday, "Semaine validée"); toast("Semaine validée."); }
        return r.ok;
      } }] });
    void d;
  };

  // ---------- Mois ----------
  SCREENS.month = { title: "Planning du mois", render() {
    const s = this.state, [y, m] = this.ui.month.split("-").map(Number), today = this.today();
    const first = `${this.ui.month}-01`;
    const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const start = C.mondayOf(first);
    const end = C.addDays(C.mondayOf(`${this.ui.month}-${String(last).padStart(2, "0")}`), 6);
    const cells = [];
    const issuesOf = {}; // une vérification par semaine, pas par jour
    const weekIssues = (mo) => issuesOf[mo] || (issuesOf[mo] = this.vw(s, mo));
    for (let d = start; d <= end; d = C.addDays(d, 1)) {
      const w = C.getWeek(s, C.mondayOf(d));
      const shifts = w ? w.shifts.filter((x) => x.date === d) : [];
      const byZone = {}; for (const x of shifts) for (const z of new Set(x.segs.map((g) => g.z))) byZone[z] = (byZone[z] || 0) + 1;
      const cours = s.employees.filter((e) => C.calStatus(s, e, d) === "formation");
      const abs = s.employees.filter((e) => C.absencesOn(s, e.id, d).length);
      const errs = shifts.length ? weekIssues(C.mondayOf(d)).filter((i) => i.date === d && i.level === "erreur").length : 0;
      cells.push(h("button", { type: "button", class: `mday${d.slice(0, 7) !== this.ui.month ? " out" : ""}${d === today ? " today" : ""}`, onClick: () => { this.ui.monday = C.mondayOf(d); this.ui.day = d; this.ui.view = "day"; this.go("week"); }, "aria-label": `${C.fmtDate(d, "day")} : ${shifts.length} personne(s)` },
        h("div", { class: "row between" }, h("span", { class: "n" }, Number(d.slice(8))), w && w.status === "validé" && C.dow(d) === 0 ? h("span", { class: "chip ok", style: { padding: "0 6px" } }, "✓") : null, errs ? h("span", { class: "chip err", style: { padding: "0 6px" } }, "!") : null),
        h("div", { class: "bars" },
          s.zones.filter((z) => byZone[z.id]).map((z) => h("span", { class: `bar blk ${zoneStyle(s, z.id).cls}`, style: { "--z": z.color } }, `${z.short} ${byZone[z.id]}`)),
          cours.length ? h("span", { class: "bar tag-cours", title: cours.map((e) => e.name).join(", ") }, `CFA ${cours.length}`) : null,
          abs.length ? h("span", { class: "bar tag-abs", title: abs.map((e) => e.name).join(", ") }, `Abs. ${abs.length}`) : null)));
    }
    const monthDays = Array.from({ length: last }, (_, i) => `${this.ui.month}-${String(i + 1).padStart(2, "0")}`);
    const hours = s.employees.map((e) => ({ e, h: C.hoursSummary(s, e.id, monthDays[0], monthDays[monthDays.length - 1]) })).filter((x) => x.h.total || x.h.planned || x.e.active !== false);
    const exportHours = () => {
      const lines = [["Mois", "Prénom", "Jours planifiés", "Heures prévues", "Heures sup", "Journées en plus", "Retards", "Total réel"].join(";")];
      for (const x of hours) lines.push([this.ui.month, x.e.name, x.h.workedDays + x.h.extraDayCount, C.hoursDecimal(x.h.planned), C.hoursDecimal(x.h.extra), C.hoursDecimal(x.h.extraDays), C.hoursDecimal(x.h.late), C.hoursDecimal(x.h.total)].map((v) => String(v).replace(".", ",")).join(";"));
      saveFile(`heures-${this.ui.month}.csv`, new Blob(["\ufeff" + lines.join("\r\n") + "\r\n"], { type: "text/csv;charset=utf-8" }));
    };
    const move = (n) => { const d = new Date(Date.UTC(y, m - 1 + n, 1)); this.ui.month = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`; this.render(); };
    const recent = lastMonths(today, 3);
    const hasShifts = monthDays.some((d) => { const w = C.getWeek(s, C.mondayOf(d)); return w && w.shifts.some((x) => x.date === d); });
    return h("div", { class: "stack", style: { gap: "16px" } },
      h("div", { class: "row" }, recent.map((k, i) => h("button", { type: "button", class: "btn sm" + (k === this.ui.month ? " primary" : ""), onClick: () => { this.ui.month = k; this.render(); } }, i === 0 ? "Ce mois-ci" : monthName(k)))),
      !hasShifts ? h("div", { class: "banner info small" }, this.ui.month < today.slice(0, 7) ? `Aucun planning enregistré pour ${monthName(this.ui.month)}. L'appli garde tous les plannings saisis, sans limite de durée, mais elle ne contient rien avant le 19/10/2026 : envoyez les photos des plannings de ce mois à Claude pour les ajouter, ou importez un CSV (écran Importation).` : `Aucun planning enregistré pour ${monthName(this.ui.month)}.`) : null,
      h("div", { class: "week-head" }, h("div", { class: "when" }, iconBtn("left", "Mois précédent", () => move(-1)), iconBtn("right", "Mois suivant", () => move(1))), h("h1", { style: { "text-transform": "capitalize" } }, `${C.MONTHS[m - 1]} ${y}`),
        iconBtn("download", "Télécharger le planning du mois en PDF", () => { const ms = []; for (let d = start; d <= end; d = C.addDays(d, 7)) ms.push(d); this.downloadPDF(ms, `planning-${this.ui.month}.pdf`); }, { class: "icon-btn dl-btn", id: "dl-month" }),
        h("div", { style: { flex: "1" } }), Store.canWrite ? btn([icon("wand"), "Générer le mois"], () => { this.ui.monday = C.mondayOf(first); this.openGenerate(); }, "sm primary") : null),
      legend(s),
      h("div", { class: "month" }, C.DAYS_SHORT.map((d) => h("div", { class: "dh" }, d)), cells),
      h("section", { class: "card" }, h("div", { class: "row between" }, h("h2", {}, "Heures du mois"), btn("Exporter (CSV)", exportHours, "sm ghost")),
        h("p", { class: "small muted" }, "Touchez un prénom pour voir le détail et ajouter des heures sup, une journée en plus ou un retard."),
        h("div", { class: "t-wrap" }, h("table", { class: "t" }, h("thead", {}, h("tr", {}, h("th", {}, "Personne"), h("th", {}, "Jours"), h("th", {}, "Prévu"), h("th", {}, "Heures sup"), h("th", {}, "Jours en plus"), h("th", {}, "Retards"), h("th", {}, "Total"))),
        h("tbody", {}, hours.map((x) => h("tr", {},
          h("td", {}, h("button", { type: "button", class: "name-btn inline", onClick: () => this.openPerson(x.e.id, "month") }, x.e.name)),
          h("td", { class: "num" }, x.h.workedDays + x.h.extraDayCount),
          h("td", { class: "num" }, C.fmtHours(x.h.planned)),
          h("td", { class: "num", style: { color: x.h.extra ? "var(--ok)" : "" } }, x.h.extra ? "+" + C.fmtHours(x.h.extra) : "—"),
          h("td", { class: "num", style: { color: x.h.extraDays ? "var(--ok)" : "" } }, x.h.extraDays ? `+${C.fmtHours(x.h.extraDays)} (${x.h.extraDayCount} j)` : "—"),
          h("td", { class: "num", style: { color: x.h.late ? "var(--danger)" : "" } }, x.h.late ? "−" + C.fmtHours(x.h.late) : "—"),
          h("td", { class: "num" }, h("b", {}, C.fmtHours(x.h.total))))))))));
  } };

  // ---------- Heures par personne (semaine ou mois) ----------
  SCREENS.hours = { title: "Heures par personne", render() {
    const s = this.state, mode = this.ui.hoursMode;
    const monday = this.ui.hoursMonday || this.ui.monday;
    const month = this.ui.hoursMonth || this.ui.month;
    let from, to, label;
    if (mode === "week") { from = monday; to = C.addDays(monday, 6); label = C.fmtWeek(monday); }
    else { const [y, m] = month.split("-").map(Number); from = `${month}-01`; to = `${month}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, "0")}`; label = monthName(month); }
    const move = (n) => {
      if (mode === "week") this.ui.hoursMonday = C.addDays(monday, 7 * n);
      else { const [y, m] = month.split("-").map(Number); const d = new Date(Date.UTC(y, m - 1 + n, 1)); this.ui.hoursMonth = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`; }
      this.render();
    };
    const contract = (s.settings.contractHours || 35) * 60;
    const rows = s.employees.map((e) => ({ e, x: C.hoursSummary(s, e.id, from, to) })).filter((r) => r.e.active !== false || r.x.total || r.x.planned);
    const sum = (k) => rows.reduce((a, r) => a + r.x[k], 0);
    const hasCourse = rows.some((r) => r.x.course);
    const exportCSV = () => {
      const lines = [["Période", "Prénom", "Jours", "Heures prévues", "Heures sup", "Journées en plus", "Retards", "Total travail", "Cours CFA", "Total avec cours"].join(";")];
      for (const r of rows) lines.push([label, r.e.name, r.x.workedDays + r.x.extraDayCount, C.hoursDecimal(r.x.planned), C.hoursDecimal(r.x.extra), C.hoursDecimal(r.x.extraDays), C.hoursDecimal(r.x.late), C.hoursDecimal(r.x.total), C.hoursDecimal(r.x.course), C.hoursDecimal(r.x.total + r.x.course)].map((v) => String(v).replace(".", ",")).join(";"));
      saveFile(`heures-${mode === "week" ? monday : month}.csv`, new Blob(["\ufeff" + lines.join("\r\n") + "\r\n"], { type: "text/csv;charset=utf-8" }));
    };
    const plus = (v) => (v ? "+" + C.fmtHours(v) : "—"), minus = (v) => (v ? "−" + C.fmtHours(v) : "—");
    return h("div", { class: "stack", style: { gap: "16px" } },
      h("div", { class: "week-head" },
        h("div", { class: "seg-ctl", role: "group", "aria-label": "Période" }, [["week", "Semaine"], ["month", "Mois"]].map(([k, l]) => h("button", { type: "button", "aria-pressed": String(mode === k), onClick: () => { this.ui.hoursMode = k; this.render(); } }, l))),
        h("div", { class: "when" }, iconBtn("left", "Période précédente", () => move(-1)), iconBtn("right", "Période suivante", () => move(1))),
        h("h1", { style: { "text-transform": mode === "month" ? "capitalize" : "none" } }, label),
        h("div", { style: { flex: "1" } }),
        btn([icon("download"), "CSV"], exportCSV, "sm")),
      h("div", { class: "kpis" },
        h("div", { class: "kpi" }, h("b", {}, C.fmtHours(sum("total"))), h("span", {}, "heures travaillées (équipe)")),
        h("div", { class: "kpi" }, h("b", { style: { color: sum("extra") + sum("extraDays") ? "var(--ok)" : "" } }, plus(sum("extra") + sum("extraDays"))), h("span", {}, "heures sup et jours en plus")),
        h("div", { class: "kpi" }, h("b", { style: { color: sum("late") ? "var(--danger)" : "" } }, minus(sum("late"))), h("span", {}, "retards"))),
      h("section", { class: "card", style: { padding: "0" } }, h("div", { class: "t-wrap" }, h("table", { class: "t" },
        h("thead", {}, h("tr", {}, h("th", {}, "Personne"), h("th", {}, "Jours"), h("th", {}, "Prévu"), h("th", {}, "Sup"), h("th", {}, "Retards"), h("th", {}, "Total"), hasCourse ? h("th", {}, "Cours CFA") : null, mode === "week" ? h("th", {}, "Écart contrat") : null)),
        h("tbody", {}, rows.map((r) => h("tr", {},
          h("td", {}, h("button", { type: "button", class: "name-btn inline", onClick: () => this.openPerson(r.e.id, mode) }, r.e.name)),
          h("td", { class: "num" }, r.x.workedDays + r.x.extraDayCount),
          h("td", { class: "num" }, C.fmtHours(r.x.planned)),
          h("td", { class: "num", style: { color: r.x.extra + r.x.extraDays ? "var(--ok)" : "" } }, plus(r.x.extra + r.x.extraDays)),
          h("td", { class: "num", style: { color: r.x.late ? "var(--danger)" : "" } }, minus(r.x.late)),
          h("td", { class: "num" }, h("b", {}, C.fmtHours(r.x.total))),
          hasCourse ? h("td", { class: "num" }, r.x.course ? h("span", { class: "chip cours" }, C.fmtHours(r.x.course)) : "—") : null,
          mode === "week" ? (() => { const t = r.x.total + r.x.course, contract = (r.e.contractHours || s.settings.contractHours || 35) * 60; return h("td", { class: "num small", title: r.x.course ? `${C.fmtHours(r.x.total)} de travail + ${C.fmtHours(r.x.course)} de cours` : "", style: { color: t > contract ? "var(--ok)" : t < contract ? "var(--fg-2)" : "" } }, t === contract ? "✓" : `${t > contract ? "+" : "−"}${C.fmtHours(Math.abs(t - contract))}`); })() : null)))))),
      h("p", { class: "small muted" }, hasCourse ? "Pour les alternants, l'écart compte les heures de cours au CFA : cours + travail = contrat. Touchez un prénom pour le détail jour par jour et pour ajouter des heures sup, une journée en plus ou un retard." : "Touchez un prénom pour le détail jour par jour et pour ajouter des heures sup, une journée en plus ou un retard."));
  } };

  // ---------- Calendrier des alternants ----------
  SCREENS.alternants = { title: "Calendrier alternants", render() {
    const s = this.state, today = this.today();
    const cal = s.calendars.find((c) => c.id === this.ui.calId) || s.calendars[0];
    if (!cal) return h("div", { class: "empty" }, "Aucun calendrier d'alternance. ", btn("Importer", () => this.go("import"), "primary"));
    this.ui.calId = cal.id;
    const alts = s.employees.filter((e) => e.role === "alternant");
    const months = Object.keys(cal.months).sort();
    const order = ["E", "P", "W", "F", "?"];
    const edit = this.ui.calEdit && Store.canWrite;
    const stats = { E: 0, P: 0, F: 0 };
    for (const k of months) for (const c of cal.months[k]) if (stats[c] != null) stats[c]++;
    return h("div", { class: "stack", style: { gap: "16px" } },
      h("div", { class: "row between" }, h("div", { class: "stack", style: { gap: "2px" } }, h("h1", {}, cal.name), h("span", { class: "muted small" }, `${C.fmtDate(cal.from, "num")} → ${C.fmtDate(cal.to, "num")} · ${stats.P} jours de formation, ${stats.E} jours en entreprise`)),
        h("div", { class: "row" }, s.calendars.length > 1 ? h("select", { class: "input", onChange: (e) => { this.ui.calId = e.target.value; this.render(); } }, s.calendars.map((c) => h("option", { value: c.id, selected: c.id === cal.id }, c.name))) : null,
          Store.canWrite ? btn(edit ? "Terminer" : "Corriger des jours", () => { this.ui.calEdit = !this.ui.calEdit; this.render(); }, edit ? "primary sm" : "sm") : null)),
      h("div", { class: "card" }, h("h3", {}, "Alternants rattachés"), h("div", { class: "list" }, alts.map((e) => h("div", { class: "item" }, h("b", { class: "grow" }, e.name, e.aliasNote ? h("div", { class: "small muted", style: { "font-weight": "400" } }, e.aliasNote) : null),
        Store.canWrite ? h("select", { class: "input", style: { width: "auto" }, "aria-label": `Calendrier de ${e.name}`, onChange: (ev) => this.commit([{ type: "updateEmployee", id: e.id, patch: { calendarId: ev.target.value || null } }]) }, h("option", { value: "" }, "Aucun (statut inconnu)"), s.calendars.map((c) => h("option", { value: c.id, selected: c.id === e.calendarId }, c.name))) : h("span", {}, (s.calendars.find((c) => c.id === e.calendarId) || {}).name || "Aucun"))))),
      cal.timetable ? (() => {
        const tt = cal.timetable.days || {};
        const dur = (l) => (l || []).reduce((a, [x, y]) => a + C.toMin(y) - C.toMin(x), 0);
        const total = [0, 1, 2, 3, 4, 5, 6].reduce((a, d) => a + dur(tt[d]), 0);
        return h("div", { class: "card" }, h("div", { class: "row between" }, h("h3", {}, "Horaires de cours"), h("span", { class: "chip cours" }, `${C.fmtHours(total)} par semaine complète`)),
          h("div", { class: "list", style: { "margin-top": "8px" } }, [0, 1, 2, 3, 4, 5, 6].filter((d) => (tt[d] || []).length).map((d) => h("div", { class: "item" }, h("b", { class: "grow" }, C.DAYS[d]), h("span", {}, tt[d].map(([x, y]) => `${x}–${y}`).join(" · ")), h("span", { class: "small muted", style: { "min-width": "48px", "text-align": "right" } }, C.fmtHours(dur(tt[d])))))),
          h("p", { class: "small muted", style: { "margin-top": "8px" } }, `${cal.timetable.source || "Emploi du temps du CFA"}. Appliqués à chaque jour rose du calendrier.${cal.timetable.lunch ? ` Pause déjeuner ${cal.timetable.lunch[0]}–${cal.timetable.lunch[1]} tous les midis (non comptée, pas de travail sur ce créneau).` : ""} Cours + travail = ${s.settings.contractHours || 35} h par semaine ; on peut travailler un jour de cours en dehors de ces heures, jamais pendant.`));
      })() : null,
      h("div", { class: "legend" }, h("span", {}, h("span", { class: "yday E", style: { width: "18px" } }, ""), "Entreprise"), h("span", {}, h("span", { class: "yday P", style: { width: "18px" } }, ""), "Formation CFA"), h("span", {}, h("span", { class: "yday W", style: { width: "18px" } }, ""), "Week-end (pas de cours)"), h("span", {}, h("span", { class: "yday F", style: { width: "18px" } }, ""), "Férié"), h("span", {}, h("span", { class: "yday Q", style: { width: "18px" } }, ""), "Inconnu")),
      edit ? h("p", { class: "banner info small" }, "Touchez un jour pour changer son statut : Entreprise → Formation → Week-end → Férié → Inconnu. Chaque changement est enregistré dans l'historique.") : null,
      h("div", { class: "yeargrid" + (edit ? " editing" : "") }, months.map((k) => {
        const [y, m] = k.split("-").map(Number);
        const str = cal.months[k];
        const pad = C.dow(`${k}-01`);
        return h("div", { class: "ymonth" }, h("h3", {}, `${C.MONTHS[m - 1]} ${y}`), h("div", { class: "days" },
          C.DAYS_SHORT.map((d) => h("span", { class: "tiny muted", style: { "text-align": "center" } }, d[0])),
          Array.from({ length: pad }, () => h("span", { class: "yday blank" })),
          Array.from(str).map((c, i) => {
            const date = `${k}-${String(i + 1).padStart(2, "0")}`;
            return h("button", { type: "button", class: `yday ${c === "?" ? "Q" : c}${date === today ? " today" : ""}`, title: `${C.fmtDate(date, "day")} : ${C.CAL_LABELS[C.CAL_CODES[c]]}`, disabled: !edit ? true : null, onClick: () => { const next = order[(order.indexOf(c) + 1) % order.length]; this.commit([{ type: "setCalendarDay", calId: cal.id, date, code: next }], { impactTitle: "Créneaux sur un jour de formation" }); } }, i + 1);
          })));
      })),
      h("p", { class: "small muted" }, cal.note || ""));
  } };

  // Le planning s'adapte à une absence : journée entière → créneau libéré (poste à pourvoir) ;
  // plage horaire → le créneau est coupé autour de l'absence.
  App.addAbsenceAndAdapt = async function (absence, summary) {
    const r = await this.commit([{ type: "addAbsence", absence }], { summary, noImpacts: true });
    if (!r.ok) return r;
    const s = this.state, to = absence.to || absence.from, partial = absence.s && absence.e;
    const ops = [], done = [];
    for (const w of Object.values(s.weeks)) for (const sh of w.shifts) {
      if (sh.emp !== absence.emp || sh.date < absence.from || sh.date > to) continue;
      const reason = `${absence.label || C.ABSENCE_TYPES[absence.type]}${partial ? ` ${absence.s}–${absence.e}` : ""}`;
      if (!partial) { ops.push({ type: "removeShift", emp: sh.emp, date: sh.date, vacate: reason }); done.push(`${C.fmtDate(sh.date, "short")} libéré`); continue; }
      const x = C.toMin(absence.s), y = C.toMin(absence.e);
      const pieces = [];
      for (const g of sh.segs) {
        const [a, b] = [C.toMin(g.s), C.toMin(g.e)];
        if (b <= x || a >= y) { pieces.push(g); continue; }
        if (a < x && x - a >= 15) pieces.push({ ...g, e: C.fromMin(x) });
        if (b > y && b - y >= 15) pieces.push({ ...g, s: C.fromMin(y) });
      }
      if (C.segKey(pieces) === C.segKey(sh.segs)) continue;
      if (!pieces.length) { ops.push({ type: "removeShift", emp: sh.emp, date: sh.date, vacate: reason }); done.push(`${C.fmtDate(sh.date, "short")} libéré`); }
      else { ops.push({ type: "setShift", emp: sh.emp, date: sh.date, segs: pieces.map(({ s: a, e, z }) => ({ s: a, e, z })), note: sh.note || "" }); done.push(`${C.fmtDate(sh.date, "short")} : ${pieces.map((g) => `${g.s}–${g.e}`).join(", ")}`); }
    }
    if (ops.length) {
      const r2 = await this.commit(ops, { summary: `Planning adapté à l'absence (${empName(s, absence.emp)})`, allowErrors: true, quiet: true, noImpacts: true });
      if (r2.ok) toast(`Planning adapté : ${done.join(" · ")}.${done.some((t) => /libéré/.test(t)) ? " Les postes libérés sont dans « Postes à pourvoir »." : ""}`);
    }
    return r;
  };

  // Accueil : passagers attendus aujourd'hui (total + 3 créneaux) et les jours suivants.
  App.paxCard = function (today) {
    const s = this.state, p = C.paxOf(s, today), slots = C.paxSlots(s, today), st = s.settings;
    const next = Array.from({ length: 6 }, (_, i) => C.addDays(today, i + 1)).map((d) => ({ d, p: C.paxOf(s, d) })).filter((x) => x.p);
    if (!p && !next.length) return null;
    const fmt = (n) => (n == null ? "—" : n.toLocaleString("fr-FR"));
    const hot = (n) => n != null && n > st.paxThreshold;
    return h("section", { class: "card pax-card" },
      h("div", { class: "row between" }, h("h2", {}, "✈︎ Passagers attendus aujourd'hui"), p ? h("span", { class: "pax-total" }, fmt(p.total)) : h("span", { class: "muted" }, "non renseigné")),
      p && p.slots ? h("div", { class: "pax-slots" }, slots.map((sl) => { const n = p[sl.k]; return h("div", { class: "pax-slot" + (hot(n) && sl.k !== "a" ? " hot" : "") },
        h("span", { class: "small muted" }, `${sl.label} · ${sl.s} – ${sl.e === "fermeture" ? "fermeture" : sl.e}`), h("b", {}, fmt(n)),
        hot(n) && sl.k !== "a" ? h("span", { class: "tiny" }, `${st.paxStaff} en ${st.paxZone}`) : null); })) : null,
      next.length ? h("div", { class: "pax-next" }, next.map((x) => h("button", { type: "button", class: "pax-chip", title: x.p.slots ? `Matin ${fmt(x.p.m)} · entre-deux ${fmt(x.p.a)} · soir ${fmt(x.p.s)}` : "", onClick: () => { this.ui.monday = C.mondayOf(x.d); this.go("week"); } },
        h("span", { class: "tiny muted" }, C.fmtDate(x.d, "short")), h("b", {}, fmt(x.p.total))))) : null);
  };

  // Passagers d'un jour : 3 créneaux (matin, entre-deux, soir), modifiables.
  App.paxEditor = function (date, onSaved) {
    const p = C.paxOf(this.state, date), slots = C.paxSlots(this.state, date);
    const vals = p ? [p.slots ? p.m : p.total, p.a ?? 0, p.slots ? p.s : 0] : ["", "", ""];
    const ins = slots.map((sl, i) => h("input", { type: "number", class: "input", min: "0", max: "99999", step: "10", placeholder: "—", value: p ? vals[i] : "", "aria-label": `Passagers ${sl.label}` }));
    const total = h("b", {});
    const sum = () => { total.textContent = ins.some((x) => x.value !== "") ? `${ins.reduce((a, x) => a + (Number(x.value) || 0), 0)} passagers` : "—"; };
    const save = async () => {
      sum();
      const pax = { ...(this.state.settings.passengers || {}) };
      if (ins.every((x) => x.value === "")) delete pax[date]; else pax[date] = ins.map((x) => Number(x.value) || 0);
      const r = await this.commit([{ type: "setSettings", patch: { passengers: pax } }], { quiet: true, summary: `Passagers ${C.fmtDate(date, "short")} : ${ins.map((x) => x.value || 0).join(" / ")}` });
      if (r.ok && onSaved) onSaved();
    };
    ins.forEach((x) => x.addEventListener("change", save));
    sum();
    return h("div", { class: "pax-edit" }, slots.map((sl, i) => h("label", { class: "f" }, `${sl.label} (${sl.s}–${sl.e === "fermeture" ? "ferm." : sl.e})`, ins[i])), h("div", { class: "f" }, h("span", {}, "Total"), total));
  };

  // Toucher un jour : fixer le nombre de personnes voulu sur des plages horaires de ce jour.
  App.openDayStaffing = function (date) {
    const box = h("div", { class: "stack", style: { gap: "6px" } });
    const txt = (r) => `${r.s}–${r.e} · ${r.zone || "ZP + ZR"} · ${[r.min != null ? `au moins ${r.min}` : null, r.max != null ? `au plus ${r.max}` : null].filter(Boolean).join(", ")} personne(s)${r.from !== r.to ? ` (du ${C.fmtDate(r.from, "short")} au ${C.fmtDate(r.to, "short")})` : ""}`;
    const draw = () => {
      const list = (this.state.settings.staffing || []).filter((r) => date >= r.from && date <= r.to);
      box.replaceChildren(...(list.length ? list.map((r) => h("div", { class: "item" }, h("span", { class: "grow" }, "👥 ", txt(r)),
        iconBtn("close", "Retirer", async () => { const res = await this.commit([{ type: "setSettings", patch: { staffing: (this.state.settings.staffing || []).filter((x) => x.id !== r.id) } }], { quiet: true, summary: `Effectif retiré (${C.fmtDate(date, "short")})` }); if (res.ok) draw(); })))
        : [h("p", { class: "small muted" }, "Aucun nombre de personnes fixé ce jour-là.")]));
    };
    draw();
    const sIn = h("input", { type: "time", class: "input", id: "ds-s", value: "06:00" }), eIn = h("input", { type: "time", class: "input", id: "ds-e", value: "14:00" });
    const zone = h("select", { class: "input", id: "ds-zone" }, h("option", { value: "" }, "ZP + ZR"), this.state.zones.filter((z) => z.id !== "ADM").map((z) => h("option", { value: z.id }, z.short)));
    const mn = h("input", { type: "number", class: "input", id: "ds-min", min: "0", max: "30", placeholder: "—" }), mx = h("input", { type: "number", class: "input", id: "ds-max", min: "0", max: "30", placeholder: "—" });
    const every = h("input", { type: "checkbox", id: "ds-every" });
    // Raccourcis : la dernière heure avant la fermeture (ou la première après l'ouverture) de la zone, selon la saison.
    const preset = (kind) => {
      const z = zone.value || "ZR", oh = C.openingHours(this.state, z, date);
      if (!oh) { toast("Horaires d'ouverture inconnus pour cette zone.", "err"); return; }
      if (!zone.value) zone.value = z;
      if (kind === "close") { sIn.value = C.fromMin(C.toMin(oh.e) - 60); eIn.value = oh.e; } else { sIn.value = oh.s; eIn.value = C.fromMin(C.toMin(oh.s) + 60); }
      mn.focus();
    };
    const st = this.state.settings;
    const paxInfo = h("p", { class: "small muted" });
    const drawPax = () => {
      const rules = C.paxRules(this.state, date);
      paxInfo.textContent = rules.length ? `Plus de ${st.paxThreshold} passagers sur le créneau : ${rules.map((r) => `${r.min} en ${r.zone} de ${r.s} à ${r.e}`).join(", ")}.` : `Au-delà de ${st.paxThreshold} passagers : ${st.paxStaff} personnes en ${st.paxZone} le matin et le soir (une peut partir pour la fermeture jusqu'à ${st.paxCloseRelief} passagers).`;
    };
    drawPax();
    openDialog({ title: `Nombre de personnes · ${C.fmtDate(date, "day")}`, body: h("div", { class: "stack" },
      h("h3", {}, "✈︎ Passagers attendus"), this.paxEditor(date, () => drawPax()), paxInfo,
      box,
      h("h3", {}, "Ajouter"),
      h("div", { class: "row" }, h("span", { class: "small muted" }, "Raccourcis :"), btn("🌅 Ouverture", () => preset("open"), "sm"), btn("🌙 Fermeture", () => preset("close"), "sm")),
      h("div", { class: "form-grid" }, h("label", { class: "f" }, "De", sIn), h("label", { class: "f" }, "À", eIn), h("label", { class: "f" }, "Zone", zone)),
      h("div", { class: "form-grid" }, h("label", { class: "f" }, "Minimum de personnes", mn), h("label", { class: "f" }, "Maximum de personnes", mx)),
      h("label", { class: "check" }, every, `Aussi tous les ${C.DAYS[C.dow(date)].toLowerCase()}s des 8 prochaines semaines`),
      h("p", { class: "small muted" }, "Les manques et dépassements s'affichent dans « Points à vérifier » ; les remplaçants ne dépassent jamais le maximum.")),
      actions: [{ label: "Fermer" }, { label: "Ajouter", primary: true, onClick: async () => {
        const base = { s: sIn.value, e: eIn.value, zone: zone.value, min: mn.value === "" ? null : Number(mn.value), max: mx.value === "" ? null : Number(mx.value) };
        const dates = every.checked ? Array.from({ length: 9 }, (_, i) => C.addDays(date, 7 * i)) : [date];
        const rules = dates.map((d) => ({ id: C.uid("eff"), from: d, to: d, ...base }));
        const res = await this.commit([{ type: "setSettings", patch: { staffing: [...(this.state.settings.staffing || []), ...rules] } }], { quiet: true, summary: `Effectif ${C.fmtDate(date, "short")} ${base.s}–${base.e}` });
        if (res.ok) { mn.value = ""; mx.value = ""; draw(); toast("Nombre de personnes enregistré."); }
        return false;
      } }] });
  };

  // Ajout rapide d'une absence pour une personne (bouton « + » à côté de son prénom).
  App.openAbsenceDialog = function (empId, date) {
    const s = this.state, e = C.empById(s, empId);
    const d0 = date || this.today();
    const typeSel = h("select", { class: "input", id: "qa-type" }, Object.entries(C.ABSENCE_TYPES).filter(([k]) => k !== "fermeture").map(([k, v]) => h("option", { value: k, selected: k === "medical" }, v)));
    const label = h("input", { class: "input", id: "qa-label", maxlength: "60", placeholder: "Ex. : rendez-vous médecin" });
    const motif = h("select", { class: "input", id: "qa-motif" }, h("option", { value: "" }, "— Choisir un motif —"), Object.entries(C.ABSENCE_MOTIFS).map(([k, v]) => h("option", { value: k }, v)));
    motif.addEventListener("change", () => { if (motif.value === "cp") typeSel.value = "conges"; else if (motif.value) typeSel.value = typeSel.value === "conges" ? "arret" : typeSel.value; });
    const from = h("input", { type: "date", class: "input", id: "qa-from", value: d0 }), to = h("input", { type: "date", class: "input", id: "qa-to", value: d0 });
    from.addEventListener("change", () => { if (to.value < from.value) to.value = from.value; });
    const allDay = h("input", { type: "checkbox", id: "qa-allday" });
    const sIn = h("input", { type: "time", class: "input", id: "qa-s", value: "09:00" }), eIn = h("input", { type: "time", class: "input", id: "qa-e", value: "11:00" });
    allDay.addEventListener("change", () => { sIn.disabled = eIn.disabled = allDay.checked; });
    openDialog({ title: `Absence de ${e.name}`, body: h("div", { class: "stack" },
      h("div", { class: "form-grid" }, h("label", { class: "f" }, "Motif d'absence", motif), h("label", { class: "f" }, "Type", typeSel)),
      h("label", { class: "f" }, "Nom de l'absence (facultatif)", label),
      h("div", { class: "form-grid" }, h("label", { class: "f" }, "Du", from), h("label", { class: "f" }, "Au (inclus)", to)),
      h("div", { class: "form-grid" }, h("label", { class: "f" }, "Absent(e) de", sIn), h("label", { class: "f" }, "à", eIn)),
      h("label", { class: "check" }, allDay, "Toute la journée"),
      h("p", { class: "small muted" }, "Sur une plage horaire, la personne reste planifiable en dehors de ces heures.")),
      actions: [{ label: "Annuler" }, { label: "Ajouter l'absence", primary: true, onClick: async () => {
        if (!allDay.checked && !(sIn.value && eIn.value && eIn.value > sIn.value)) { toast("Indiquez une plage horaire (début avant la fin).", "err"); return false; }
        const r = await this.addAbsenceAndAdapt({ emp: empId, motif: motif.value || undefined, type: typeSel.value, from: from.value, to: to.value, label: label.value.trim(), note: "", ...(allDay.checked ? {} : { s: sIn.value, e: eIn.value }) }, `${e.name} : ${label.value.trim() || C.ABSENCE_TYPES[typeSel.value]}`);
        if (r.ok) toast("Absence ajoutée.");
        return r.ok;
      } }] });
  };

  // ---------- Congés et absences ----------
  SCREENS.absences = { title: "Congés et absences", render() {
    const s = this.state, today = this.today();
    const list = Object.values(s.absences).sort((a, b) => b.from.localeCompare(a.from));
    const upcoming = list.filter((a) => a.to >= today).reverse(), past = list.filter((a) => a.to < today);
    const empSel = h("select", { class: "input", id: "abs-emp" }, h("option", { value: "" }, "Choisir…"), s.employees.filter((e) => e.active !== false).map((e) => h("option", { value: e.id }, e.name)), h("option", { value: "*" }, "Toute l'équipe (fermeture)"));
    const typeSel = h("select", { class: "input", id: "abs-type" }, Object.entries(C.ABSENCE_TYPES).map(([k, v]) => h("option", { value: k }, v)));
    const from = h("input", { type: "date", class: "input", id: "abs-from", value: today }), to = h("input", { type: "date", class: "input", id: "abs-to", value: today });
    from.addEventListener("change", () => { if (to.value < from.value) to.value = from.value; });
    const note = h("input", { class: "input", id: "abs-note", maxlength: "300", placeholder: "Facultatif" });
    const label = h("input", { class: "input", id: "abs-label", maxlength: "60", placeholder: "Ex. : rendez-vous médecin, kiné…" });
    const motif = h("select", { class: "input", id: "abs-motif" }, h("option", { value: "" }, "— Choisir un motif —"), Object.entries(C.ABSENCE_MOTIFS).map(([k, v]) => h("option", { value: k }, v)));
    motif.addEventListener("change", () => { if (motif.value === "cp") typeSel.value = "conges"; });
    const allDay = h("input", { type: "checkbox", id: "abs-allday", checked: true });
    const absS = h("input", { type: "time", class: "input", id: "abs-s", value: "09:00", disabled: true }), absE = h("input", { type: "time", class: "input", id: "abs-e", value: "11:00", disabled: true });
    allDay.addEventListener("change", () => { absS.disabled = absE.disabled = allDay.checked; });
    const row = (a) => h("div", { class: "item" },
      h("div", { class: "grow" }, h("b", {}, empName(s, a.emp)), h("div", { class: "small muted" }, [a.motif ? C.ABSENCE_MOTIFS[a.motif] : null, a.label, C.ABSENCE_TYPES[a.type]].filter(Boolean).join(" · "), C.absPartial(a) ? ` · de ${a.s} à ${a.e}` : "", a.note ? ` · ${a.note}` : "")),
      h("span", { class: "small num" }, a.from === a.to ? C.fmtDate(a.from, "num") : `${C.fmtDate(a.from, "short")} → ${C.fmtDate(a.to, "num")}`),
      Store.canWrite ? iconBtn("close", "Supprimer cette absence", async () => { if (await confirmDialog("Supprimer cette absence ?", `${empName(s, a.emp)} · ${C.ABSENCE_TYPES[a.type]} du ${C.fmtDate(a.from, "num")} au ${C.fmtDate(a.to, "num")}.`, "Supprimer", true)) this.commit([{ type: "removeAbsence", id: a.id }]); }) : null);
    // Frise du mois
    const [y, m] = this.ui.absMonth.split("-").map(Number);
    const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const days = Array.from({ length: last }, (_, i) => `${this.ui.absMonth}-${String(i + 1).padStart(2, "0")}`);
    const moveM = (n) => { const d = new Date(Date.UTC(y, m - 1 + n, 1)); this.ui.absMonth = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`; this.render(); };
    const timeline = h("div", { class: "timeline" }, h("table", {},
      h("thead", {}, h("tr", {}, h("th", { class: "n" }, ""), days.map((d) => h("th", { class: C.dow(d) >= 5 ? "we" : "" }, Number(d.slice(8)))))),
      h("tbody", {}, s.employees.filter((e) => e.active !== false).map((e) => h("tr", {}, h("td", { class: "n" }, Store.canWrite ? h("button", { type: "button", class: "abs-plus", title: `Ajouter une absence pour ${e.name}`, onClick: () => this.openAbsenceDialog(e.id) }, "+") : null, e.name), days.map((d) => {
        const a = C.absencesOn(s, e.id, d)[0]; const c = C.calStatus(s, e, d) === "formation";
        return h("td", { class: `${a ? "a " + a.type + (C.absPartial(a) ? " partial" : "") : c ? "c" : ""}${C.dow(d) >= 5 && !a && !c ? " we" : ""}`, title: a ? `${e.name} : ${C.absLabel(a)}` : c ? `${e.name} : CFA` : "" });
      }))))));
    return h("div", { class: "stack", style: { gap: "16px" } },
      Store.canWrite ? h("section", { class: "card" }, h("h2", {}, "Ajouter une absence"),
        h("form", { class: "stack", onSubmit: async (e) => {
          e.preventDefault();
          if (!empSel.value) { toast("Choisissez une personne.", "err"); return; }
          if (!allDay.checked && !(absS.value && absE.value && absE.value > absS.value)) { toast("Indiquez une plage horaire (début avant la fin).", "err"); return; }
          const absence = { emp: empSel.value, motif: motif.value || undefined, type: typeSel.value, from: from.value, to: to.value, note: note.value, label: label.value.trim(), ...(allDay.checked ? {} : { s: absS.value, e: absE.value }) };
          const r = empSel.value === "*" ? await this.commit([{ type: "addAbsence", absence }], { impactTitle: "Créneaux déjà planifiés pendant cette absence" }) : await this.addAbsenceAndAdapt(absence, `${empName(s, empSel.value)} : ${absence.label || C.ABSENCE_TYPES[absence.type]}`);
          if (r.ok) { toast("Absence enregistrée. Les prochaines générations en tiennent compte."); }
        } },
          h("div", { class: "form-grid" }, h("label", { class: "f" }, "Personne", empSel), h("label", { class: "f" }, "Type", typeSel), h("label", { class: "f" }, "Du", from), h("label", { class: "f" }, "Au (inclus)", to)),
          h("div", { class: "form-grid" }, h("label", { class: "f" }, "Motif d'absence", motif), h("label", { class: "f" }, "Nom de l'absence (facultatif)", label)),
          h("div", { class: "row", style: { "flex-wrap": "wrap", "align-items": "end" } }, h("label", { class: "check" }, allDay, "Toute la journée"),
            h("label", { class: "f" }, "Absent(e) de", absS), h("label", { class: "f" }, "à", absE),
            h("span", { class: "small muted" }, "Décochez « Toute la journée » pour une absence sur une plage horaire : la personne reste planifiable en dehors.")),
          h("label", { class: "f" }, "Note", note),
          h("div", { class: "row" }, h("button", { type: "submit", class: "btn primary" }, "Enregistrer l'absence"), h("span", { class: "small muted" }, "Si des créneaux existent déjà sur ces dates, ils sont listés pour que vous choisissiez quoi faire.")))) : null,
      h("section", { class: "card" }, h("div", { class: "row between" }, h("h2", { style: { "text-transform": "capitalize" } }, `${C.MONTHS[m - 1]} ${y}`), h("div", { class: "row" }, iconBtn("left", "Mois précédent", () => moveM(-1)), iconBtn("right", "Mois suivant", () => moveM(1)))),
        h("div", { class: "legend", style: { margin: "8px 0" } }, h("span", {}, h("span", { class: "swatch", style: { background: "color-mix(in srgb, var(--accent) 35%, var(--surface))" } }), "Congés / vacances"), h("span", {}, h("span", { class: "swatch", style: { background: "color-mix(in srgb, var(--danger) 30%, var(--surface))" } }), "Arrêt"), h("span", {}, h("span", { class: "swatch", style: { background: "var(--absent-soft)" } }), "Autre"), h("span", {}, h("span", { class: "swatch", style: { background: "var(--cours-soft)" } }), "CFA")),
        timeline),
      s.employees.some((e) => e.onLeave) ? h("section", { class: "card" }, h("h2", {}, "En congé, retour non renseigné"),
        h("p", { class: "small muted" }, "Ces personnes ne sont jamais planifiées ni proposées en remplacement tant qu'elles sont en congé."),
        h("div", { class: "list" }, s.employees.filter((e) => e.onLeave).map((e) => {
          const back = h("input", { type: "date", class: "input", style: { width: "auto" }, "aria-label": `Date de retour de ${e.name}`, value: today });
          return h("div", { class: "item", style: { "flex-wrap": "wrap" } },
            h("div", { class: "grow" }, h("b", {}, e.name), h("div", { class: "small muted" }, `${C.ABSENCE_TYPES[e.onLeave.type] || "Congé"} depuis le ${C.fmtDate(e.onLeave.since, "num")}`)),
            Store.canWrite ? h("span", { class: "row" }, h("span", { class: "small muted" }, "Revient le"), back,
              btn("Enregistrer le retour", async () => {
                if (!C.isISO(back.value) || back.value <= e.onLeave.since) { toast("Choisissez une date de retour après le début du congé.", "err"); return; }
                await this.commit([
                  { type: "addAbsence", absence: { emp: e.id, type: e.onLeave.type || "vacances", from: e.onLeave.since, to: C.addDays(back.value, -1), note: "" } },
                  { type: "updateEmployee", id: e.id, patch: { onLeave: null } },
                ], { summary: `${e.name} : retour de congé le ${C.fmtDate(back.value, "num")}` });
              }, "sm primary")) : null);
        }))) : null,
      h("section", { class: "card" }, h("h2", {}, "À venir et en cours"), upcoming.length ? h("div", { class: "list" }, upcoming.map(row)) : h("p", { class: "muted" }, "Aucune absence à venir.")),
      past.length ? h("details", { class: "card" }, h("summary", {}, `Passées (${past.length})`), h("div", { class: "list" }, past.slice(0, 60).map(row))) : null);
  } };

  // ---------- Horaires liés (pour une personne) ----------
  App.linkText = function (l) {
    if (l.kind === "trajet") return `${l.label || "Même trajet, même horaire"} — ${l.emps.map((id) => empName(this.state, id)).join(" + ")}`;
    return `${l.label ? l.label + " — " : ""}${l.emps.map((id) => empName(this.state, id)).join(" + ")} : ${[l.sameHours ? "mêmes horaires" : null, l.sameHours ? (l.sameZone ? "même zone" : "zone libre") : null, l.sameWeekends ? "mêmes week-ends" : null].filter(Boolean).join(", ")}`;
  };
  // Bouton voiture (même trajet) : vert = horaires ensemble, blanc = pas le même trajet.
  App.carToggle = function (l, withLabel) {
    const on = l.active !== false;
    const others = l.emps.map((id) => empName(this.state, id)).join(" + ");
    return h("button", { type: "button", class: "car-toggle" + (withLabel ? " wide" : ""), "aria-pressed": String(on), disabled: !Store.canWrite,
      title: `${l.label || "Même trajet, même horaire"} (${others}) : ${on ? "oui — horaires mis ensemble" : "non — pas le même trajet"}`,
      onClick: async (ev) => { ev.stopPropagation(); await this.commit([{ type: "setSettings", patch: { links: (this.state.settings.links || []).map((x) => (x.id === l.id ? { ...x, active: !on } : x)) } }], { quiet: true, summary: `${others} : ${!on ? "même trajet, même horaire" : "pas le même trajet"}` }); if (this._afterLink) this._afterLink(); } },
      icon("car"), withLabel ? h("span", {}, l.label || "Même trajet, même horaire") : null);
  };
  App.linkSection = function (empId) {
    const box = h("div", { class: "link-section" });
    let open = false;
    const save = async (links, summary) => { const r = await this.commit([{ type: "setSettings", patch: { links } }], { summary, quiet: true }); if (r.ok) draw(); };
    const draw = () => {
      this._afterLink = draw;
      const s = this.state, all = s.settings.links || [];
      const mine = all.filter((l) => l.emps.includes(empId));
      const head = h("div", { class: "row link-head" },
        Store.canWrite ? h("button", { type: "button", class: "link-btn", "aria-pressed": String(open), title: "Lier les horaires avec quelqu'un", "aria-label": "Lier les horaires avec quelqu'un", onClick: () => { open = !open; draw(); } }, icon("link")) : null,
        mine.filter((l) => l.kind === "trajet").map((l) => this.carToggle(l, true)));
      const rows = mine.filter((l) => l.kind !== "trajet").map((l) => h("div", { class: "item" },
        Store.canWrite ? h("input", { type: "checkbox", checked: l.active !== false, "aria-label": "Activer cette condition", onChange: (ev) => save(all.map((x) => (x.id === l.id ? { ...x, active: ev.target.checked } : x)), `Condition ${ev.target.checked ? "activée" : "désactivée"} : ${this.linkText(l)}`) }) : null,
        h("span", { class: "grow", style: { opacity: l.active === false ? ".5" : "1" } }, this.linkText(l)),
        Store.canWrite ? iconBtn("close", "Supprimer cette condition", () => save(all.filter((x) => x.id !== l.id), `Condition supprimée : ${this.linkText(l)}`)) : null));
      const kids = [head, ...rows];
      if (open && Store.canWrite) {
        const picks = s.employees.filter((e) => e.active !== false && e.id !== empId).map((e) => h("label", { class: "check" }, h("input", { type: "checkbox", value: e.id }), e.name));
        const oH = h("input", { type: "checkbox", checked: true }), oZ = h("input", { type: "checkbox" }), oW = h("input", { type: "checkbox" });
        kids.push(h("div", { class: "card flat stack link-pick", style: { gap: "8px" } },
          h("span", { class: "small muted" }, `Lier ${empName(s, empId)} avec :`), h("div", { class: "row", style: { "flex-wrap": "wrap" } }, picks),
          h("div", { class: "row", style: { "flex-wrap": "wrap" } }, h("label", { class: "check" }, oH, "Mêmes horaires"), h("label", { class: "check" }, oZ, "Même zone"), h("label", { class: "check" }, oW, "Mêmes week-ends"),
            btn("Lier", () => {
              const emps = [empId, ...picks.map((c) => c.querySelector("input")).filter((i) => i.checked).map((i) => i.value)];
              if (emps.length < 2) { toast("Cochez au moins une personne.", "err"); return; }
              if (!oH.checked && !oW.checked) { toast("Choisissez « mêmes horaires » ou « mêmes week-ends ».", "err"); return; }
              const l = { id: C.uid("lien"), emps, sameHours: oH.checked, sameZone: oH.checked && oZ.checked, sameWeekends: oW.checked, active: true, since: C.mondayOf(this.today()) };
              open = false;
              save([...all, l], `Condition ajoutée : ${this.linkText(l)}`);
            }, "sm primary"))));
      }
      box.replaceChildren(...kids);
    };
    draw();
    return box;
  };

  // ---------- Compétences ----------
  const SKILL_KEYS = ["badgeRouge", "admin", "fdj", "ouverture", "fermeture", "formation", "ancien"];
  const SKILL_HELP = {
    badgeRouge: "Peut travailler en zone réservée (ZR). Sans badge rouge : zone publique (ZP) seulement.",
    admin: "Peut être planifié(e) en administratif (bureau, zone ADM) : choisissez « ADM » sur le créneau. Compte comme jour de bureau.",
    fdj: "Peut tenir la Française des Jeux.",
    ouverture: "Peut ouvrir le magasin : la première personne de la zone doit l'avoir.",
    fermeture: "Peut fermer le magasin : la dernière personne de la zone doit l'avoir.",
    formation: "Ne reste jamais seule, à aucun moment : toujours avec quelqu'un qui n'est pas en formation.",
    ancien: "Étiquette : personne expérimentée.",
  };
  App.skillOn = function (e, k) { return k === "formation" ? C.inTraining(e, this.today()) || !!(e.training && !e.training.ended && e.training.since > this.today()) : C.hasSkill(e, k); };
  App.skillOps = function (e, k, on) {
    if (k === "badgeRouge" || k === "admin") {
      const zones = { ...(e.zones || {}) }, z = k === "admin" ? "ADM" : "ZR";
      if (on) zones[z] = "confirme"; else delete zones[z];
      if (!zones.ZP) zones.ZP = "confirme";
      return [{ type: "setZones", emp: e.id, zones }];
    }
    const skills = { ...(e.skills || {}) };
    const patch = {};
    if (k === "formation") {
      const t = this.today();
      patch.training = on ? { since: t } : { ...(e.training || {}), ended: t };
      skills.ancien = !on;
    } else {
      skills[k] = on;
      if (k === "ancien" && on && this.skillOn(e, "formation")) patch.training = { ...(e.training || {}), ended: this.today() };
    }
    patch.skills = skills;
    return [{ type: "updateEmployee", id: e.id, patch }];
  };
  App.zonePrefChips = function (e) {
    const r = e.rules || {};
    const set = (patch, summary) => this.commit([{ type: "updateEmployee", id: e.id, patch: { rules: { ...r, ...patch } } }], { summary });
    const zones = ["ZP", "ZR"].filter((z) => z === "ZP" || C.hasSkill(e, "badgeRouge"));
    return h("div", { class: "skill-chips zone-pref" }, h("span", { class: "tiny muted" }, "Préférence :"),
      zones.map((z) => Store.canWrite
        ? h("button", { type: "button", class: `skill pref-${z}`, "aria-pressed": String(r.weekZone === z), title: `Cochée : ${e.name} travaille obligatoirement en ${z}`, onClick: () => set(r.weekZone === z ? { weekZone: null, zoneFlex: false } : { weekZone: z }, `${e.name} : préférence ${r.weekZone === z ? "retirée" : z}`) }, z)
        : r.weekZone === z ? h("span", { class: `skill pref-${z}`, "aria-pressed": "true" }, z) : null),
      r.weekZone ? (Store.canWrite
        ? h("button", { type: "button", class: "skill flex", "aria-pressed": String(!!r.zoneFlex), title: "Si besoin, peut aller dans l'autre zone", onClick: () => set({ zoneFlex: !r.zoneFlex }, `${e.name} : ${r.zoneFlex ? "zone obligatoire" : "peut changer de zone si besoin"}`) }, "⇄ Si besoin")
        : r.zoneFlex ? h("span", { class: "skill flex", "aria-pressed": "true" }, "⇄ Si besoin") : null) : null);
  };
  App.shiftPrefChips = function (e) {
    const r = e.rules || {};
    const set = (patch, summary) => this.commit([{ type: "updateEmployee", id: e.id, patch: { rules: { ...r, ...patch } } }], { summary });
    return h("div", { class: "skill-chips zone-pref" }, h("span", { class: "tiny muted" }, "Service :"),
      [["matin", "Matin"], ["soir", "Soir"]].map(([v, l]) => Store.canWrite
        ? h("button", { type: "button", class: `skill pref-${v}`, "aria-pressed": String(r.prefers === v), title: `Cochée : ${e.name} travaille obligatoirement ${v === "matin" ? "le matin" : "le soir"}`, onClick: () => set(r.prefers === v ? { prefers: null, shiftFlex: false } : { prefers: v }, `${e.name} : service ${r.prefers === v ? "indifférent" : l.toLowerCase()}`) }, l)
        : r.prefers === v ? h("span", { class: `skill pref-${v}`, "aria-pressed": "true" }, l) : null),
      r.prefers ? (Store.canWrite
        ? h("button", { type: "button", class: "skill flex", "aria-pressed": String(!!r.shiftFlex), title: "Si besoin, peut faire l'autre service", onClick: () => set({ shiftFlex: !r.shiftFlex }, `${e.name} : ${r.shiftFlex ? "service obligatoire" : "peut changer de service si besoin"}`) }, "⇄ Si besoin")
        : r.shiftFlex ? h("span", { class: "skill flex", "aria-pressed": "true" }, "⇄ Si besoin") : null) : null);
  };
  App.skillChips = function (e) {
    return h("div", { class: "skill-chips" }, SKILL_KEYS.map((k) => {
      const on = this.skillOn(e, k);
      return Store.canWrite
        ? h("button", { type: "button", class: `skill ${k}`, "aria-pressed": String(on), title: SKILL_HELP[k], onClick: () => this.commit(this.skillOps(e, k, !on), { summary: `${e.name} : ${C.SKILLS[k]} ${on ? "retiré(e)" : "ajouté(e)"}` }) }, C.SKILLS[k])
        : on ? h("span", { class: `skill ${k}`, "aria-pressed": "true", title: SKILL_HELP[k] }, C.SKILLS[k]) : null;
    }));
  };

  // ---------- Équipe ----------
  SCREENS.team = { title: "Équipe", render() {
    const s = this.state;
    const name = h("input", { class: "input", id: "team-name", placeholder: "Prénom", maxlength: "40" });
    const role = h("select", { class: "input", id: "team-role" }, h("option", { value: "salarie" }, "Salarié(e)"), h("option", { value: "alternant" }, "Alternant(e)"));
    const badge = h("input", { type: "checkbox", id: "team-badge" });
    const newTr = h("input", { type: "checkbox", id: "team-train", checked: true });
    return h("div", { class: "stack", style: { gap: "16px" } },
      Store.canWrite ? h("section", { class: "card" }, h("h2", {}, "Ajouter une personne"),
        h("form", { class: "stack", onSubmit: async (e) => {
          e.preventDefault();
          const zonesList = badge.checked ? ["ZP", "ZR"] : ["ZP"];
          const id = C.slug(name.value);
          const t = this.today();
          const r = await this.commit([{ type: "addEmployee", employee: { name: name.value, role: role.value, zonesList } },
            ...(C.empById(this.state, id) ? [] : [{ type: "updateEmployee", id, patch: newTr.checked ? { startedOn: t, training: { since: t }, skills: { ancien: false } } : { skills: { ancien: true } } }])]);
          if (r.ok) { name.value = ""; }
        } }, h("div", { class: "form-grid" }, h("label", { class: "f" }, "Prénom", name), h("label", { class: "f" }, "Statut", role)), h("div", { class: "row" }, h("label", { class: "check", title: SKILL_HELP.badgeRouge }, badge, "Badge rouge (peut travailler en ZR)"), h("label", { class: "check", title: SKILL_HELP.formation }, newTr, "Nouvelle personne : en formation (jusqu'à ce qu'on décoche)")), h("p", { class: "small muted" }, "Les autres compétences (FDJ, ouverture, fermeture…) se cochent dans la liste ci-dessous."), h("div", {}, h("button", { type: "submit", class: "btn primary" }, "Ajouter"))),
      ) : null,
      h("section", { class: "card" }, h("h2", {}, `${s.employees.length} personnes`), h("div", { class: "t-wrap" }, h("table", { class: "t" },
        h("thead", {}, h("tr", {}, h("th", {}, "Prénom"), h("th", {}, "Statut"), h("th", {}, "Compétences"), h("th", {}, "Heures du modèle"), h("th", {}, "Règles"), h("th", {}, "Active"), h("th", {}, ""))),
        h("tbody", {}, s.employees.map((e) => h("tr", {},
          h("td", {}, h("b", {}, e.name), (e.aliases || []).length ? h("div", { class: "tiny muted" }, `aussi : ${e.aliases.join(", ")}`) : null),
          h("td", {}, e.role === "alternant" ? h("span", { class: "chip cours" }, C.genderize("Alternant(e)", e.gender)) : C.genderize("Salarié(e)", e.gender), e.contractHours ? h("div", { class: "tiny muted" }, `Contrat ${e.contractHours} h`) : null),
          h("td", {}, this.skillChips(e), this.zonePrefChips(e), this.shiftPrefChips(e)),
          h("td", { class: "num" }, C.fmtHours(C.templateMinutes(s, e.id))),
          h("td", { class: "small" }, rulesText(e) || h("span", { class: "muted" }, "—")),
          h("td", {}, Store.canWrite ? h("input", { type: "checkbox", checked: e.active !== false, "aria-label": `${e.name} active`, onChange: (ev) => this.commit([{ type: "updateEmployee", id: e.id, patch: { active: ev.target.checked } }]) }) : (e.active !== false ? "Oui" : "Non")),
          h("td", {}, Store.canWrite ? btn("Modifier", () => this.openEmployee(e.id), "sm") : null))))))));
  } };
  App.openEmployee = function (id) {
    const s = this.state, e = C.empById(s, id);
    const name = h("input", { class: "input", id: "emp-name", value: e.name });
    const aliases = h("input", { class: "input", id: "emp-alias", value: (e.aliases || []).join(", "), placeholder: "Autres façons d'écrire le prénom" });
    const role = h("select", { class: "input", id: "emp-role" }, h("option", { value: "salarie", selected: e.role !== "alternant" }, "Salarié(e)"), h("option", { value: "alternant", selected: e.role === "alternant" }, "Alternant(e)"));
    const genderSel = h("select", { class: "input", id: "emp-gender" }, h("option", { value: "", selected: !e.gender }, "Non précisé"), h("option", { value: "f", selected: e.gender === "f" }, "Femme"), h("option", { value: "m", selected: e.gender === "m" }, "Homme"));
    const r = e.rules || {};
    const fixOn = h("input", { type: "checkbox", id: "emp-fix", checked: !!r.fixedHours });
    const fixS = h("input", { type: "time", class: "input", id: "emp-fix-s", value: r.fixedHours ? r.fixedHours.s : "" });
    const fixE = h("input", { type: "time", class: "input", id: "emp-fix-e", value: r.fixedHours ? r.fixedHours.e : "" });
    const offBoxes = C.DAYS.map((d, i) => h("label", { class: "check" }, h("input", { type: "checkbox", value: String(i), checked: (r.daysOff || []).includes(i) }), d));
    const sameWe = h("input", { type: "checkbox", id: "emp-same-we", checked: !!r.sameWeekends });
    const maxEndIn = h("input", { type: "time", class: "input", id: "emp-max-end", value: r.maxEnd || "" });
    const zpPref = h("input", { type: "checkbox", id: "emp-pref-zp", checked: r.weekZone === "ZP" });
    const zrPref = h("input", { type: "checkbox", id: "emp-pref-zr", checked: r.weekZone === "ZR" });
    const zoneFlex = h("input", { type: "checkbox", id: "emp-zone-flex", checked: !!r.zoneFlex });
    zpPref.addEventListener("change", () => { if (zpPref.checked) zrPref.checked = false; });
    zrPref.addEventListener("change", () => { if (zrPref.checked) zpPref.checked = false; });
    const weekZoneIn = { get value() { return zpPref.checked ? "ZP" : zrPref.checked ? "ZR" : ""; } };
    const amPref = h("input", { type: "checkbox", id: "emp-pref-matin", checked: r.prefers === "matin" });
    const pmPref = h("input", { type: "checkbox", id: "emp-pref-soir", checked: r.prefers === "soir" });
    const shiftFlex = h("input", { type: "checkbox", id: "emp-shift-flex", checked: !!r.shiftFlex });
    amPref.addEventListener("change", () => { if (amPref.checked) pmPref.checked = false; });
    pmPref.addEventListener("change", () => { if (pmPref.checked) amPref.checked = false; });
    const prefIn = { get value() { return amPref.checked ? "matin" : pmPref.checked ? "soir" : ""; } };
    const officeOn = h("input", { type: "checkbox", id: "emp-office", checked: !!r.officeMinDays });
    // Incompatibilités (affichées aussi celles déclarées sur l'autre fiche).
    const incBoxes = s.employees.filter((x) => x.id !== id && x.active !== false).map((x) => h("label", { class: "check" },
      h("input", { type: "checkbox", value: x.id, checked: (r.incompatible || []).includes(x.id) || ((x.rules || {}).incompatible || []).includes(id) }), x.name));
    const officeN = h("input", { type: "number", class: "input", id: "emp-office-n", min: "1", max: "7", value: r.officeMinDays || 2, style: { width: "80px" } });
    const tr = e.training || {};
    const trOn = h("input", { type: "checkbox", id: "emp-train", checked: this.skillOn(e, "formation") });
    const sk = Object.fromEntries(["badgeRouge", "admin", "fdj", "ouverture", "fermeture", "ancien"].map((k) => [k, h("input", { type: "checkbox", id: `emp-skill-${k}`, checked: this.skillOn(e, k) })]));
    trOn.addEventListener("change", () => { if (trOn.checked) sk.ancien.checked = false; });
    sk.ancien.addEventListener("change", () => { if (sk.ancien.checked) trOn.checked = false; });
    const trSince = h("input", { type: "date", class: "input", id: "emp-train-since", value: tr.since || e.startedOn || this.today() });
    const contractIn = h("input", { type: "number", class: "input", id: "emp-contract", min: "1", max: "48", step: "0.5", value: e.contractHours || "", placeholder: String(s.settings.contractHours || 35) });
    openDialog({ title: e.name, body: h("div", { class: "stack" }, h("div", { class: "form-grid" }, h("label", { class: "f" }, "Prénom", name), h("label", { class: "f" }, "Statut", role), h("label", { class: "f" }, "Genre (accords des textes)", genderSel)), h("label", { class: "f" }, "Autres écritures (séparées par des virgules)", aliases),
      h("h3", {}, "Règles personnelles"),
      h("label", { class: "check" }, fixOn, "Toujours les mêmes horaires"), h("div", { class: "form-grid" }, h("label", { class: "f" }, "Début", fixS), h("label", { class: "f" }, "Fin", fixE)),
      h("div", { class: "form-grid" }, h("label", { class: "f" }, "Fin au plus tard", maxEndIn)),
      h("div", { class: "row", style: { "flex-wrap": "wrap" } }, h("span", { class: "small muted" }, "Préférence de service :"), h("label", { class: "check" }, amPref, "Matin"), h("label", { class: "check" }, pmPref, "Soir"), h("label", { class: "check" }, shiftFlex, "Si besoin, peut changer de service")),
      h("div", { class: "row", style: { "flex-wrap": "wrap" } }, h("span", { class: "small muted" }, "Préférence de zone :"), h("label", { class: "check" }, zpPref, "ZP"), h("label", { class: "check" }, zrPref, "ZR"), h("label", { class: "check" }, zoneFlex, "Si besoin, peut changer de zone")),
      h("p", { class: "small muted", style: { "margin-top": "-6px" } }, "Zone cochée : la personne y travaille obligatoirement. Avec « si besoin, peut changer », elle reste de préférence dans cette zone mais peut aller dans l'autre."),
      h("div", { class: "row" }, h("label", { class: "check" }, officeOn, "Jours de bureau, au minimum"), officeN, h("span", { class: "small muted" }, "par semaine")),
      h("label", { class: "check" }, sameWe, "Toujours les mêmes week-ends"),
      h("div", { class: "stack", style: { gap: "4px" } }, h("span", { class: "small muted" }, "Jours de repos fixes (jamais de créneau ces jours-là) :"), h("div", { class: "row" }, offBoxes)),
      r.note ? h("p", { class: "small muted" }, `Consigne : ${r.note}`) : null,
      h("label", { class: "f" }, "Heures par semaine (contrat)", contractIn),
      h("h3", {}, "Incompatibilités"),
      h("p", { class: "small muted" }, `${e.name} ne travaille jamais dans la même zone, au même moment, que les personnes cochées.`),
      h("div", { class: "row", style: { "flex-wrap": "wrap" } }, incBoxes),
      h("h3", {}, "Horaires liés"),
      this.linkSection(id),
      h("h3", {}, "Compétences"),
      h("div", { class: "stack", style: { gap: "6px" } }, ["badgeRouge", "admin", "fdj", "ouverture", "fermeture"].map((k) => h("label", { class: "check", title: SKILL_HELP[k] }, sk[k], h("span", {}, h("b", {}, C.SKILLS[k]), h("span", { class: "small muted" }, ` — ${SKILL_HELP[k]}`)))),
        h("label", { class: "check" }, trOn, h("span", {}, h("b", {}, "En formation"), h("span", { class: "small muted" }, ` — ${SKILL_HELP.formation}`))),
        h("label", { class: "f" }, "En formation depuis le (jusqu'à ce qu'on décoche)", trSince),
        h("label", { class: "check" }, sk.ancien, h("span", {}, h("b", {}, "Ancien(ne)"), h("span", { class: "small muted" }, ` — ${SKILL_HELP.ancien}`)))),
      h("p", { class: "small muted" }, "Les zones se règlent dans « Zones et règles ». Une personne qui a des horaires ne peut pas être supprimée : désactivez-la pour garder l'historique.")),
      actions: [
        { label: "Supprimer", danger: true, onClick: async () => { if (!(await confirmDialog(`Supprimer ${e.name} ?`, "Possible seulement si la personne n'a aucun horaire enregistré ni dans le modèle.", "Supprimer", true))) return false; return (await this.commit([{ type: "removeEmployee", id }])).ok; } },
        { label: "Annuler" },
        { label: "Enregistrer", primary: true, onClick: async () => {
          const daysOff = offBoxes.map((b) => b.querySelector("input")).filter((i) => i.checked).map((i) => Number(i.value));
          if (fixOn.checked && (!C.isTime(fixS.value) || !C.isTime(fixE.value))) { toast("Indiquez le début et la fin des horaires fixes.", "err"); return false; }
          const rules = { ...r, fixedHours: fixOn.checked ? { s: fixS.value, e: fixE.value } : null, daysOff: daysOff.length ? daysOff : null, sameWeekends: sameWe.checked, maxEnd: maxEndIn.value || null, incompatible: incBoxes.map((b) => b.querySelector("input")).filter((i) => i.checked).map((i) => i.value), weekZone: weekZoneIn.value || null, zoneFlex: !!weekZoneIn.value && zoneFlex.checked, prefers: prefIn.value || null, shiftFlex: !!prefIn.value && shiftFlex.checked, officeMinDays: officeOn.checked ? Math.max(1, Math.min(7, Number(officeN.value) || 2)) : null, officeSince: officeOn.checked ? (r.officeMinDays ? r.officeSince || null : C.mondayOf(this.today())) : null };
          if (rules.weekZone && !(sk.badgeRouge.checked || rules.weekZone !== "ZR")) { toast("Sans badge rouge, la zone de la semaine ne peut pas être ZR.", "err"); return false; }
          if (trOn.checked && !C.isISO(trSince.value)) { toast("Indiquez le début de la formation.", "err"); return false; }
          const training = trOn.checked ? { since: trSince.value } : e.training ? { ...e.training, ended: e.training.ended || this.today() } : undefined;
          const contractHours = contractIn.value ? Number(contractIn.value) : null;
          const skills = { ...(e.skills || {}), fdj: sk.fdj.checked, ouverture: sk.ouverture.checked, fermeture: sk.fermeture.checked, ancien: sk.ancien.checked };
          const zones = { ...(e.zones || {}) };
          if (sk.badgeRouge.checked) zones.ZR = zones.ZR || "confirme"; else delete zones.ZR;
          if (sk.admin.checked) zones.ADM = zones.ADM || "confirme"; else delete zones.ADM;
          if (!zones.ZP) zones.ZP = "confirme";
          const zoneOps = JSON.stringify(zones) !== JSON.stringify(e.zones || {}) ? [{ type: "setZones", emp: id, zones }] : [];
          // Incompatibilité décochée ici mais déclarée sur l'autre fiche : retirée des deux côtés.
          const incOps = s.employees.filter((x) => x.id !== id && ((x.rules || {}).incompatible || []).includes(id) && !rules.incompatible.includes(x.id))
            .map((x) => ({ type: "updateEmployee", id: x.id, patch: { rules: { ...x.rules, incompatible: x.rules.incompatible.filter((y) => y !== id) } } }));
          return (await this.commit([{ type: "updateEmployee", id, patch: { name: name.value, role: role.value, gender: genderSel.value || null, aliases: aliases.value.split(",").map((x) => x.trim()).filter(Boolean), rules, training, contractHours, skills } }, ...zoneOps, ...incOps])).ok;
        } },
      ] });
  };

  // ---------- Zones, couleurs et règles ----------
  SCREENS.zones = { title: "Zones et règles", render() {
    const s = this.state, edit = Store.canWrite, st = s.settings;
    const LV = [["", "Non autorisée"], ["incertain", "À confirmer"], ["deduit", "Déduite du planning"], ["confirme", "Confirmée"]];
    const confidence = (e) => {
      const v = Object.values(e.zones || {});
      if (!v.length) return h("span", { class: "chip warn" }, "Inconnue");
      if (v.includes("incertain")) return h("span", { class: "chip warn" }, "Moyenne");
      if (v.every((x) => x === "confirme")) return h("span", { class: "chip ok" }, "Confirmée");
      return h("span", { class: "chip info" }, "Haute (déduite)");
    };
    const deduced = s.employees.filter((e) => Object.values(e.zones || {}).includes("deduit"));
    const num = (k, label, unit) => h("label", { class: "f" }, label, h("div", { class: "row" }, h("input", { type: "number", class: "input", style: { width: "90px" }, min: "1", max: "100", value: st[k], disabled: !edit, onChange: (ev) => this.commit([{ type: "setSettings", patch: { [k]: ev.target.value } }]) }), unit));
    const tog = (k, label) => h("label", { class: "check" }, h("input", { type: "checkbox", checked: !!st[k], disabled: !edit, onChange: (ev) => this.commit([{ type: "setSettings", patch: { [k]: ev.target.checked } }]) }), label);
    return h("div", { class: "stack", style: { gap: "16px" } },
      h("section", { class: "card" }, h("h2", {}, "Zones de travail"), h("p", { class: "small muted" }, "Couleurs reprises du planning papier : vert = zone publique (ZP), orange = zone réservée (ZR). Le motif et le code restent visibles pour les personnes qui distinguent mal les couleurs."),
        h("div", { class: "list" }, s.zones.map((z) => h("div", { class: "item", style: { "flex-wrap": "wrap" } },
          h("span", { class: `blk ${zoneStyle(s, z.id).cls}`, style: { "--z": z.color, width: "64px", "justify-content": "center" } }, h("small", {}, z.short)),
          h("div", { class: "grow" }, h("b", {}, z.name), h("div", { class: "small muted" }, z.note || "")),
          edit ? h("input", { type: "color", value: z.color, "aria-label": `Couleur ${z.name}`, onChange: (ev) => this.commit([{ type: "updateZone", id: z.id, patch: { color: ev.target.value } }]) }) : null,
          edit ? h("select", { class: "input", style: { width: "auto" }, "aria-label": `Motif ${z.name}`, onChange: (ev) => this.commit([{ type: "updateZone", id: z.id, patch: { pattern: ev.target.value } }]) }, ["plein", "hachures", "points"].map((p) => h("option", { value: p, selected: z.pattern === p }, p[0].toUpperCase() + p.slice(1)))) : null)))),
      h("section", { class: "card" }, h("div", { class: "row between" }, h("h2", {}, "Qui peut travailler où"), edit && deduced.length ? btn("Confirmer toutes les zones déduites", async () => {
        if (!(await confirmDialog("Confirmer les zones déduites ?", `Les zones déduites du planning papier deviennent « confirmées » pour ${deduced.length} personne(s). Les zones « à confirmer » ne changent pas.`, "Confirmer"))) return;
        this.commit(deduced.map((e) => ({ type: "setZones", emp: e.id, zones: Object.fromEntries(Object.entries(e.zones).map(([z, lv]) => [z, lv === "deduit" ? "confirme" : lv])) })), { summary: "Zones déduites confirmées" });
      }, "sm") : null),
        h("p", { class: "small muted" }, "Une zone « Non autorisée » est bloquée partout (planning, générateur, assistant). « À confirmer » est autorisée mais signalée."),
        h("div", { class: "t-wrap" }, h("table", { class: "t" },
          h("thead", {}, h("tr", {}, h("th", {}, "Prénom"), s.zones.map((z) => h("th", {}, h("span", { class: "row", style: { gap: "6px" } }, zoneTag(s, z.id), z.name))), h("th", {}, "Confiance"), h("th", {}, "D'après le planning papier"))),
          h("tbody", {}, s.employees.map((e) => h("tr", {}, h("td", {}, h("b", {}, e.name)),
            s.zones.map((z) => h("td", {}, edit ? h("select", { class: "input", style: { width: "auto", "min-width": "150px" }, "aria-label": `${e.name} en ${z.name}`, onChange: (ev) => {
              const zones = { ...(e.zones || {}) }; if (ev.target.value) zones[z.id] = ev.target.value; else delete zones[z.id];
              this.commit([{ type: "setZones", emp: e.id, zones }], { impactTitle: "Créneaux dans une zone retirée" });
            } }, LV.map(([v, l]) => h("option", { value: v, selected: (e.zones || {})[z.id] === v || (!v && !(e.zones || {})[z.id]) }, l))) : (LV.find(([v]) => v === (e.zones || {})[z.id]) || LV[0])[1])),
            h("td", {}, confidence(e)), h("td", { class: "small muted", style: { "min-width": "220px" } }, e.zoneNote || ""))))))),
      h("section", { class: "card" }, h("div", { class: "row between" }, h("h2", {}, "Règles de repos et de durée"), st.rulesConfirmed ? h("span", { class: "chip ok" }, "Confirmées") : h("span", { class: "chip warn" }, "À confirmer")),
        h("p", { class: "small muted" }, "Règles de l'équipe : 35 h par semaine, journées de 7 h de travail avec 30 min de pause (7 h 30 sur place), 11 h de repos entre deux journées. Elles produisent des alertes, pas des blocages."),
        h("div", { class: "form-grid", style: { "margin-top": "10px" } },
          h("div", { class: "stack", style: { gap: "6px" } }, tog("checkRest", "Vérifier le repos entre deux services"), num("minRestHours", "Repos minimum", "heures")),
          h("div", { class: "stack", style: { gap: "6px" } }, tog("checkMaxDay", "Vérifier la durée par jour"), num("maxDayHours", "Maximum par jour", "heures")),
          h("div", { class: "stack", style: { gap: "6px" } }, tog("checkMaxWeek", "Vérifier la durée par semaine"), num("maxWeekHours", "Durée normale par semaine", "heures"), num("hardMaxWeekHours", "Temps plein : dépassement possible jusqu'à", "heures (jamais au-delà)"), num("partTimeExtraPercent", "Temps partiel : au plus", "% de plus que le contrat")),
          h("div", { class: "stack", style: { gap: "6px" } }, tog("checkPause", "Vérifier la pause (journées de plus de 6 h)"), num("minPauseMinutes", "Pause minimum", "minutes")),
          h("div", { class: "stack", style: { gap: "6px" } }, num("lateThreshold", "Retard compté à partir de", "minutes"), num("extraThreshold", "Heures sup comptées à partir de", "minutes")),
          h("div", { class: "stack", style: { gap: "6px" } }, h("span", { class: "small muted" }, "Contrat de référence"), num("contractHours", "Heures par semaine", "heures"), num("minContractHours", "Temps partiel : contrat minimum", "heures"))),
        h("div", { class: "stack", style: { "margin-top": "14px", gap: "8px" } }, h("h3", {}, "Horaires d'ouverture des points de vente"), tog("checkOpening", "Signaler un créneau en dehors des horaires d'ouverture (jamais proposé par le générateur ni en remplacement)"),
          h("div", { class: "form-grid" }, ["ZP", "ZR"].flatMap((z) => ["hiver", "ete"].map((se) => h("label", { class: "f" }, `PDV ${z} — ${se === "ete" ? "été" : "hiver"}`,
            h("input", { class: "input", value: st[`hours${z}_${se}`] || "", placeholder: "05:30-21:00", disabled: !edit, onChange: (ev) => this.commit([{ type: "setSettings", patch: { [`hours${z}_${se}`]: ev.target.value } }]) }))))),
          h("div", { class: "row" }, h("span", { class: "small muted" }, "Saison en cours :"),
            h("div", { class: "seg-ctl", role: "group", "aria-label": "Saison" }, [["periode", "Selon la période"], ["ete", "Toujours été"], ["hiver", "Toujours hiver"]].map(([v, l]) => h("button", { type: "button", "aria-pressed": String((st.season || "periode") === v), disabled: !edit, onClick: () => this.commit([{ type: "setSettings", patch: { season: v } }], { summary: `Saison : ${l}` }) }, l)))),
          h("div", { class: "form-grid" },
            h("label", { class: "f" }, "Période été : du", h("input", { type: "date", class: "input", value: st.summerFrom || "", disabled: !edit, onChange: (ev) => this.commit([{ type: "setSettings", patch: { summerFrom: ev.target.value } }], { summary: `Période été à partir du ${ev.target.value}` }) })),
            h("label", { class: "f" }, "au (compris)", h("input", { type: "date", class: "input", value: st.summerTo || "", disabled: !edit, onChange: (ev) => this.commit([{ type: "setSettings", patch: { summerTo: ev.target.value } }], { summary: `Période été jusqu'au ${ev.target.value}` }) }))),
          h("p", { class: "small muted" }, `Horaires appliqués maintenant : ${C.seasonOf(this.today(), s) === "ete" ? "été" : "hiver"}. En dehors de la période été, ce sont les horaires d'hiver.`)),
        h("div", { class: "stack", style: { "margin-top": "14px", gap: "8px" } }, h("h3", {}, "Selon les passagers"),
          h("div", { class: "form-grid" },
            num("paxThreshold", "Renfort au-delà de", "passagers"),
            num("paxStaff", "Nombre de personnes", "personnes"),
            h("label", { class: "f" }, "Dans la zone", h("select", { class: "input", disabled: !edit, onChange: (ev) => this.commit([{ type: "setSettings", patch: { paxZone: ev.target.value } }]) }, s.zones.filter((z) => z.id !== "ADM").map((z) => h("option", { value: z.id, selected: st.paxZone === z.id }, z.short)))),
            num("paxCloseRelief", "Une personne peut partir pour la fermeture jusqu'à", "passagers")),
          h("div", { class: "form-grid" },
            h("label", { class: "f" }, "Matin : de l'ouverture à", h("input", { type: "time", class: "input", value: st.paxMorningEnd, disabled: !edit, onChange: (ev) => this.commit([{ type: "setSettings", patch: { paxMorningEnd: ev.target.value } }]) })),
            h("label", { class: "f" }, "Soir : de … à la fermeture", h("input", { type: "time", class: "input", value: st.paxEveningStart, disabled: !edit, onChange: (ev) => this.commit([{ type: "setSettings", patch: { paxEveningStart: ev.target.value } }]) }))),
          h("p", { class: "small muted" }, "Les passagers prévus se saisissent en touchant un jour en haut du planning de la semaine.")),
        h("div", { class: "stack", style: { "margin-top": "14px", gap: "8px" } }, h("h3", {}, "Droit du travail"), tog("checkLegal", "Vérifier les règles du droit du travail (le générateur et les remplaçants les respectent toujours)"),
          h("div", { class: "form-grid" },
            num("maxConsecutiveDays", "Jours de travail d'affilée, au plus", "jours"),
            num("minDaysOff", "Jours de repos par semaine, au moins", "jours"),
            num("hardMaxDayHours", "Travail par jour, au plus", "heures"),
            num("maxAmplitudeHours", "Début → fin de journée, au plus", "heures"),
            num("maxContinuousHours", "Travail d'affilée sans pause, au plus", "heures"),
            num("minRestHours", "Repos entre deux journées, au moins", "heures")),
          h("p", { class: "small muted" }, "Pause : au moins le minimum réglé plus haut (30 min) après 6 h d'affilée. Deux jours de repos d'affilée si possible (simple information). Les jours de cours au CFA comptent comme des jours travaillés.")),
        h("div", { class: "stack", style: { "margin-top": "12px", gap: "8px" } },
          tog("coverageFromTemplate", "Signaler les postes du modèle non pourvus (hypothèse : le modèle donne le besoin en personnel)"),
          tog("rulesConfirmed", "J'ai vérifié ces règles"))));
  } };

  // ---------- Historique ----------
  SCREENS.history = { title: "Historique", render() {
    const wrap = h("div", { class: "stack", style: { gap: "16px" } });
    const s = this.state;
    const who = (id) => (id === "cet appareil" ? "Cet appareil" : this.names[id] || (id === Store.userId ? "Vous" : "Une autre personne"));
    const fmtAt = (at) => { const d = new Date(at); return isNaN(d) ? "" : `${C.fmtDate(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`, "num")} ${fmtTime(d)}`; };
    const detail = (c) => {
      if (c.col === "adjustments") { const a = c.after || c.before; return h("div", { class: "small muted" }, a ? `${c.after ? "" : "Supprimé : "}${C.ADJUST_TYPES[a.type].label} ${empName(s, a.emp)} ${C.fmtDate(a.date, "short")} (${C.fmtHours(a.minutes)})` : ""); }
      if (c.col !== "weeks" || !("before" in c)) return h("div", { class: "small muted" }, c.col === "absences" ? (c.after ? `Absence : ${empName(s, c.after.emp)} ${C.fmtDate(c.after.from, "short")} → ${C.fmtDate(c.after.to, "short")}` : "Absence supprimée") : c.col === "config" ? `Paramètres : ${({ employees: "équipe", zones: "zones", settings: "règles", template: "modèle", calendars: "calendrier d'alternance" })[c.id] || c.id}` : "");
      const key = (x) => `${x.emp}|${x.date}`;
      const b = new Map(((c.before && c.before.shifts) || []).map((x) => [key(x), x])), a = new Map(((c.after && c.after.shifts) || []).map((x) => [key(x), x]));
      const lines = [];
      for (const [k, x] of a) { const y = b.get(k); if (!y) lines.push(h("div", { class: "add" }, `+ ${empName(s, x.emp)} ${C.fmtDate(x.date, "short")} : ${x.segs.map((g) => `${g.s}–${g.e} ${g.z}`).join(", ")}`)); else if (C.segKey(y.segs) !== C.segKey(x.segs)) lines.push(h("div", {}, `~ ${empName(s, x.emp)} ${C.fmtDate(x.date, "short")} : ${y.segs.map((g) => `${g.s}–${g.e} ${g.z}`).join(", ")} → ${x.segs.map((g) => `${g.s}–${g.e} ${g.z}`).join(", ")}`)); }
      for (const [k, y] of b) if (!a.has(k)) lines.push(h("div", { class: "del" }, `− ${empName(s, y.emp)} ${C.fmtDate(y.date, "short")} : ${y.segs.map((g) => `${g.s}–${g.e} ${g.z}`).join(", ")}`));
      if ((c.before || {}).status !== (c.after || {}).status) lines.push(h("div", {}, `Statut : ${(c.before || {}).status || "—"} → ${(c.after || {}).status || "—"}`));
      return h("div", { class: "diff" }, h("b", { class: "small" }, `Semaine du ${C.fmtWeek(c.id)}`), lines.slice(0, 60), lines.length > 60 ? h("div", { class: "muted" }, `… ${lines.length - 60} autres lignes`) : null);
    };
    wrap.append(h("section", { class: "card" }, h("h2", {}, "Modifications"), h("p", { class: "small muted" }, "Chaque modification garde les valeurs d'avant et d'après. « Revenir avant » rétablit l'état précédent (cette action est elle-même historisée)."),
      this.history.length ? h("div", { class: "list" }, this.history.slice(0, 150).map((e) => h("div", { class: "item", style: { "align-items": "flex-start" } },
        h("div", { class: "grow" },
          h("div", { class: "row" }, h("b", { class: "small" }, fmtAt(e.at)), h("span", { class: "chip" + (e.source === "assistant IA" ? " info" : e.source === "annulation" ? " warn" : "") }, e.source), h("span", { class: "small muted" }, who(e.by)), e.undone ? h("span", { class: "chip" }, "annulée") : null),
          h("div", { style: { margin: "4px 0" } }, e.summary),
          h("details", {}, h("summary", { class: "small muted" }, "Détail"), (e.changes || []).map(detail))),
        Store.canWrite && !e.undone && !e.tooBig && e.source !== "annulation" && e.changes && e.changes[0] && "after" in e.changes[0] ? btn("Revenir avant", () => this.undo(e), "sm") : null))) : h("p", { class: "muted" }, "Aucune modification enregistrée.")));
    const versions = h("section", { class: "card" }, h("h2", {}, "Versions enregistrées"), h("p", { class: "muted small" }, "Chargement…"));
    wrap.append(versions);
    Store.listLog("versions", 120).then((vs) => {
      versions.replaceChildren(h("h2", {}, "Versions enregistrées"), h("p", { class: "small muted" }, "Une version est enregistrée automatiquement à chaque validation, avant une régénération ou un remplacement."),
        vs.length ? h("div", { class: "list" }, vs.map((v) => h("div", { class: "item" }, h("div", { class: "grow" }, h("b", {}, `Semaine du ${C.fmtWeek(v.week)}`), h("div", { class: "small muted" }, `${v.label} · ${fmtAt(v.at)} · ${(v.data.shifts || []).length} créneaux · ${who(v.by)}`)),
          Store.canWrite ? btn("Restaurer", async () => {
            if (!(await confirmDialog("Restaurer cette version ?", `La semaine du ${C.fmtWeek(v.week)} reprendra l'état du ${fmtAt(v.at)}. L'état actuel est enregistré comme version avant, et l'action peut être annulée.`, "Restaurer"))) return;
            await this.saveVersion(v.week, "Avant restauration");
            const r = await this.commit([{ type: "putWeek", monday: v.week, week: { ...v.data, status: "brouillon" } }], { source: "restauration", summary: `Restauration de la semaine du ${C.fmtWeek(v.week)} (${fmtAt(v.at)})`, allowErrors: true });
            if (r.ok) { this.ui.monday = v.week; this.go("week"); }
          }, "sm") : null))) : h("p", { class: "muted" }, "Aucune version pour l'instant."));
    }).catch(() => versions.replaceChildren(h("h2", {}, "Versions enregistrées"), h("p", { class: "muted" }, "Impossible de charger les versions.")));
    return wrap;
  } };

  // ---------- Importation ----------
  SCREENS.import = { title: "Importation", render() {
    const s = this.state;
    const wrap = h("div", { class: "stack", style: { gap: "16px" } });
    if (!root.PlanningReference && root.PlanningReferenceLocked) {
      const input = h("input", { class: "input", id: "unlock-code", autocomplete: "off", autocapitalize: "none", spellcheck: "false", placeholder: "xxxx-xxxx-xxxx", style: { "max-width": "260px", "font-family": "var(--mono)" } });
      const msg = h("p", { class: "small", role: "alert" });
      const go = async () => {
        msg.textContent = "Vérification…"; msg.style.color = "";
        try { root.PlanningReference = await unlockReference(input.value); this.render(); }
        catch (e) { msg.textContent = "Code incorrect. Vérifiez-le (il est dans la conversation avec Claude) et réessayez."; msg.style.color = "var(--danger)"; }
      };
      wrap.append(h("section", { class: "card" }, h("h2", {}, s ? "Calendriers analysés" : "Bienvenue"),
        h("p", { class: "muted", style: { "margin-top": "8px" } }, "Les prénoms et horaires de l'équipe sont chiffrés dans cette appli. Tapez le code d'accès une seule fois : ils sont ensuite enregistrés sur ce téléphone."),
        h("form", { class: "row", style: { "margin-top": "12px" }, onSubmit: (e) => { e.preventDefault(); go(); } }, input, h("button", { type: "submit", class: "btn primary" }, "Déverrouiller")), msg));
      return wrap;
    }
    if (!root.PlanningReference) return h("div", { class: "empty" }, "Données de référence indisponibles.");
    const R = root.PlanningReference;
    const refEmp = R.employees;
    const tplDays = (id) => R.template.shifts.filter((t) => t.emp === id);
    const doubts = R.template.shifts.filter((t) => t.segs.some((g) => g.doute));
    const calStats = (() => { const o = { E: 0, P: 0, W: 0, F: 0, "?": 0 }; for (const v of Object.values(R.calendars[0].months)) for (const c of v) o[c]++; return o; })();
    const refState = C.stateFromReference(R);
    wrap.append(h("section", { class: "card" },
      h("div", { class: "row between" }, h("h2", {}, "Calendriers analysés"), s ? h("span", { class: "chip ok" }, "Importés et confirmés") : h("span", { class: "chip info" }, "Import en cours…")),
      h("p", { class: "small muted" }, `Sources : ${R.source.planning} ; ${R.source.alternance}. Lecture faite le ${C.fmtDate(R.source.importedOn, "num")}.`),
      h("h3", { style: { "margin-top": "14px" } }, "1. Planning modèle (semaine du 19/10/2026)"),
      h("ul", { class: "small" },
        h("li", {}, "16 prénoms sur le planning papier. Depuis : Lydia (la patronne) est retirée du planning, Sonia, Sylvie et Sophie ne font plus partie de l'équipe, Amandine est en vacances."),
        h("li", {}, "Chaque journée = 2 blocs « De / A » séparés par une pause de 30 min (ex. 13:30–17:00 puis 17:30–21:00). La 3e colonne de chaque jour est vide."),
        h("li", {}, "Totaux vérifiés : ils correspondent à la colonne « Total » du papier (35 h, Mathilde 30 h)."),
        h("li", {}, "Couleurs : légende manuscrite « ZP » en vert = zone publique, « ZR » en orange = zone réservée."),
        h("li", {}, "Horaires types : ouverture 05:30, 06:00 ou 07:00 ; après-midi 13:30, 14:30 ou 15:30 ; fermeture 21:00 ou 22:00. Couverture 7 jours sur 7."),
        h("li", {}, "Une seule semaine est fournie (« Semaine 1 », « Page 1/2 ») : aucune rotation ne peut encore être déduite.")),
      h("div", { class: "t-wrap" }, h("table", { class: "t" }, h("thead", {}, h("tr", {}, h("th", {}, "Prénom"), C.DAYS_SHORT.map((d) => h("th", {}, d)), h("th", {}, "Total"))),
        h("tbody", {}, refEmp.filter((e) => tplDays(e.id).length).map((e) => h("tr", {}, h("td", {}, h("b", {}, e.name)),
          C.DAYS_SHORT.map((_, i) => { const t = tplDays(e.id).find((x) => x.dow === i); return h("td", {}, t ? h("div", { class: "stack", style: { gap: "2px" } }, t.segs.map((g) => blk(refState, g))) : ""); }),
          h("td", { class: "num" }, `${R.totalsOnPaper[e.id]} h`)))))),
      h("h3", { style: { "margin-top": "14px" } }, "2. Calendrier d'alternance (BTS MCO 1, août 2026 → juillet 2027)"),
      h("ul", { class: "small" },
        h("li", {}, `${calStats.P} jours de formation au CFA (rose), ${calStats.E} jours en entreprise, ${calStats.F} jours fériés, ${calStats.W} jours de week-end.`),
        h("li", {}, "Rythme le plus fréquent : 2 jours de CFA (souvent jeudi-vendredi ou lundi-mardi), avec des semaines complètes (5–9 oct., 14–18 déc., 22–26 mars, 19–23 avril, 5–9 juillet). « BTS BLANC » du 1er au 4 juin 2027 compté comme formation."),
        h("li", {}, "La semaine du 19/10/2026 est entièrement « entreprise » : cohérent avec Fleur et Camilian au travail ce jour-là."),
        h("li", {}, "Week-ends : aucun cours. Hypothèse retenue : travail possible le week-end (le planning modèle fait travailler Fleur et Camilian le samedi et le dimanche)."),
        h("li", {}, "Avant août 2026 et après juillet 2027 : statut inconnu, jamais considéré comme disponible.")),
      h("h3", { style: { "margin-top": "14px" } }, "3. Zones par personne"),
      s ? h("ul", { class: "small" }, s.employees.map((e) => h("li", {}, h("b", {}, e.name), ` : ${Object.entries(e.zones || {}).map(([z, lv]) => `${z}${lv === "confirme" ? " (confirmée)" : lv === "incertain" ? " (à confirmer)" : ""}`).join(", ") || "à définir"}${e.onLeave ? " — en vacances" : ""}`)))
        : h("ul", { class: "small" }, refEmp.map((e) => h("li", {}, h("b", {}, e.name), ` : ${Object.entries(e.zones).map(([z, lv]) => `${z}${lv === "incertain" ? " (à confirmer)" : ""}`).join(", ") || "inconnue"} — ${e.zoneNote}`))),
      h("h3", { style: { "margin-top": "14px" } }, "Points incertains"),
      (() => {
        const left = s ? Object.values(s.weeks).flatMap((w) => w.shifts).filter((x) => x.segs.some((g) => g.doute)) : doubts;
        if (s && !left.length) return h("p", { class: "small", style: { color: "var(--ok)" } }, "Aucun : toutes les informations sont confirmées.");
        return h("ul", { class: "small" }, (s ? left.map((x) => h("li", {}, `${empName(s, x.emp)}, ${C.fmtDate(x.date, "day")} : couleur à confirmer.`)) : doubts.map((t) => h("li", {}, `${C.empById(refState, t.emp).name}, ${C.DAYS[t.dow].toLowerCase()} : ${t.segs.filter((g) => g.doute).map((g) => `${g.s}–${g.e}`).join(", ")} — couleur mélangée, enregistrée en ZR.`))));
      })(),
      h("h3", { style: { "margin-top": "14px" } }, "Questions encore ouvertes (facultatif)"),
      h("ol", { class: "small" }, R.questions.map((q) => h("li", {}, q))),
      Store.canWrite ? h("div", { class: "row", style: { "margin-top": "14px" } }, btn(s ? "Réimporter ces données…" : "Importer ces données", () => this.importReference(), "primary"), h("span", { class: "small muted" }, s ? "Remplace l'équipe, les zones, le modèle et le calendrier (après confirmation). Les plannings et absences sont conservés." : "Crée l'équipe, les zones, le modèle et le calendrier, ainsi que la semaine du 19/10/2026 telle qu'elle est sur le papier.")) : null));

    if (s && Store.canWrite) {
      // Import d'une photo de planning modèle
      const imgCard = h("section", { class: "card" }, h("h2", {}, "Importer un nouveau planning modèle"),
        h("p", { class: "small muted" }, "Photo ou capture d'écran (JPEG, PNG) : l'assistant lit les horaires et les couleurs, puis vous corrigez avant d'enregistrer. Ou un fichier CSV au format de l'export."),
        h("div", { class: "row", style: { "margin-top": "10px" } },
          h("label", { class: "btn" }, "Choisir une photo…", h("input", { type: "file", accept: "image/*", hidden: true, onChange: (e) => this.importPlanningImage(e.target.files[0]) })),
          h("label", { class: "btn" }, "Choisir un CSV…", h("input", { type: "file", accept: ".csv,text/csv", hidden: true, onChange: (e) => this.importCSV(e.target.files[0]) }))),
        AI.imagesOk ? null : h("p", { class: "small muted", style: { "margin-top": "8px" } }, "La lecture de photos nécessite l'assistant IA (disponible dans Claude). Le CSV fonctionne partout."));
      const calCard = h("section", { class: "card" }, h("h2", {}, "Importer un calendrier d'alternance"),
        h("p", { class: "small muted" }, "Photo ou capture du calendrier de l'école : chaque jour est classé (entreprise, formation, week-end, férié, inconnu). Vous corrigez ensuite case par case dans « Calendrier alternants »."),
        h("div", { class: "row", style: { "margin-top": "10px" } }, h("label", { class: "btn" }, "Choisir une photo…", h("input", { type: "file", accept: "image/*", hidden: true, onChange: (e) => this.importCalendarImage(e.target.files[0]) }))));
      wrap.append(imgCard, calCard);
    }
    return wrap;
  } };

  App.importReference = async function (auto) {
    const R = root.PlanningReference, existing = !!this.state;
    if (existing && !(await confirmDialog("Réimporter les calendriers analysés ?", "L'équipe, les zones, le planning modèle et le calendrier d'alternance seront remplacés par les données extraites des photos (vos corrections seront perdues ; elles restent dans l'historique). Les plannings et absences sont conservés.", "Réimporter", true))) return;
    if (!Store.canWrite) { toast(Store.readOnlyReason, "err"); return; }
    const base = C.stateFromReference(R);
    const changes = C.CONFIG_KEYS.map((k) => ({ col: "config", id: k, before: existing ? C.clone(this.state[k]) : null, after: base[k] }));
    let weekChange = null;
    if (!existing || !C.getWeek(this.state, R.template.referenceWeek)) {
      const wk = { week: R.template.referenceWeek, status: "brouillon", source: "planning papier (photo)", refId: "papier-" + R.template.referenceWeek, shifts: R.template.shifts.map((t, i) => ({ id: `ref-${i}`, emp: t.emp, date: C.addDays(R.template.referenceWeek, t.dow), segs: C.clone(t.segs) })) };
      weekChange = { col: "weeks", id: R.template.referenceWeek, before: null, after: wk };
      changes.push(weekChange);
    }
    const prev = this.state;
    this.state = { ...base, weeks: prev ? prev.weeks : {}, absences: prev ? prev.absences : {}, adjustments: prev ? prev.adjustments || {} : {} };
    if (weekChange) this.state.weeks[weekChange.id] = weekChange.after;
    const ok = await this.persist(changes, "import", existing ? "Réimport des calendriers analysés" : "Import initial des deux calendriers");
    if (!ok) { this.state = prev; this.render(); return; }
    this.loadError = null;
    toast(auto ? "Planning de l'équipe chargé." : "Calendriers importés.");
    await this.syncReference();
    this.ui.monday = R.template.referenceWeek;
    this.go("week");
  };

  App.importCSV = async function (file) {
    if (!file) return;
    const text = await file.text().catch(() => "");
    const { shifts, rejected } = C.csvToShifts(this.state, text);
    if (!shifts.length) { this.showErrors([`Aucun créneau reconnu.${rejected.length ? " Exemple : ligne " + rejected[0].line + ", " + rejected[0].why + "." : ""}`], "Import CSV"); return; }
    const weeks = [...new Set(shifts.map((x) => C.mondayOf(x.date)))];
    const r = C.applyOps(this.state, [{ type: "importShifts", shifts }], { allowErrors: true });
    const issues = weeks.flatMap((m) => C.validateWeek(r.state, m)).filter((i) => i.level === "erreur");
    openDialog({ title: "Aperçu de l'import CSV", wide: true, body: h("div", { class: "stack" },
      h("p", {}, `${shifts.length} créneau(x) reconnu(s) sur ${weeks.length} semaine(s). Les créneaux existants des mêmes personnes aux mêmes dates seront remplacés.`),
      rejected.length ? h("div", {}, h("b", {}, `${rejected.length} ligne(s) ignorée(s) :`), rejected.slice(0, 20).map((x) => h("div", { class: "small" }, `Ligne ${x.line} : ${x.why}`))) : null,
      issues.length ? h("div", {}, h("b", { style: { color: "var(--danger)" } }, `${issues.length} erreur(s) après import (à corriger ensuite) :`), issues.slice(0, 15).map((i) => h("div", { class: "issue erreur" }, h("span", { class: "ico" }, "!"), h("span", { class: "small" }, i.msg)))) : h("p", { style: { color: "var(--ok)" } }, "Aucune erreur détectée.")),
      actions: [{ label: "Annuler" }, { label: "Importer", primary: true, onClick: async () => { for (const m of weeks) if (C.getWeek(this.state, m)) await this.saveVersion(m, "Avant import CSV"); const res = await this.commit([{ type: "importShifts", shifts }], { source: "import", summary: `Import CSV (${file.name})`, allowErrors: true }); if (res.ok) { this.ui.monday = weeks[0]; this.go("week"); } return res.ok; } }] });
  };

  App.importPlanningImage = async function (file) {
    if (!file) return;
    if (!AI.imagesOk) { toast("La lecture de photos n'est pas disponible ici (ouvrez l'application dans Claude).", "err"); return; }
    const d = openDialog({ title: "Lecture de la photo…", body: h("p", { class: "muted" }, "Claude lit le planning. Cela peut prendre une à deux minutes."), actions: [] });
    let data;
    try { data = await AI.readPlanningImage(file, this); } catch (e) { d.close(); toast(AI.errorText(e), "err"); return; }
    d.close();
    this.reviewReadPlanning(data, { mode: "modele", fileName: file.name });
  };

  // Planning fait ailleurs (papier, autre outil) : photo ou fichier → vérification → semaine de l'appli
  App.importWeekFile = async function (file, monday) {
    if (!file) return;
    const name = (file.name || "").toLowerCase(), type = file.type || "";
    const isImg = type.startsWith("image/") || /\.(jpe?g|png|heic|heif|webp|gif)$/.test(name);
    const isCSV = /\.csv$/.test(name) || type === "text/csv";
    const isXLSX = /\.(xlsx|xlsm)$/.test(name) || type.includes("spreadsheetml");
    if (/\.pdf$/.test(name) || type === "application/pdf") { this.showErrors(["Les PDF ne peuvent pas être lus directement : faites une capture d'écran du planning (ou exportez-le en Excel) et ajoutez-la comme photo."], "Import d'un planning"); return; }
    if (/\.(ods|xls)$/.test(name)) { this.showErrors(["Ce format de tableur n'est pas lu : enregistrez le fichier en .xlsx ou en .csv, ou ajoutez une capture d'écran."], "Import d'un planning"); return; }
    let text = "";
    if (isCSV) {
      text = await file.text().catch(() => "");
      const { shifts } = C.csvToShifts(this.state, text);
      if (shifts.length) { this.importCSV(file); return; }      // CSV au format de l'appli : import direct
    } else if (isXLSX) {
      try { text = await xlsxToText(file); } catch (e) { this.showErrors(["Le fichier Excel n'a pas pu être ouvert. Enregistrez-le en .xlsx ou .csv et réessayez."], "Import d'un planning"); return; }
      const asCSV = text.split("\n").map((l) => l.replace(/ \| /g, ";")).join("\n");
      if (C.csvToShifts(this.state, asCSV).shifts.length) { this.importCSV(new File([asCSV], file.name.replace(/\.\w+$/, ".csv"), { type: "text/csv" })); return; }
    } else if (!isImg) text = await file.text().catch(() => "");
    if (isImg ? !AI.imagesOk : !AI.sample) { this.showErrors([isImg ? "La lecture des photos utilise l'assistant Claude : ouvrez l'application dans Claude pour importer une photo." : "Ce tableau n'est pas au format de l'appli : sa lecture utilise l'assistant Claude. Ouvrez l'application dans Claude, ou exportez-le au format CSV de l'appli (écran Exportation)."], "Import d'un planning"); return; }
    if (!isImg && !text.trim()) { toast("Le fichier est vide ou illisible.", "err"); return; }
    const d = openDialog({ title: isImg ? "Lecture de la photo…" : "Lecture du fichier…", body: h("p", { class: "muted" }, "Claude lit le planning. Cela peut prendre une à deux minutes."), actions: [] });
    let data;
    try { data = isImg ? await AI.readPlanningImage(file, this) : await AI.readPlanningText(text.slice(0, 60000), this); } catch (e) { d.close(); toast(AI.errorText(e), "err"); return; }
    d.close();
    this.reviewReadPlanning(data, { mode: "semaine", monday, fileName: file.name });
  };

  // Bouton « Importer » de la semaine : planning fait sur papier ou dans un autre outil
  App.openImportWeek = function (monday) {
    const pick = (accept, id) => h("input", { type: "file", id, accept, hidden: true, onChange: (e) => { const f = e.target.files[0]; e.target.value = ""; if (f) { d.close(); this.importWeekFile(f, monday); } } });
    const d = openDialog({ title: "Importer un planning", body: h("div", { class: "stack" },
      h("p", {}, `Planning fait sur papier ou dans un autre outil, pour la semaine du ${C.fmtWeek(monday)} (modifiable à la vérification).`),
      h("div", { class: "row", style: { "flex-wrap": "wrap" } },
        h("label", { class: "btn primary" }, icon("import"), "Ajouter une photo", pick("image/*", "imp-photo")),
        h("label", { class: "btn" }, icon("import"), "Ajouter un fichier", pick("image/*,.csv,.txt,.xlsx,.xlsm,.ods,.pdf,text/csv,text/plain,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "imp-file"))),
      h("p", { class: "small muted" }, `Photo ou capture, Excel (.xlsx), CSV ou texte. L'appli lit le planning, vous vérifiez case par case, puis il est mis dans la semaine.${AI.imagesOk ? "" : " La lecture des photos et des tableaux libres utilise l'assistant Claude (application ouverte dans Claude)."}`)),
      actions: [{ label: "Fermer" }] });
  };

  App.reviewReadPlanning = function (data, o) {
    const s = this.state, week = o.mode === "semaine";
    const rows = (data && data.lignes) || [];
    if (!rows.length) { this.showErrors(["Aucun horaire n'a été reconnu. Essayez une photo plus nette, prise bien en face, ou un autre fichier."], "Import d'un planning"); return; }
    const draft = rows.map((r) => {
      const f = C.findEmployee(s, r.prenom);
      return { name: String(r.prenom || ""), emp: f.emp ? f.emp.id : "", days: Array.from({ length: 7 }, (_, i) => { const j = (r.jours || []).find((x) => Number(x.jour) === i); return j ? (j.blocs || []).map((b) => `${b.debut}-${b.fin} ${String(b.zone || "").toUpperCase()}${b.doute ? " ?" : ""}`).join(", ") : ""; }) };
    });
    const parse = (txt) => String(txt).split(",").map((p) => p.trim()).filter(Boolean).map((p) => { const m = p.match(/^(\S+)\s*-\s*(\S+)\s+([A-Za-z]+)/); return m ? { s: C.normTime(m[1]), e: C.normTime(m[2]), z: m[3].toUpperCase() } : { bad: p }; });
    const lu = data && C.isISO(data.semaine_du) ? C.mondayOf(data.semaine_du) : null;
    const weekIn = h("input", { type: "date", class: "input", id: "imp-week", value: lu || o.monday || this.ui.monday });
    const head = () => C.DAYS_SHORT.map((x, i) => h("th", {}, week && C.isISO(weekIn.value) ? `${x} ${C.fmtDate(C.addDays(C.mondayOf(weekIn.value), i), "short")}` : x));
    const thead = h("thead", {}, h("tr", {}, h("th", {}, "Ligne lue"), h("th", {}, "Personne"), head()));
    weekIn.addEventListener("change", () => thead.replaceChildren(h("tr", {}, h("th", {}, "Ligne lue"), h("th", {}, "Personne"), head())));
    const body = h("div", { class: "stack" },
      week ? h("div", { class: "form-grid" }, h("label", { class: "f" }, "Semaine du planning (n'importe quel jour)", weekIn), h("p", { class: "small muted", style: { "align-self": "end" } }, lu ? `Semaine lue sur le document : ${C.fmtWeek(lu)}.` : "Aucune date lue sur le document : vérifiez la semaine.")) : null,
      h("p", { class: "small muted" }, "Corrigez chaque case au format « 13:30-17:00 ZP, 17:30-21:00 ZP ». Un « ? » signale une lecture incertaine (à retirer une fois vérifiée). Rattachez chaque ligne à une personne de l'équipe."),
      (data && data.incertitudes || []).length ? h("div", { class: "banner small" }, "Incertitudes signalées : ", data.incertitudes.join(" ; ")) : null,
      h("div", { class: "t-wrap" }, h("table", { class: "t" }, thead,
        h("tbody", {}, draft.map((r) => h("tr", {}, h("td", {}, r.name),
          h("td", {}, h("select", { class: "input", style: { width: "auto" }, onChange: (e) => { r.emp = e.target.value; } }, h("option", { value: "" }, "Ignorer"), s.employees.map((e) => h("option", { value: e.id, selected: e.id === r.emp }, e.name)))),
          r.days.map((v, i) => h("td", {}, h("input", { class: "input", style: { "min-width": "170px", "font-size": "13px" }, value: v, onInput: (e) => { r.days[i] = e.target.value; } })))))))));
    openDialog({ title: week ? "Vérifier le planning importé" : "Vérifier le planning lu", wide: true, body, actions: [{ label: "Annuler" }, { label: week ? "Mettre dans le planning" : "Enregistrer comme modèle", primary: true, onClick: async () => {
      const shifts = [], problems = [];
      for (const r of draft) { if (!r.emp) continue; r.days.forEach((v, i) => { if (!v.trim()) return; if (v.includes("?")) problems.push(`${r.name}, ${C.DAYS[i]} : lecture incertaine non vérifiée`); const segs = parse(v.replace(/\?/g, "")); if (segs.some((g) => g.bad || !g.s || !g.e || !C.zoneById(s, g.z))) problems.push(`${r.name}, ${C.DAYS[i]} : « ${v} » illisible`); else shifts.push({ emp: r.emp, dow: i, segs }); }); }
      if (problems.length) { this.showErrors(problems.slice(0, 12), "À corriger avant d'enregistrer"); return false; }
      if (!shifts.length) { toast("Aucune ligne rattachée.", "err"); return false; }
      if (week) {
        if (!C.isISO(weekIn.value)) { toast("Choisissez la semaine.", "err"); return false; }
        const monday = C.mondayOf(weekIn.value), w = C.getWeek(s, monday);
        if (w && w.shifts.length && !(await confirmDialog("Cette semaine a déjà des horaires", `Les journées importées remplaceront celles des mêmes personnes (${shifts.length} journées). Une version de la semaine est enregistrée avant.`, "Importer"))) return false;
        if (w && w.shifts.length) await this.saveVersion(monday, "Avant import d'un planning");
        const res = await this.commit([{ type: "importShifts", shifts: shifts.map((x) => ({ emp: x.emp, date: C.addDays(monday, x.dow), segs: x.segs })) }], { source: "import", summary: `Planning importé (${o.fileName || "fichier"}) pour la semaine du ${C.fmtWeek(monday)}`, allowErrors: true });
        if (res.ok) { this.ui.monday = monday; this.go("week"); toast("Planning importé : vérifiez les alertes de la semaine."); }
        return res.ok;
      }
      if (!(await confirmDialog("Remplacer le planning modèle ?", `${shifts.length} journées type remplaceront le modèle actuel. L'ancien reste dans l'historique.`, "Remplacer"))) return false;
      const r = await this.commit([{ type: "setTemplate", template: { label: `Modèle importé le ${C.fmtDate(this.today(), "num")}`, referenceWeek: lu, shifts } }], { source: "import", summary: `Nouveau planning modèle (photo ${o.fileName || ""})` });
      return r.ok;
    } }] });
  };

  // Lecture d'un .xlsx sans bibliothèque : dézippe (deflate) et rend chaque feuille en lignes « a | b | c ».
  async function xlsxToText(file) {
    const buf = new Uint8Array(await file.arrayBuffer()), dv = new DataView(buf.buffer);
    let eocd = -1;
    for (let i = buf.length - 22; i >= Math.max(0, buf.length - 70000); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw new Error("zip");
    const n = dv.getUint16(eocd + 10, true); let p = dv.getUint32(eocd + 16, true);
    const files = {}, dec = new TextDecoder();
    for (let k = 0; k < n; k++) {
      const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
      const fname = dec.decode(buf.subarray(p + 46, p + 46 + nl));
      files[fname] = { method, csize, off };
      p += 46 + nl + el + cl;
    }
    const read = async (fname) => {
      const f = files[fname]; if (!f) return "";
      const start = f.off + 30 + dv.getUint16(f.off + 26, true) + dv.getUint16(f.off + 28, true);
      const raw = buf.subarray(start, start + f.csize);
      if (f.method === 0) return dec.decode(raw);
      const ds = new Blob([raw]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
      return await new Response(ds).text();
    };
    const xml = (t) => new DOMParser().parseFromString(t, "application/xml");
    const shared = [];
    const ss = await read("xl/sharedStrings.xml");
    if (ss) xml(ss).querySelectorAll("si").forEach((si) => shared.push(Array.from(si.getElementsByTagName("t")).map((t) => t.textContent).join("")));
    const sheets = Object.keys(files).filter((f) => /^xl\/worksheets\/sheet\d+\.xml$/.test(f)).sort((a, b) => parseInt(a.match(/\d+/)) - parseInt(b.match(/\d+/)));
    const hhmm = (x) => { const m = Math.round(x * 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };
    const out = [];
    for (const sh of sheets.slice(0, 12)) {
      out.push(`--- Feuille ${sh.match(/\d+/)[0]} ---`);
      xml(await read(sh)).querySelectorAll("row").forEach((row) => {
        const cells = Array.from(row.getElementsByTagName("c")).map((c) => {
          const t = c.getAttribute("t"), v = c.getElementsByTagName("v")[0], is = c.getElementsByTagName("is")[0];
          if (t === "s" && v) return shared[+v.textContent] || "";
          if (t === "inlineStr" && is) return is.textContent;
          if (!v) return "";
          const num = Number(v.textContent);
          if (t !== "str" && !isNaN(num)) { if (num > 0 && num < 1) return hhmm(num); if (num > 30000 && num < 80000 && Number.isInteger(num)) return C.addDays("1899-12-30", num); }
          return v.textContent;
        });
        if (cells.some((x) => String(x).trim())) out.push(cells.join(" | "));
      });
    }
    return out.join("\n");
  }
  App.xlsxToText = xlsxToText;

  App.importCalendarImage = async function (file) {
    if (!file) return;
    if (!AI.imagesOk) { toast("La lecture de photos n'est pas disponible ici (ouvrez l'application dans Claude).", "err"); return; }
    const d = openDialog({ title: "Lecture du calendrier…", body: h("p", { class: "muted" }, "Claude lit le calendrier. Cela peut prendre une à deux minutes."), actions: [] });
    let data;
    try { data = await AI.readCalendarImage(file); } catch (e) { d.close(); toast(AI.errorText(e), "err"); return; }
    d.close();
    const months = {};
    for (const [k, v] of Object.entries((data && data.mois) || {})) {
      if (!/^\d{4}-\d{2}$/.test(k)) continue;
      const len = new Date(Date.UTC(+k.slice(0, 4), +k.slice(5, 7), 0)).getUTCDate();
      months[k] = String(v).toUpperCase().replace(/[^EPWF?]/g, "?").slice(0, len).padEnd(len, "?");
    }
    const keys = Object.keys(months).sort();
    if (!keys.length) { toast("Aucun mois reconnu sur l'image.", "err"); return; }
    const nameIn = h("input", { class: "input", value: (data && data.nom) || "Nouveau calendrier" });
    const s = this.state;
    const replaceSel = h("select", { class: "input" }, h("option", { value: "" }, "Ajouter comme nouveau calendrier"), s.calendars.map((c) => h("option", { value: c.id }, `Remplacer « ${c.name} »`)));
    const preview = h("div", { class: "yeargrid" }, keys.map((k) => h("div", { class: "ymonth" }, h("h3", {}, `${C.MONTHS[+k.slice(5) - 1]} ${k.slice(0, 4)}`), h("div", { class: "days" }, Array.from({ length: C.dow(`${k}-01`) }, () => h("span", { class: "yday blank" })), Array.from(months[k]).map((c, i) => h("span", { class: `yday ${c === "?" ? "Q" : c}` }, i + 1))))));
    openDialog({ title: "Vérifier le calendrier lu", wide: true, body: h("div", { class: "stack" }, (data.incertitudes || []).length ? h("div", { class: "banner small" }, "Incertitudes : ", data.incertitudes.join(" ; ")) : null, h("div", { class: "form-grid" }, h("label", { class: "f" }, "Nom", nameIn), h("label", { class: "f" }, "Enregistrement", replaceSel)), preview, h("p", { class: "small muted" }, "Après l'enregistrement, corrigez les jours mal lus dans « Calendrier alternants » (mode « Corriger des jours »).")),
      actions: [{ label: "Annuler" }, { label: "Enregistrer", primary: true, onClick: async () => {
        const id = replaceSel.value || C.slug(nameIn.value) + "-" + Date.now().toString(36).slice(-4);
        if (replaceSel.value && !(await confirmDialog("Remplacer le calendrier ?", "L'ancien calendrier reste dans l'historique.", "Remplacer", true))) return false;
        const r = await this.commit([{ type: "putCalendar", replace: !!replaceSel.value, calendar: { id, name: nameIn.value || "Calendrier", from: `${keys[0]}-01`, to: `${keys[keys.length - 1]}-${String(months[keys[keys.length - 1]].length).padStart(2, "0")}`, months, note: "Importé depuis une photo : à vérifier." } }], { source: "import" });
        if (r.ok) { this.ui.calId = id; this.go("alternants"); }
        return r.ok;
      } }] });
  };

  // ---------- Fiche heures d'une personne (semaine ou mois) ----------
  App.openPerson = function (empId, scope) {
    let mode = scope === "month" ? "month" : "week";
    let monday = this.ui.monday, month = this.ui.month;
    if (mode === "week" && this.ui.screen === "month") monday = C.mondayOf(`${month}-01`);
    const body = h("div", { class: "stack" });
    const range = () => {
      if (mode === "week") return { from: monday, to: C.addDays(monday, 6), label: `Semaine du ${C.fmtWeek(monday)}` };
      const [y, m] = month.split("-").map(Number);
      return { from: `${month}-01`, to: `${month}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, "0")}`, label: `${C.MONTHS[m - 1]} ${y}` };
    };
    const move = (n) => {
      if (mode === "week") monday = C.addDays(monday, 7 * n);
      else { const [y, m] = month.split("-").map(Number); const d = new Date(Date.UTC(y, m - 1 + n, 1)); month = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`; }
      draw();
    };
    const draw = () => {
      const s = this.state, e = C.empById(s, empId);
      if (!e) { body.replaceChildren(h("p", {}, "Personne introuvable.")); return; }
      const r = range(), x = C.hoursSummary(s, empId, r.from, r.to);
      const ref = mode === "week" ? C.templateMinutes(s, empId) : 0;
      const kpi = (label, val, color) => h("div", { class: "kpi" }, h("b", { style: color ? { color } : {} }, val), h("span", {}, label));
      const typeSel = h("select", { class: "input", id: "aj-type" }, Object.entries(C.ADJUST_TYPES).map(([k, v]) => h("option", { value: k }, v.label)));
      const dateIn = h("input", { type: "date", class: "input", id: "aj-date", value: r.from <= this.today() && this.today() <= r.to ? this.today() : r.from });
      const durIn = h("input", { class: "input", id: "aj-dur", placeholder: "ex. 1h30, 0:20, 7h", inputmode: "text" });
      const noteIn = h("input", { class: "input", id: "aj-note", maxlength: "200", placeholder: "Facultatif" });
      const realIn = h("input", { type: "time", class: "input", id: "aj-real", "aria-label": "Heure réelle" });
      const realLbl = h("span", {}, "Heure réelle d'arrivée");
      const hint = h("p", { class: "small muted", id: "aj-hint" });
      const refresh = () => {
        realLbl.textContent = typeSel.value === "retard" ? "Heure réelle d'arrivée" : typeSel.value === "heures_sup" ? "Heure réelle de départ" : "";
        realIn.parentElement && (realIn.parentElement.hidden = typeSel.value === "journee_sup");
        const st = this.state.settings;
        const w = C.getWeek(this.state, C.mondayOf(dateIn.value));
        const sh = w && w.shifts.find((x) => x.emp === empId && x.date === dateIn.value);
        hint.textContent = typeSel.value === "journee_sup" ? "" : `${sh ? `Prévu ce jour : ${sh.segs[0].s}–${sh.segs[sh.segs.length - 1].e}. ` : "Pas d'horaire prévu ce jour-là. "}${typeSel.value === "retard" ? `Un retard compte à partir de ${st.lateThreshold || 5} min.` : `Les heures sup comptent à partir de ${st.extraThreshold || 5} min après l'heure.`}`;
      };
      typeSel.addEventListener("change", () => { if (typeSel.value === "journee_sup" && !durIn.value) durIn.value = "7h"; refresh(); });
      dateIn.addEventListener("change", refresh);
      const cH = (C.empById(this.state, empId) || {}).contractHours || this.state.settings.contractHours || 35;
      body.replaceChildren(...[
        h("div", { class: "row between" },
          h("div", { class: "seg-ctl", role: "group", "aria-label": "Période" }, ["week", "month"].map((m) => h("button", { type: "button", "aria-pressed": String(m === mode), onClick: () => { mode = m; if (m === "month") month = monday.slice(0, 7); draw(); } }, m === "week" ? "Semaine" : "Mois"))),
          h("div", { class: "row" }, iconBtn("left", "Période précédente", () => move(-1)), h("b", { style: { "text-transform": mode === "month" ? "capitalize" : "none" } }, r.label), iconBtn("right", "Période suivante", () => move(1)))),
        h("div", { class: "kpis" },
          kpi("prévues au planning", C.fmtHours(x.planned)),
          kpi("heures sup", x.extra ? "+" + C.fmtHours(x.extra) : "0 h", x.extra ? "var(--ok)" : ""),
          kpi(`journée(s) en plus${x.extraDayCount ? " (" + x.extraDayCount + ")" : ""}`, x.extraDays ? "+" + C.fmtHours(x.extraDays) : "0 h", x.extraDays ? "var(--ok)" : ""),
          kpi("retards", x.late ? "−" + C.fmtHours(x.late) : "0 h", x.late ? "var(--danger)" : ""),
          kpi("total réel", C.fmtHours(x.total))),
        mode === "week" ? h("p", { class: "small muted" }, `Contrat : ${cH} h par semaine${x.total !== cH * 60 ? ` (${x.total > cH * 60 ? "+" : "−"}${C.fmtHours(Math.abs(x.total - cH * 60))})` : " ✓"}${ref ? ` · planning modèle : ${C.fmtHours(ref)}` : ""}.`) : null,
        h("details", { open: mode === "week" }, h("summary", { class: "small" }, `${x.workedDays} jour(s) planifié(s)`),
          h("div", { class: "list" }, x.days.map((d) => h("div", { class: "item" }, h("span", { class: "grow" }, C.fmtDate(d.date, "day")), h("span", { class: "small muted num" }, C.segLabel(d.segs)), h("b", { class: "num small" }, C.fmtHours(d.minutes)))))),
        this.linkSection(empId),
        h("h3", {}, "Heures sup, journées en plus et retards"),
        x.adjustments.length ? h("div", { class: "list" }, x.adjustments.map((a) => {
          const t = C.ADJUST_TYPES[a.type];
          return h("div", { class: "item" },
            h("span", { class: t.sign > 0 ? "chip ok" : "chip err" }, t.label),
            h("div", { class: "grow" }, h("div", {}, C.fmtDate(a.date, "day")), a.note ? h("div", { class: "small muted" }, a.note) : null),
            h("b", { class: "num", style: { color: t.sign > 0 ? "var(--ok)" : "var(--danger)" } }, `${t.sign > 0 ? "+" : "−"}${C.fmtHours(a.minutes)}`),
            Store.canWrite ? iconBtn("close", "Supprimer", async () => { if (await confirmDialog("Supprimer cette ligne ?", `${t.label} du ${C.fmtDate(a.date, "day")} (${C.fmtHours(a.minutes)}).`, "Supprimer", true)) { await this.commit([{ type: "removeAdjustment", id: a.id }]); draw(); } }) : null);
        })) : h("p", { class: "small muted" }, "Rien sur cette période."),
        Store.canWrite ? h("form", { class: "stack", onSubmit: async (ev) => {
          ev.preventDefault();
          let min = C.parseDuration(durIn.value), note = noteIn.value;
          if (realIn.value && typeSel.value !== "journee_sup") {
            const dv = C.deviationFromTimes(this.state, empId, dateIn.value, typeSel.value === "retard" ? { arrive: realIn.value } : { depart: realIn.value });
            if (dv.error) { toast(dv.error, "err"); return; }
            const got = typeSel.value === "retard" ? dv.late : dv.extra, raw = typeSel.value === "retard" ? dv.lateRaw : dv.extraRaw;
            if (!got) { toast(raw ? `${raw} min seulement : rien n'est compté (seuil de 5 min).` : "Pas d'écart avec l'horaire prévu : rien n'est compté.", ""); return; }
            min = got;
            note = [`${typeSel.value === "retard" ? "Arrivée" : "Départ"} à ${realIn.value} (prévu ${typeSel.value === "retard" ? dv.planned.s : dv.planned.e})`, note].filter(Boolean).join(" · ");
          }
          if (!min) { toast("Durée illisible : écrivez par exemple 1h30, 0:20 ou 7h, ou indiquez l'heure réelle.", "err"); return; }
          const res = await this.commit([{ type: "addAdjustment", adjustment: { emp: empId, date: dateIn.value, type: typeSel.value, minutes: min, note } }]);
          if (res.ok) { toast("Ajouté."); draw(); }
        } },
          h("div", { class: "form-grid" }, h("label", { class: "f" }, "Type", typeSel), h("label", { class: "f" }, "Date", dateIn), h("label", { class: "f" }, "Durée", durIn), h("label", { class: "f" }, realLbl, realIn)),
          hint,
          h("label", { class: "f" }, "Note", noteIn),
          h("div", {}, h("button", { type: "submit", class: "btn primary" }, "Ajouter"))) : null].filter(Boolean));
      refresh();
    };
    draw();
    openDialog({ title: empName(this.state, empId), body, wide: true, actions: [{ label: "Fermer", primary: true }] });
  };

  // ---------- Plannings papier fournis avec l'appli ----------
  // Ajoutés d'office si la semaine est vide ; sinon proposés (jamais de remplacement silencieux).
  App.syncReference = async function () {
    const R = root.PlanningReference;
    if (!R || !this.state || !Store.canWrite) return;
    this.pendingRef = [];
    for (const u of R.ruleUpdates || []) {
      const ops = [];
      for (const [id, rules] of Object.entries(u.rules || {})) {
        const e = C.empById(this.state, id);
        if (e && !(e.rulesApplied || []).includes(u.id)) ops.push({ type: "updateEmployee", id, patch: { rules: { ...(e.rules || {}), ...rules }, rulesApplied: [...(e.rulesApplied || []), u.id] } });
      }
      for (const [id, cal] of Object.entries(u.calendars || {})) {
        const e = C.empById(this.state, id);
        if (e && (e.role !== "alternant" || e.calendarId !== cal)) ops.push({ type: "updateEmployee", id, patch: { role: "alternant", calendarId: cal } });
      }
      if (ops.length) await this.commit(ops, { source: "import", summary: "Règles personnelles : horaires et jours de repos fixes, calendrier BTS des alternants", quiet: true, noImpacts: true });
    }
    for (const x of R.extraWeeks || []) {
      const cur = this.state.weeks[x.monday];
      if (cur && cur.refId === x.refId) continue;
      const p = { x };
      if (!cur || !cur.shifts.length) await this.applyRefWeek(p, false);
      else if (x.replace) await this.applyRefWeek(p, true); // nouveau planning papier fourni : il remplace la semaine (version gardée)
      else this.pendingRef.push(p);
    }
    // Départs de l'équipe : la personne est désactivée et ses créneaux à partir de la date sont retirés
    // (ses postes deviennent « à pourvoir », les jours passés restent dans l'historique des heures).
    // Réparation : départ appliqué par une version antérieure (sans date de départ ni postes vidés).
    for (const u of R.teamUpdates || []) {
      if (!(this.state.settings.appliedUpdates || []).includes(u.id)) continue;
      const ops = [];
      for (const [id, from] of Object.entries(u.leave || {})) {
        const e = C.empById(this.state, id);
        if (!e || e.leftOn) continue;
        ops.push({ type: "updateEmployee", id, patch: { leftOn: from } });
        const refShifts = [
          ...R.template.shifts.map((t) => ({ ...t, date: C.addDays(R.template.referenceWeek, t.dow) })),
          ...(R.extraWeeks || []).flatMap((x) => x.shifts.map((t) => ({ ...t, date: C.addDays(x.monday, t.dow) }))),
        ].filter((t) => t.emp === id && t.date >= from);
        const byWeek = {};
        for (const t of refShifts) (byWeek[C.mondayOf(t.date)] = byWeek[C.mondayOf(t.date)] || []).push(t);
        for (const [m, list] of Object.entries(byWeek)) {
          const w = this.state.weeks[m];
          if (!w) continue;
          const missing = list.filter((t) => !w.shifts.some((x) => x.emp === id && x.date === t.date) && !(w.vacated || []).some((v) => v.emp === id && v.date === t.date));
          if (missing.length) ops.push({ type: "putWeek", monday: m, week: { ...C.clone(w), vacated: [...(w.vacated || []), ...missing.map((t) => ({ date: t.date, emp: id, segs: t.segs.map(({ s: a, e: b, z }) => ({ s: a, e: b, z })), reason: `départ de ${e.name}` }))] } });
        }
      }
      if (ops.length) await this.commit(ops, { source: "import", summary: "Départ de l'équipe : date et postes à pourvoir complétés", quiet: true, noImpacts: true, allowErrors: true });
    }
    for (const u of R.teamUpdates || []) {
      const done = this.state.settings.appliedUpdates || [];
      if (done.includes(u.id)) continue;
      const ops = [];
      for (const id of u.remove || []) {
        const e = C.empById(this.state, id);
        if (!e) continue;
        const used = Object.values(this.state.weeks).some((w) => w.shifts.some((x) => x.emp === id)) || this.state.template.shifts.some((t) => t.emp === id);
        ops.push(used ? { type: "updateEmployee", id, patch: { active: false, leftOn: (u.leftOn && u.leftOn[id]) || e.leftOn || this.today() } } : { type: "removeEmployee", id });
      }
      // Personne retirée de tout le planning (ex. la patronne) : ses créneaux, postes vidés, modèle, heures et fiche.
      for (const id of u.purge || []) {
        const st = this.state;
        for (const w of Object.values(st.weeks)) {
          const mine = w.shifts.filter((x) => x.emp === id), vac = (w.vacated || []).filter((v) => v.emp === id);
          if (mine.length || vac.length) ops.push({ type: "putWeek", monday: w.week, week: { ...C.clone(w), shifts: w.shifts.filter((x) => x.emp !== id), vacated: (w.vacated || []).filter((v) => v.emp !== id) } });
        }
        if (st.template.shifts.some((t) => t.emp === id)) ops.push({ type: "setTemplate", template: { ...C.clone(st.template), shifts: st.template.shifts.filter((t) => t.emp !== id) } });
        for (const a of Object.values(st.adjustments || {})) if (a.emp === id) ops.push({ type: "removeAdjustment", id: a.id });
        for (const a of Object.values(st.absences || {})) if (a.emp === id) ops.push({ type: "removeAbsence", id: a.id });
        if (C.empById(st, id)) ops.push({ type: "removeEmployee", id });
      }
      // Retour de congé sans date de fin : le congé devient une absence qui s'arrête la veille du retour.
      for (const [id, from] of Object.entries(u.returnFrom || {})) {
        const e = C.empById(this.state, id);
        if (!e || !e.onLeave || !(from > e.onLeave.since)) continue;
        ops.push({ type: "addAbsence", absence: { emp: id, type: e.onLeave.type || "vacances", from: e.onLeave.since, to: C.addDays(from, -1), note: "retour d'après le planning papier" } }, { type: "updateEmployee", id, patch: { onLeave: null } });
      }
      // Deux fiches pour une même personne : tout est réuni sur la bonne, puis l'autre est supprimée.
      if (u.mergeEmp && C.empById(this.state, u.mergeEmp.from) && C.empById(this.state, u.mergeEmp.to)) ops.push({ type: "mergeEmployee", from: u.mergeEmp.from, to: u.mergeEmp.to });
      if (u.paxImport) ops.push({ type: "setSettings", patch: { passengers: { ...(this.state.settings.passengers || {}), ...u.paxImport } } });
      if (u.addZone && !C.zoneById(this.state, u.addZone.id)) ops.push({ type: "addZone", zone: u.addZone });
      if (u.patchLinks) {
        const cur = this.state.settings.links || [];
        if (cur.some((l) => u.patchLinks[l.id])) ops.push({ type: "setSettings", patch: { links: cur.map((l) => (u.patchLinks[l.id] ? { ...l, ...u.patchLinks[l.id] } : l)) } });
      }
      if (u.addLinks) {
        const cur = this.state.settings.links || [];
        const add = u.addLinks.filter((l) => !cur.some((x) => x.id === l.id) && l.emps.every((id) => C.empById(this.state, id))).map((l) => ({ ...l, since: C.mondayOf(this.today()) }));
        if (add.length) ops.push({ type: "setSettings", patch: { links: [...cur, ...add] } });
      }
      // Compétences : tout le monde peut travailler en ZP ; le badge rouge (ZR) reprend les zones déjà autorisées ;
      // « ancien(ne) » pour chaque personne qui n'est pas en formation.
      if (u.skillsInit) for (const e of this.state.employees) {
        if (!(e.zones || {}).ZP) ops.push({ type: "setZones", emp: e.id, zones: { ...(e.zones || {}), ZP: "confirme" } });
        if (!e.skills) ops.push({ type: "updateEmployee", id: e.id, patch: { skills: { ancien: !this.skillOn(e, "formation") } } });
      }
      // Formation sans délai : la date de fin est retirée, la personne reste en formation tant qu'on ne décoche pas.
      if (u.trainingNoEnd) for (const e of this.state.employees) {
        if (!e.training || !e.training.until) continue;
        const { until, ...rest } = e.training;
        const wasOn = !e.training.ended && until > this.today();
        ops.push({ type: "updateEmployee", id: e.id, patch: { training: wasOn ? { ...rest, ended: undefined } : { ...rest, ended: e.training.ended || until } } });
      }
      for (const [id, from] of Object.entries(u.back || {})) if (C.empById(this.state, id)) ops.push({ type: "updateEmployee", id, patch: { active: true, leftOn: null, backOn: from } });
      for (const [id, leave] of Object.entries(u.onLeave || {})) if (C.empById(this.state, id)) ops.push({ type: "updateEmployee", id, patch: { onLeave: leave } });
      if (u.closing) {
        // Nouvelle heure de fermeture : services d'après-midi décalés à partir de la date, dans les semaines et le modèle.
        const cl = u.closing, st = this.state;
        for (const w of Object.values(st.weeks)) {
          if (C.addDays(w.week, 6) < cl.from) continue;
          if ((R.extraWeeks || []).some((x) => x.refId === w.refId && x.noClosing)) continue; // papier déjà aux nouveaux horaires
          let changed = false;
          const shifts = w.shifts.map((x) => { if (x.date < cl.from) return x; const segs = C.applyClosing(x.segs, cl); if (segs !== x.segs) changed = true; return { ...x, segs }; });
          if (changed) ops.push({ type: "putWeek", monday: w.week, week: { ...C.clone(w), shifts } });
        }
        const tpl = st.template.shifts.map((t) => ({ ...t, segs: C.applyClosing(t.segs, cl) }));
        if (tpl.some((t, i) => t.segs !== st.template.shifts[i].segs)) ops.push({ type: "setTemplate", template: { ...C.clone(st.template), shifts: tpl } });
        ops.push({ type: "setSettings", patch: { closingZP: cl.ZP, closingZR: cl.ZR } });
      }
      for (const [cid, tt] of Object.entries(u.timetables || {})) {
        const cal = this.state.calendars.find((c) => c.id === cid);
        if (cal) ops.push({ type: "putCalendar", replace: true, calendar: { ...C.clone(cal), timetable: C.clone(tt) } });
      }
      if (u.confirmAll) ops.push({ type: "confirmAll" });
      if (u.validatePaperWeeks) for (const w of Object.values(this.state.weeks)) {
        if (!(w.refId || /papier/.test(w.source || "")) || w.status === "validé" || !w.shifts.length) continue;
        if (C.blockingIssues(C.validateWeek(this.state, w.week)).length) continue; // une semaine avec une erreur reste en brouillon
        ops.push({ type: "setWeekStatus", monday: w.week, status: "validé", acknowledge: true });
      }
      if (u.settings) ops.push({ type: "setSettings", patch: u.settings });
      if (u.addStaffing) { const cur = this.state.settings.staffing || []; const add = u.addStaffing.filter((r) => !cur.some((x) => x.id === r.id)); if (add.length) ops.push({ type: "setSettings", patch: { staffing: [...cur, ...add] } }); }
      for (const [id, patch] of Object.entries(u.patchEmp || {})) {
        const e = C.empById(this.state, id); if (!e) continue;
        const { zones, ...rest } = patch;
        if (zones) {
          // Ses blocs dans une zone retirée passent dans sa zone (plannings enregistrés et modèle).
          const keep = Object.keys(zones), to = keep[0];
          const fix = (segs) => segs.map((g) => (keep.includes(g.z) || g.z === "ADM" ? g : { ...g, z: to }));
          for (const [m, w] of Object.entries(this.state.weeks)) if (w.shifts.some((x) => x.emp === id && x.segs.some((g) => !keep.includes(g.z) && g.z !== "ADM"))) ops.push({ type: "putWeek", monday: m, week: { ...w, shifts: w.shifts.map((x) => (x.emp === id ? { ...x, segs: fix(x.segs) } : x)) } });
          const t = this.state.template;
          if (t.shifts.some((x) => x.emp === id && x.segs.some((g) => !keep.includes(g.z) && g.z !== "ADM"))) ops.push({ type: "setTemplate", template: { ...t, shifts: t.shifts.map((x) => (x.emp === id ? { ...x, segs: fix(x.segs) } : x)) } });
          ops.push({ type: "setZones", emp: id, zones });
        }
        if (Object.keys(rest).length) ops.push({ type: "updateEmployee", id, patch: rest });
      }
      for (const [id, from] of Object.entries(u.leave || {})) {
        if (!C.empById(this.state, id)) continue;
        ops.push({ type: "updateEmployee", id, patch: { active: false, leftOn: from } });
        const nm = C.empById(this.state, id).name;
        for (const w of Object.values(this.state.weeks)) for (const x of w.shifts) if (x.emp === id && x.date >= from) ops.push({ type: "removeShift", emp: id, date: x.date, vacate: `départ de ${nm}` });
      }
      ops.push({ type: "setSettings", patch: { appliedUpdates: [...done, u.id] } });
      await this.commit(ops, { source: "import", summary: u.summary, quiet: true, noImpacts: true, allowErrors: true });
    }
    this.render();
  };
  App.applyRefWeek = async function (p, replacing) {
    const x = p.x, s = this.state;
    // Ancien employé présent sur un planning passé : remis dans les données comme parti (jamais planifié ensuite).
    const pre = [];
    for (const f of x.formerEmployees || []) {
      const e = C.empById(s, f.id);
      if (!e) pre.push({ type: "addEmployee", employee: { name: f.name, role: "salarie", zones: f.zones } }, { type: "updateEmployee", id: f.id, patch: { active: false, leftOn: f.leftOn } });
      else {
        const missing = Object.keys(f.zones || {}).filter((z) => !(e.zones || {})[z]);
        if (missing.length) pre.push({ type: "setZones", emp: f.id, zones: { ...(e.zones || {}), ...Object.fromEntries(missing.map((z) => [z, f.zones[z]])) } });
        if (e.active === false && !e.leftOn) pre.push({ type: "updateEmployee", id: f.id, patch: { leftOn: f.leftOn } });
      }
    }
    // Nouvelles personnes : ajoutées à l'équipe, en formation à partir de leur arrivée (jusqu'à ce qu'on décoche).
    for (const n of x.newEmployees || []) {
      if (C.empById(s, n.id)) continue;
      pre.push({ type: "addEmployee", employee: { name: n.name, role: "salarie", zones: n.zones } },
        { type: "updateEmployee", id: n.id, patch: { startedOn: n.since, training: { since: n.since }, ...(n.contractHours ? { contractHours: n.contractHours } : {}) } });
    }
    const week = { week: x.monday, status: "brouillon", source: x.source, refId: x.refId, shifts: x.shifts.map((t, i) => ({ id: `${x.refId}-${i}`, emp: t.emp, date: C.addDays(x.monday, t.dow), segs: C.clone(t.segs) })) };
    const ops = [];
    for (const [emp, zs] of Object.entries(x.zonesAdd || {})) {
      const e = C.empById(s, emp); if (!e) continue;
      const missing = zs.filter((z) => !(e.zones || {})[z]);
      if (missing.length) ops.push({ type: "setZones", emp, zones: { ...(e.zones || {}), ...Object.fromEntries(missing.map((z) => [z, "confirme"])) } });
    }
    ops.unshift(...pre);
    ops.push({ type: "putWeek", monday: x.monday, week });
    for (const ab of x.absences || []) {
      if (Object.values(s.absences || {}).some((y) => y.emp === ab.emp && y.from === ab.from && y.to === ab.to)) continue;
      if (C.empById(s, ab.emp) || pre.some((o) => o.type === "addEmployee" && C.slug(o.employee.name) === ab.emp)) ops.push({ type: "addAbsence", absence: { ...ab, id: `cp-${ab.emp}-${ab.from}` } });
    }
    if (replacing) await this.saveVersion(x.monday, "Avant remplacement par le planning papier");
    const r = await this.commit(ops, { source: "import", summary: `Planning papier de la semaine du ${C.fmtWeek(x.monday)}`, allowErrors: true, quiet: true, noImpacts: true });
    if (r.ok) {
      this.pendingRef = (this.pendingRef || []).filter((y) => y !== p);
      toast(`Planning de la semaine du ${C.fmtWeek(x.monday)} ajouté.`, "", { label: "Voir", fn: () => { this.ui.monday = x.monday; this.go("week"); } });
      this.render();
    }
  };

  // ---------- Exportation ----------
  SCREENS.export = { title: "Exportation", render() {
    const s = this.state;
    let scope = "semaine";
    const weekIn = h("input", { type: "date", class: "input", id: "ex-week", value: this.ui.monday });
    const monthIn = h("input", { type: "month", class: "input", id: "ex-month", value: this.ui.monday.slice(0, 7) });
    const box = h("div", {});
    const seg = h("div", { class: "seg-ctl", role: "group" }, ["semaine", "mois"].map((m) => h("button", { type: "button", "aria-pressed": String(m === scope), onClick: () => { scope = m; seg.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.textContent.toLowerCase() === m))); draw(); } }, m[0].toUpperCase() + m.slice(1))));
    const draw = () => box.replaceChildren(scope === "semaine" ? h("label", { class: "f" }, "Semaine contenant le", weekIn) : h("label", { class: "f" }, "Mois", monthIn));
    draw();
    const mondays = () => {
      if (scope === "semaine") return [C.mondayOf(weekIn.value)];
      const first = `${monthIn.value}-01`, [y, m] = monthIn.value.split("-").map(Number);
      const last = `${monthIn.value}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, "0")}`;
      const out = []; for (let d = C.mondayOf(first); d <= last; d = C.addDays(d, 7)) out.push(d); return out;
    };
    const name = (ext) => `planning-${scope === "semaine" ? C.mondayOf(weekIn.value) : monthIn.value}.${ext}`;
    const run = async (kind) => {
      const ms = mondays().filter((m) => C.getWeek(s, m) && C.getWeek(s, m).shifts.length);
      if (!ms.length) { toast("Aucun horaire sur cette période.", "err"); return; }
      let data, type;
      if (kind === "pdf") { data = X.weeksToPDF(s, ms, "RelayTime"); type = "application/pdf"; }
      else if (kind === "xlsx") { data = X.weeksToXLSX(s, ms); type = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"; }
      else { data = C.weeksToCSV(s, ms); type = "text/csv;charset=utf-8"; }
      await saveFile(name(kind), new Blob([data], { type }));
    };
    return h("div", { class: "stack", style: { gap: "16px" } },
      h("section", { class: "card" }, h("h2", {}, "Exporter le planning"),
        h("div", { class: "stack", style: { "margin-top": "12px" } }, h("div", { class: "row" }, seg), box,
          h("div", { class: "cards", style: { "margin-top": "8px" } },
            h("div", { class: "card flat" }, h("h3", {}, "PDF"), h("p", { class: "small muted" }, "Une page par semaine, en paysage, couleurs des zones et codes ZP/ZR. Pour afficher ou envoyer."), h("div", { style: { "margin-top": "10px" } }, btn("Télécharger le PDF", () => run("pdf"), "primary"))),
            h("div", { class: "card flat" }, h("h3", {}, "Excel (.xlsx)"), h("p", { class: "small muted" }, "Un onglet par semaine, cellules colorées par zone (hachures quand une journée mélange deux zones)."), h("div", { style: { "margin-top": "10px" } }, btn("Télécharger le fichier Excel", () => run("xlsx"), "primary"))),
            h("div", { class: "card flat" }, h("h3", {}, "CSV"), h("p", { class: "small muted" }, "Une ligne par personne et par jour (séparateur « ; »). Réimportable dans l'écran Importation."), h("div", { style: { "margin-top": "10px" } }, btn("Télécharger le CSV", () => run("csv"), "primary")))))),
      h("p", { class: "small muted" }, "Le téléchargement demande une confirmation. Les couleurs ne passent pas dans le CSV : les zones y sont écrites en toutes lettres (ZP, ZR)."));
  } };

  App.downloadPDF = async function (mondays, filename) {
    const ms = mondays.filter((m) => { const w = C.getWeek(this.state, m); return w && w.shifts.length; });
    if (!ms.length) { toast("Aucun horaire à télécharger sur cette période.", "err"); return; }
    const data = X.weeksToPDF(this.state, ms, "RelayTime");
    await saveFile(filename, new Blob([data], { type: "application/pdf" }));
  };

  async function saveFile(filename, blob) {
    const claude = root.claude;
    const dl = claude && typeof claude.use === "function" ? await claude.use("downloads").catch(() => null) : null;
    if (dl) {
      try { const r = await dl.save({ filename, data: blob }); if (r && r.status === "saved") toast(`${filename} enregistré.`); }
      catch (e) { if (e && e.code !== "cancelled" && e.code !== "declined") toast("Le fichier n'a pas pu être enregistré.", "err"); }
      return;
    }
    // Téléphone : menu de partage (Imprimer, Enregistrer dans Fichiers, AirDrop…) ; ordinateur : téléchargement.
    const touch = root.matchMedia && root.matchMedia("(pointer: coarse)").matches;
    if (touch && navigator.canShare) {
      try {
        const file = new File([blob], filename, { type: blob.type });
        if (navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: filename }); return; }
      } catch (e) { if (e && e.name === "AbortError") return; }
    }
    const url = URL.createObjectURL(blob);
    const a = h("a", { href: url, download: filename });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  // =====================================================================
  // Assistant IA (panneau)
  // =====================================================================
  App.proposals = [];
  App.showProposal = function (p) {
    p.id = C.uid("p"); p.state = "en attente";
    this.proposals.push(p);
    this.chat.push({ role: "proposal", id: p.id, text: "" });
    this.renderMessages();
  };
  App.applyProposal = async function (id) {
    const p = this.proposals.find((x) => x.id === id);
    if (!p || p.state !== "en attente") return;
    let ok;
    if (p.kind === "undo") { await this.undo(); ok = true; }
    else {
      for (const o of p.ops) if (o.type === "putWeek" && C.getWeek(this.state, o.monday)) await this.saveVersion(o.monday, "Avant génération (assistant)");
      const r = await this.commit(p.ops, { source: "assistant IA", summary: p.summary });
      ok = r.ok;
      if (!ok && r.errors) this.chat.push({ role: "system", text: "La modification n'a pas été appliquée : le planning a changé depuis la proposition." });
    }
    p.state = ok ? "appliquée" : "échec";
    this.chat.push({ role: "system", text: ok ? `Appliqué : ${p.summary}` : "Non appliqué." });
    Store.saveChat(this.chat.filter((m) => m.role === "user" || m.role === "assistant" || m.role === "system"));
    this.renderMessages();
  };
  App.rejectProposal = function (id) {
    const p = this.proposals.find((x) => x.id === id);
    if (!p) return;
    p.state = "refusée";
    this.chat.push({ role: "system", text: "Proposition écartée." });
    this.renderMessages();
  };

  App.renderAI = function () {
    const box = document.querySelector("#ai");
    if (!box) return;
    box.hidden = !this.ui.aiOpen;
    if (!this.ui.aiOpen) return;
    const statusText = { verification: "Connexion à Claude…", absent: "Indisponible ici", "sans-outils": "Lecture seule", pret: "Prêt" }[AI.status] || "";
    const msgs = h("div", { class: "msgs", id: "ai-msgs", "aria-live": "polite" });
    const ta = h("textarea", { class: "input", id: "ai-input", rows: "1", placeholder: "Ex. : Mets Fleur de 14 h à 21 h mardi prochain", disabled: AI.status !== "pret" && AI.status !== "sans-outils",
      onKeydown: (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); } },
      onInput: () => { ta.style.height = "auto"; ta.style.height = Math.min(140, ta.scrollHeight) + "px"; } });
    const send = h("button", { type: "submit", class: "btn primary", "aria-label": "Envoyer", disabled: AI.status !== "pret" && AI.status !== "sans-outils" }, icon("send"));
    const form = h("form", { onSubmit: (e) => { e.preventDefault(); this.askAI(ta.value); ta.value = ""; ta.style.height = "auto"; } }, ta, send);
    box.replaceChildren(
      h("header", {}, icon("spark"), h("h2", {}, "Assistant"), h("span", { class: "chip " + (AI.status === "pret" ? "ok" : "warn") }, statusText),
        iconBtn("info", "Données transmises à l'IA", () => this.aiInfo()),
        this.chat.length ? iconBtn("refresh", "Nouvelle conversation", () => { this.chat = []; this.proposals = []; Store.saveChat([]); this.renderMessages(); }) : null,
        iconBtn("close", "Fermer l'assistant", () => this.toggleAI(false))),
      msgs, form);
    this.renderMessages();
  };
  App.aiInfo = function () {
    openDialog({ title: "L'assistant et vos données", body: h("div", { class: "stack small" },
      h("p", {}, "L'assistant est Claude, utilisé avec le compte Claude de la personne qui écrit. Aucune clé API n'est stockée dans l'application."),
      h("p", {}, h("b", {}, "Envoyé à Claude à chaque message : "), "la date du jour, les prénoms de l'équipe, leur statut (salarié/alternant), leurs zones autorisées, et votre conversation. Pendant la réponse, Claude peut lire, via des outils contrôlés : les horaires d'une semaine, qui travaille un jour donné, les disponibilités, les congés (type et dates) et les points à vérifier."),
      h("p", {}, h("b", {}, "Jamais envoyé : "), "les notes des absences et des créneaux, l'historique, les photos d'origine (sauf si vous importez une photo, qui est alors lue par Claude)."),
      h("p", {}, h("b", {}, "Modifications : "), "Claude ne peut rien enregistrer. Il prépare une proposition, vérifiée par les mêmes règles que le planning ; vous cliquez sur « Appliquer » pour l'enregistrer. Tout est inscrit dans l'historique avec la mention « assistant IA »."),
      h("p", {}, "La conversation est gardée pour vous seul(e) (30 derniers messages).")), actions: [{ label: "Compris", primary: true }] });
  };
  App.renderMessages = function () {
    const box = document.querySelector("#ai-msgs");
    if (!box) return;
    const s = this.state;
    const kids = [];
    if (AI.status === "absent") kids.push(h("div", { class: "msg system" }, "L'assistant IA fonctionne dans la version Claude de l'appli (il utilise votre compte Claude, sans clé à configurer). Ici, tout le reste marche normalement.", h("div", { style: { "margin-top": "10px" } }, h("a", { class: "btn primary", href: CLAUDE_URL, target: "_blank", rel: "noopener" }, "Ouvrir l'assistant dans Claude"))));
    else if (AI.status === "sans-outils") kids.push(h("div", { class: "msg system" }, "Cette version de l'application Claude ne permet pas à l'assistant de lire le planning : mettez l'application à jour pour l'utiliser pleinement."));
    if (!this.chat.length && s) {
      kids.push(h("div", { class: "msg assistant" }, "Bonjour. Demandez-moi une modification ou une vérification en français courant. Je prépare la modification, vous la validez d'un clic."));
      kids.push(h("div", { class: "suggest" }, [
        "Qui travaille en zone réservée samedi ?",
        "Vérifie si les horaires sont compatibles avec les cours des alternants",
        "Génère le planning de la semaine prochaine",
        "Qui peut remplacer Fleur jeudi prochain ?",
      ].map((t) => h("button", { type: "button", onClick: () => this.askAI(t), disabled: AI.status !== "pret" }, t))));
    }
    for (const m of this.chat) {
      if (m.role === "proposal") {
        const p = this.proposals.find((x) => x.id === m.id);
        if (!p) continue;
        const pending = p.state === "en attente";
        const diffLines = [];
        if (p.kind === "ops" && p.changes) for (const c of p.changes) {
          if (c.col === "weeks") {
            const key = (x) => `${x.emp}|${x.date}`;
            const b = new Map(((c.before && c.before.shifts) || []).map((x) => [key(x), x])), a = new Map(((c.after && c.after.shifts) || []).map((x) => [key(x), x]));
            for (const [k, x] of a) { const y = b.get(k); if (!y) diffLines.push(h("div", { class: "add" }, `+ ${empName(s, x.emp)} ${C.fmtDate(x.date, "short")} ${C.segLabel(x.segs)} ${[...new Set(x.segs.map((g) => g.z))].join("/")}`)); else if (C.segKey(y.segs) !== C.segKey(x.segs)) diffLines.push(h("div", {}, `~ ${empName(s, x.emp)} ${C.fmtDate(x.date, "short")} : ${C.segLabel(y.segs)} → ${C.segLabel(x.segs)} ${[...new Set(x.segs.map((g) => g.z))].join("/")}`)); }
            for (const [k, y] of b) if (!a.has(k)) diffLines.push(h("div", { class: "del" }, `− ${empName(s, y.emp)} ${C.fmtDate(y.date, "short")} ${C.segLabel(y.segs)}`));
            if ((c.before || {}).status !== (c.after || {}).status && c.after && c.after.status === "validé") diffLines.push(h("div", {}, `Semaine du ${C.fmtWeek(c.id)} validée`));
          } else if (c.col === "absences") diffLines.push(h("div", { class: c.after ? "add" : "del" }, c.after ? `+ ${C.ABSENCE_TYPES[c.after.type]} : ${empName(s, c.after.emp)} du ${C.fmtDate(c.after.from, "short")} au ${C.fmtDate(c.after.to, "short")}` : "− absence supprimée"));
          else diffLines.push(h("div", {}, `Paramètres modifiés : ${({ employees: "équipe", zones: "zones", settings: "règles", template: "modèle", calendars: "calendrier" })[c.id]}`));
        }
        kids.push(h("div", { class: "proposal" + (pending ? "" : " done") },
          h("b", { class: "small" }, pending ? "Modification proposée" : `Proposition ${p.state}`),
          h("div", {}, p.summary),
          diffLines.length ? h("div", { class: "diff" }, diffLines.slice(0, 25), diffLines.length > 25 ? h("div", { class: "muted" }, `… et ${diffLines.length - 25} autres`) : null) : null,
          (p.alerts || []).length ? h("div", {}, p.alerts.slice(0, 6).map((a) => h("div", { class: "issue alerte" }, h("span", { class: "ico" }, "?"), h("span", { class: "small" }, a)))) : null,
          (p.impacts || []).length ? h("div", { class: "small" }, `${p.impacts.length} créneau(x) déjà planifié(s) concerné(s) : vous pourrez choisir quoi en faire après l'application.`) : null,
          pending ? h("div", { class: "row" }, btn("Appliquer", () => this.applyProposal(p.id), "primary sm", { disabled: !Store.canWrite }), btn("Écarter", () => this.rejectProposal(p.id), "sm")) : null));
      } else kids.push(h("div", { class: "msg " + m.role }, m.text));
    }
    if (this.aiBusy) kids.push(h("div", { class: "msg assistant", id: "ai-live" }, this.aiLive || "Réflexion…"), h("div", { class: "row" }, btn("Arrêter", () => this.aiCtl && this.aiCtl.abort(), "sm")));
    box.replaceChildren(...kids);
    box.scrollTop = box.scrollHeight;
  };
  App.askAI = async function (text) {
    text = String(text || "").trim();
    if (!text || this.aiBusy) return;
    if (!this.state) { toast("Importez d'abord les calendriers.", "err"); return; }
    if (!this.ui.aiOpen) this.toggleAI(true);
    this.chat.push({ role: "user", text, at: new Date().toISOString() });
    this.aiBusy = true; this.aiLive = ""; this.aiCtl = new AbortController();
    this.renderMessages();
    try {
      const history = this.chat.filter((m) => m.role === "user" || m.role === "assistant");
      const res = await AI.ask(this, history, ({ text: t }) => { this.aiLive = t; const live = document.querySelector("#ai-live"); if (live) live.textContent = t; }, this.aiCtl.signal);
      this.chat.push({ role: "assistant", text: res.text + (res.truncated ? "\n\n(Réponse coupée : posez une question plus courte.)" : ""), at: new Date().toISOString() });
    } catch (e) {
      if (e && e.text) this.chat.push({ role: "assistant", text: e.text });
      this.chat.push({ role: "system", text: AI.errorText(e) });
    } finally {
      this.aiBusy = false; this.aiCtl = null;
      Store.saveChat(this.chat.filter((m) => m.role !== "proposal"));
      this.renderMessages();
    }
  };

  // Tentative de copie du code : notée dans l'Historique (qui, quand), visible par le propriétaire.
  let lastLock = 0;
  root.RelayTimeOnLock = async function (how) {
    if (Date.now() - lastLock < 60000 || !App.state) return;
    lastLock = Date.now();
    const entry = { id: C.uid("h"), at: new Date().toISOString(), by: App.userId(), source: "sécurité", summary: `Tentative de copie du code (${how})`, changes: [] };
    App.history.unshift(entry);
    try { await Store.addLog("history", entry); } catch (e) { /* au mieux */ }
  };

  root.PlanningApp = App;
  const start = () => App.boot().catch((e) => { hideSplash(); const m = document.getElementById("app-root") || document.body; m.textContent = "Erreur au démarrage : " + (e && e.message) + ". Touchez Actualiser ou rechargez la page."; });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})(typeof globalThis !== "undefined" ? globalThis : this);
