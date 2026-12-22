// Kerma Support · shared shell and helpers
window.KS = window.KS || {};
(function () {
  KS.API_URL = "https://iuaugijqqnzfsrjebdxh.supabase.co/functions/v1/support-api";
  KS.LOGO = "https://clients.kermagames.com/assets/logo/kerma-line-graphite.svg";
  KS.MARK = "https://clients.kermagames.com/assets/logo/kerma-mark.svg";
  const $ = (s, el) => (el || document).querySelector(s);
  KS.$ = $;
  KS.esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  KS.num = (n) => Number(n).toLocaleString("en-US", { maximumFractionDigits: 2 });
  KS.utc = (t) => new Date(t).toISOString().replace("T", " ").slice(0, 16) + " UTC";
  KS.ago = (t) => {
    const s = Math.round((Date.now() - new Date(t).getTime()) / 1000);
    if (s < 60) return "just now";
    if (s < 3600) return Math.floor(s / 60) + " min ago";
    if (s < 86400) return Math.floor(s / 3600) + " h ago";
    return Math.floor(s / 86400) + " d ago";
  };
  KS.due = (t, status) => {
    if (!t || status !== "open") return '<span class="muted small">no clock</span>';
    const m = Math.round((new Date(t).getTime() - Date.now()) / 60000);
    if (m < 0) return '<span class="due late">' + (m > -60 ? -m + " min" : Math.round(-m / 60) + " h") + " overdue</span>";
    return '<span class="due">' + (m < 60 ? m + " min" : Math.round(m / 60) + " h") + " left</span>";
  };
  KS.prio = (p) => '<span class="tag ' + KS.esc(p) + '">' + (p === "AUTO" ? "Auto" : KS.esc(p)) + "</span>";
  KS.status = (s) => '<span class="st ' + KS.esc(s) + '">' + KS.esc(String(s).replace("_", " ")) + "</span>";
  KS.txTable = (tx) => !tx || !tx.length ? "" : '<table><thead><tr><th>Step</th><th>Amount</th><th>Status</th><th>Wallet answer</th></tr></thead><tbody>' + tx.map((t) => '<tr><td>' + (t.type === "withdraw" ? "Bet" : "Win credit") + '</td><td>' + KS.num(t.amount) + " " + KS.esc(t.currency) + '</td><td class="' + (t.status === "finished" ? "ok" : "bad") + '">' + KS.esc(t.status) + "</td><td>" + KS.esc(t.answer || "ok") + "</td></tr>").join("") + "</tbody></table>";

  // Direction of a page switch: the page steps in from the side of the tab that was clicked
  const ORDER = ["/", "/console", "/operators", "/knowledge", "/issues", "/insights"];
  const idx = (u) => { try { return ORDER.indexOf(new URL(u, location.href).pathname.replace(/\.html$/, "").replace(/\/$/, "") || "/"); } catch (e) { return -1; } };
  window.addEventListener("pagereveal", (e) => {
    if (!e.viewTransition) return;
    const act = window.navigation && window.navigation.activation;
    const from = act && act.from ? idx(act.from.url) : -1, to = idx(location.href);
    if (from < 0 || to < 0 || from === to) return;
    e.viewTransition.types.add(to > from ? "fwd" : "back");
  });

  // Press feedback: the button the person just used shows a spinner while the server works (as in the client area)
  let lastBtn = null, lastAt = 0;
  const pick = (b) => { lastBtn = b; lastAt = Date.now(); };
  document.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest(".btn"); if (b) pick(b); }, true);
  document.addEventListener("submit", (e) => { const b = e.submitter || (e.target.querySelector && e.target.querySelector(".btn")); if (b) pick(b); }, true);
  KS.busy = (b, on) => {
    if (!b) return;
    if (on) { b._wasDis = b.disabled; b.disabled = true; b.setAttribute("aria-busy", "true"); clearTimeout(b._bt); b._bt = setTimeout(() => b.classList.add("busy"), 120); }
    else { clearTimeout(b._bt); b.classList.remove("busy"); b.removeAttribute("aria-busy"); b.disabled = !!b._wasDis; }
  };
  // Data arriving for the first time rises in instead of popping
  KS.reveal = () => { const m = document.querySelector("main"); if (!m || KS._revealed) return; KS._revealed = true; if (KS.fromCache) return; m.classList.add("ks-reveal"); setTimeout(() => m.classList.remove("ks-reveal"), 900); };
  KS.api = async function (payload, headers) {
    const b = lastBtn && Date.now() - lastAt < 600 && document.contains(lastBtn) ? lastBtn : null;
    lastBtn = null;
    if (b) KS.busy(b, true);
    try { return await call(payload, headers); } finally { if (b) KS.busy(b, false); }
  };
  async function call(payload, headers) {
    try {
      const r = await fetch(KS.API_URL, { method: "POST", headers: Object.assign({ "Content-Type": "application/json" }, headers || {}), body: JSON.stringify(payload) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok && !d.error) d.error = "The support service answered with error " + r.status + ".";
      d._status = r.status;
      return d;
    } catch (e) {
      return { error: "Can't reach the support service. Check your connection and try again.", _status: 0 };
    }
  }

  let toastT;
  KS.toast = (msg) => {
    let el = $(".toast");
    if (!el) { el = document.createElement("div"); el.className = "toast"; el.setAttribute("role", "status"); document.body.appendChild(el); }
    el.textContent = msg; el.classList.add("show");
    clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove("show"), 2600);
  };

  // ---------- Kerma team sign in (one time code by email) ----------
  try { const s = JSON.parse(localStorage.getItem("ks_staff") || "null"); if (s && s.exp > Date.now()) KS.staff = s; } catch (e) {}
  // Instant tab switches, as in the client area: read calls answer from the last copy in this tab at once,
  // the server is asked in the background, and the page redraws quietly only if something changed.
  const READS = ["console", "issues", "kb_list", "ops_list"];
  const asked = new Set();
  let rerunT = null;
  const cacheGet = (k) => { try { return JSON.parse(sessionStorage.getItem("ks_c_" + k) || "null"); } catch (e) { return null; } };
  const cacheSet = (k, v) => { try { sessionStorage.setItem("ks_c_" + k, JSON.stringify(v)); } catch (e) {} };
  KS.cacheClear = () => { try { Object.keys(sessionStorage).filter((k) => k.startsWith("ks_c_")).forEach((k) => sessionStorage.removeItem(k)); } catch (e) {} };
  KS.fromCache = false;
  KS.swr = async (key, fetcher) => {
    const hit = cacheGet(key);
    if (hit && !asked.has(key)) {
      asked.add(key); KS.fromCache = true;
      fetcher().then((d) => {
        if (!d || d.error) return;
        if (JSON.stringify(d) === JSON.stringify(hit)) return;
        cacheSet(key, d);
        clearTimeout(rerunT); rerunT = setTimeout(() => { const f = KS.refresh || KS._ready; if (f) f(); }, 60);
      });
      return hit;
    }
    if (hit) return hit;
    asked.add(key);
    const d = await fetcher();
    if (d && !d.error) cacheSet(key, d);
    return d;
  };
  const rawStaff = (payload) => KS.api(payload, KS.staff ? { Authorization: "Bearer " + KS.staff.token } : {}).then((d) => { if (d._status === 401 && /team sign in/i.test(d.error || "")) { KS.signOut(); } return d; });
  KS.staffApi = async (payload) => {
    let d;
    if (READS.includes(payload.action)) d = await KS.swr(payload.action, () => rawStaff(payload));
    else { d = await rawStaff(payload); KS.cacheClear(); asked.clear(); }
    KS.reveal(); return d;
  };
  KS.signOut = () => { try { localStorage.removeItem("ks_staff"); localStorage.removeItem("ks_session"); } catch (e) {} KS.cacheClear(); location.reload(); };
  KS.gate = function (ready) {
    const main = document.querySelector("main");
    KS._ready = ready;
    if (KS.staff) { ready(); return; }
    main.hidden = true; document.body.classList.add("locked");
    const box = document.createElement("section");
    box.className = "auth";
    box.innerHTML = '<div class="auth-box"><img src="' + KS.MARK + '" alt=""><h1>Kerma <span class="g">Support</span></h1>' +
      '<form id="ks-a" class="field" novalidate><label class="sr" for="ks-e">Work email</label><input id="ks-e" type="email" autocomplete="email" placeholder="Work email" required><button class="btn dark round-btn" aria-label="Send code">→</button></form>' +
      '<form id="ks-b" class="field" novalidate hidden><label class="sr" for="ks-c">Code</label><input id="ks-c" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="6 digit code" style="letter-spacing:.3em;font-size:18px"><button class="btn dark round-btn" aria-label="Sign in">→</button></form>' +
      '<div id="ks-m" class="hint" role="status"></div><div id="ks-x" class="alert" role="alert" hidden></div>' +
      '<p class="hint"><button class="btn ghost" id="ks-back" type="button" hidden>Use another email</button></p></div>';
    main.after(box);
    const e = $("#ks-e"), c = $("#ks-c"), err = (m) => { $("#ks-x").textContent = m; $("#ks-x").hidden = !m; if (m) { const f = $("#ks-b").hidden ? $("#ks-a") : $("#ks-b"); f.classList.remove("wrong"); void f.offsetWidth; f.classList.add("wrong"); } };
    e.focus();
    $("#ks-a").onsubmit = async (ev) => {
      ev.preventDefault(); err("");
      if (!/^\S+@\S+\.\S+$/.test(e.value.trim())) { err("Enter your work email."); return; }
      const b = $("#ks-a button"); b.disabled = true;
      const d = await KS.api({ action: "staff_code", email: e.value.trim() }); b.disabled = false;
      if (d.error) { err(d.error); return; }
      $("#ks-a").hidden = true; $("#ks-b").hidden = false; $("#ks-back").hidden = false;
      $("#ks-m").textContent = "If " + e.value.trim() + " belongs to the Kerma team, a code is on its way. It works for 10 minutes."; c.focus();
    };
    c.oninput = () => { c.value = c.value.replace(/\D/g, "").slice(0, 6); if (c.value.length === 6) $("#ks-b").requestSubmit(); };
    $("#ks-b").onsubmit = async (ev) => {
      ev.preventDefault(); err("");
      const b = $("#ks-b button"); b.disabled = true;
      const d = await KS.api({ action: "staff_verify", email: e.value.trim(), code: c.value }); b.disabled = false;
      if (d.error) { err(d.error); c.select(); return; }
      KS.staff = { token: d.token, name: d.staff.name, email: d.staff.email, role: d.staff.role, exp: Date.now() + 12 * 3600e3 };
      try { localStorage.setItem("ks_staff", JSON.stringify(KS.staff)); } catch (x) {}
      if (KS.staff.role === "viewer") { location.reload(); return; } // redraws the menu with Issues only
      box.remove(); main.hidden = false; document.body.classList.remove("locked"); KS.paintUser(); ready();
    };
    $("#ks-back").onclick = () => { $("#ks-b").hidden = true; $("#ks-a").hidden = false; $("#ks-back").hidden = true; c.value = ""; err(""); $("#ks-m").textContent = ""; e.focus(); };
  };
  KS.paintUser = () => {
    const slot = $("#ks-user"); if (!slot) return;
    const ini = KS.staff ? String(KS.staff.name || "").split(/\s+/).map((w) => w[0] || "").join("").slice(0, 2).toUpperCase() : "";
    slot.innerHTML = KS.staff ? '<span class="av" aria-hidden="true">' + KS.esc(ini) + '</span><span class="who"><b>' + KS.esc(KS.staff.name) + '</b><button class="out" id="ks-out" type="button">Sign out</button></span>' : "";
    const o = $("#ks-out"); if (o) o.onclick = KS.signOut;
  };

  // Customer side: own header, no internal navigation
  KS.clientShell = function () {
    const nav = document.createElement("header");
    nav.className = "nav";
    nav.innerHTML = '<div class="in"><span class="brand"><img src="' + KS.LOGO + '" alt="Kerma"><span>Support Center</span></span><span class="cuser" id="ks-cuser"></span></div>';
    document.body.prepend(nav);
    const f = document.createElement("footer");
    f.innerHTML = '<div class="wrap"><span>© 2026 Kerma Games · Support Center</span><span>Questions about access: your Kerma account manager</span></div>';
    document.body.append(f);
    const fav = document.createElement("link"); fav.rel = "icon"; fav.href = KS.MARK; document.head.appendChild(fav);
  };

  KS.shell = function (active) {
    let links = [["/", "Overview"], ["/console", "Tickets"], ["/operators", "Operators"], ["/knowledge", "Knowledge"], ["/issues", "Issues"], ["/portal", "Support Center"]];
    // Viewers see Issues only (the server refuses everything else too)
    if (KS.staff && KS.staff.role === "viewer") {
      links = links.filter((l) => l[0] === "/issues");
      if (active !== "/issues") { location.replace("/issues"); return; }
    }
    // Sidebar icons, stroke only, the same set as the design draft
    const ico = { "/": '<rect x="3" y="3" width="7" height="9" rx="2"/><rect x="14" y="3" width="7" height="5" rx="2"/><rect x="14" y="12" width="7" height="9" rx="2"/><rect x="3" y="16" width="7" height="5" rx="2"/>', "/console": '<path d="M4 5h16v10H9l-5 4z"/>', "/operators": '<path d="M3 21V8l9-5 9 5v13"/><path d="M9 21v-6h6v6"/>', "/knowledge": '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11"/>', "/issues": '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>', "/portal": '<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/>' };
    const svg = (h) => '<svg class="ic" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">' + (ico[h] || "") + "</svg>";
    const a = (h, t) => '<a href="' + h + '"' + (h === "/portal" ? ' target="_blank" rel="noopener" class="ext"' : "") + (h === active ? ' aria-current="page"' : "") + ">" + (h === active ? '<i class="pill" aria-hidden="true"></i>' : "") + svg(h) + "<span>" + t + '</span><b class="cnt" data-cnt="' + h + '"></b></a>';
    const nav = document.createElement("header");
    nav.className = "nav";
    nav.innerHTML = '<div class="in"><a class="brand" href="/" aria-label="Kerma Support Team home"><img src="' + KS.LOGO + '" alt="Kerma"><span>Support Team</span></a>' +
      '<nav class="links" aria-label="Main">' + links.map((l) => a(l[0], l[1])).join("") + '</nav><div class="me"><a class="mode tourlink" href="/console?tour=bo" title="Walk through the back office. The full tour starts in the Support Center menu.">Back office tour</a><button class="mode tourlink" id="ks-reset" type="button" title="Puts the three open demo tickets back with fresh deadlines and archives the tickets created while testing">Reset demo</button><span id="ks-user"></span></div>' +
      '<button class="burger" aria-label="Menu" aria-expanded="false"><span></span><span></span></button></div>';
    const sheet = document.createElement("div");
    sheet.className = "sheet";
    sheet.innerHTML = links.map((l) => a(l[0], l[1])).join("");
    document.body.prepend(sheet);
    document.body.prepend(nav);
    document.body.classList.add("side");
    // Open tickets and knowledge suggestions as counters in the sidebar, from the same cached reads the pages use
    KS.navCount = (h, n) => { const el = document.querySelector('.nav .cnt[data-cnt="' + h + '"]'); if (el) el.textContent = n ? String(n) : ""; try { sessionStorage.setItem("ks_n" + h, String(n || 0)); } catch (e) {} };
    // Last known counts first, so the sidebar looks the same on every page before the data arrives
    ["/console", "/knowledge"].forEach((h) => { let v = null; try { v = sessionStorage.getItem("ks_n" + h); } catch (e) {} if (v && v !== "0") KS.navCount(h, Number(v)); });
    const b = $(".burger", nav);
    b.onclick = () => { const o = sheet.classList.toggle("open"); b.setAttribute("aria-expanded", o); };
    const f = document.createElement("footer");
    f.innerHTML = '<div class="wrap"><span>Kerma Games support team</span><span>Demo mode. Round data is read only and nothing reaches operators without review.</span></div>';
    const addF = () => document.body.append(f);
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", addF); else addF();
    // Reset demo asks once more on the button itself, then reloads so every page shows the fresh state
    const rb = $("#ks-reset", nav);
    if (rb) { let armed = 0; rb.onclick = async () => {
      if (Date.now() - armed > 4000) { armed = Date.now(); rb.textContent = "Click again to reset"; setTimeout(() => { if (Date.now() - armed >= 4000) rb.textContent = "Reset demo"; }, 4100); return; }
      rb.disabled = true; rb.textContent = "Resetting…";
      const d = await KS.staffApi({ action: "demo_reset" });
      if (d.error) { rb.disabled = false; rb.textContent = "Reset demo"; KS.toast(d.error); return; }
      try { localStorage.removeItem("ks_tour"); localStorage.removeItem("ks_known_off"); } catch (e) {}
      rb.textContent = "Done"; setTimeout(() => location.reload(), 500);
    }; }
    KS.paintUser();
    if (KS.staff) { const so = document.createElement("a"); so.href = "#"; so.textContent = "Sign out (" + KS.staff.name + ")"; so.onclick = (e) => { e.preventDefault(); KS.signOut(); }; sheet.appendChild(so); }
    const fav = document.createElement("link"); fav.rel = "icon"; fav.href = KS.MARK; document.head.appendChild(fav);
  };
})();
