/* How to load a dumpster — interactive animated guide. No libraries. */
(function () {
  const root = document.getElementById("how-to-load");
  if (!root) return;
  const svg = root.querySelector("svg");
  const capEl = root.querySelector(".ls-cap");
  const dotsEl = root.querySelector(".ls-dots");
  const NS = "http://www.w3.org/2000/svg";
  const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const W = 900, GROUND = 390, FT = 38;

  // ---------- size definitions (interior coords: x,y from bottom-left, 0..1) ----------
  const ROLL_STEPS = [
    { t: "Heavy, flat items go in first — spread them across the whole floor.",
      items: [["drywall", .02, 0.0, .30, 0.132], ["drywall", .34, 0.0, .30, 0.132], ["wood", .67, 0.0, .31, 0.119], ["flat", .02, 0.132, .45, 0.053], ["flat", .50, 0.119, .46, 0.053]] },
    { t: "Bulky items next. Break furniture down and keep the weight even from front to back.",
      items: [["couch", .03, 0.185, .22, 0.317], ["box", .27, 0.172, .12, 0.211], ["box", .40, 0.172, .12, 0.264], ["dresser", .54, 0.172, .14, 0.396], ["box", .70, 0.172, .13, 0.224], ["box", .84, 0.172, .13, 0.29]] },
    { t: "Fill the gaps with bags and loose debris so nothing is wasted.",
      items: [["bag", .26, 0.396, .13, 0.211], ["bag", .40, 0.449, .13, 0.198], ["bag", .70, 0.396, .13, 0.211], ["bag", .84, 0.475, .13, 0.198], ["bag", .05, 0.502, .14, 0.185], ["branches", .54, 0.581, .16, 0.185]] },
    { t: "Keep it level and below the top rim, then close the rear door. Done right!",
      items: [["shingles", .03, 0.7, .3, 0.132], ["bag", .34, 0.66, .14, 0.198], ["shingles", .49, 0.766, .2, 0.132], ["bag", .70, 0.62, .13, 0.198], ["bag", .84, 0.673, .13, 0.198]], done: true },
  ];
  const FRONT_STEPS = [
    { t: "Flatten boxes and break things down so they lie flat.",
      items: [["flat", .04, 0, .9, .06], ["flat", .06, .06, .86, .05]] },
    { t: "Heavier items on the bottom, spread out evenly.",
      items: [["wood", .05, .11, .42, .12], ["box", .52, .11, .2, .24], ["box", .74, .11, .2, .2]] },
    { t: "Bags on top. Fill the gaps — no dirt or concrete in a 3 or 6-yard.",
      items: [["bag", .04, .24, .24, .22], ["bag", .29, .23, .22, .24], ["bag", .52, .35, .22, .22], ["bag", .74, .31, .22, .24], ["bag", .14, .46, .24, .2], ["bag", .48, .56, .22, .2]] },
    { t: "Close the lids — they must shut all the way. Done right!", items: [], done: true, closeLid: true },
  ];
  const LOW_STEPS = [
    { t: "The 10-yard low-boy is for clean dirt, concrete, asphalt and rock only.",
      items: [["chunk", .03, 0, .1, .3], ["chunk", .15, 0, .12, .35], ["chunk", .3, 0, .09, .28], ["chunk", .42, 0, .12, .33], ["chunk", .57, 0, .1, .3], ["chunk", .7, 0, .12, .36], ["chunk", .84, 0, .12, .3]] },
    { t: "Spread it evenly from front to back — don't pile it in one spot.",
      items: [["dirt", .01, .3, .98, .45]] },
    { t: "Stop at the top of the walls and keep trash out of it. Up to 10 tons included. Done right!", items: [], done: true },
  ];
  const SIZES = {
    3: { kind: "front", L: 6, H: 4, label: "3 yard", steps: FRONT_STEPS,
         wrong: { items: [["paint", .06, 0, .1, .2], ["dirt", .2, 0, .7, .4], ["bag", .1, .6, .3, .35], ["bag", .42, .75, .3, .35], ["bag", .62, .55, .3, .35], ["box", .3, 1.0, .25, .3]], lidStuck: true,
         notes: [[.55, 1.25, "Lid can't close — overfilled"], [.5, .5, "No dirt or concrete in a 3-yard"], [.5, -.22, "Paint isn't allowed"]] } },
    6: { kind: "front", L: 6, H: 4.4, label: "6 yard", steps: FRONT_STEPS,
         wrong: { items: [["tire", .05, 0, .2, .3], ["chunk", .3, 0, .15, .3], ["chunk", .5, 0, .2, .32], ["bag", .1, .35, .3, .35], ["bag", .45, .5, .3, .35], ["mattress", .1, .85, .7, .18], ["bag", .3, 1.0, .3, .3]], lidStuck: true,
         notes: [[.5, 1.25, "Lid can't close — overfilled"], [.5, .45, "No concrete in a 6-yard"], [.5, -.22, "Tires and mattresses aren't allowed"]] } },
    10: { kind: "low", L: 16, H: 2, label: "10 yard low-boy", steps: LOW_STEPS,
          wrong: { items: [["dirt", .3, 0, .4, 1.6], ["chunk", .35, .5, .12, .5], ["couch", .74, 0, .2, .9], ["bag", .05, 0, .14, .7], ["bag", .17, 0, .12, .6]],
          notes: [[.5, 2.0, "Piled above the walls in one spot"], [.84, 1.15, "Trash mixed in = billed as mixed debris"]] } },
    25: { kind: "roll", L: 18, H: 4, label: "25 yard", steps: ROLL_STEPS,
          wrong: { items: [["couch", .6, 0, .2, .3], ["dresser", .82, 0, .14, .45], ["bag", .62, .3, .16, .2], ["bag", .78, .45, .15, .2], ["mattress", .62, .62, .34, .14], ["bag", .66, .76, .15, .25], ["box", .8, .76, .15, .3], ["bag", .7, 1.0, .18, .25], ["tire", .05, 0, .09, .2], ["paint", .16, 0, .04, .12]],
          notes: [[.78, 1.42, "Above the rim — the driver may unload it"], [.35, .55, "All the weight at one end — unsafe to haul"], [.1, .3, "Tires, mattresses and paint aren't allowed"]] } },
    40: { kind: "roll", L: 20, H: 6, label: "40 yard", steps: ROLL_STEPS,
          wrong: { items: [["couch", .6, 0, .2, .2], ["dresser", .82, 0, .14, .32], ["bag", .62, .2, .16, .15], ["bag", .78, .32, .15, .15], ["mattress", .62, .45, .34, .1], ["bag", .66, .55, .15, .2], ["box", .8, .55, .15, .25], ["bag", .7, .78, .18, .2], ["box", .72, .96, .16, .22], ["tire", .05, 0, .09, .14], ["paint", .16, 0, .04, .09]],
          notes: [[.78, 1.32, "Above the rim — the driver may unload it"], [.35, .45, "All the weight at one end — unsafe to haul"], [.1, .22, "Tires, mattresses and paint aren't allowed"]] } },
  };

  // ---------- svg helpers ----------
  const el = (tag, attrs, parent) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  };
  const C = { body: "#9aa6ad", bodyD: "#7d8a92", stroke: "#56626a", interior: "#5b666d", blue: "#2457d6" };

  let state = { size: 25, mode: "right", step: -1, playing: false, timer: null };
  let geo, layers;

  function drawContainer(def) {
    svg.innerHTML = "";
    const scale = def.kind === "front" ? FT * 1.15 : def.kind === "low" ? FT * 1.15 : (def.L > 18 ? FT * 1.0 : FT * 1.05);
    const w = Math.min(def.L * scale, 820), h = def.H * scale * (def.kind === "low" ? 1.1 : 1);
    const x = (W - w) / 2, bottom = GROUND - 22, y = bottom - h;
    const wall = 6;
    geo = { x: x + wall, y: y + wall, w: w - wall * 2, h: h - wall, bottom, top: y, outerX: x, outerW: w };
    const headroom = Math.max(120, h * .8 + 60);
    svg.setAttribute("viewBox", `0 ${Math.round(y - headroom)} ${W} ${Math.round(GROUND + 40 - (y - headroom))}`);

    // ground + shadow
    el("rect", { x: 0, y: GROUND, width: W, height: 40, fill: "#e9edf1" }, svg);
    el("ellipse", { cx: W / 2, cy: GROUND + 4, rx: w / 2 + 20, ry: 7, fill: "rgba(0,0,0,.12)" }, svg);
    // interior back wall
    el("rect", { x: geo.x, y: geo.y, width: geo.w, height: geo.h, fill: C.interior }, svg);
    for (let i = 1; i < 8; i++) el("line", { x1: geo.x + geo.w * i / 8, y1: geo.y, x2: geo.x + geo.w * i / 8, y2: bottom, stroke: "rgba(0,0,0,.12)", "stroke-width": 2 }, svg);

    layers = { items: el("g", {}, svg), front: el("g", {}, svg), notes: el("g", {}, svg) };
    const F = layers.front;
    // see-through front wall
    if (def.kind === "front") {
      const ch = h * .35;
      el("path", { d: `M${x},${y} H${x + w} V${bottom} H${x + 26} L${x},${bottom - ch} Z`, fill: "rgba(154,166,173,.32)", stroke: C.stroke, "stroke-width": 4 }, F);
      el("rect", { x: x - 6, y: y + h * .35, width: 10, height: h * .25, rx: 2, fill: C.bodyD, stroke: C.stroke, "stroke-width": 2 }, F); // fork pocket
      el("rect", { x: x + w - 4, y: y + h * .35, width: 10, height: h * .25, rx: 2, fill: C.bodyD, stroke: C.stroke, "stroke-width": 2 }, F);
      el("text", { x: x + w / 2, y: y + h * .2, "text-anchor": "middle", class: "ls-num" }, F).textContent = "818-605-4266";
      [x + 30, x + w - 30].forEach(cx => { el("circle", { cx, cy: bottom + 10, r: 10, fill: "#2b3136" }, F); el("circle", { cx, cy: bottom + 10, r: 4, fill: "#8a949b" }, F); });
      // lid (hinged at back = left)
      const lid = el("g", { class: "ls-lid" }, F);
      el("path", { d: `M${x - 4},${y} h${w + 8} l-8,-10 h${-(w - 8)} Z`, fill: "#1f2428", stroke: "#111", "stroke-width": 2 }, lid);
      for (let i = 1; i < 10; i++) el("line", { x1: x + w * i / 10, y1: y - 9, x2: x + w * i / 10, y2: y, stroke: "#3a4248", "stroke-width": 2 }, lid);
      lid.style.transformOrigin = `${x}px ${y}px`;
      geo.lid = lid;
    } else {
      el("rect", { x, y, width: w, height: h, fill: "rgba(154,166,173,.32)", stroke: C.stroke, "stroke-width": 4 }, F);
      el("rect", { x: x - 3, y: y - 5, width: w + 6, height: 12, rx: 2, fill: C.body, stroke: C.stroke, "stroke-width": 3 }, F); // top rail
      const ribs = Math.round(w / 48);
      for (let i = 1; i < ribs; i++) el("rect", { x: x + w * i / ribs - 3, y: y + 6, width: 6, height: h - 6, fill: "rgba(125,138,146,.45)" }, F);
      el("rect", { x: x - 6, y: bottom - 8, width: w + 12, height: 12, fill: C.bodyD, stroke: C.stroke, "stroke-width": 3 }, F); // rails
      el("text", { x: x + w / 2, y: y + Math.min(30, h * .45), "text-anchor": "middle", class: "ls-num" }, F).textContent = "8 1 8   6 0 5   4 2 6 6";
      // rear door (right end)
      const door = el("g", { class: "ls-door" }, F);
      el("rect", { x: x + w - 10, y: y + 4, width: 14, height: h - 6, fill: C.body, stroke: C.stroke, "stroke-width": 3 }, door);
      for (let i = 1; i < 4; i++) el("rect", { x: x + w - 2, y: y + h * i / 4 - 4, width: 8, height: 8, fill: "#3b444a" }, door);
      geo.door = door;
      // wheels + hook
      [x + 30, x + w - 30].forEach(cx => el("circle", { cx, cy: bottom + 12, r: 11, fill: "#2b3136" }, F));
      el("path", { d: `M${x - 4},${bottom - 4} h-16 v-18 h8`, fill: "none", stroke: C.stroke, "stroke-width": 5, "stroke-linecap": "round" }, F);
    }
    // rim line
    el("line", { x1: x - 30, x2: x + w + 30, y1: y, y2: y, class: "ls-rim" }, layers.notes);
    el("text", def.kind === "front" ? { x: x - 40, y: y + 5, "text-anchor": "end", class: "ls-rimtxt" } : { x: x - 30, y: y - 8, "text-anchor": "start", class: "ls-rimtxt" }, layers.notes).textContent = "Top rim — nothing above this line";
  }

  // ---------- item drawing ----------
  function drawItem(type, X, Y, w, h, g) {
    const r = (a) => el("rect", a, g);
    switch (type) {
      case "drywall": r({ x: X, y: Y, width: w, height: h, rx: 2, fill: "#f1efe8", stroke: "#b9b3a3", "stroke-width": 2 }); el("line", { x1: X, x2: X + w, y1: Y + h / 2, y2: Y + h / 2, stroke: "#d6d0c1", "stroke-width": 2 }, g); break;
      case "wood": for (let i = 0; i < 3; i++) r({ x: X + i * 3, y: Y + i * h / 3, width: w - i * 6, height: h / 3 - 1, rx: 2, fill: ["#c9955a", "#b98448", "#d4a46a"][i], stroke: "#8b5e2b", "stroke-width": 1.5 }); break;
      case "flat": r({ x: X, y: Y, width: w, height: h, rx: 2, fill: "#c79a63", stroke: "#8e6a3d", "stroke-width": 1.5 }); break;
      case "box": r({ x: X, y: Y, width: w, height: h, rx: 3, fill: "#c99a5f", stroke: "#8e6a3d", "stroke-width": 2 }); r({ x: X + w * .42, y: Y, width: w * .16, height: h, fill: "#e2c595" }); break;
      case "bag": el("path", { d: `M${X + w * .1},${Y + h} Q${X - w * .05},${Y + h * .3} ${X + w * .35},${Y + h * .12} L${X + w * .45},${Y} L${X + w * .55},${Y} L${X + w * .65},${Y + h * .12} Q${X + w * 1.05},${Y + h * .3} ${X + w * .9},${Y + h} Z`, fill: "#22272b", stroke: "#000", "stroke-width": 1.5 }, g); el("path", { d: `M${X + w * .3},${Y + h * .45} q${w * .15},-${h * .15} ${w * .3},0`, stroke: "#4a535a", "stroke-width": 2, fill: "none" }, g); break;
      case "couch": r({ x: X, y: Y + h * .35, width: w, height: h * .5, rx: 6, fill: "#5d7a99", stroke: "#3c5167", "stroke-width": 2 }); r({ x: X + w * .1, y: Y, width: w * .8, height: h * .45, rx: 6, fill: "#6d8aaa", stroke: "#3c5167", "stroke-width": 2 }); r({ x: X + 4, y: Y + h * .85, width: 6, height: h * .15, fill: "#2d3b4a" }); r({ x: X + w - 10, y: Y + h * .85, width: 6, height: h * .15, fill: "#2d3b4a" }); break;
      case "dresser": r({ x: X, y: Y, width: w, height: h, rx: 2, fill: "#8a5a35", stroke: "#5a3a20", "stroke-width": 2 }); for (let i = 1; i < 4; i++) el("line", { x1: X + 3, x2: X + w - 3, y1: Y + h * i / 4, y2: Y + h * i / 4, stroke: "#5a3a20", "stroke-width": 2 }, g); break;
      case "branches": el("path", { d: `M${X},${Y + h} L${X + w},${Y + h * .3} M${X + w * .3},${Y + h * .8} l${w * .1},-${h * .6} M${X + w * .6},${Y + h * .55} l${w * .15},-${h * .45}`, stroke: "#6b4a2a", "stroke-width": 4, fill: "none", "stroke-linecap": "round" }, g); [[.4, .2], [.75, .1], [.95, .3], [.2, .5]].forEach(([a, b]) => el("circle", { cx: X + w * a, cy: Y + h * b, r: h * .22, fill: "#5f9b4a" }, g)); break;
      case "shingles": for (let i = 0; i < 2; i++) r({ x: X + i * 8, y: Y + i * h / 2, width: w - 8, height: h / 2, fill: i ? "#3f464c" : "#535b62", stroke: "#2a2f33", "stroke-width": 1.5 }); break;
      case "chunk": el("path", { d: `M${X},${Y + h} L${X + w * .1},${Y + h * .3} L${X + w * .5},${Y} L${X + w * .95},${Y + h * .25} L${X + w},${Y + h} Z`, fill: "#a9a59d", stroke: "#6f6b64", "stroke-width": 2 }, g); break;
      case "dirt": el("path", { d: `M${X},${Y + h} C${X + w * .15},${Y + h * .15} ${X + w * .3},${Y + h * .05} ${X + w * .5},${Y} C${X + w * .7},${Y + h * .05} ${X + w * .85},${Y + h * .15} ${X + w},${Y + h} Z`, fill: "#7a5536", stroke: "#553821", "stroke-width": 2 }, g); for (let i = 0; i < 14; i++) el("circle", { cx: X + w * (.1 + .8 * ((i * 37) % 100) / 100), cy: Y + h * (.4 + .5 * ((i * 53) % 100) / 100), r: 2.5, fill: "#5e3f26" }, g); break;
      case "tire": { const cx = X + w / 2, cy = Y + h / 2, rr = Math.min(w, h) / 2; el("circle", { cx, cy, r: rr, fill: "#1b1e21" }, g); el("circle", { cx, cy, r: rr * .5, fill: "#8a949b" }, g); break; }
      case "mattress": r({ x: X, y: Y, width: w, height: h, rx: 6, fill: "#f4f1ea", stroke: "#b8b0a0", "stroke-width": 2 }); for (let i = 1; i < 6; i++) el("line", { x1: X + w * i / 6, x2: X + w * i / 6, y1: Y + 3, y2: Y + h - 3, stroke: "#d8d0c0", "stroke-width": 2 }, g); break;
      case "paint": r({ x: X, y: Y + h * .1, width: w, height: h * .9, rx: 2, fill: "#c9ced3", stroke: "#6b7379", "stroke-width": 2 }); r({ x: X, y: Y + h * .1, width: w, height: h * .25, fill: "#d23b3b" }); break;
    }
  }

  function placeItems(list, animate) {
    const out = [];
    list.forEach(([type, fx, fy, fw, fh], i) => {
      const w = fw * geo.w, h = fh * geo.h;
      const X = geo.x + fx * geo.w, Y = geo.bottom - (fy * geo.h) - h;
      const g = el("g", { class: "ls-item" }, layers.items);
      drawItem(type, X, Y, w, h, g);
      if (animate && !reduce) {
        g.style.transform = `translateY(${-(Y + h + 40)}px)`;
        g.style.opacity = "0";
        setTimeout(() => { g.style.transition = "transform .55s cubic-bezier(.3,1.35,.5,1), opacity .2s"; g.style.transform = "translateY(0)"; g.style.opacity = "1"; }, 60 + i * 140);
      }
      out.push(g);
    });
    return list.length * 140 + 600;
  }

  function setLid(open) {
    if (!geo.lid) return;
    geo.lid.style.transition = reduce ? "none" : "transform .7s ease";
    geo.lid.style.transform = open ? "rotate(-62deg)" : "rotate(0deg)";
  }
  function setDoor(open) {
    if (!geo.door) return;
    geo.door.style.transition = reduce ? "none" : "opacity .5s";
    geo.door.style.opacity = open ? ".25" : "1";
  }
  function note(fx, fy, text, bad) {
    const X = geo.x + fx * geo.w, Y = geo.bottom - fy * geo.h;
    const g = el("g", { class: "ls-note" + (bad ? " bad" : "") }, layers.notes);
    const t = el("text", { x: X, y: Y, "text-anchor": "middle", class: "ls-notetxt" }, g);
    t.textContent = (bad ? "✕ " : "✓ ") + text;
    requestAnimationFrame(() => {
      const bb = t.getBBox();
      let dx = 0;
      if (bb.x < 8) dx = 8 - bb.x; if (bb.x + bb.width > W - 8) dx = W - 8 - bb.x - bb.width;
      t.setAttribute("x", X + dx);
      const b2 = t.getBBox();
      const bg = el("rect", { x: b2.x - 10, y: b2.y - 6, width: b2.width + 20, height: b2.height + 12, rx: 8, class: "ls-notebg" });
      g.insertBefore(bg, t);
    });
  }

  // ---------- state ----------
  function def() { return SIZES[state.size]; }
  function renderDots() {
    const n = def().steps.length;
    dotsEl.innerHTML = state.mode === "wrong" ? "" : Array.from({ length: n }, (_, i) => `<button type="button" class="ls-dot" aria-label="Step ${i + 1}" aria-current="${i === state.step}" data-step="${i}"></button>`).join("");
    root.querySelector(".ls-prev").disabled = state.mode === "wrong" || state.step <= 0;
    root.querySelector(".ls-next").disabled = state.mode === "wrong" || state.step >= n - 1;
    root.querySelector(".ls-play").textContent = state.playing ? "Pause" : (state.step >= n - 1 || state.mode === "wrong" ? "Replay" : "Play");
  }
  function showUpTo(stepIdx, animateLast) {
    const d = def();
    drawContainer(d);
    if (d.kind === "front") setLid(true); else setDoor(true);
    let wait = 0;
    for (let s = 0; s <= stepIdx; s++) {
      const anim = animateLast && s === stepIdx;
      const t = placeItems(d.steps[s].items, anim);
      if (anim) wait = t;
    }
    const st = d.steps[stepIdx];
    capEl.innerHTML = stepIdx < 0 ? `<b>${d.label}.</b> Press play to see the right way to load it.` : `<span class="ls-stepn">Step ${stepIdx + 1} of ${d.steps.length}</span> ${st.t}`;
    if (st && st.done) {
      setTimeout(() => { if (d.kind === "front") setLid(false); else setDoor(false); note(.62, d.kind === "low" ? 1.9 : d.kind === "front" ? 1.3 : 1.42, "Level, below the rim — ready to haul"); }, animateLast && !reduce ? wait : 0);
    }
    return wait;
  }
  function showWrong() {
    const d = def();
    drawContainer(d);
    if (d.kind === "front") { setLid(true); geo.lid.style.transform = "rotate(-28deg)"; } else setDoor(false);
    const wait = placeItems(d.wrong.items, true);
    capEl.innerHTML = `<span class="ls-stepn bad">Wrong way</span> These are the mistakes that lead to extra fees, an unloaded dumpster or a refused pickup.`;
    setTimeout(() => d.wrong.notes.forEach(([x, y, t]) => note(x, y, t, true)), reduce ? 0 : wait);
  }
  function stop() { state.playing = false; clearTimeout(state.timer); renderDots(); }
  function go(i, animate) { state.step = i; renderDots(); return showUpTo(i, animate); }
  function play() {
    const n = def().steps.length;
    if (state.mode === "wrong") { showWrong(); return; }
    if (state.step >= n - 1) state.step = -1;
    state.playing = true;
    const tick = () => {
      if (!state.playing) return;
      if (state.step >= n - 1) { stop(); return; }
      const wait = go(state.step + 1, true);
      state.timer = setTimeout(tick, Math.max(wait + 1300, 2600));
    };
    tick();
  }
  function setSize(y) {
    stop(); state.size = y; state.step = -1;
    root.querySelectorAll(".ls-tab").forEach(b => b.setAttribute("aria-selected", String(+b.dataset.size === y)));
    if (state.mode === "wrong") showWrong(); else { showUpTo(-1); renderDots(); }
  }
  function setMode(m) {
    stop(); state.mode = m; state.step = -1;
    root.querySelectorAll(".ls-mode button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.mode === m)));
    if (m === "wrong") showWrong(); else { showUpTo(-1); renderDots(); play(); }
    renderDots();
  }

  root.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.classList.contains("ls-tab")) setSize(+b.dataset.size);
    else if (b.classList.contains("ls-play")) { if (state.playing) stop(); else play(); }
    else if (b.classList.contains("ls-next")) { stop(); go(state.step + 1, true); }
    else if (b.classList.contains("ls-prev")) { stop(); go(Math.max(0, state.step - 1), false); }
    else if (b.classList.contains("ls-dot")) { stop(); go(+b.dataset.step, true); }
    else if (b.dataset.mode) setMode(b.dataset.mode);
  });

  setSize(25);
  // auto-play once when scrolled into view
  if ("IntersectionObserver" in window && !reduce) {
    const io = new IntersectionObserver((es) => { if (es.some(x => x.isIntersecting)) { io.disconnect(); if (state.step < 0 && state.mode === "right") play(); } }, { threshold: .5 });
    io.observe(svg);
  }
})();
