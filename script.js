/* ChinaLlama Games — spinning logo, mouse-lit 3D title letters,
   last-played tracking, screenshot lightbox. */
(function () {
  "use strict";

  var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* --- Footer year (kept current without rebuilding) --- */
  var yearEl = document.getElementById("yearNow");
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* --- Sound: a tiny WebAudio synth (no audio files). The intro is scored
         to the CSS timeline: logo whoosh + thuds, letters landing on
         ascending pentatonic notes, pops for the featured panel and cards,
         and a final sparkle. Browsers require a user gesture before audio
         can start, so the score plays where autoplay is allowed and, after
         any first click, on replay / logo click. --- */
  var soundOn = true;
  try { soundOn = localStorage.getItem("clg_sound") !== "off"; } catch (e) { /* ignore */ }
  var actx = null, master = null, noiseBuf = null, notesScheduled = 0;

  function ensureAudio() {
    if (!soundOn) return null;
    if (!actx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      actx = new AC();
      master = actx.createGain();
      master.connect(actx.destination);
    }
    master.gain.value = 0.45;
    if (actx.state === "suspended") actx.resume();
    return actx.state === "running" ? actx : null;
  }
  function withAudio(cb) {
    var ctx = ensureAudio();
    if (ctx) { cb(ctx); return; }
    if (actx && soundOn) {
      actx.resume().then(function () { if (actx.state === "running") cb(actx); }).catch(function () { /* blocked */ });
    }
  }
  function soundReady(cb) { /* only if audio is already unlocked (no resume attempts) */
    if (soundOn && actx && actx.state === "running") cb(actx);
  }
  function penta(i) { /* C major pentatonic, ascending */
    var scale = [0, 2, 4, 7, 9];
    var semi = Math.floor(i / 5) * 12 + scale[i % 5];
    return 261.63 * Math.pow(2, semi / 12);
  }
  function pluck(freq, t, vol, dur, type) {
    notesScheduled++;
    var o = actx.createOscillator(), g = actx.createGain(), f = actx.createBiquadFilter();
    o.type = type || "triangle"; o.frequency.value = freq;
    f.type = "lowpass"; f.frequency.value = 2600;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(f); f.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.05);
  }
  function noiseBurst(t, dur, f1, f2, vol) {
    notesScheduled++;
    if (!noiseBuf) {
      noiseBuf = actx.createBuffer(1, actx.sampleRate, actx.sampleRate);
      var d = noiseBuf.getChannelData(0);
      for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    var s = actx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    var f = actx.createBiquadFilter(); f.type = "bandpass"; f.Q.value = 1.1;
    f.frequency.setValueAtTime(f1, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(f2, 1), t + dur);
    var g = actx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.3);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t); s.stop(t + dur + 0.05);
  }
  function thud(t, vol) {
    notesScheduled++;
    var o = actx.createOscillator(), g = actx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(170, t);
    o.frequency.exponentialRampToValueAtTime(48, t + 0.16);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + 0.3);
    noiseBurst(t, 0.08, 900, 300, vol * 0.35);
  }
  function popSound(t, vol, baseFreq) {
    notesScheduled++;
    var o = actx.createOscillator(), g = actx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(baseFreq, t);
    o.frequency.exponentialRampToValueAtTime(baseFreq * 1.9, t + 0.1);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + 0.3);
  }
  function playIntroScore(ctx) {
    if (!soundOn || reducedMotion) return;
    if (document.documentElement.classList.contains("no-intro")) return; /* skipped: don't score a static page */
    var t0 = ctx.currentTime + 0.06;
    noiseBurst(t0 + 0.08, 0.75, 500, 2100, 0.09);        /* logo whoosh */
    thud(t0 + 0.95, 0.5);                                 /* logo lands */
    thud(t0 + 1.22, 0.2); thud(t0 + 1.46, 0.1);           /* settling bounces */
    for (var i = 0; i < 15; i++) {                        /* letters land ~1.40 + i*0.085 */
      var lt = t0 + 1.40 + i * 0.085;
      var accent = i % 5 === 0;
      pluck(penta(i), lt, accent ? 0.3 : 0.19, 0.4, "triangle");
      thud(lt, accent ? 0.16 : 0.09);
    }
    popSound(t0 + 3.05, 0.2, 392);                        /* featured panel pops */
    pluck(523.25, t0 + 3.05, 0.1, 0.7, "sine");
    pluck(659.25, t0 + 3.14, 0.1, 0.7, "sine");
    pluck(783.99, t0 + 3.23, 0.1, 0.7, "sine");
    [2.78, 3.0, 3.22].forEach(function (d, i) {           /* card buttons pop */
      popSound(t0 + d + 0.55, 0.2, penta(6 + i) / 2);
    });
    [15, 16, 17, 19].forEach(function (n, i) {            /* final sparkle */
      pluck(penta(n), t0 + 4.55 + i * 0.09, 0.13, 0.5, "sine");
    });
  }
  function playLogoSound(ctx) {
    if (!soundOn || reducedMotion) return;
    var t = ctx.currentTime + 0.02;
    noiseBurst(t, 0.5, 600, 2400, 0.07);
    for (var i = 0; i < 15; i++) {
      pluck(penta(i), t + i * 0.04, i % 5 === 0 ? 0.24 : 0.15, 0.32, "triangle");
    }
  }

  /* --- Sound toggle (footer) --- */
  var soundBtn = document.getElementById("soundToggle");
  function renderSoundBtn() {
    if (soundBtn) soundBtn.textContent = soundOn ? "♪ Sound on" : "♪ Sound off";
  }
  if (soundBtn) {
    if (reducedMotion) soundBtn.style.display = "none";
    soundBtn.addEventListener("click", function () {
      soundOn = !soundOn;
      try { localStorage.setItem("clg_sound", soundOn ? "on" : "off"); } catch (e) { /* ignore */ }
      renderSoundBtn();
      if (soundOn) {
        withAudio(function (ctx) {
          var t = ctx.currentTime + 0.02;
          pluck(penta(5), t, 0.2, 0.4, "triangle");
          pluck(penta(9), t + 0.09, 0.2, 0.5, "triangle");
        });
      } else if (master) {
        master.gain.value = 0;
      }
    });
    renderSoundBtn();
  }
  window.__clgSound = function () { return { state: actx ? actx.state : "none", notes: notesScheduled, on: soundOn }; };

  /* --- Click the red/white logo: spin it 360° (each click adds another turn) --- */
  var logoBtn = document.getElementById("logoBtn");
  var logoSpin = document.getElementById("logoSpin");
  var waveTimer = null;
  if (logoBtn && logoSpin) {
    var turns = 0;
    var logoMouse = false, logoFocus = false;
    function logoTransform() {
      logoSpin.style.transform = "rotate(" + (turns + ((logoMouse || logoFocus) ? -28 : 0)) + "deg)";
    }
    if (!reducedMotion) {
      /* Hover (or keyboard focus): lean the logo a little backwards, like
         it's winding up — release both and it springs back to true. */
      var logoApply = function () {
        var active = logoMouse || logoFocus;
        logoSpin.style.transition = active
          ? "transform .38s cubic-bezier(.3,1.35,.5,1)"
          : "transform .55s cubic-bezier(.3,1.3,.5,1)";
        logoTransform();
      };
      logoBtn.addEventListener("pointerenter", function () { logoMouse = true; logoApply(); });
      logoBtn.addEventListener("pointerleave", function () { logoMouse = false; logoApply(); });
      logoBtn.addEventListener("focus", function () { logoFocus = true; logoApply(); });
      logoBtn.addEventListener("blur", function () { logoFocus = false; logoApply(); });
    }
    logoBtn.addEventListener("click", function () {
      if (reducedMotion) return;
      turns += 360;
      logoSpin.style.transition = "transform 1.45s cubic-bezier(.22,1.25,.36,1)";
      logoTransform();
      withAudio(playLogoSound);
      /* Shockwave ring */
      var ring = document.getElementById("logoRing");
      if (ring && ring.animate) {
        ring.animate(
          [{ opacity: 0.95, transform: "scale(0.55)" }, { opacity: 0, transform: "scale(1.55)" }],
          { duration: 800, easing: "cubic-bezier(.2,.7,.3,1)" }
        );
      }
      /* The title letters do a little wave */
      var t = document.getElementById("siteTitle");
      if (t) {
        t.classList.remove("wave");
        void t.offsetWidth;
        t.classList.add("wave");
        window.clearTimeout(waveTimer);
        waveTimer = window.setTimeout(function () { t.classList.remove("wave"); }, 1600);
      }
      /* Confetti burst from the logo */
      var lr = logoBtn.getBoundingClientRect();
      burstConfetti(lr.left + lr.width / 2, lr.top + lr.height / 2, 80);
    });
  }

  /* --- The intro plays on every load. Skip it with any click or keypress,
         and restart it if the page is restored from the back/forward cache. --- */
  if (document.body.classList.contains("home")) {
    var skipIntro = function () {
      document.documentElement.classList.add("no-intro");
      withAudio(function () {}); /* first gesture also unlocks audio */
    };
    window.addEventListener("pointerdown", skipIntro, { passive: true });
    window.addEventListener("keydown", skipIntro);
    if (!reducedMotion) withAudio(playIntroScore); /* autoplay where allowed */
    window.addEventListener("pageshow", function (e) {
      if (e.persisted) {
        document.documentElement.classList.remove("no-intro");
        void document.body.offsetWidth;
      }
    });
  }

  /* --- Replay the intro on demand (footer button) --- */
  var replayBtn = document.getElementById("replayIntro");
  if (replayBtn) {
    replayBtn.addEventListener("click", function () {
      window.scrollTo(0, 0);
      document.documentElement.classList.remove("no-intro");
      void document.body.offsetWidth; /* restart the CSS animations */
      withAudio(playIntroScore);      /* the click gesture unlocks audio */
    });
  }

  /* --- Starfield backdrop (homepage): generated twinkling dots with a
         whisper of mouse parallax. Static under reduced motion. --- */
  var starsBox = document.getElementById("stars");
  if (starsBox) {
    var frag = document.createDocumentFragment();
    for (var si = 0; si < 70; si++) {
      var st = document.createElement("span");
      st.className = "star";
      var sz = 1 + Math.random() * 2.2;
      st.style.width = sz.toFixed(1) + "px";
      st.style.height = sz.toFixed(1) + "px";
      st.style.left = (Math.random() * 100).toFixed(2) + "%";
      st.style.top = (Math.random() * 100).toFixed(2) + "%";
      st.style.setProperty("--tw", (2 + Math.random() * 3.5).toFixed(2) + "s");
      st.style.setProperty("--td", (-Math.random() * 5).toFixed(2) + "s");
      frag.appendChild(st);
    }
    starsBox.appendChild(frag);
    if (!reducedMotion && window.matchMedia("(pointer: fine)").matches) {
      var starTicking = false;
      window.addEventListener("pointermove", function (e) {
        if (starTicking) return;
        starTicking = true;
        window.requestAnimationFrame(function () {
          starTicking = false;
          var mx = e.clientX / window.innerWidth - 0.5;
          var my = e.clientY / window.innerHeight - 0.5;
          starsBox.style.transform = "translate3d(" + (-mx * 14).toFixed(1) + "px," + (-my * 9).toFixed(1) + "px,0)";
        });
      }, { passive: true });
    }
  }

  /* --- Confetti (canvas): bursts from the logo on click --- */
  var confettiCanvas = document.getElementById("confetti");
  var confettiCtx = confettiCanvas ? confettiCanvas.getContext("2d") : null;
  var confettiParticles = [];
  var confettiRAF = null;
  function sizeConfetti() {
    if (!confettiCanvas) return;
    confettiCanvas.width = window.innerWidth;
    confettiCanvas.height = window.innerHeight;
  }
  if (confettiCanvas) {
    sizeConfetti();
    window.addEventListener("resize", sizeConfetti, { passive: true });
  }
  function confettiTick() {
    confettiRAF = window.requestAnimationFrame(confettiTick);
    confettiCtx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
    confettiParticles = confettiParticles.filter(function (p) { return p.life > 0 && p.y < confettiCanvas.height + 30; });
    if (!confettiParticles.length) {
      window.cancelAnimationFrame(confettiRAF);
      confettiRAF = null;
      confettiCtx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
      return;
    }
    confettiParticles.forEach(function (p) {
      p.x += p.vx; p.y += p.vy; p.vy += 0.16; p.vx *= 0.99; p.rot += p.vr; p.life -= p.decay;
      confettiCtx.save();
      confettiCtx.translate(p.x, p.y);
      confettiCtx.rotate(p.rot);
      confettiCtx.globalAlpha = Math.max(p.life, 0);
      confettiCtx.fillStyle = p.color;
      if (p.circle) {
        confettiCtx.beginPath();
        confettiCtx.arc(0, 0, p.size / 2, 0, Math.PI * 2);
        confettiCtx.fill();
      } else {
        confettiCtx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66);
      }
      confettiCtx.restore();
    });
  }
  function burstConfetti(x, y, count) {
    if (!confettiCtx || reducedMotion) return;
    var colors = ["#ff3b30", "#ffffff", "#ffd60a", "#35b6e8", "#ff7a1a", "#7ae0ff"];
    for (var i = 0; i < count; i++) {
      var ang = Math.random() * Math.PI * 2;
      var spd = 3 + Math.random() * 9;
      confettiParticles.push({
        x: x, y: y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 6,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.3,
        size: 4 + Math.random() * 6,
        life: 1,
        decay: 0.008 + Math.random() * 0.012,
        circle: Math.random() < 0.3,
        color: colors[(Math.random() * colors.length) | 0]
      });
    }
    if (!confettiRAF) confettiTick();
  }

  /* --- 3D tilt on the big buttons: they rotate toward the cursor, the
         artwork floats in translateZ above the face (CSS), the drop
         shadow swings opposite the tilt (--shx/--shy), and a sheen
         follows the pointer (--gx/--gy). Fine pointers only. --- */
  if (!reducedMotion && window.matchMedia("(pointer: fine)").matches) {
    document.querySelectorAll(".game-btn, .featured-media, .play-btn").forEach(function (el, idx) {
      if (el.classList.contains("disabled")) return;
      el.addEventListener("pointerenter", function () {
        soundReady(function (ctx) { popSound(ctx.currentTime + 0.01, 0.07, penta(idx) / 2); });
      });
      el.addEventListener("pointermove", function (e) {
        if (e.buttons) return; /* pressing: let the CSS :active press show through */
        var r = el.getBoundingClientRect();
        var px = (e.clientX - r.left) / r.width - 0.5;   /* -0.5 .. 0.5 */
        var py = (e.clientY - r.top) / r.height - 0.5;
        el.style.transform =
          "translateY(-4px) scale(1.025) perspective(650px)" +
          " rotateX(" + (-py * 16).toFixed(2) + "deg)" +
          " rotateY(" + (px * 22).toFixed(2) + "deg)";
        el.style.setProperty("--shx", (-px * 26).toFixed(1) + "px");
        el.style.setProperty("--shy", (py * 14).toFixed(1) + "px");
        el.style.setProperty("--gx", ((px + 0.5) * 100).toFixed(1) + "%");
        el.style.setProperty("--gy", ((py + 0.5) * 100).toFixed(1) + "%");
      });
      el.addEventListener("pointerdown", function () {
        el.style.transform = "";
        el.style.removeProperty("--shx");
        el.style.removeProperty("--shy");
        withAudio(function (ctx) { popSound(ctx.currentTime + 0.01, 0.14, penta(idx + 2) / 2); });
      });
      el.addEventListener("pointerleave", function () {
        el.style.transform = "";
        el.style.removeProperty("--shx");
        el.style.removeProperty("--shy");
      });
    });
  }

  /* --- Remember the last game played; offer a "jump back in" shortcut --- */
  document.addEventListener("click", function (e) {
    var a = e.target.closest ? e.target.closest("a[data-play-slug]") : null;
    if (a) {
      try { localStorage.setItem("clg_last_game", a.getAttribute("data-play-slug")); } catch (err) { /* ignore */ }
    }
  });

  var jumpBack = document.getElementById("jumpBack");
  var jumpLink = document.getElementById("jumpBackLink");
  if (jumpBack && jumpLink) {
    var lastSlug = null;
    try { lastSlug = localStorage.getItem("clg_last_game"); } catch (e) { /* ignore */ }
    if (lastSlug) {
      var src = document.querySelector('a[data-play-slug="' + lastSlug + '"]');
      if (src) {
        var title = src.getAttribute("data-play-title") || "that game";
        jumpLink.setAttribute("href", src.getAttribute("href"));
        if (src.target) jumpLink.setAttribute("target", src.target);
        if (src.rel) jumpLink.setAttribute("rel", src.rel);
        jumpLink.textContent = "↺ Jump back into " + title;
        jumpBack.hidden = false;
      }
    }
  }

  /* --- Screenshot lightbox (game pages) --- */
  var lightbox = document.getElementById("shotLightbox");
  if (lightbox && lightbox.showModal) {
    var shotImg = document.getElementById("shotImg");
    var shotCaption = document.getElementById("shotCaption");
    var shotClose = document.getElementById("shotClose");
    document.querySelectorAll("a.shot").forEach(function (a) {
      a.addEventListener("click", function (e) {
        e.preventDefault();
        var img = a.querySelector("img");
        var cap = a.parentNode ? a.parentNode.querySelector("figcaption") : null;
        shotImg.src = a.getAttribute("href");
        shotImg.alt = img ? img.alt : "";
        shotCaption.textContent = cap ? cap.textContent : "";
        lightbox.showModal();
      });
    });
    if (shotClose) shotClose.addEventListener("click", function () { lightbox.close(); });
    lightbox.addEventListener("click", function (e) {
      if (e.target === lightbox) lightbox.close(); /* backdrop click */
    });
  }

  /* --- Soft hover ticks on the small Play pills (once audio is unlocked) --- */
  document.querySelectorAll(".mini-play").forEach(function (el, i) {
    el.addEventListener("pointerenter", function () {
      soundReady(function (ctx) { popSound(ctx.currentTime + 0.01, 0.07, penta(12 + i) / 2); });
    });
  });

  /* --- Secret ALIEN mode: type A-L-I-E-N for an Asteroids mini-game --- */
  var alienEl = document.getElementById("alienGame");
  if (alienEl) {
    var alCanvas = document.getElementById("alienCanvas");
    var alCtx = alCanvas.getContext("2d");
    var alScoreEl = document.getElementById("alienScore");
    var alWaveEl = document.getElementById("alienWave");
    var alLivesEl = document.getElementById("alienLives");
    var alStartPanel = document.getElementById("alienStart");
    var alPausedPanel = document.getElementById("alienPaused");
    var alBoardPanel = document.getElementById("alienBoard");
    var alFinalScoreEl = document.getElementById("alienFinalScore");
    var alBoardList = document.getElementById("alienBoardList");
    var alEntryForm = document.getElementById("alienEntryForm");
    var alInitials = document.getElementById("alienInitials");
    var alBestEl = document.getElementById("alienBest");

    var alW = 0, alH = 0, alIsOpen = false, alState = "closed"; /* flyin|ready|playing|paused|dying|gameover */
    var alShip = null, alRocks = [], alBullets = [], alParts = [], alPops = [], alUfo = null;
    var alScore = 0, alLives = 3, alWave = 1, alNextExtra = 10000;
    var alKeys = {}, alRAF = null, alLastT = 0, alTime = 0, alFireCd = 0, alStateT = 0, alShake = 0;
    var alUfoTimer = 20, alUfoSoundT = 0, alFlyT = 0, alSeqI = 0;
    var alTouch = { thrust: false, fire: false };
    var alStars = [];
    for (var asi = 0; asi < 90; asi++) {
      alStars.push({ fx: Math.random(), fy: Math.random(), r: 0.6 + Math.random() * 1.6, ph: Math.random() * 6.28, sp: 0.5 + Math.random() * 1.5 });
    }

    function alBoardLoad() { try { return JSON.parse(localStorage.getItem("clg_alien_scores")) || []; } catch (e) { return []; } }
    function alBoardSave(b) { try { localStorage.setItem("clg_alien_scores", JSON.stringify(b.slice(0, 10))); } catch (e) { /* ignore */ } }
    function alResize() { alW = window.innerWidth; alH = window.innerHeight; alCanvas.width = alW; alCanvas.height = alH; }
    function alWrap(o, m) {
      if (o.x < -m) o.x += alW + m * 2; else if (o.x > alW + m) o.x -= alW + m * 2;
      if (o.y < -m) o.y += alH + m * 2; else if (o.y > alH + m) o.y -= alH + m * 2;
    }
    function alHud() {
      alScoreEl.textContent = String(alScore).padStart(5, "0");
      alWaveEl.textContent = "WAVE " + alWave;
      alLivesEl.textContent = "▲".repeat(Math.max(alLives, 0));
    }
    function alBlip(f1, f2, dur, vol, type) {
      soundReady(function (ctx) {
        notesScheduled++;
        var t = ctx.currentTime;
        var o = ctx.createOscillator(), g = ctx.createGain();
        o.type = type || "square";
        o.frequency.setValueAtTime(f1, t);
        o.frequency.exponentialRampToValueAtTime(Math.max(f2, 1), t + dur);
        g.gain.setValueAtTime(vol, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        o.connect(g); g.connect(master);
        o.start(t); o.stop(t + dur + 0.03);
      });
    }
    function alBurst(x, y, n, color, speed) {
      for (var i = 0; i < n; i++) {
        var a = Math.random() * Math.PI * 2, s = (0.3 + Math.random() * 0.7) * speed;
        alParts.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.5 + Math.random() * 0.6, max: 1.1, color: color, size: 1 + Math.random() * 2 });
      }
    }
    function alPopup(x, y, text, color, big) { alPops.push({ x: x, y: y, text: text, color: color || "#ffd60a", big: !!big, life: big ? 1.8 : 0.9 }); }
    function alMakeRock(x, y, tier, vx, vy) {
      var verts = [], nv = 9 + ((Math.random() * 5) | 0);
      for (var i = 0; i < nv; i++) verts.push(0.72 + Math.random() * 0.5);
      return { x: x, y: y, vx: vx, vy: vy, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 1.6, tier: tier, r: tier === 3 ? 44 : tier === 2 ? 24 : 13, verts: verts };
    }
    function alSpawnWave() {
      alRocks = [];
      var n = Math.min(3 + alWave, 9);
      for (var i = 0; i < n; i++) {
        var x = 0, y = 0, tries = 0;
        do {
          var edge = (Math.random() * 4) | 0;
          if (edge === 0) { x = Math.random() * alW; y = -30; }
          else if (edge === 1) { x = Math.random() * alW; y = alH + 30; }
          else if (edge === 2) { x = -30; y = Math.random() * alH; }
          else { x = alW + 30; y = Math.random() * alH; }
          tries++;
        } while (alShip && Math.hypot(x - alShip.x, y - alShip.y) < 220 && tries < 12);
        var a = Math.random() * Math.PI * 2, sp = 35 + Math.random() * 65 + alWave * 4;
        alRocks.push(alMakeRock(x, y, 3, Math.cos(a) * sp, Math.sin(a) * sp));
      }
    }
    function alResetShip() {
      alShip = { x: alW / 2, y: alH / 2, vx: 0, vy: 0, angle: -Math.PI / 2, r: 11, invuln: 2.5, dead: false };
    }
    function alStartGame() {
      if (alState === "playing") return;
      alScore = 0; alLives = 3; alWave = 1; alNextExtra = 10000;
      alBullets = []; alParts = []; alPops = []; alUfo = null; alUfoTimer = 16 + Math.random() * 10;
      alResetShip(); alSpawnWave(); alHud();
      alStartPanel.hidden = true; alBoardPanel.hidden = true; alPausedPanel.hidden = true;
      alState = "playing";
    }
    function alExplodeRock(rock, idx, split) {
      if (split) {
        var pts = rock.tier === 3 ? 20 : rock.tier === 2 ? 50 : 100;
        alScore += pts;
        alPopup(rock.x, rock.y, "+" + pts, "#ffd60a");
      }
      alBurst(rock.x, rock.y, rock.tier * 7, "#d8dce6", 160);
      soundReady(function (ctx) { var t = ctx.currentTime; thud(t, rock.tier === 3 ? 0.4 : 0.22); noiseBurst(t, 0.3, 600, 90, 0.16); });
      alRocks.splice(idx, 1);
      if (split && rock.tier > 1) {
        for (var i = 0; i < 2; i++) {
          var a = Math.random() * Math.PI * 2, sp = 60 + Math.random() * 80;
          alRocks.push(alMakeRock(rock.x, rock.y, rock.tier - 1, rock.vx * 0.4 + Math.cos(a) * sp, rock.vy * 0.4 + Math.sin(a) * sp));
        }
      }
    }
    function alShipHit() {
      alBurst(alShip.x, alShip.y, 34, "#7ae0ff", 240);
      alBurst(alShip.x, alShip.y, 18, "#ff9a3c", 160);
      soundReady(function (ctx) { var t = ctx.currentTime; thud(t, 0.55); noiseBurst(t, 0.55, 800, 60, 0.3); });
      if (!reducedMotion) alShake = 9;
      alLives--; alHud();
      if (alLives < 0) {
        alLives = 0; alShip.dead = true; alState = "dying"; alStateT = 0;
      } else {
        alResetShip();
        alRocks.forEach(function (r) {
          if (Math.hypot(r.x - alShip.x, r.y - alShip.y) < 170) { r.x = Math.random() * alW; r.y = r.y < alH / 2 ? -30 : alH + 30; }
        });
      }
    }
    function alRenderBoard(hlTs) {
      var b = alBoardLoad();
      if (!b.length) { alBoardList.innerHTML = '<li class="empty">No scores yet — be the first legend.</li>'; return; }
      alBoardList.innerHTML = b.map(function (r, i) {
        var cls = r.ts === hlTs ? ' class="is-new"' : "";
        return "<li" + cls + '><span class="rk">' + (i + 1) + '.</span><span class="nm">' + r.name + "</span><span>" + r.score + "</span></li>";
      }).join("");
    }
    function alGameOver() {
      alState = "gameover";
      soundReady(function (ctx) { [9, 7, 4, 0].forEach(function (n, i) { pluck(penta(n), ctx.currentTime + i * 0.16, 0.2, 0.6, "triangle"); }); });
      alFinalScoreEl.textContent = alScore;
      var b = alBoardLoad();
      var qualifies = alScore > 0 && (b.length < 10 || alScore > b[b.length - 1].score);
      if (qualifies) {
        var last = null;
        try { last = localStorage.getItem("clg_alien_initials"); } catch (e) { /* ignore */ }
        alInitials.value = last || "";
        alEntryForm.hidden = false;
      } else {
        alEntryForm.hidden = true;
      }
      alRenderBoard(null);
      alBoardPanel.hidden = false;
      alStartPanel.hidden = true;
      if (qualifies) alInitials.focus(); else document.getElementById("alienAgainBtn").focus();
    }
    function alOpen() {
      alResize();
      alIsOpen = true; alState = "flyin"; alFlyT = 0; alKeys = {};
      alScore = 0; alLives = 3; alWave = 1; alBullets = []; alParts = []; alPops = []; alUfo = null; alRocks = [];
      alShip = { x: alW + 70, y: -60, vx: 0, vy: 0, angle: 0, r: 11, invuln: 0, dead: false };
      alStartPanel.hidden = true; alBoardPanel.hidden = true; alPausedPanel.hidden = true;
      var best = alBoardLoad()[0];
      alBestEl.textContent = best ? "HIGH SCORE " + best.score + " — " + best.name : "";
      alHud();
      alienEl.hidden = false;
      document.body.classList.add("alien-open");
      withAudio(function () { /* the keydown gesture unlocks audio */ });
      if (alRAF) cancelAnimationFrame(alRAF);
      alLastT = performance.now();
      alRAF = requestAnimationFrame(alLoop);
    }
    function alClose() {
      alIsOpen = false; alState = "closed"; alKeys = {};
      if (alRAF) cancelAnimationFrame(alRAF);
      alRAF = null;
      alienEl.hidden = true;
      document.body.classList.remove("alien-open");
      if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
    }
    function alUpdate(dt) {
      alTime += dt;
      alParts = alParts.filter(function (p) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 40 * dt; p.life -= dt; return p.life > 0; });
      alPops = alPops.filter(function (p) { p.y -= 26 * dt; p.life -= dt; return p.life > 0; });
      if (alShake > 0) alShake = Math.max(0, alShake - dt * 26);
      if (alState === "flyin") {
        alFlyT += dt / 1.4;
        var t = Math.min(alFlyT, 1), e = 1 - Math.pow(1 - t, 3);
        var x0 = alW + 70, y0 = -60, cx = alW * 0.68, cy = alH * 0.1, x2 = alW / 2, y2 = alH / 2;
        alShip.x = (1 - e) * (1 - e) * x0 + 2 * (1 - e) * e * cx + e * e * x2;
        alShip.y = (1 - e) * (1 - e) * y0 + 2 * (1 - e) * e * cy + e * e * y2;
        alShip.angle = Math.atan2(2 * (1 - e) * (cy - y0) + 2 * e * (y2 - cy), 2 * (1 - e) * (cx - x0) + 2 * e * (x2 - cx));
        alBurst(alShip.x - Math.cos(alShip.angle) * 14, alShip.y - Math.sin(alShip.angle) * 14, 1, "#ff9a3c", 30);
        if (t >= 1) {
          alState = "ready";
          alStartPanel.hidden = false;
          document.getElementById("alienStartBtn").focus();
        }
        return;
      }
      if (alState === "ready") { alShip.angle += dt * 0.6; return; }
      if (alState === "dying") {
        alStateT += dt;
        alRocks.forEach(function (r) { r.x += r.vx * dt; r.y += r.vy * dt; r.rot += r.vr * dt; alWrap(r, r.r); });
        if (alStateT > 1.4) alGameOver();
        return;
      }
      if (alState !== "playing") return;
      if (alKeys.ArrowLeft || alKeys.KeyA) alShip.angle -= 4.4 * dt;
      if (alKeys.ArrowRight || alKeys.KeyD) alShip.angle += 4.4 * dt;
      if (alKeys.ArrowUp || alKeys.KeyW || alTouch.thrust) {
        alShip.vx += Math.cos(alShip.angle) * 340 * dt;
        alShip.vy += Math.sin(alShip.angle) * 340 * dt;
        alBurst(alShip.x - Math.cos(alShip.angle) * 12, alShip.y - Math.sin(alShip.angle) * 12, 1, "#ff9a3c", 50);
      }
      var damp = Math.exp(-0.35 * dt);
      alShip.vx *= damp; alShip.vy *= damp;
      var spd = Math.hypot(alShip.vx, alShip.vy);
      if (spd > 480) { alShip.vx *= 480 / spd; alShip.vy *= 480 / spd; }
      alShip.x += alShip.vx * dt; alShip.y += alShip.vy * dt;
      alWrap(alShip, 24);
      if (alShip.invuln > 0) alShip.invuln -= dt;
      alFireCd -= dt;
      if ((alKeys.Space || alTouch.fire) && alFireCd <= 0 && alBullets.length < 7) {
        var ca = Math.cos(alShip.angle), sa = Math.sin(alShip.angle);
        alBullets.push({ x: alShip.x + ca * 15, y: alShip.y + sa * 15, vx: ca * 560 + alShip.vx * 0.5, vy: sa * 560 + alShip.vy * 0.5, life: 0.85 });
        alFireCd = 0.18;
        alBlip(920, 180, 0.09, 0.06, "square");
      }
      alBullets = alBullets.filter(function (bl) {
        bl.x += bl.vx * dt; bl.y += bl.vy * dt; bl.life -= dt;
        return bl.life > 0 && bl.x > -20 && bl.x < alW + 20 && bl.y > -20 && bl.y < alH + 20;
      });
      alRocks.forEach(function (r) { r.x += r.vx * dt; r.y += r.vy * dt; r.rot += r.vr * dt; alWrap(r, r.r); });
      if (!alUfo) {
        alUfoTimer -= dt;
        if (alUfoTimer <= 0) {
          var fromLeft = Math.random() < 0.5;
          alUfo = { x: fromLeft ? -40 : alW + 40, y: alH * (0.15 + Math.random() * 0.25), vx: (fromLeft ? 1 : -1) * 150, t: 0, r: 17 };
        }
      } else {
        alUfo.t += dt; alUfo.x += alUfo.vx * dt; alUfo.y += Math.sin(alUfo.t * 5) * 55 * dt;
        alUfoSoundT -= dt;
        if (alUfoSoundT <= 0) {
          alUfoSoundT = 0.18;
          var uf = alUfo.t % 0.36 < 0.18 ? 1180 : 880;
          alBlip(uf, 900, 0.07, 0.035, "sine");
        }
        if (alUfo.x < -60 || alUfo.x > alW + 60) { alUfo = null; alUfoTimer = 20 + Math.random() * 15; }
      }
      for (var bi = alBullets.length - 1; bi >= 0; bi--) {
        var bl = alBullets[bi], hit = false;
        if (alUfo && Math.hypot(bl.x - alUfo.x, bl.y - alUfo.y) < alUfo.r + 3) {
          alScore += 200; alPopup(alUfo.x, alUfo.y, "+200", "#ff9ad5"); alBurst(alUfo.x, alUfo.y, 26, "#ff9ad5", 200);
          soundReady(function (ctx) { var t = ctx.currentTime; thud(t, 0.4); noiseBurst(t, 0.4, 700, 80, 0.2); });
          alUfo = null; alUfoTimer = 22 + Math.random() * 14; hit = true;
        }
        if (!hit) {
          for (var ri = alRocks.length - 1; ri >= 0; ri--) {
            var rk = alRocks[ri];
            if (Math.hypot(bl.x - rk.x, bl.y - rk.y) < rk.r * 0.85 + 3) { alExplodeRock(rk, ri, true); hit = true; break; }
          }
        }
        if (hit) alBullets.splice(bi, 1);
      }
      if (alScore >= alNextExtra) {
        alLives++; alNextExtra += 10000;
        alPopup(alShip.x, alShip.y - 30, "+1UP", "#7ae0ff", true);
        soundReady(function (ctx) { [0, 2, 4].forEach(function (n, i) { pluck(penta(n + 5), ctx.currentTime + i * 0.07, 0.18, 0.5, "triangle"); }); });
      }
      alHud();
      if (alShip.invuln <= 0 && !alShip.dead) {
        for (var si2 = alRocks.length - 1; si2 >= 0; si2--) {
          var rk2 = alRocks[si2];
          if (Math.hypot(alShip.x - rk2.x, alShip.y - rk2.y) < alShip.r + rk2.r * 0.8) { alExplodeRock(rk2, si2, false); alShipHit(); break; }
        }
        if (alState === "playing" && alUfo && Math.hypot(alShip.x - alUfo.x, alShip.y - alUfo.y) < alShip.r + alUfo.r) {
          alBurst(alUfo.x, alUfo.y, 22, "#ff9ad5", 200);
          alUfo = null; alUfoTimer = 22; alShipHit();
        }
      }
      if (alState === "playing" && alRocks.length === 0) {
        alWave++; alSpawnWave();
        alPopup(alW / 2, alH * 0.35, "WAVE " + alWave, "#7ae0ff", true);
        soundReady(function (ctx) { [0, 1, 2, 3, 4].forEach(function (n, i) { pluck(penta(n + 5), ctx.currentTime + i * 0.08, 0.16, 0.4, "triangle"); }); });
        alHud();
      }
    }
    function alDrawShip(s) {
      var blink = s.invuln > 0 && alState === "playing" && Math.floor(alTime * 10) % 2 === 0;
      alCtx.save();
      alCtx.translate(s.x, s.y); alCtx.rotate(s.angle);
      alCtx.globalAlpha = blink ? 0.3 : 1;
      alCtx.strokeStyle = "#7ae0ff"; alCtx.lineWidth = 2; alCtx.lineJoin = "round";
      alCtx.beginPath();
      alCtx.moveTo(16, 0); alCtx.lineTo(-11, -9); alCtx.lineTo(-6, 0); alCtx.lineTo(-11, 9); alCtx.closePath();
      alCtx.stroke();
      if (alState === "playing" && (alKeys.ArrowUp || alKeys.KeyW || alTouch.thrust)) {
        var fl = 10 + Math.random() * 8;
        alCtx.beginPath(); alCtx.moveTo(-8, -5); alCtx.lineTo(-8 - fl, 0); alCtx.lineTo(-8, 5);
        alCtx.strokeStyle = "#ff9a3c"; alCtx.stroke();
      }
      alCtx.restore();
    }
    function alDraw() {
      alCtx.clearRect(0, 0, alW, alH);
      alStars.forEach(function (st) {
        alCtx.globalAlpha = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(alTime * st.sp + st.ph));
        alCtx.fillStyle = "#cfe4ff";
        alCtx.beginPath(); alCtx.arc(st.fx * alW, st.fy * alH, st.r, 0, 6.283); alCtx.fill();
      });
      alCtx.globalAlpha = 1;
      alCtx.save();
      if (alShake > 0) alCtx.translate((Math.random() - 0.5) * alShake * 2, (Math.random() - 0.5) * alShake * 2);
      alRocks.forEach(function (r) {
        alCtx.save(); alCtx.translate(r.x, r.y); alCtx.rotate(r.rot);
        alCtx.beginPath();
        r.verts.forEach(function (v, i) {
          var a = (i / r.verts.length) * Math.PI * 2;
          var px = Math.cos(a) * r.r * v, py = Math.sin(a) * r.r * v;
          if (i === 0) alCtx.moveTo(px, py); else alCtx.lineTo(px, py);
        });
        alCtx.closePath();
        alCtx.fillStyle = "rgba(140,150,175,0.16)"; alCtx.fill();
        alCtx.strokeStyle = "#dfe6f2"; alCtx.lineWidth = 1.8; alCtx.stroke();
        alCtx.restore();
      });
      if (alUfo) {
        alCtx.save(); alCtx.translate(alUfo.x, alUfo.y);
        alCtx.strokeStyle = "#ff9ad5"; alCtx.lineWidth = 2;
        alCtx.beginPath(); alCtx.ellipse(0, 0, 20, 8, 0, 0, 6.283); alCtx.stroke();
        alCtx.beginPath(); alCtx.arc(0, -4, 8, Math.PI, 0); alCtx.stroke();
        alCtx.fillStyle = "#ffd60a";
        [-10, 0, 10].forEach(function (lx) { alCtx.beginPath(); alCtx.arc(lx, 3, 2, 0, 6.283); alCtx.fill(); });
        alCtx.restore();
      }
      alBullets.forEach(function (bl) {
        alCtx.fillStyle = "#ffd60a";
        alCtx.beginPath(); alCtx.arc(bl.x, bl.y, 2.4, 0, 6.283); alCtx.fill();
      });
      alParts.forEach(function (p) {
        alCtx.globalAlpha = Math.max(p.life / p.max, 0);
        alCtx.strokeStyle = p.color; alCtx.lineWidth = p.size;
        alCtx.beginPath(); alCtx.moveTo(p.x, p.y); alCtx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03); alCtx.stroke();
      });
      alCtx.globalAlpha = 1;
      if (alShip && !alShip.dead) alDrawShip(alShip);
      alPops.forEach(function (p) {
        alCtx.globalAlpha = Math.min(p.life, 1);
        alCtx.font = (p.big ? "44px" : "20px") + " Anton, monospace";
        alCtx.textAlign = "center";
        alCtx.fillStyle = p.color;
        alCtx.fillText(p.text, p.x, p.y);
      });
      alCtx.globalAlpha = 1;
      alCtx.restore();
    }
    function alLoop(ts) {
      if (!alIsOpen) return;
      var dt = Math.min((ts - alLastT) / 1000, 0.033);
      alLastT = ts;
      if (alState !== "paused") alUpdate(dt);
      alDraw();
      alRAF = requestAnimationFrame(alLoop);
    }
    document.getElementById("alienStartBtn").addEventListener("click", alStartGame);
    document.getElementById("alienCloseBtn").addEventListener("click", alClose);
    document.getElementById("alienBackBtn").addEventListener("click", alClose);
    document.getElementById("alienAgainBtn").addEventListener("click", function () {
      alBoardPanel.hidden = true;
      alStartGame();
    });
    alEntryForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var name = (alInitials.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4)) || "ACE";
      var entry = { name: name, score: alScore, ts: Date.now() };
      var b = alBoardLoad();
      b.push(entry);
      b.sort(function (x, y) { return y.score - x.score; });
      alBoardSave(b);
      try { localStorage.setItem("clg_alien_initials", name); } catch (err) { /* ignore */ }
      alEntryForm.hidden = true;
      alRenderBoard(entry.ts);
      soundReady(function (ctx) { [0, 2, 4].forEach(function (n, i) { pluck(penta(n + 5), ctx.currentTime + i * 0.07, 0.18, 0.5, "triangle"); }); });
      document.getElementById("alienAgainBtn").focus();
    });
    alInitials.addEventListener("input", function () {
      alInitials.value = alInitials.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4);
    });
    window.addEventListener("keydown", function (e) {
      if (!alIsOpen) {
        var k = (e.key || "").toLowerCase();
        if (k.length !== 1 || e.metaKey || e.ctrlKey || e.altKey) return;
        if (k === "alien"[alSeqI]) {
          alSeqI++;
          if (alSeqI === 5) { alSeqI = 0; alOpen(); }
        } else {
          alSeqI = k === "a" ? 1 : 0;
        }
        return;
      }
      if (document.activeElement === alInitials) {
        if (e.key === "Escape") alClose();
        return;
      }
      if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"].indexOf(e.code) >= 0) e.preventDefault();
      alKeys[e.code] = true;
      if (e.code === "Escape") { alClose(); return; }
      if (e.code === "KeyP" && (alState === "playing" || alState === "paused")) {
        alState = alState === "playing" ? "paused" : "playing";
        alPausedPanel.hidden = alState !== "paused";
      }
      if (alState === "ready" && (e.code === "Enter" || e.code === "Space")) alStartGame();
    });
    window.addEventListener("keyup", function (e) { alKeys[e.code] = false; });
    window.addEventListener("blur", function () { alKeys = {}; });
    window.addEventListener("resize", function () { if (alIsOpen) alResize(); });
    document.querySelectorAll("[data-alien-key]").forEach(function (btn) {
      var keyName = btn.getAttribute("data-alien-key");
      var codeMap = { left: "ArrowLeft", right: "ArrowRight", thrust: "ArrowUp", fire: "Space" };
      function setTouch(on) {
        if (codeMap[keyName]) alKeys[codeMap[keyName]] = on;
        if (keyName === "thrust") alTouch.thrust = on;
        if (keyName === "fire") alTouch.fire = on;
      }
      btn.addEventListener("pointerdown", function (e) { e.preventDefault(); setTouch(true); });
      ["pointerup", "pointercancel", "pointerleave"].forEach(function (ev) {
        btn.addEventListener(ev, function () { setTouch(false); });
      });
    });
    window.__alienDebug = function () { return { open: alIsOpen, state: alState, score: alScore, lives: alLives, rocks: alRocks.length, bullets: alBullets.length, ufo: !!alUfo }; };
    window.__alienScore = function (n) { alScore += n; alHud(); };
    window.__alienKill = function () {
      if (alState === "playing" && alShip) {
        alShip.dead = true;
        alBurst(alShip.x, alShip.y, 40, "#7ae0ff", 260);
        alState = "dying"; alStateT = 0;
      }
    };
  }

  /* --- Split the title into letters so each one casts its own shadow --- */
  var titleEl = document.getElementById("siteTitle");
  if (!titleEl) return;
  var text = titleEl.textContent;
  titleEl.textContent = "";
  var letters = [];
  text.split("").forEach(function (ch) {
    var span = document.createElement("span");
    if (ch === " ") {
      span.className = "tspace";
      span.setAttribute("aria-hidden", "true");
    } else {
      span.className = "tletter";
      span.textContent = ch;
      span.setAttribute("aria-hidden", "true");
      /* Entrance: letters fall in one by one (see letterFall in style.css). */
      var idx = letters.length;
      span.style.animationDelay = (1.0 + idx * 0.085).toFixed(3) + "s";
      span.style.setProperty("--i", idx);
      span.style.setProperty("--rot", (((idx * 37) % 13) - 6) * 2 + "deg");
      letters.push(span);
      /* Playable title: hovering a letter makes it hop and play its note */
      span.addEventListener("pointerenter", function () {
        if (reducedMotion) return;
        span.animate(
          [
            { transform: "translateY(0) scale(1, 1)" },
            { transform: "translateY(-0.28em) scale(0.94, 1.12)", offset: 0.4 },
            { transform: "translateY(0.05em) scale(1.15, 0.82)", offset: 0.7 },
            { transform: "translateY(0) scale(1, 1)" }
          ],
          { duration: 380, easing: "ease-out" }
        );
        soundReady(function (ctx) { pluck(penta(idx), ctx.currentTime + 0.01, 0.16, 0.35, "triangle"); });
      });
    }
    titleEl.appendChild(span);
  });

  if (reducedMotion || !letters.length) return;

  /* --- The mouse is the light source: shadows fall away from it.
         Letter centres are cached in document coordinates (refreshed on
         resize and after the entrance animation) so pointermove does no
         layout reads and stays correct while scrolling. --- */
  var centers = [];
  function measure() {
    centers = letters.map(function (el) {
      var r = el.getBoundingClientRect();
      return {
        x: r.left + r.width / 2 + window.scrollX,
        y: r.top + r.height / 2 + window.scrollY
      };
    });
  }
  measure();
  window.addEventListener("resize", measure, { passive: true });
  window.setTimeout(measure, 1800); /* after the letter-fall entrance settles */

  var ticking = false;
  var lastX = 0, lastY = 0;
  function updateShadows() {
    ticking = false;
    var mouseX = lastX + window.scrollX;
    var mouseY = lastY + window.scrollY;
    for (var i = 0; i < letters.length; i++) {
      var c = centers[i];
      if (!c) continue;
      var dx = c.x - mouseX;
      var dy = c.y - mouseY;
      var dist = Math.hypot(dx, dy) || 1;
      var strength = 1.1 + Math.min(dist / 600, 0.5);
      letters[i].style.setProperty("--sx", (dx / dist * strength).toFixed(3));
      letters[i].style.setProperty("--sy", (dy / dist * strength).toFixed(3));
    }
  }
  window.addEventListener("pointermove", function (e) {
    lastX = e.clientX;
    lastY = e.clientY;
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(updateShadows);
    }
  }, { passive: true });
})();
