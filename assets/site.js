(function () {
  "use strict";
  var CG = window.CG || { lots: [], roads: [] };
  var NS = "http://www.w3.org/2000/svg";
  function el(tag, attrs, parent) {
    var n = document.createElementNS(NS, tag);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function money(v) { return "$" + Math.round(v).toLocaleString("en-US"); }

  /* ---------------- Road map from GIS centerlines ---------------- */
  function drawMap(svg) {
    var pts = [];
    CG.roads.forEach(function (r) { pts = pts.concat(r.pts); });
    var lat0 = 35.0024, kx = Math.cos(lat0 * Math.PI / 180);
    var xs = pts.map(function (p) { return p[0] * kx; }), ys = pts.map(function (p) { return p[1]; });
    var minX = Math.min.apply(null, xs), maxX = Math.max.apply(null, xs);
    var minY = Math.min.apply(null, ys), maxY = Math.max.apply(null, ys);
    var W = 520, H = 640, pad = 70;
    var s = Math.min((W - 2 * pad) / (maxX - minX), (H - 2 * pad) / (maxY - minY));
    var ox = (W - (maxX - minX) * s) / 2, oy = (H - (maxY - minY) * s) / 2;
    function P(p) { return [ox + (p[0] * kx - minX) * s, H - (oy + (p[1] - minY) * s)]; }
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    var info = document.getElementById("map-info");
    var layers = { edge: el("g", {}, svg), top: el("g", {}, svg), center: el("g", {}, svg), hit: el("g", {}, svg), lab: el("g", {}, svg) };
    var centers = [];
    CG.roads.forEach(function (r, i) {
      var d = r.pts.map(function (p, j) { var q = P(p); return (j ? "L" : "M") + q[0].toFixed(1) + " " + q[1].toFixed(1); }).join(" ");
      el("path", { d: d, class: "road-edge", "stroke-width": 26 }, layers.edge);
      el("path", { d: d, class: "road-top", "stroke-width": 22 }, layers.top);
      var c = el("path", { d: d, class: "road-center", "stroke-width": 3 }, layers.center);
      centers.push(c);
      var hit = el("path", { d: d, class: "road-hit", "stroke-width": 30, tabindex: 0, role: "button",
        "aria-label": r.name + ", " + r.part + ", " + Math.round(r.ft) + " feet" }, layers.hit);
      function show() {
        centers.forEach(function (x) { x.classList.remove("active"); });
        c.classList.add("active");
        if (info) info.innerHTML = "<b>" + r.name + "</b> " + r.part.toLowerCase() + ": " + Math.round(r.ft).toLocaleString() + " ft of centerline, house numbers " + r.addr + ".";
      }
      hit.addEventListener("mouseenter", show); hit.addEventListener("focus", show); hit.addEventListener("click", show);
    });
    // Animate the center line once on load
    centers.forEach(function (c) {
      var len = c.getTotalLength();
      c.style.setProperty("--len", len);
      c.style.strokeDasharray = len;
      c.classList.add("draw");
      c.addEventListener("animationend", function () { c.style.strokeDasharray = "10 9"; });
    });
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) centers.forEach(function (c) { c.style.strokeDasharray = "10 9"; });

    var gate = P(CG.roads[0].pts[0]), cul = P(CG.roads[3].pts[CG.roads[3].pts.length - 1]);
    var j1 = P(CG.roads[0].pts[CG.roads[0].pts.length - 1]);
    el("circle", { cx: cul[0], cy: cul[1], r: 22, fill: "#3a3f44", stroke: "#6f777d", "stroke-width": 2 }, layers.edge);
    el("rect", { x: gate[0] - 7, y: gate[1] - 7, width: 14, height: 14, class: "map-dot", transform: "rotate(45 " + gate[0] + " " + gate[1] + ")" }, layers.lab);
    function label(x, y, t, cls, anchor) { var n = el("text", { x: x, y: y, class: "map-label " + (cls || ""), "text-anchor": anchor || "start" }, layers.lab); n.textContent = t; }
    label(gate[0] + 14, gate[1] + 20, "Gate at Twin Lakes Rd", "", "start");
    label(cul[0] + 30, cul[1] + 4, "Cul-de-sac", "small");
    var eg = P(CG.roads[3].pts[0]);
    label(eg[0] + 34, eg[1] - 60, "Emma Grace Ln", "");
    var w = P(CG.roads[1].pts[6]);
    label(w[0] - 24, w[1], "Chapel Gate Dr", "", "end");
    label(j1[0] + 34, j1[1] + 14, "Junction", "small");
  }

  /* ---------------- Sticky table of contents ---------------- */
  function toc() {
    var links = [].slice.call(document.querySelectorAll(".toc a"));
    if (!links.length || !("IntersectionObserver" in window)) return;
    var map = {};
    links.forEach(function (a) { map[a.getAttribute("href").slice(1)] = a; });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { links.forEach(function (a) { a.classList.remove("on"); }); var a = map[e.target.id]; if (a) a.classList.add("on"); }
      });
    }, { rootMargin: "-20% 0px -70% 0px" });
    Object.keys(map).forEach(function (id) { var s = document.getElementById(id); if (s) io.observe(s); });
  }

  /* ---------------- Funding calculator ---------------- */
  function calculator(root) {
    var f = {};
    [].forEach.call(root.querySelectorAll("[data-k]"), function (i) { f[i.dataset.k] = i; });
    var out = {};
    [].forEach.call(root.querySelectorAll("[data-o]"), function (o) { out[o.dataset.o] = o; });
    var chart = root.querySelector(".chart");
    var fmt = {
      cost: money, years: function (v) { return v + (v == 1 ? " year" : " years"); },
      infl: function (v) { return v + "%"; }, rate: function (v) { return v + "%"; },
      share: function (v) { return v + "%"; }, fee: function (v) { return v.toFixed(2) + "%"; }, loan: function (v) { return v + "%"; }, term: function (v) { return v + " years"; }
    };
    function v(k) { return parseFloat(f[k].value) || 0; }
    function update() {
      Object.keys(fmt).forEach(function (k) { var o = root.querySelector('output[for="' + f[k].id + '"]'); if (o) o.textContent = fmt[k](v(k)); });
      var cost = v("cost"), n = Math.max(1, v("years")), infl = v("infl") / 100, i = v("rate") / 100;
      var bal = v("balance"), lots = Math.max(1, v("lots")), share = v("share") / 100;
      var loanR = v("loan") / 100 / 12, term = v("term") * 12;
      var feeYr = v("price") * v("fee") / 100 * v("sales");
      var fut = cost * Math.pow(1 + infl, n);
      var target = fut * share;
      var grown = bal * Math.pow(1 + i, n);
      var need = Math.max(0, target - grown);
      var total = i > 0 ? need * i / (Math.pow(1 + i, n) - 1) : need / n;
      var annual = Math.max(0, total - feeYr);
      var reserveEnd = share > 0 ? Math.max(target, grown) : grown;
      var gap = Math.max(0, fut - reserveEnd);
      var loanPmt = gap > 0 ? (loanR > 0 ? gap * loanR / (1 - Math.pow(1 + loanR, -term)) : gap / term) : 0;
      out.future.textContent = money(fut);
      out.perlotyr.textContent = money(annual / lots);
      out.newdues.textContent = money(v("dues") / 3 + annual / lots / 12);
      out.feeyr.textContent = money(feeYr);
      out.perlotmo.textContent = money(annual / lots / 12);
      out.assess.textContent = money(gap / lots);
      out.loanmo.textContent = money(loanPmt / lots);
      out.loanint.textContent = money(Math.max(0, loanPmt * term - gap));
      drawBars(chart, n, bal, i, Math.max(total, feeYr), fut, target);
    }
    [].forEach.call(root.querySelectorAll("input"), function (x) { x.addEventListener("input", update); });
    var reset = root.querySelector("[data-reset]");
    if (reset) reset.addEventListener("click", function () { [].forEach.call(root.querySelectorAll("input"), function (x) { x.value = x.defaultValue; }); update(); });
    update();
  }

  function drawBars(svg, n, bal, i, annual, fut, target) {
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    var W = 480, H = 220, L = 50, B = 26, T = 16;
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    var vals = [], b = bal;
    for (var y = 1; y <= n; y++) { b = b * (1 + i) + annual; vals.push(b); }
    var max = Math.max(fut, vals[vals.length - 1] || 0) * 1.08;
    function Y(v) { return T + (H - T - B) * (1 - v / max); }
    var bw = (W - L - 10) / n;
    [0, .25, .5, .75, 1].forEach(function (t) {
      var vv = max * t, yy = Y(vv);
      el("line", { x1: L, x2: W - 6, y1: yy, y2: yy, stroke: "#dfe5e1" }, svg);
      var tx = el("text", { x: L - 8, y: yy + 4, "text-anchor": "end" }, svg); tx.textContent = "$" + Math.round(vv / 1000) + "k";
    });
    var yr0 = new Date().getFullYear();
    vals.forEach(function (v, k) {
      var x = L + k * bw + bw * .18, w = bw * .64;
      el("rect", { x: x, y: Y(v), width: w, height: H - B - Y(v), class: "bar-fill", rx: 2 }, svg);
      if (n <= 12 || k % 2 === 0) { var t = el("text", { x: x + w / 2, y: H - 9, "text-anchor": "middle" }, svg); t.textContent = yr0 + k + 1; }
    });
    var last = vals[vals.length - 1] || 0;
    if (fut > last) {
      var x = L + (n - 1) * bw + bw * .18, w = bw * .64;
      el("rect", { x: x, y: Y(fut), width: w, height: Y(last) - Y(fut), class: "gap-fill", rx: 2 }, svg);
    }
    el("line", { x1: L, x2: W - 6, y1: Y(fut), y2: Y(fut), class: "target" }, svg);
    var lab = el("text", { x: W - 8, y: Y(fut) - 6, "text-anchor": "end" }, svg); lab.textContent = "Project cost in the year of work";
  }

  /* ---------------- Pavement life curve (illustrative) ---------------- */
  function lifeCurve(svg) {
    var W = 760, H = 300, L = 46, B = 36, T = 14, R = 14, yrs = 30;
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    function X(y) { return L + (W - L - R) * y / yrs; }
    function Y(pci) { return T + (H - T - B) * (1 - pci / 100); }
    el("rect", { x: L, y: Y(100), width: W - L - R, height: Y(70) - Y(100), class: "band-good" }, svg);
    [0, 25, 50, 70, 100].forEach(function (p) { var t = el("text", { x: L - 8, y: Y(p) + 4, "text-anchor": "end" }, svg); t.textContent = p; el("line", { x1: L, x2: W - R, y1: Y(p), y2: Y(p), stroke: "#dfe5e1" }, svg); });
    [0, 5, 10, 15, 20, 25, 30].forEach(function (y) { var t = el("text", { x: X(y), y: H - 14, "text-anchor": "middle" }, svg); t.textContent = 2007 + y; });
    var d = "";
    for (var y = 0; y <= yrs; y += .5) { var pci = 100 - 30 * Math.pow(y / 15, 2.1); pci = Math.max(8, pci); d += (y ? "L" : "M") + X(y).toFixed(1) + " " + Y(pci).toFixed(1); }
    el("path", { d: d, class: "curve" }, svg);
    var now = 2026 - 2007;
    el("line", { x1: X(now), x2: X(now), y1: T, y2: H - B, class: "now" }, svg);
    var t1 = el("text", { x: X(now) + 8, y: T + 14 }, svg); t1.textContent = "2026: road is about 19 years old";
    var t2 = el("text", { x: L + 8, y: Y(100) + 16 }, svg); t2.textContent = "Cheaper to maintain";
    var t3 = el("text", { x: W - R - 8, y: Y(20) - 6, "text-anchor": "end" }, svg); t3.textContent = "Rebuild territory";
    var yl = el("text", { x: 12, y: T + 4 }, svg); yl.textContent = "PCI";
  }

  /* ---------------- Community page ---------------- */
  function yearChart(svg) {
    var counts = {};
    CG.lots.forEach(function (l) { counts[l.yr] = (counts[l.yr] || 0) + 1; });
    var years = []; for (var y = 2008; y <= 2015; y++) years.push(y);
    var W = 640, H = 220, L = 10, B = 30, T = 24;
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    var max = Math.max.apply(null, years.map(function (y) { return counts[y] || 0; }));
    var bw = (W - L * 2) / years.length;
    years.forEach(function (y, k) {
      var c = counts[y] || 0, h = (H - T - B) * c / max, x = L + k * bw + bw * .15;
      if (c) el("rect", { x: x, y: H - B - h, width: bw * .7, height: h, rx: 2 }, svg);
      var t = el("text", { x: x + bw * .35, y: H - 10, "text-anchor": "middle" }, svg); t.textContent = y;
      var v = el("text", { x: x + bw * .35, y: H - B - h - 6, "text-anchor": "middle", class: "v" }, svg); v.textContent = c || "";
    });
  }

  function lotTable(list, root) {
    var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    function date(s) { if (!s) return "None on file"; var p = s.split("-"); return MON[+p[1] - 1] + " " + (+p[2]) + ", " + p[0]; }
    function card(l) {
      var priced = l.sp && l.sp > 20000;
      var m = /^(\d+)\s+(.*)$/.exec(l.a) || [0, "", l.a];
      var emma = l.a.indexOf("Emma Grace") > -1;
      var sale;
      if (!l.sd) sale = "<span class='sale-none'>No sale on file</span>";
      else sale = "<span class='sale-date'>" + date(l.sd) + "</span>" +
        (priced ? "<span class='sale-price'>" + money(l.sp) + "<small>" + money(l.sp / l.sf) + " per sq ft</small></span>"
                : "<span class='sale-none'>No price recorded</span>");
      return "<li class='lot-card " + (emma ? "st-emma" : "st-chapel") + "'>" +
        "<header><span class='lot-num'>" + m[1] + "</span><span class='lot-street'>" + m[2] + "</span><span class='lot-tag'>Lot " + l.lot + "</span></header>" +
        "<ul class='lot-stats'>" +
        "<li><b>" + l.yr + "</b><span>built, " + (2026 - l.yr) + " yrs</span></li>" +
        "<li><b>" + l.sf.toLocaleString() + "</b><span>sq ft</span></li>" +
        "<li><b>" + l.ac.toFixed(2) + "</b><span>acres</span></li></ul>" +
        "<div class='lot-sale'><span class='sale-label'>Last sold</span>" + sale + "</div></li>";
    }
    var street = "", sort = "lot";
    function render() {
      var rows = CG.lots.filter(function (l) { return !street || l.a.indexOf(street) > -1; });
      rows.sort(sort === "sold" ? function (x, y) { return (y.sd || "").localeCompare(x.sd || "") || x.lot - y.lot; } : function (x, y) { return x.lot - y.lot; });
      list.innerHTML = rows.map(card).join("");
    }
    [].forEach.call(root.querySelectorAll(".lot-filter"), function (group) {
      var btns = group.querySelectorAll("button");
      [].forEach.call(btns, function (b) {
        b.addEventListener("click", function () {
          [].forEach.call(btns, function (x) { x.setAttribute("aria-pressed", "false"); });
          b.setAttribute("aria-pressed", "true");
          if ("street" in b.dataset) street = b.dataset.street; else sort = b.dataset.sort;
          render();
        });
      });
    });
    render();
  }

  document.addEventListener("DOMContentLoaded", function () {
    var m = document.querySelector(".hero-map"); if (m) drawMap(m);
    toc();
    var c = document.querySelector(".calc"); if (c) calculator(c);
    var lc = document.querySelector(".life"); if (lc) lifeCurve(lc);
    var yc = document.querySelector(".yr-chart"); if (yc) yearChart(yc);
    var lg = document.getElementById("lot-cards"); if (lg) lotTable(lg, document.getElementById("lots"));
  });
})();
