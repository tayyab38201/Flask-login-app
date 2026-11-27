/* ============================================================
   FILE: static/js/congrats.js
   Verifies the session via GET /api/me, renders info, logout,
   countdown and confetti.
   ============================================================ */
   (function () {
    "use strict";
  
    const $ = (s) => document.querySelector(s);
  
    /* ---------- theme ---------- */
    const savedTheme = localStorage.getItem("nova-theme");
    const prefersLight = window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches;
    document.documentElement.dataset.theme = savedTheme || (prefersLight ? "light" : "dark");
    $("#themeToggle").addEventListener("click", () => {
      const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
      document.documentElement.dataset.theme = next;
      localStorage.setItem("nova-theme", next);
    });
  
    /* ---------- session ---------- */
    let expiresAt = 0;
    let expiryTimer = null;
  
    async function loadSession() {
      let res;
      try {
        res = await fetch("/api/me", {
          headers: { Accept: "application/json" },
          credentials: "include",
        });
      } catch (err) {
        return fail("Cannot reach the Flask server.");
      }
  
      let data = {};
      try { data = await res.json(); } catch (err) { data = {}; }
  
      if (!res.ok || !data.success) {
        return fail(data.message || "Your session is no longer valid.");
      }
  
      const u = data.user || {};
      const s = data.session || {};
  
      $("#whoName").textContent = u.username || "user";
      $("#whoMail").textContent = u.email || "no email on file";
      $("#avatar").textContent = (u.username || "u").charAt(0);
      $("#statLogin").textContent = s.issued_at
        ? new Date(s.issued_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
        : "—";
  
      expiresAt = Date.now() + (s.expires_in_seconds || 0) * 1000;
      tickExpiry();
      if (!expiryTimer) expiryTimer = setInterval(tickExpiry, 1000);
      burstConfetti();
    }
  
    function fail(message) {
      const card = $("#successCard");
      card.innerHTML =
        '<div class="success-card__glow"></div>' +
        '<div class="trophy" style="background:linear-gradient(135deg,#ff7a8f,#ff4d6d)">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 8v5M12 16.5h.01"/><circle cx="12" cy="12" r="9"/></svg></div>' +
        '<h1 class="grad-text" style="font-size:1.9rem">Session expired</h1>' +
        '<p class="success-sub">' + message + "</p>" +
        '<div class="success-actions" style="margin-top:26px">' +
        '<a class="btn btn--primary" href="/" style="width:auto;min-width:210px;text-decoration:none">' +
        '<span class="btn__label">Back to login</span></a></div>';
      if (expiryTimer) { clearInterval(expiryTimer); expiryTimer = null; }
    }
  
    function tickExpiry() {
      const left = Math.max(0, Math.floor((expiresAt - Date.now()) / 1000));
      const m = Math.floor(left / 60);
      const sec = left % 60;
      const el = $("#statExpiry");
      if (el) el.textContent = left > 0 ? `${m}m ${String(sec).padStart(2, "0")}s` : "expired";
      if (left === 0 && expiresAt) {
        expiresAt = 0;
        fail("Your token expired. Please sign in again.");
      }
    }
  
    /* ---------- logout ---------- */
    const logoutBtn = $("#logoutBtn");
    if (logoutBtn) {
      logoutBtn.addEventListener("click", async () => {
        logoutBtn.classList.add("is-loading");
        logoutBtn.querySelector(".btn__label").textContent = "Signing out…";
        logoutBtn.disabled = true;
        try {
          await fetch("/api/logout", {
            method: "POST",
            headers: { Accept: "application/json" },
            credentials: "include",
          });
        } catch (err) { /* still redirect */ }
        setTimeout(() => { window.location.href = "/?loggedout=1"; }, 420);
      });
    }
  
    /* ---------- confetti ---------- */
    const canvas = $("#confetti");
    const ctx = canvas.getContext("2d");
    let pieces = [];
    let rafId = null;
    const COLORS = ["#8b7bff", "#22d3ee", "#a855f7", "#4ade9b", "#ffc978", "#ff7a8f"];
  
    function resize() {
      canvas.width = window.innerWidth * devicePixelRatio;
      canvas.height = window.innerHeight * devicePixelRatio;
      canvas.style.width = window.innerWidth + "px";
      canvas.style.height = window.innerHeight + "px";
      ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    }
    window.addEventListener("resize", resize);
    resize();
  
    function burstConfetti() {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const w = window.innerWidth;
      for (let i = 0; i < 130; i++) {
        pieces.push({
          x: w / 2 + (Math.random() - 0.5) * w * 0.5,
          y: window.innerHeight * 0.28 + (Math.random() - 0.5) * 90,
          vx: (Math.random() - 0.5) * 9,
          vy: Math.random() * -9 - 3,
          g: 0.28 + Math.random() * 0.12,
          size: 5 + Math.random() * 7,
          rot: Math.random() * Math.PI,
          vr: (Math.random() - 0.5) * 0.28,
          color: COLORS[(Math.random() * COLORS.length) | 0],
          life: 1,
          shape: Math.random() > 0.5 ? "rect" : "circ",
        });
      }
      if (!rafId) rafId = requestAnimationFrame(loop);
    }
  
    function loop() {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      pieces = pieces.filter((p) => p.life > 0 && p.y < window.innerHeight + 60);
      pieces.forEach((p) => {
        p.vy += p.g; p.vx *= 0.995;
        p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.life -= 0.0035;
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        if (p.shape === "rect") ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        else { ctx.beginPath(); ctx.arc(0, 0, p.size / 2.4, 0, Math.PI * 2); ctx.fill(); }
        ctx.restore();
      });
      if (pieces.length) rafId = requestAnimationFrame(loop);
      else {
        cancelAnimationFrame(rafId);
        rafId = null;
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      }
    }
  
    const confettiBtn = $("#confettiBtn");
    if (confettiBtn) confettiBtn.addEventListener("click", burstConfetti);
  
    /* ---------- subtle tilt ---------- */
    const successCard = $("#successCard");
    if (successCard && window.matchMedia("(pointer:fine)").matches) {
      successCard.style.transition = "transform .25s cubic-bezier(.4,0,.2,1)";
      successCard.addEventListener("pointermove", (e) => {
        const r = successCard.getBoundingClientRect();
        const rx = ((e.clientY - r.top) / r.height - 0.5) * -3.2;
        const ry = ((e.clientX - r.left) / r.width - 0.5) * 3.2;
        successCard.style.transform = `perspective(1100px) rotateX(${rx}deg) rotateY(${ry}deg)`;
      });
      successCard.addEventListener("pointerleave", () => {
        successCard.style.transform = "perspective(1100px) rotateX(0) rotateY(0)";
      });
    }
  
    loadSession();
  })();