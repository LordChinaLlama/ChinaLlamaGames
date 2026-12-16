/* ChinaLlama Games — spinning logo + mouse-lit 3D title letters. */
(function () {
  "use strict";

  var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* --- Click the red/white logo: spin it 360° (each click adds another turn) --- */
  var logoBtn = document.getElementById("logoBtn");
  var logoSpin = document.getElementById("logoSpin");
  if (logoBtn && logoSpin) {
    var turns = 0;
    logoBtn.addEventListener("click", function () {
      if (reducedMotion) return;
      turns += 360;
      logoSpin.style.transform = "rotate(" + turns + "deg)";
    });
  }

  /* --- Split the title into letters so each one casts its own shadow --- */
  var title = document.getElementById("siteTitle");
  if (!title) return;
  var text = title.textContent;
  title.textContent = "";
  title.setAttribute("aria-hidden", "false");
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
      span.style.animationDelay = (0.95 + idx * 0.075).toFixed(3) + "s";
      span.style.setProperty("--rot", (((idx * 37) % 13) - 6) * 2 + "deg");
      letters.push(span);
    }
    title.appendChild(span);
  });

  if (reducedMotion || !letters.length) return;

  /* --- The mouse is the light source: shadows fall away from it.
         Close mouse = short shadow, far mouse = longer shadow. --- */
  var ticking = false;
  function updateShadows(mouseX, mouseY) {
    ticking = false;
    for (var i = 0; i < letters.length; i++) {
      var el = letters[i];
      var r = el.getBoundingClientRect();
      var dx = (r.left + r.width / 2) - mouseX;   // light -> letter direction
      var dy = (r.top + r.height / 2) - mouseY;
      var dist = Math.hypot(dx, dy) || 1;
      var strength = 1.1 + Math.min(dist / 600, 0.5);
      el.style.setProperty("--sx", (dx / dist * strength).toFixed(3));
      el.style.setProperty("--sy", (dy / dist * strength).toFixed(3));
    }
  }
  window.addEventListener("pointermove", function (e) {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(function () { updateShadows(e.clientX, e.clientY); });
    }
  }, { passive: true });
})();
