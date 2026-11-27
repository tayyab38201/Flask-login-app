/* ============================================================
   FILE: static/js/login.js   (REPLACE)
   ============================================================ */
   (function () {
    "use strict";
  
    const $ = (s, r = document) => r.querySelector(s);
    const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
    const API = { login: "/api/login", register: "/api/register", health: "/api/health" };
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  
    const card = $("#card"), cardTitle = $("#cardTitle"), cardSub = $("#cardSub");
    const switchLabel = $("#switchLabel"), switchBtn = $("#switchBtn");
    const signinForm = $("#signinForm"), signupForm = $("#signupForm");
    const signinBtn = $("#signinBtn"), signupBtn = $("#signupBtn");
    const alertBox = $("#alert"), alertIco = $("#alertIco"), alertTitle = $("#alertTitle"),
          alertText = $("#alertText"), alertCode = $("#alertCode");
    const veil = $("#veil"), veilText = $("#veilText"), veilToken = $("#veilToken");
    const pipeline = $("#pipeline"), logEl = $("#log");
    const sqlParam = $("#sqlParam"), hashOut = $("#hashOut");
  
    const ICON = {
      error: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7.8v5M12 16.2h.01"/></svg>',
      success: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M8.2 12.3l2.6 2.6 5-5.4"/></svg>',
      info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11.2v5M12 7.9h.01"/></svg>'
    };
    const COPY = {
      signin: { title: "Sign in", sub: 'Authenticate against <code>LoginDB.Users</code> and receive a signed session token.',
                label: "Don’t have an account?", btn: "Create an account", focus: "#username" },
      signup: { title: "Create your account", sub: "Your password is hashed with PBKDF2 before it ever reaches MySQL.",
                label: "Already have an account?", btn: "Sign in", focus: "#r_username" }
    };
  
    /* ── theme ── */
    const storedTheme = localStorage.getItem("nova-theme");
    const lightOS = window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches;
    document.documentElement.dataset.theme = storedTheme || (lightOS ? "light" : "dark");
    $("#themeToggle").addEventListener("click", () => {
      const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
      document.documentElement.dataset.theme = next;
      localStorage.setItem("nova-theme", next);
      readPalette();
    });
  
    /* ── trace log ── */
    let logCount = 0;
    function log(kind, msg) {
      if (logCount === 0) logEl.innerHTML = "";
      const t = new Date().toLocaleTimeString("en-GB", { hour12: false });
      const line = document.createElement("div");
      line.className = "log__line log--" + kind;
      const ts = document.createElement("span"); ts.className = "log__t"; ts.textContent = t;
      const m = document.createElement("span"); m.className = "log__m"; m.textContent = msg;
      line.append(ts, m);
      logEl.appendChild(line);
      logCount++;
      while (logEl.children.length > 60) logEl.removeChild(logEl.firstChild);
      logEl.scrollTop = logEl.scrollHeight;
    }
    function resetLog() {
      logEl.innerHTML = '<div class="log__line"><span class="log__m log__empty">Idle — waiting for a sign-in attempt.</span></div>';
      logCount = 0;
    }
    resetLog();
  
    /* ── pipeline ── */
    const nodes = { client: $('[data-node="client"]'), api: $('[data-node="api"]'), db: $('[data-node="db"]') };
    const wires = { 1: $('[data-wire="1"]'), 2: $('[data-wire="2"]') };
    function clearPipeline() {
      Object.values(nodes).forEach(n => n.classList.remove("on", "ok", "bad"));
      Object.values(wires).forEach(w => w.classList.remove("flow"));
      pipeline.dataset.stage = "idle";
    }
    function stage(name) {
      pipeline.dataset.stage = name;
      Object.values(nodes).forEach(n => n.classList.remove("on", "ok", "bad"));
      Object.values(wires).forEach(w => w.classList.remove("flow"));
      if (name === "dispatch") { nodes.client.classList.add("on"); wires[1].classList.add("flow"); }
      if (name === "route")    { nodes.client.classList.add("on"); nodes.api.classList.add("on"); }
      if (name === "query")    { nodes.api.classList.add("on"); wires[2].classList.add("flow"); nodes.db.classList.add("on"); }
      if (name === "verify")   { nodes.api.classList.add("on"); nodes.db.classList.add("ok"); }
      if (name === "issue")    { Object.values(nodes).forEach(n => n.classList.add("ok")); }
      if (name === "reject")   { nodes.client.classList.add("on"); nodes.api.classList.add("bad"); }
    }
  
    /* ── live SQL param ── */
    function bindParam(v) { sqlParam.textContent = v ? JSON.stringify(v) : "∅"; }
    $("#username").addEventListener("input", e => bindParam(e.target.value.trim()));
  
    /* ── live PBKDF2 preview ── */
    let hashTicket = 0, hashTimer = null;
    async function previewHash(pw) {
      const id = ++hashTicket;
      if (!pw) { hashOut.textContent = "awaiting password…"; return; }
      if (!(window.crypto && crypto.subtle)) { hashOut.textContent = "WebCrypto unavailable in this context"; return; }
      hashOut.textContent = "deriving…";
      try {
        const enc = new TextEncoder();
        const key = await crypto.subtle.importKey("raw", enc.encode(pw), "PBKDF2", false, ["deriveBits"]);
        const bits = await crypto.subtle.deriveBits(
          { name: "PBKDF2", salt: enc.encode("nova-preview-salt"), iterations: 120000, hash: "SHA-256" }, key, 256);
        if (id !== hashTicket) return;
        const hex = Array.from(new Uint8Array(bits)).map(b => b.toString(16).padStart(2, "0")).join("");
        hashOut.textContent = "pbkdf2:sha256:120000$nova-preview-salt$\n" + hex;
      } catch (err) {
        if (id === hashTicket) hashOut.textContent = "preview unavailable";
      }
    }
    $("#password").addEventListener("input", e => {
      const v = e.target.value;
      clearTimeout(hashTimer);
      hashTimer = setTimeout(() => previewHash(v), 320);
    });
  
    /* ── trace tools ── */
    let motionOn = !reduced;
    const motionBtn = $('[data-toggle="motion"]');
    if (reduced) { motionBtn.classList.remove("is-on"); motionBtn.setAttribute("aria-pressed", "false"); }
    $$(".tool[data-toggle]").forEach(btn => {
      btn.addEventListener("click", () => {
        const on = !btn.classList.contains("is-on");
        btn.classList.toggle("is-on", on);
        btn.setAttribute("aria-pressed", String(on));
        const key = btn.dataset.toggle;
        if (key === "sql") $("#sqlCard").hidden = !on;
        if (key === "hash") $("#hashCard").hidden = !on;
        if (key === "motion") { motionOn = on; on ? startLattice() : stopLattice(); }
      });
    });
    $("#clearBtn").addEventListener("click", () => { resetLog(); clearPipeline(); lastTrace = null; $("#replayBtn").disabled = true; });
  
    let lastTrace = null;
    $("#replayBtn").addEventListener("click", async () => {
      if (!lastTrace || busy) return;
      busy = true; $("#replayBtn").disabled = true;
      log("info", "replaying last trace (no network request)");
      await runStages();
      finishTrace(lastTrace.status, lastTrace.data, true);
      busy = false; $("#replayBtn").disabled = false;
    });
  
    /* ── lattice canvas ── */
    const canvas = $("#lattice"), ctx = canvas.getContext("2d");
    let pts = [], raf = null, W = 0, H = 0, palette = {};
    function readPalette() {
      const cs = getComputedStyle(document.documentElement);
      palette = {
        a: cs.getPropertyValue("--violet").trim() || "#7c5cff",
        b: cs.getPropertyValue("--cyan").trim() || "#22d3ee",
        c: cs.getPropertyValue("--magenta").trim() || "#c04cff"
      };
    }
    readPalette();
    function sizeCanvas() {
      const r = canvas.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = r.width; H = r.height;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const target = Math.max(22, Math.min(52, Math.round((W * H) / 16000)));
      pts = Array.from({ length: target }, () => ({
        x: Math.random() * W, y: Math.random() * H,
        vx: (Math.random() - .5) * .16, vy: (Math.random() - .5) * .16,
        r: .8 + Math.random() * 1.5,
        c: [palette.a, palette.b, palette.c][(Math.random() * 3) | 0]
      }));
    }
    function drawLattice() {
      if (!W || !H) { raf = requestAnimationFrame(drawLattice); return; }
      ctx.clearRect(0, 0, W, H);
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        p.x += p.vx; p.y += p.vy;
        if (p.x < 0 || p.x > W) p.vx *= -1;
        if (p.y < 0 || p.y > H) p.vy *= -1;
        for (let j = i + 1; j < pts.length; j++) {
          const q = pts[j], dx = p.x - q.x, dy = p.y - q.y, d = Math.hypot(dx, dy);
          if (d < 108) {
            ctx.globalAlpha = (1 - d / 108) * .16;
            ctx.strokeStyle = p.c; ctx.lineWidth = .7;
            ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
          }
        }
        ctx.globalAlpha = .55; ctx.fillStyle = p.c;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(drawLattice);
    }
    function startLattice() {
      if (raf || !motionOn || document.hidden) return;
      sizeCanvas(); raf = requestAnimationFrame(drawLattice);
    }
    function stopLattice() {
      if (raf) { cancelAnimationFrame(raf); raf = null; }
      if (ctx && W && H) ctx.clearRect(0, 0, W, H);
    }
    if (ctx) {
      sizeCanvas();
      if (motionOn) startLattice(); else { sizeCanvas(); drawStatic(); }
      if (window.ResizeObserver) new ResizeObserver(() => { sizeCanvas(); if (!motionOn) drawStatic(); }).observe(canvas);
      else window.addEventListener("resize", () => { sizeCanvas(); if (!motionOn) drawStatic(); });
      document.addEventListener("visibilitychange", () => document.hidden ? stopLattice() : startLattice());
    }
    function drawStatic() {
      if (!ctx || !W || !H) return;
      ctx.clearRect(0, 0, W, H);
      pts.forEach(p => { ctx.globalAlpha = .4; ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill(); });
      ctx.globalAlpha = 1;
    }
  
    /* ── alert ── */
    function showAlert(kind, title, text, code) {
      alertBox.className = "alert alert--" + kind;
      alertBox.hidden = false;
      alertIco.innerHTML = ICON[kind] || ICON.info;
      alertTitle.textContent = title;
      alertText.textContent = text || "";
      alertText.hidden = !text;
      alertCode.hidden = !code;
      if (code) alertCode.textContent = code;
      if (kind === "error") { card.classList.remove("shake"); void card.offsetWidth; card.classList.add("shake"); }
    }
    function hideAlert() { alertBox.hidden = true; alertBox.className = "alert"; }
    $("#alertClose").addEventListener("click", hideAlert);
  
    /* ── fields ── */
    const fieldOf = i => i.closest(".field");
    function setErr(i, m) { const f = fieldOf(i); f.classList.add("bad"); const p = f.querySelector("[data-err]"); if (p) p.textContent = m; i.setAttribute("aria-invalid", "true"); }
    function clrErr(i) { const f = fieldOf(i); if (!f) return; f.classList.remove("bad"); const p = f.querySelector("[data-err]"); if (p) p.textContent = ""; i.removeAttribute("aria-invalid"); }
    $$(".field input").forEach(i => i.addEventListener("input", () => { if (fieldOf(i).classList.contains("bad")) clrErr(i); }));
    function applyServerErrors(map) {
      if (!map) return;
      const form = mode === "signin" ? signinForm : signupForm;
      Object.keys(map).forEach(n => { const i = form.querySelector(`[name="${n}"]`); if (i) setErr(i, map[n]); });
    }
  
    /* ── mode ── */
    let mode = "signin";
    function setMode(next) {
      mode = next;
      const c = COPY[next];
      cardTitle.textContent = c.title;
      cardSub.innerHTML = c.sub;
      switchLabel.textContent = c.label;
      switchBtn.textContent = c.btn;
      signinForm.hidden = next !== "signin";
      signupForm.hidden = next !== "signup";
      hideAlert();
      $$(".field input").forEach(clrErr);
      setTimeout(() => $(c.focus).focus({ preventScroll: true }), 160);
    }
    switchBtn.addEventListener("click", () => setMode(mode === "signin" ? "signup" : "signin"));
  
    /* ── reveal ── */
    $$("[data-reveal]").forEach(b => b.addEventListener("click", () => {
      const i = $(b.dataset.reveal), show = i.type === "password";
      i.type = show ? "text" : "password";
      b.setAttribute("aria-pressed", String(show));
      b.setAttribute("aria-label", show ? "Hide password" : "Show password");
      i.focus({ preventScroll: true });
    }));
  
    /* ── caps lock ── */
    const caps = $("#capsHint");
    const capsCheck = e => { if (typeof e.getModifierState === "function") caps.hidden = !e.getModifierState("CapsLock"); };
    $("#password").addEventListener("keydown", capsCheck);
    $("#password").addEventListener("keyup", capsCheck);
    $("#password").addEventListener("blur", () => caps.hidden = true);
  
    /* ── strength + match ── */
    const strength = $("#strength"), strengthText = $("#strengthText"), matchTick = $("#matchTick");
    const score = v => { let s = 0; if (v.length >= 8) s++; if (v.length >= 12) s++; if (/[a-z]/.test(v) && /[A-Z]/.test(v)) s++; if (/\d/.test(v)) s++; if (/[^A-Za-z0-9]/.test(v)) s++; return Math.min(s, 4); };
    const LABELS = ["8+ characters, with a letter and a number.", "Weak — add more characters.", "Fair — mix cases and add a number.", "Good — a symbol makes it stronger.", "Strong password."];
    $("#r_password").addEventListener("input", e => {
      const v = e.target.value;
      strength.hidden = !v;
      strength.className = "strength" + (v ? " s" + Math.max(score(v), 1) : "");
      strengthText.textContent = v ? LABELS[score(v)] : LABELS[0];
      checkMatch();
    });
    function checkMatch() {
      const a = $("#r_password").value, b = $("#r_confirm").value;
      matchTick.hidden = !(b && a === b);
    }
    $("#r_confirm").addEventListener("input", checkMatch);
  
    /* ── drawer ── */
    const drawer = $("#drawer"), testBtn = $("#testAccessBtn");
    function setDrawer(open) { drawer.hidden = !open; testBtn.setAttribute("aria-expanded", String(open)); }
    testBtn.addEventListener("click", () => setDrawer(drawer.hidden));
    $("#drawerClose").addEventListener("click", () => setDrawer(false));
    document.addEventListener("keydown", e => { if (e.key === "Escape" && !drawer.hidden) setDrawer(false); });
    $$(".row").forEach(r => r.addEventListener("click", () => {
      setMode("signin");
      $("#username").value = r.dataset.user;
      $("#password").value = r.dataset.pass;
      bindParam(r.dataset.user);
      previewHash(r.dataset.pass);
      setDrawer(false); hideAlert();
      signinBtn.focus({ preventScroll: true });
    }));
    $("#forgotBtn").addEventListener("click", () =>
      showAlert("info", "Password reset is out of scope", "This is a coursework build — use a seeded test account below.", null));
  
    /* ── button state ── */
    function loading(btn, text, on) {
      const l = btn.querySelector(".submit__text");
      if (on) { btn.dataset.prev = l.textContent; l.textContent = text; btn.classList.add("loading"); btn.disabled = true; }
      else { l.textContent = btn.dataset.prev || text; btn.classList.remove("loading", "done"); btn.disabled = false; }
    }
  
    /* ── network ── */
    async function postJSON(url, body) {
      const started = performance.now();
      try {
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          credentials: "include",
          body: JSON.stringify(body)
        });
        const raw = await res.text();
        let data = {};
        try { data = raw ? JSON.parse(raw) : {}; } catch (e) { data = { success: false, message: "Unexpected non-JSON response." }; }
        return { status: res.status, data, ms: Math.round(performance.now() - started) };
      } catch (err) {
        return { status: 0, data: { success: false, message: "Cannot reach Flask. Is `python app.py` running?" }, ms: Math.round(performance.now() - started) };
      }
    }
    const wait = ms => new Promise(r => setTimeout(r, motionOn ? ms : Math.min(ms, 60)));
    let busy = false;
  
    async function runStages() {
      clearPipeline();
      stage("dispatch"); log("net", "POST /api/login  ·  Content-Type: application/json"); await wait(230);
      stage("route");    log("info", "Flask route matched  ·  rate limiter checked"); await wait(200);
      stage("query");    log("info", "SELECT … FROM Users WHERE Username = %s  (bound)"); await wait(260);
      stage("verify");   log("info", "check_password_hash(pbkdf2:sha256:600000)"); await wait(230);
    }
  
    function finishTrace(status, data, replay) {
      if (data && data.success) {
        stage("issue");
        log("ok", `${status || 200} OK  ·  JWT signed  ·  httpOnly cookie set`);
      } else {
        stage("reject");
        const code = status || 0;
        log(code === 423 || code === 429 ? "warn" : "err",
            `${code || "network"}  ·  ${(data && data.message) || "request failed"}`);
      }
      if (!replay) { lastTrace = { status, data }; $("#replayBtn").disabled = false; }
    }
  
    /* ── SIGN IN ── */
    signinForm.addEventListener("submit", async e => {
      e.preventDefault();
      if (busy) return;
      hideAlert();
      const u = $("#username"), p = $("#password");
      const username = u.value.trim(), password = p.value;
      let ok = true;
      if (!username) { setErr(u, "Username is required."); ok = false; }
      if (!password) { setErr(p, "Password is required."); ok = false; }
      if (!ok) { log("warn", "client validation blocked the request"); return; }
  
      busy = true;
      loading(signinBtn, "Authenticating…", true);
      bindParam(username);
      const req = postJSON(API.login, { username, password, remember: $("#remember").checked });
      await runStages();
      const { status, data, ms } = await req;
      log("net", `response received in ${ms} ms`);
      finishTrace(status, data, false);
      loading(signinBtn, "Authenticating…", false);
  
      if (data.success && status === 200) {
        signinBtn.classList.add("done");
        signinBtn.querySelector(".submit__text").textContent = "Access granted";
        const tok = data.token || "";
        veilText.textContent = "Session issued — redirecting";
        veilToken.textContent = tok ? tok.slice(0, 42) + "…" : "";
        veil.classList.add("on"); veil.setAttribute("aria-hidden", "false");
        setTimeout(() => { window.location.href = data.redirect || "/congratulations"; }, motionOn ? 1100 : 300);
        busy = false;
        return;
      }
  
      applyServerErrors(data.field_errors);
      let title = "Unable to sign in", detail = data.message || "Invalid username or password.";
      if (status === 401) {
        title = "Incorrect username or password";
        if (typeof data.attempts_remaining === "number" && data.attempts_remaining > 0)
          detail = `${data.attempts_remaining} attempt(s) left before the account is temporarily locked.`;
        p.value = ""; previewHash(""); p.focus();
      } else if (status === 423) title = "Account temporarily locked";
      else if (status === 429) { title = "Too many attempts"; if (data.retry_after) detail = `Wait ${data.retry_after}s, then try again.`; }
      else if (status === 503) { title = "Database unavailable"; detail = "Start MySQL in XAMPP and confirm LoginDB is imported."; }
      else if (status === 0) title = "Server unreachable";
      showAlert("error", title, detail, status ? String(status) : "ERR");
      busy = false;
    });
  
    $("#username").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); $("#password").focus(); } });
  
    /* ── REGISTER ── */
    signupForm.addEventListener("submit", async e => {
      e.preventDefault();
      if (busy) return;
      hideAlert();
      const u = $("#r_username"), m = $("#r_email"), p = $("#r_password"), c = $("#r_confirm");
      const name = u.value.trim(), mail = m.value.trim();
      let ok = true;
      if (!name) { setErr(u, "Username is required."); ok = false; }
      else if (!/^[A-Za-z0-9_.\-]{3,50}$/.test(name)) { setErr(u, "3–50 chars: letters, numbers, dot, dash, underscore."); ok = false; }
      if (mail && !/^[\w.+\-]+@[\w\-]+\.[\w.\-]{2,}$/.test(mail)) { setErr(m, "Enter a valid email address."); ok = false; }
      if (!p.value) { setErr(p, "Password is required."); ok = false; }
      else if (p.value.length < 8) { setErr(p, "Use at least 8 characters."); ok = false; }
      else if (!/[A-Za-z]/.test(p.value) || !/\d/.test(p.value)) { setErr(p, "Include a letter and a number."); ok = false; }
      if (!c.value) { setErr(c, "Confirm your password."); ok = false; }
      else if (c.value !== p.value) { setErr(c, "Passwords do not match."); ok = false; }
      if (!ok) { log("warn", "client validation blocked registration"); return; }
  
      busy = true;
      loading(signupBtn, "Creating account…", true);
      log("net", "POST /api/register  ·  hashing on server");
      stage("dispatch");
      const { status, data, ms } = await postJSON(API.register, { username: name, email: mail, password: p.value });
      log("net", `response received in ${ms} ms`);
  
      if (data.success && (status === 201 || status === 200)) {
        stage("issue");
        log("ok", "201 Created  ·  INSERT INTO Users (Username, Email, PasswordHash)");
        signupBtn.classList.add("done");
        signupBtn.querySelector(".submit__text").textContent = "Account created";
        setTimeout(() => {
          signupForm.reset();
          strength.hidden = true; matchTick.hidden = true;
          strengthText.textContent = LABELS[0];
          loading(signupBtn, "Create account", false);
          setMode("signin");
          $("#username").value = name; bindParam(name); $("#password").focus();
          showAlert("success", "Account created", "Sign in with the password you just set.", "201");
          busy = false;
        }, motionOn ? 850 : 200);
        return;
      }
  
      stage("reject");
      log("err", `${status || "network"}  ·  ${data.message || "registration failed"}`);
      loading(signupBtn, "Creating account…", false);
      applyServerErrors(data.field_errors);
      showAlert("error", status === 409 ? "Username already taken" : "Could not create account",
        data.message || "Review the form and try again.", status ? String(status) : "ERR");
      busy = false;
    });
  
    /* ── health ── */
    const statusEl = $("#apiStatus"), statusText = $("#apiStatusText");
    async function ping() {
      try {
        const res = await fetch(API.health, { headers: { Accept: "application/json" }, credentials: "include" });
        const d = await res.json();
        if (res.ok && d.success) {
          statusEl.dataset.state = "ok"; statusText.textContent = "API · MySQL online";
          log("ok", "GET /api/health  ·  200  ·  database connected");
        } else {
          statusEl.dataset.state = "down"; statusText.textContent = "Database offline";
          log("err", "GET /api/health  ·  503  ·  " + (d.database || "unreachable"));
        }
      } catch (err) {
        statusEl.dataset.state = "down"; statusText.textContent = "API unreachable";
        log("err", "GET /api/health  ·  network error");
      }
    }
    ping();
    setInterval(ping, 45000);
  
    /* ── deep links ── */
    const qs = new URLSearchParams(location.search);
    if (qs.get("error") === "auth") showAlert("info", "Sign in required", "That page needs an active session.", "401");
    else if (qs.get("loggedout") === "1") { showAlert("success", "Signed out", "Your token was revoked on the server.", "200"); log("ok", "token revoked  ·  cookie cleared"); }
    else if (window.innerWidth > 1040) $("#username").focus({ preventScroll: true });
  })();