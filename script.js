(() => {
  "use strict";

  const REVEAL_THRESHOLD = 0.5; // part du cœur à gratter avant la révélation
  const HEART = "M50 88 C20 68 0 50 0 28 C0 12 12 0 27 0 C38 0 46 6 50 15 C54 6 62 0 73 0 C88 0 100 12 100 28 C100 50 80 68 50 88 Z";

  const wrap = document.getElementById("heartWrap");
  const canvas = document.getElementById("scratch");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const hint = document.getElementById("hint");
  const answers = document.getElementById("answers");
  const yesBtn = document.getElementById("yes");
  const noBtn = document.getElementById("no");

  let dpr = 1;
  let brush = 22;
  let totalPixels = 1;
  let revealed = false;
  let drawing = false;
  let last = null;
  let moves = 0;

  /* ---------- Couche dorée ---------- */
  function heartPath(w, h) {
    const p = new Path2D();
    p.addPath(new Path2D(HEART), new DOMMatrix().scale(w / 100, h / 90));
    return p;
  }

  function paintGold() {
    const rect = wrap.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    const w = canvas.width;
    const h = canvas.height;
    brush = Math.max(18, rect.width * 0.08) * dpr;

    ctx.globalCompositeOperation = "source-over";
    ctx.clearRect(0, 0, w, h);

    const heart = heartPath(w, h);
    ctx.save();
    ctx.clip(heart);

    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, "#f6e3a8");
    g.addColorStop(0.35, "#d8b25c");
    g.addColorStop(0.55, "#f3dc98");
    g.addColorStop(0.8, "#c49a42");
    g.addColorStop(1, "#e9cf88");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Paillettes
    for (let i = 0; i < 160; i++) {
      ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.55})`;
      ctx.beginPath();
      ctx.arc(Math.random() * w, Math.random() * h, Math.random() * 1.6 * dpr + 0.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Texte sur l'or
    ctx.fillStyle = "rgba(255, 255, 255, .92)";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowColor = "rgba(140, 100, 30, .45)";
    ctx.shadowBlur = 6 * dpr;
    ctx.font = `700 ${Math.round(w * 0.12)}px "Dancing Script", cursive`;
    ctx.fillText("Gratte-moi", w / 2, h * 0.38);
    ctx.font = `${Math.round(w * 0.09)}px serif`;
    ctx.fillText("✨", w / 2, h * 0.58);
    ctx.restore();

    ctx.lineWidth = 2 * dpr;
    ctx.strokeStyle = "rgba(255, 255, 255, .6)";
    ctx.stroke(heart);

    totalPixels = countOpaque() || 1;
  }

  function countOpaque() {
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let n = 0;
    for (let i = 3; i < data.length; i += 16) if (data[i] > 0) n++; // 1 pixel sur 4
    return n;
  }

  /* ---------- Grattage ---------- */
  function pos(e) {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * dpr, y: (e.clientY - r.top) * dpr };
  }

  function scratch(p) {
    ctx.globalCompositeOperation = "destination-out";
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = brush * 2;
    ctx.beginPath();
    if (last) {
      ctx.moveTo(last.x, last.y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    } else {
      ctx.arc(p.x, p.y, brush, 0, Math.PI * 2);
      ctx.fill();
    }
    last = p;
    if (++moves % 8 === 0) checkProgress();
  }

  function checkProgress() {
    if (revealed) return;
    const left = countOpaque() / totalPixels;
    if (1 - left >= REVEAL_THRESHOLD) reveal();
  }

  canvas.addEventListener("pointerdown", (e) => {
    if (revealed) return;
    e.preventDefault();
    drawing = true;
    last = null;
    canvas.setPointerCapture?.(e.pointerId);
    hint.classList.add("is-hidden");
    scratch(pos(e));
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!drawing || revealed) return;
    e.preventDefault();
    const events = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    for (const ev of events) scratch(pos(ev));
  });
  const stop = () => {
    if (!drawing) return;
    drawing = false;
    last = null;
    checkProgress();
  };
  canvas.addEventListener("pointerup", stop);
  canvas.addEventListener("pointercancel", stop);
  // Évite le défilement de la page sur iOS pendant le grattage
  canvas.addEventListener("touchmove", (e) => e.preventDefault(), { passive: false });

  function reveal() {
    revealed = true;
    drawing = false;
    canvas.classList.add("is-done");
    hint.hidden = true;
    confetti(160);
    setTimeout(() => confetti(90), 450);
    setTimeout(() => { answers.hidden = false; }, 1200);
  }

  /* ---------- Bouton « Non » farceur ---------- */
  const noLabels = ["Non", "Sûre ?", "Vraiment ?", "Raté 😜", "Essaie encore", "Impossible !", "Allez…"];
  let noIndex = 0;

  function runAway(e) {
    if (e) e.preventDefault();
    const r = noBtn.getBoundingClientRect();
    if (!noBtn.classList.contains("is-running")) {
      // Garde la place pour que le « Oui » ne bouge pas
      const ghost = document.createElement("span");
      ghost.style.cssText = `display:inline-block;width:${r.width}px;height:${r.height}px`;
      noBtn.after(ghost);
      document.body.appendChild(noBtn);
      noBtn.style.left = r.left + "px";
      noBtn.style.top = r.top + "px";
      noBtn.classList.add("is-running");
      void noBtn.offsetWidth;
    }
    noIndex = (noIndex + 1) % noLabels.length || 1;
    noBtn.textContent = noLabels[noIndex];
    const nr = noBtn.getBoundingClientRect();
    const m = 16;
    const yes = yesBtn.getBoundingClientRect();
    let x, y, tries = 0;
    do {
      x = m + Math.random() * Math.max(0, window.innerWidth - nr.width - m * 2);
      y = m + Math.random() * Math.max(0, window.innerHeight - nr.height - m * 2);
      tries++;
    } while (tries < 30 && (
      Math.hypot(x - r.left, y - r.top) < 120 ||
      (x < yes.right + 10 && x + nr.width > yes.left - 10 && y < yes.bottom + 10 && y + nr.height > yes.top - 10)
    ));
    noBtn.style.left = x + "px";
    noBtn.style.top = y + "px";
  }

  noBtn.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") runAway(e); });
  noBtn.addEventListener("pointerdown", runAway);
  noBtn.addEventListener("touchstart", (e) => e.preventDefault(), { passive: false });
  noBtn.addEventListener("click", (e) => { e.preventDefault(); if (e.detail === 0) runAway(); });

  /* ---------- Oui ! ---------- */
  yesBtn.addEventListener("click", () => {
    noBtn.remove();
    document.getElementById("step-scratch").hidden = true;
    document.getElementById("step-thanks").hidden = false;
    confetti(220);
    setTimeout(() => confetti(160, true), 500);
    setTimeout(() => confetti(160, true), 1100);
  });

  /* ---------- Confettis ---------- */
  const cCanvas = document.getElementById("confetti");
  const cctx = cCanvas.getContext("2d");
  const colors = ["#9cc3dc", "#6f9fc0", "#b9cfb4", "#e8cf8f", "#c9a24b", "#f4c6c6", "#ffffff"];
  let parts = [];
  let running = false;

  function resizeConfetti() {
    const d = Math.min(window.devicePixelRatio || 1, 2);
    cCanvas.width = innerWidth * d;
    cCanvas.height = innerHeight * d;
    cctx.setTransform(d, 0, 0, d, 0, 0);
  }

  function confetti(n, fromSides = false) {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) n = Math.round(n / 4);
    for (let i = 0; i < n; i++) {
      let x, y, vx, vy;
      if (fromSides) {
        const left = i % 2 === 0;
        x = left ? -10 : innerWidth + 10;
        y = innerHeight * (0.55 + Math.random() * 0.3);
        vx = (left ? 1 : -1) * (6 + Math.random() * 8);
        vy = -(9 + Math.random() * 8);
      } else {
        const a = Math.random() * Math.PI * 2;
        const s = 4 + Math.random() * 9;
        x = innerWidth / 2;
        y = innerHeight * 0.42;
        vx = Math.cos(a) * s;
        vy = Math.sin(a) * s - 6;
      }
      parts.push({
        x, y, vx, vy,
        size: 6 + Math.random() * 7,
        color: colors[(Math.random() * colors.length) | 0],
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.3,
        shape: Math.random() < 0.15 ? "heart" : Math.random() < 0.5 ? "circle" : "rect",
        life: 0,
      });
    }
    if (!running) { running = true; requestAnimationFrame(tick); }
  }

  function drawHeart(s) {
    cctx.beginPath();
    cctx.moveTo(0, s * 0.3);
    cctx.bezierCurveTo(-s, -s * 0.4, -s * 0.4, -s, 0, -s * 0.45);
    cctx.bezierCurveTo(s * 0.4, -s, s, -s * 0.4, 0, s * 0.3);
    cctx.fill();
  }

  function tick() {
    cctx.clearRect(0, 0, innerWidth, innerHeight);
    parts = parts.filter((p) => p.y < innerHeight + 40 && p.life < 400);
    for (const p of parts) {
      p.life++;
      p.vy += 0.22;
      p.vx *= 0.985;
      p.vy *= 0.985;
      p.x += p.vx + Math.sin(p.life / 10) * 0.6;
      p.y += p.vy;
      p.rot += p.vr;
      cctx.save();
      cctx.translate(p.x, p.y);
      cctx.rotate(p.rot);
      cctx.fillStyle = p.color;
      if (p.shape === "rect") cctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      else if (p.shape === "circle") { cctx.beginPath(); cctx.arc(0, 0, p.size / 3, 0, Math.PI * 2); cctx.fill(); }
      else drawHeart(p.size);
      cctx.restore();
    }
    if (parts.length) requestAnimationFrame(tick);
    else { running = false; cctx.clearRect(0, 0, innerWidth, innerHeight); }
  }

  /* ---------- Init ---------- */
  resizeConfetti();
  let lastWidth = wrap.getBoundingClientRect().width;
  window.addEventListener("resize", () => {
    resizeConfetti();
    const w = wrap.getBoundingClientRect().width;
    // Ne repeint que si la taille du cœur change vraiment (pas la barre d'adresse mobile)
    if (!revealed && Math.abs(w - lastWidth) > 1) { lastWidth = w; paintGold(); }
  });

  const start = () => { if (moves === 0) paintGold(); };
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(start);
  else window.addEventListener("load", start);
  paintGold();
})();
