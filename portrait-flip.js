/* Interactive portrait flip card: auto + click flip, cursor attraction,
   drag to flip, glitch transition and idle peek. Enhances the existing
   .portrait-flip-button rendered by the React bundle. */
(function () {
  "use strict";

  var AUTO_FLIP_MS = 5000;
  var FLIP_MS = 760;
  var GLITCH_MS = 620;
  var TILT_MAX = 12;
  var TILT_RANGE = 150;
  var DRAG_THRESHOLD = 6;
  var DRAG_DEG_PER_PX = 0.6;
  var IDLE_MS = 3000;
  var PEEK_EVERY_MS = 6000;
  var PEEK_DEG = 25;

  var css =
    ".pf-container{isolation:isolate}" +
    ".portrait-flip-button.pf-ready{touch-action:pan-y;-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none}" +
    ".portrait-flip-button.pf-ready img{-webkit-user-drag:none;user-drag:none;pointer-events:none}" +
    ".portrait-flip-button.pf-dragging{cursor:grabbing}" +
    ".pf-ring{position:absolute;inset:-10px;border-radius:50%;border:2px solid hsl(var(--primary));pointer-events:none;z-index:5;animation:pf-ring 1.8s cubic-bezier(.22,1,.36,1) infinite;transition:opacity .4s}" +
    ".pf-ring.pf-ring-2{animation-delay:.9s}" +
    "@keyframes pf-ring{0%{transform:scale(.96);opacity:.85;box-shadow:0 0 0 0 hsl(var(--primary)/.5)}100%{transform:scale(1.14);opacity:0;box-shadow:0 0 30px 6px hsl(var(--primary)/0)}}" +
    ".pf-hint{position:absolute;left:50%;top:100%;margin-top:18px;transform:translateX(-50%);z-index:20;white-space:nowrap;pointer-events:none;font:600 13px/1 Inter,system-ui,sans-serif;letter-spacing:.04em;color:hsl(var(--primary));padding:8px 14px;border-radius:999px;border:1px solid hsl(var(--primary)/.45);background:hsl(var(--background)/.75);backdrop-filter:blur(6px);box-shadow:0 0 18px hsl(var(--primary)/.35);animation:pf-hint 1.6s ease-in-out infinite;transition:opacity .4s}" +
    ".pf-hint:before{content:'';position:absolute;left:50%;top:-5px;width:8px;height:8px;margin-left:-4px;transform:rotate(45deg);background:inherit;border-left:1px solid hsl(var(--primary)/.45);border-top:1px solid hsl(var(--primary)/.45)}" +
    "@keyframes pf-hint{0%,100%{translate:0 0}50%{translate:0 -5px}}" +
    ".pf-gone{opacity:0!important}" +
    ".pf-cursor{position:fixed;left:0;top:0;z-index:9999;pointer-events:none;font:700 11px/1 Inter,system-ui,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:hsl(var(--background));background:hsl(var(--primary));padding:7px 11px;border-radius:999px;box-shadow:0 0 20px hsl(var(--primary)/.6);opacity:0;scale:.6;transition:opacity .2s,scale .2s;will-change:transform}" +
    ".pf-cursor.pf-on{opacity:1;scale:1}" +
    ".pf-scan{position:absolute;inset:0;border-radius:50%;pointer-events:none;z-index:15;opacity:0;mix-blend-mode:screen;background:repeating-linear-gradient(0deg,rgba(255,255,255,.16) 0 1px,transparent 1px 3px),linear-gradient(90deg,rgba(255,0,90,.22),transparent 35%,transparent 65%,rgba(0,240,255,.22))}" +
    ".pf-glitch{animation:pf-rgb " + GLITCH_MS + "ms steps(1,end)}" +
    ".pf-glitch .pf-scan{animation:pf-scan " + GLITCH_MS + "ms linear}" +
    "@keyframes pf-rgb{" +
    "0%{filter:drop-shadow(-6px 0 rgba(255,0,90,.85)) drop-shadow(6px 0 rgba(0,240,255,.85));opacity:1}" +
    "12%{filter:drop-shadow(5px 1px rgba(255,0,90,.85)) drop-shadow(-5px -1px rgba(0,240,255,.85));opacity:.55}" +
    "22%{filter:drop-shadow(-9px 0 rgba(255,0,90,.9)) drop-shadow(9px 0 rgba(0,240,255,.9)) brightness(1.4);opacity:1}" +
    "34%{filter:drop-shadow(3px 0 rgba(255,0,90,.8)) drop-shadow(-3px 0 rgba(0,240,255,.8));opacity:.35}" +
    "46%{filter:drop-shadow(-7px 2px rgba(255,0,90,.85)) drop-shadow(7px -2px rgba(0,240,255,.85)) contrast(1.4);opacity:1}" +
    "58%{filter:drop-shadow(4px 0 rgba(255,0,90,.7)) drop-shadow(-4px 0 rgba(0,240,255,.7));opacity:.7}" +
    "72%{filter:drop-shadow(-2px 0 rgba(255,0,90,.6)) drop-shadow(2px 0 rgba(0,240,255,.6));opacity:1}" +
    "86%{filter:drop-shadow(1px 0 rgba(255,0,90,.4)) drop-shadow(-1px 0 rgba(0,240,255,.4));opacity:.85}" +
    "100%{filter:none;opacity:1}}" +
    "@keyframes pf-scan{" +
    "0%{opacity:.9;transform:translateX(0)}15%{opacity:.5;transform:translateX(-4px)}30%{opacity:1;transform:translateX(5px)}" +
    "45%{opacity:.6;transform:translateX(-2px)}60%{opacity:.9;transform:translateX(3px)}80%{opacity:.4;transform:translateX(0)}100%{opacity:0}}";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");

  function init(button) {
    if (button.dataset.pfInit) return;
    button.dataset.pfInit = "1";

    var inner = button.querySelector(".portrait-flip-inner");
    var container = button.parentElement;
    if (!inner || !container) return;

    var style = document.createElement("style");
    style.textContent = css;
    document.head.appendChild(style);

    button.classList.add("pf-ready");
    container.classList.add("pf-container");

    // Decorations
    var ring1 = document.createElement("span");
    ring1.className = "pf-ring";
    var ring2 = document.createElement("span");
    ring2.className = "pf-ring pf-ring-2";
    var hint = document.createElement("span");
    hint.className = "pf-hint";
    hint.textContent = finePointer.matches ? "Click to meet me" : "Tap to meet me";
    hint.setAttribute("aria-hidden", "true");
    container.appendChild(ring1);
    container.appendChild(ring2);
    container.appendChild(hint);

    var scan = document.createElement("span");
    scan.className = "pf-scan";
    scan.setAttribute("aria-hidden", "true");
    button.appendChild(scan);

    var label = document.createElement("span");
    label.className = "pf-cursor";
    label.textContent = "Flip me";
    label.setAttribute("aria-hidden", "true");
    document.body.appendChild(label);

    // State
    var angle = 0; // continuous flip angle (multiples of 180 at rest)
    var dragDelta = 0;
    var tiltX = 0;
    var tiltY = 0;
    var peek = 0;
    var mode = "rest";
    var modeTimer = 0;
    var hovering = false;
    var visible = true;
    var clicked = false;
    var lastFlipAt = 0;
    var suppressClickUntil = 0;
    var drag = null;

    function isFlipped() {
      return (((Math.round(angle / 180) % 2) + 2) % 2) === 1;
    }

    function render() {
      var t;
      if (mode === "drag") t = "none";
      else if (mode === "flip") t = "transform " + FLIP_MS + "ms cubic-bezier(.22,1,.36,1)";
      else if (mode === "peek") t = "transform 420ms cubic-bezier(.34,1.56,.64,1)";
      else t = "transform 180ms ease-out";
      inner.style.transition = t;
      inner.style.transform =
        "rotateX(" + tiltX.toFixed(2) + "deg) rotateY(" + (tiltY + peek).toFixed(2) + "deg) rotateY(" +
        (angle + dragDelta).toFixed(2) + "deg)";
    }

    function setMode(m, ms) {
      mode = m;
      clearTimeout(modeTimer);
      if (ms) {
        modeTimer = setTimeout(function () {
          mode = "rest";
          render();
        }, ms);
      }
    }

    function syncAria() {
      var f = isFlipped();
      button.setAttribute("data-flipped", String(f));
      button.setAttribute("aria-pressed", String(f));
      button.setAttribute("aria-label", f ? "Show illustrated portrait" : "Reveal original portrait");
    }

    function glitch() {
      if (reduceMotion.matches) return;
      button.classList.remove("pf-glitch");
      void button.offsetWidth; // restart animation
      button.classList.add("pf-glitch");
    }
    button.addEventListener("animationend", function (e) {
      if (e.target === button) button.classList.remove("pf-glitch");
    });

    function flip() {
      angle += 180;
      peek = 0;
      lastFlipAt = Date.now();
      setMode("flip", FLIP_MS);
      glitch();
      syncAria();
      render();
      restartAuto();
    }

    // Auto flip every 5s, paused on hover / drag / offscreen
    var autoTimer = 0;
    function restartAuto() {
      clearInterval(autoTimer);
      if (reduceMotion.matches) return;
      autoTimer = setInterval(function () {
        if (hovering || drag || !visible || document.hidden) return;
        flip();
      }, AUTO_FLIP_MS);
    }

    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        visible = entries[0].isIntersecting;
      }).observe(button);
    }

    // First click dismisses ring + hint and stops idle peek
    function firstClick() {
      if (clicked) return;
      clicked = true;
      ring1.classList.add("pf-gone");
      ring2.classList.add("pf-gone");
      hint.classList.add("pf-gone");
      setTimeout(function () {
        ring1.remove();
        ring2.remove();
        hint.remove();
      }, 450);
      clearTimeout(idleTimer);
      clearInterval(peekTimer);
    }

    // Capture phase so the React onClick never toggles its own state
    button.addEventListener(
      "click",
      function (e) {
        e.stopPropagation();
        e.preventDefault();
        if (Date.now() < suppressClickUntil) return;
        firstClick();
        flip();
      },
      true
    );

    // Hover pause + "Flip me" cursor label
    button.addEventListener("pointerenter", function (e) {
      if (e.pointerType === "mouse") hovering = true;
    });
    button.addEventListener("pointerleave", function () {
      hovering = false;
      label.classList.remove("pf-on");
    });
    button.addEventListener("pointermove", function (e) {
      if (e.pointerType !== "mouse" || !finePointer.matches) return;
      label.style.transform = "translate(" + (e.clientX + 16) + "px," + (e.clientY + 18) + "px)";
      label.classList.toggle("pf-on", !drag || !drag.active);
    });

    // Cursor attraction (fine pointers only)
    var raf = 0;
    var lastPt = null;
    function updateTilt() {
      raf = 0;
      if (!lastPt || !finePointer.matches || reduceMotion.matches) {
        tiltX = tiltY = 0;
      } else {
        var r = button.getBoundingClientRect();
        var radius = r.width / 2;
        var dx = lastPt.x - (r.left + radius);
        var dy = lastPt.y - (r.top + r.height / 2);
        var len = Math.sqrt(dx * dx + dy * dy) || 1;
        var mag = len < radius ? len / radius : 1 - (len - radius) / TILT_RANGE;
        if (mag <= 0) {
          tiltX = tiltY = 0;
        } else {
          tiltY = TILT_MAX * mag * (dx / len);
          tiltX = -TILT_MAX * mag * (dy / len);
        }
      }
      render();
    }
    window.addEventListener(
      "pointermove",
      function (e) {
        if (e.pointerType !== "mouse") return;
        lastPt = { x: e.clientX, y: e.clientY };
        if (!raf) raf = requestAnimationFrame(updateTilt);
      },
      { passive: true }
    );
    document.addEventListener("mouseleave", function () {
      lastPt = null;
      if (!raf) raf = requestAnimationFrame(updateTilt);
    });

    // Drag to flip
    button.addEventListener("pointerdown", function (e) {
      if (e.button !== 0) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, active: false };
    });
    button.addEventListener("pointermove", function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      var dx = e.clientX - drag.x;
      if (!drag.active) {
        if (Math.abs(dx) < DRAG_THRESHOLD) return;
        if (Math.abs(e.clientY - drag.y) > Math.abs(dx)) {
          drag = null; // vertical scroll gesture
          return;
        }
        drag.active = true;
        peek = 0;
        try { button.setPointerCapture(e.pointerId); } catch (_) {}
        button.classList.add("pf-dragging");
        label.classList.remove("pf-on");
        setMode("drag");
      }
      dragDelta = dx * DRAG_DEG_PER_PX;
      render();
    });
    function endDrag(e) {
      if (!drag || e.pointerId !== drag.id) return;
      var wasActive = drag.active;
      drag = null;
      if (!wasActive) return;
      button.classList.remove("pf-dragging");
      suppressClickUntil = Date.now() + 350;
      var before = isFlipped();
      angle = Math.round((angle + dragDelta) / 180) * 180;
      dragDelta = 0;
      setMode("flip", FLIP_MS);
      if (isFlipped() !== before) {
        lastFlipAt = Date.now();
        glitch();
        restartAuto();
      }
      syncAria();
      render();
    }
    button.addEventListener("pointerup", endDrag);
    button.addEventListener("pointercancel", endDrag);

    // Idle peek: after 3s idle, lean 25deg and bounce back, every 6s until first click
    var idleTimer = 0;
    var peekTimer = 0;
    function doPeek() {
      if (clicked || drag || hovering || !visible || document.hidden || mode === "flip") return;
      if (Date.now() - lastFlipAt < FLIP_MS + 200) return;
      setMode("peek", 900);
      peek = PEEK_DEG;
      render();
      setTimeout(function () {
        if (mode !== "peek") return;
        peek = 0;
        render();
      }, 450);
    }
    function resetIdle() {
      if (clicked || reduceMotion.matches) return;
      clearTimeout(idleTimer);
      clearInterval(peekTimer);
      idleTimer = setTimeout(function () {
        doPeek();
        peekTimer = setInterval(doPeek, PEEK_EVERY_MS);
      }, IDLE_MS);
    }
    ["pointermove", "pointerdown", "keydown", "scroll", "touchstart", "wheel"].forEach(function (ev) {
      window.addEventListener(ev, resetIdle, { passive: true });
    });

    syncAria();
    render();
    restartAuto();
    resetIdle();
  }

  function find() {
    var b = document.querySelector(".portrait-flip-button");
    if (b) init(b);
    return !!b;
  }

  if (!find()) {
    var mo = new MutationObserver(function () {
      if (find()) mo.disconnect();
    });
    mo.observe(document.documentElement, { childList: true, subtree: true });
  }
})();
