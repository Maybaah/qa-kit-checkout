/* Liquid glass switch. Runs in <head> so html.glass lands before first paint,
   then tags the surfaces glass.css styles and hands them to rt-liquid-glass.
   The library is only loaded where an SVG filter works inside backdrop-filter,
   which today means Chromium; everywhere else the CSS blur fallback stands. */
(function () {
  var html = document.documentElement;
  html.classList.add("glass");

  var bg = document.createElement("script");
  bg.src = "/assets/glass-bg.js";
  document.head.appendChild(bg);

  /* glass.css gives the glass arrow no weight, so a cabinet's own cursor
     wins. Where that cursor is only the plain hand or arrow, it is swapped
     for the glass one under the pointer. The inline style is dropped and the
     cabinet's cursor read again on every pass, since .cell:disabled and the
     like change it as the game goes. */
  if (matchMedia("(hover: hover) and (pointer: fine)").matches) {
    var set = function (name, keyword) {
      return "-webkit-image-set(url('/assets/cursor/" + name + ".svg') 1x, url('/assets/cursor/" + name + "@2x.svg') 2x) 1 1, " + keyword;
    };
    var GLASS = { pointer: set("arrow-hot", "pointer"), default: set("arrow", "default") };
    document.addEventListener("mouseover", function (e) {
      var el = e.target;
      if (!el || el.nodeType !== 1) return;
      if (el.hasAttribute("data-glass-cursor")) el.style.removeProperty("cursor");
      var swap = GLASS[getComputedStyle(el).cursor];
      if (!swap) return;
      el.style.setProperty("cursor", swap);
      el.setAttribute("data-glass-cursor", "");
    }, { passive: true });
  }

  /* The phone's browser bar takes the page's own base colour, so Paper gets
     a pale bar and every dark theme its own near-black. */
  function paintBar() {
    var meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) return;
    var base = getComputedStyle(html).getPropertyValue("--bg-base").trim();
    if (base) meta.setAttribute("content", base);
  }
  new MutationObserver(paintBar).observe(html, { attributes: true, attributeFilter: ["data-theme"] });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", paintBar);
  else paintBar();

  function watchNav() {
    var row = document.querySelector(".nav-links");
    if (!row) return;
    function mark() {
      var more = [];
      if (row.scrollLeft > 2) more.push("left");
      if (row.scrollLeft + row.clientWidth < row.scrollWidth - 2) more.push("right");
      if (more.length) row.setAttribute("data-more", more.join(" "));
      else row.removeAttribute("data-more");
    }
    row.addEventListener("scroll", mark, { passive: true });
    addEventListener("resize", mark);
    new MutationObserver(mark).observe(row, { childList: true });
    mark();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", watchNav);
  else watchNav();

  var ua = navigator.userAgent;
  var liquid = /Chrome\/|Chromium\//.test(ua) && !/CriOS|EdgiOS|FxiOS/.test(ua);
  if (!liquid) return;

  var SURFACES = [
    [".site-nav", { scale: 22, "edge-thickness": 0.35 }],
    [".card", { scale: 34, "edge-thickness": 0.1 }],
    [".project", { scale: 30, "edge-thickness": 0.14 }],
    [".game-card", { scale: 30, "edge-thickness": 0.14 }],
    [".score-box", { scale: 18, "edge-thickness": 0.3 }],
    [".statusline.solo", { scale: 16, "edge-thickness": 0.3 }],
    ["#board", { scale: 36, "edge-thickness": 0.08 }],
    [".overlay-panel", { scale: 26, "edge-thickness": 0.2 }],
    [".btn-secondary", { scale: 14, "edge-thickness": 0.35 }],
    [".pill[aria-pressed=\"true\"]", { scale: 10, "edge-thickness": 0.35 }],
  ];
  var ALL = SURFACES.map(function (s) { return s[0]; }).join(",");

  function tag(root) {
    var fresh = false;
    SURFACES.forEach(function (s) {
      var list = root.querySelectorAll ? root.querySelectorAll(s[0]) : [];
      if (root.matches && root.matches(s[0])) list = [root].concat([].slice.call(list));
      [].forEach.call(list, function (el) {
        if (el.hasAttribute("rt-liquid-glass")) return;
        el.setAttribute("rt-liquid-glass", "");
        el.setAttribute("rt-liquid-glass-map", "320");
        Object.keys(s[1]).forEach(function (k) { el.setAttribute("rt-liquid-glass-" + k, s[1][k]); });
        fresh = true;
      });
    });
    return fresh;
  }

  var pending = 0;
  function refresh() {
    clearTimeout(pending);
    pending = setTimeout(function () { if (window.rtLiquidGlass) window.rtLiquidGlass.refresh(); }, 60);
  }

  function start() {
    tag(document);
    var s = document.createElement("script");
    s.src = "/assets/vendor/rt-liquid-glass.js";
    document.head.appendChild(s);

    new MutationObserver(function (records) {
      var fresh = false;
      records.forEach(function (r) {
        if (r.type === "attributes") {
          var el = r.target;
          var wants = el.matches(ALL);
          if (wants && !el.hasAttribute("rt-liquid-glass")) fresh = tag(el) || fresh;
          if (!wants && el.hasAttribute("rt-liquid-glass")) {
            [].slice.call(el.attributes).forEach(function (a) {
              if (a.name.indexOf("rt-liquid-glass") === 0) el.removeAttribute(a.name);
            });
            el.style.removeProperty("--rt-liquid-final-filter");
          }
          return;
        }
        [].forEach.call(r.addedNodes, function (n) {
          if (n.nodeType === 1 && (n.matches(ALL) || n.querySelector(ALL))) fresh = tag(n) || fresh;
        });
      });
      if (fresh) refresh();
    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["aria-pressed", "class"] });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
