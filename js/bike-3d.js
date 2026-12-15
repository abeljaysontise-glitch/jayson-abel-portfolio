// Cycling 3D, drawn on plain canvases (no libraries).
//  - Hero: a bicycle that turns slowly, wheels and pedals spinning (drag to turn it)
//  - Off the clock: Jayson riding, pedalling, in his own kit (drag to turn it)
//  - Between sections: a wheel that rolls across the page as you scroll
//  - Work experience: a chainring that turns slowly
(() => {
  "use strict";
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const COLORS = {
    frame: "#E3262F", tire: "#F2F2F2", spoke: "#8A8A8A", parts: "#D9D9D9", road: "#F2F2F2",
    // Jayson's kit, taken from his ride photos
    jersey: "#E9E1D3", shorts: "#55555E", skin: "#B9825A", helmet: "#2F6BEA", helmetStripe: "#F2F2F2",
    glasses: "#FF6A3D", band: "#F06AA8", glove: "#3FC9C4", shoe: "#F2F2F2",
  };

  // ---------- Tiny 3D engine: project points, collect strokes and dots, paint far-to-near ----------
  function makeScene(canvas, opts) {
    const ctx = canvas.getContext("2d");
    const o = Object.assign({ yaw: -0.5, pitch: 0.2, dist: 3.1, autoSpin: 0.22, centerY: 0.52, lift: 0.45, zoom: 1.55, drag: true, onScroll: false }, opts);
    let yaw = o.yaw, yawVel = 0, dragging = false, lastX = 0;
    let cw = 0, ch = 0, scale = 1;
    const items = [];

    const project = (p) => {
      const x = p[0], y = p[1] - o.lift, z = p[2];
      const cy = Math.cos(yaw), sy = Math.sin(yaw);
      const x1 = x * cy + z * sy, z1 = -x * sy + z * cy;
      const cp = Math.cos(o.pitch), sp = Math.sin(o.pitch);
      const y2 = y * cp - z1 * sp, z2 = y * sp + z1 * cp;
      const s = scale / (o.dist - z2);
      return { x: (o.centerX ?? 0.5) * cw + x1 * s, y: ch * o.centerY - y2 * s, z: z2, s };
    };
    const api = {
      get yaw() { return yaw; }, set yaw(v) { yaw = v; },
      get width() { return cw; }, get height() { return ch; }, get scale() { return scale; }, get dist() { return o.dist; },
      seg(a, b, color, width, alpha = 1) { const A = project(a), B = project(b); items.push({ k: 0, A, B, z: (A.z + B.z) / 2, color, width, alpha }); },
      dot(p, r, color, alpha = 1) { const A = project(p); items.push({ k: 1, A, z: A.z, r, color, alpha }); },
      ellipseShadow(p, rx, ry, color) { const A = project(p); items.push({ k: 2, A, z: -99, rx, ry, color }); },
    };

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cw = r.width; ch = r.height;
      canvas.width = Math.max(1, Math.round(cw * dpr)); canvas.height = Math.max(1, Math.round(ch * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      scale = Math.min(cw, ch * 1.45) * o.zoom;
    };

    const paint = (t) => {
      ctx.clearRect(0, 0, cw, ch);
      items.length = 0;
      o.build(api, t);
      items.sort((p, q) => p.z - q.z);
      ctx.lineCap = "round";
      for (const it of items) {
        const shade = 0.62 + 0.38 * Math.min(1, Math.max(0, (it.z + 0.6) / 1.2));
        if (it.k === 2) {
          ctx.globalAlpha = 1; ctx.fillStyle = it.color;
          ctx.beginPath(); ctx.ellipse(it.A.x, it.A.y, it.rx * it.A.s, it.ry * it.A.s, 0, 0, Math.PI * 2); ctx.fill();
          continue;
        }
        ctx.globalAlpha = it.alpha * shade;
        if (it.k === 0) {
          ctx.strokeStyle = COLORS[it.color] || it.color;
          ctx.lineWidth = it.width * (it.A.s + it.B.s) * 0.0015;
          ctx.beginPath(); ctx.moveTo(it.A.x, it.A.y); ctx.lineTo(it.B.x, it.B.y); ctx.stroke();
        } else {
          ctx.fillStyle = COLORS[it.color] || it.color;
          ctx.beginPath(); ctx.arc(it.A.x, it.A.y, Math.max(0.5, it.r * it.A.s), 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    };

    resize();
    window.addEventListener("resize", () => { resize(); if (!running) paint(clock); }, { passive: true });

    // drag / arrow keys to turn
    if (o.drag) {
      canvas.addEventListener("pointerdown", (e) => { dragging = true; lastX = e.clientX; canvas.setPointerCapture(e.pointerId); canvas.classList.add("grabbing"); });
      canvas.addEventListener("pointermove", (e) => {
        if (!dragging) return;
        const dx = e.clientX - lastX; lastX = e.clientX;
        yaw += dx * 0.01; yawVel = dx * 0.6;
        if (!running) paint(clock);
      });
      const release = () => { dragging = false; canvas.classList.remove("grabbing"); };
      canvas.addEventListener("pointerup", release);
      canvas.addEventListener("pointercancel", release);
      canvas.addEventListener("keydown", (e) => {
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          yaw += e.key === "ArrowLeft" ? -0.2 : 0.2; e.preventDefault();
          if (!running) paint(clock);
        }
      });
    }

    // animation loop: only while visible, never when the user prefers reduced motion
    let raf = null, last = 0, clock = 0, onScreen = false, running = false;
    const loop = (now) => {
      const dt = Math.min((now - last) / 1000, 1 / 20); last = now;
      clock += dt;
      if (!dragging) { yaw += (o.autoSpin + yawVel) * dt; yawVel *= Math.pow(0.05, dt); }
      paint(clock);
      raf = onScreen && !document.hidden ? requestAnimationFrame(loop) : null;
      running = !!raf;
    };
    const start = () => {
      if (reduceMotion || o.onScroll) return;
      if (!raf && onScreen && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(loop); running = true; }
    };
    new IntersectionObserver((entries) => { onScreen = entries[0].isIntersecting; start(); if (!onScreen) running = false; }).observe(canvas);
    document.addEventListener("visibilitychange", start);
    paint(0);
    api.repaint = () => paint(clock);
    return api;
  }

  // ---------- Bicycle parts (side view: x forward, y up, z across) ----------
  const R = 0.34;
  const rear = [-0.52, R, 0], front = [0.53, R, 0];
  const bb = [-0.04, 0.29, 0];
  const seatTop = [-0.16, 0.78, 0];
  const headTop = [0.37, 0.80, 0], headBot = [0.41, 0.65, 0];
  const W = 0.055;
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const tubes = [
    [bb, seatTop, "frame", 7], [seatTop, headTop, "frame", 7], [bb, headBot, "frame", 8], [headBot, headTop, "frame", 8],
    [add(bb, [0, 0, W]), add(rear, [0, 0, W]), "frame", 5], [add(bb, [0, 0, -W]), add(rear, [0, 0, -W]), "frame", 5],
    [add(seatTop, [0, 0, W * .6]), add(rear, [0, 0, W]), "frame", 5], [add(seatTop, [0, 0, -W * .6]), add(rear, [0, 0, -W]), "frame", 5],
    [add(headBot, [0, 0, W * .6]), add(front, [0, 0, W]), "frame", 5], [add(headBot, [0, 0, -W * .6]), add(front, [0, 0, -W]), "frame", 5],
    [seatTop, [-0.19, 0.88, 0], "parts", 5],
    [[-0.29, 0.9, 0], [-0.10, 0.9, 0], "parts", 9],
    [headTop, [0.33, 0.89, 0], "parts", 5],
    [[0.33, 0.89, -0.22], [0.33, 0.89, 0.22], "parts", 5],
    [[0.33, 0.89, -0.22], [0.28, 0.86, -0.24], "parts", 6], [[0.33, 0.89, 0.22], [0.28, 0.86, 0.24], "parts", 6],
  ];

  const wheel = (S, center, spin, spokes = 16) => {
    const N = 40, pts = [];
    for (let i = 0; i <= N; i++) { const t = (i / N) * Math.PI * 2; pts.push([center[0] + Math.cos(t) * R, center[1] + Math.sin(t) * R, center[2]]); }
    for (let i = 0; i < N; i++) S.seg(pts[i], pts[i + 1], "tire", 9);
    for (let i = 0; i < spokes; i++) {
      const t = spin + (i / spokes) * Math.PI * 2, side = i % 2 ? 0.03 : -0.03;
      S.seg([center[0], center[1], center[2] + side], [center[0] + Math.cos(t) * R * .93, center[1] + Math.sin(t) * R * .93, center[2]], "spoke", 1.2, .9);
    }
    S.seg([center[0], center[1], center[2] - 0.05], [center[0], center[1], center[2] + 0.05], "parts", 6);
  };

  const pedalPos = (crank, side) => {
    const a = side > 0 ? crank : crank + Math.PI, z = side * 0.09;
    return [bb[0] + Math.cos(a) * 0.16, bb[1] + Math.sin(a) * 0.16, z];
  };

  const drivetrain = (S, crank) => {
    const ring = 0.1, z = 0.07, N = 18;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2, b = ((i + 1) / N) * Math.PI * 2;
      S.seg([bb[0] + Math.cos(a) * ring, bb[1] + Math.sin(a) * ring, z], [bb[0] + Math.cos(b) * ring, bb[1] + Math.sin(b) * ring, z], "parts", 3);
    }
    S.seg([bb[0], bb[1] + ring, z], [rear[0], rear[1] + 0.045, z], "spoke", 2);
    S.seg([bb[0], bb[1] - ring, z], [rear[0], rear[1] - 0.045, z], "spoke", 2);
    [1, -1].forEach((side) => {
      const end = pedalPos(crank, side), zz = side * 0.09;
      S.seg([bb[0], bb[1], zz], end, "parts", 5);
      S.seg([end[0] - 0.05, end[1], zz + side * 0.04], [end[0] + 0.05, end[1], zz + side * 0.04], "parts", 7);
    });
  };

  const road = (S, travel, yaw) => {
    S.ellipseShadow([0, 0, 0], 0.75 * Math.max(.35, Math.abs(Math.cos(yaw))) + .12, .07, "rgba(227,38,47,.18)");
    const L = 0.22, gap = 0.18, span = 3, off = travel % (L + gap);
    for (let x = -span / 2 - off; x < span / 2; x += L + gap) {
      const a = Math.max(x, -span / 2), b = Math.min(x + L, span / 2);
      if (b <= a) continue;
      const fade = 1 - Math.min(1, Math.abs((a + b) / 2) / (span / 2));
      S.seg([a, 0, 0.28], [b, 0, 0.28], "road", 3, .55 * fade);
      S.seg([a, 0, -0.28], [b, 0, -0.28], "road", 3, .55 * fade);
    }
  };

  const bike = (S, spin, crank) => {
    tubes.forEach(([a, b, c, w]) => S.seg(a, b, c, w));
    wheel(S, rear, spin);
    wheel(S, front, spin);
    drivetrain(S, crank);
  };

  // ---------- Rider: legs follow the pedals with simple two-bone IK ----------
  const knee = (hip, foot, L1, L2) => {
    const dx = foot[0] - hip[0], dy = foot[1] - hip[1];
    const d = Math.min(Math.hypot(dx, dy), L1 + L2 - 0.005);
    const base = Math.atan2(dy, dx);
    const off = Math.acos(Math.min(1, Math.max(-1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))));
    const a = base + off; // bend the knee forwards
    return [hip[0] + Math.cos(a) * L1, hip[1] + Math.sin(a) * L1, (hip[2] + foot[2]) / 2];
  };

  const rider = (S, crank, bob) => {
    const hipY = 0.96 + bob;
    [1, -1].forEach((side) => {
      const hip = [-0.19, hipY, side * 0.08];
      const p = pedalPos(crank, side);
      const foot = [p[0], p[1] + 0.03, side * 0.12];
      const k = knee(hip, foot, 0.41, 0.42);
      S.seg(hip, k, "shorts", 15);
      S.seg(k, foot, "skin", 11);
      S.seg([foot[0] - 0.05, foot[1], foot[2]], [foot[0] + 0.07, foot[1] - 0.01, foot[2]], "shoe", 9);
    });
    // torso, leaning forward
    const hipC = [-0.19, hipY, 0], shoulder = [0.12, 1.31 + bob * .6, 0];
    S.seg(hipC, shoulder, "jersey", 30);
    S.seg([-0.19, hipY, -0.08], [-0.19, hipY, 0.08], "shorts", 18);
    // arms to the handlebar grips, with sleeve bands and gloves
    [1, -1].forEach((side) => {
      const sh = [0.12, 1.29 + bob * .6, side * 0.13];
      const el = [0.23, 1.08 + bob * .3, side * 0.18];
      const hand = [0.32, 0.9, side * 0.2];
      S.seg(sh, [0.165, 1.2 + bob * .5, side * 0.15], "jersey", 11);
      S.seg([0.165, 1.2 + bob * .5, side * 0.15], [0.18, 1.17 + bob * .45, side * 0.155], side > 0 ? "band" : "helmet", 11);
      S.seg([0.18, 1.17 + bob * .45, side * 0.155], el, "skin", 8);
      S.seg(el, hand, "skin", 8);
      S.dot(hand, 0.03, "glove");
    });
    // head: helmet, face, orange glasses
    const head = [0.22, 1.43 + bob * .6, 0];
    S.seg(shoulder, [0.18, 1.38 + bob * .6, 0], "skin", 10);
    S.dot(head, 0.075, "skin");
    S.dot([head[0] - 0.02, head[1] + 0.045, 0], 0.088, "helmet");
    S.seg([head[0] - 0.09, head[1] + 0.05, 0], [head[0] + 0.06, head[1] + 0.07, 0], "helmetStripe", 4);
    S.seg([head[0] + 0.05, head[1] + 0.005, -0.05], [head[0] + 0.05, head[1] + 0.005, 0.05], "glasses", 7);
  };

  // ---------- Hero: the bike ----------
  const heroCanvas = document.getElementById("bike-canvas");
  if (heroCanvas) {
    makeScene(heroCanvas, {
      build: (S, t) => {
        road(S, t * 0.9, S.yaw);
        bike(S, -t * 5.2, -t * 2.6);
      },
    });
  }

  // ---------- Off the clock: Jayson riding ----------
  const riderCanvas = document.getElementById("rider-canvas");
  if (riderCanvas) {
    makeScene(riderCanvas, {
      yaw: -0.35, autoSpin: 0.16, lift: 0.72, zoom: 1.42, centerY: 0.52,
      build: (S, t) => {
        const crank = -t * 3.4;
        road(S, t * 1.4, S.yaw);
        bike(S, -t * 6.4, crank);
        rider(S, crank, Math.sin(crank * 2) * 0.008);
      },
    });
  }

  // ---------- Chainring next to Work experience ----------
  const gearCanvas = document.getElementById("gear-canvas");
  if (gearCanvas) {
    makeScene(gearCanvas, {
      yaw: 0.55, autoSpin: 0, lift: 0, zoom: 2.6, centerY: 0.5, pitch: 0.12, drag: true,
      build: (S, t) => {
        S.yaw = 0.55 + Math.sin(t * 0.6) * 0.35;
        const turn = t * 0.8, teeth = 32, Ro = 0.36, Ri = 0.32, depth = 0.035;
        const ringPts = (z) => {
          const pts = [];
          for (let i = 0; i < teeth * 2; i++) {
            const a = turn + (i / (teeth * 2)) * Math.PI * 2, r = i % 2 ? Ri : Ro;
            pts.push([Math.cos(a) * r, Math.sin(a) * r, z]);
          }
          return pts;
        };
        const f = ringPts(depth), b = ringPts(-depth);
        for (let i = 0; i < f.length; i++) {
          const j = (i + 1) % f.length;
          S.seg(b[i], b[j], "frame", 4);
          S.seg(f[i], f[j], "frame", 4);
          if (i % 2 === 0) S.seg(f[i], b[i], "frame", 3);
        }
        // spider arms and bolts
        for (let i = 0; i < 5; i++) {
          const a = turn + (i / 5) * Math.PI * 2;
          const end = [Math.cos(a) * 0.27, Math.sin(a) * 0.27, 0.02];
          S.seg([0, 0, 0.03], end, "parts", 10);
          S.dot(end, 0.022, "spoke");
        }
        S.dot([0, 0, 0.05], 0.06, "parts");
        // crank arm
        const ca = turn + Math.PI * 0.3;
        S.seg([0, 0, 0.07], [Math.cos(ca) * 0.5, Math.sin(ca) * 0.5, 0.07], "parts", 14);
        S.dot([Math.cos(ca) * 0.5, Math.sin(ca) * 0.5, 0.09], 0.035, "spoke");
      },
    });
  }

  // ---------- Rolling wheels between sections (move with the scroll) ----------
  document.querySelectorAll(".roll-canvas").forEach((canvas) => {
    let progress = 0;
    const S = makeScene(canvas, {
      yaw: 0, dist: 14, autoSpin: 0, lift: 0.34, zoom: 9.6, centerY: 0.6, pitch: 0.1, drag: false, onScroll: true,
      build: (Sc) => {
        const span = (Sc.width * Sc.dist) / Math.max(1, Sc.scale) ; // world width that fits on screen
        const x = -span / 2 + R + progress * (span - 2 * R);
        Sc.seg([-span / 2, 0, 0], [span / 2, 0, 0], "#2A2A2A", 9);
        const c = [x, R, 0];
        wheel(Sc, c, -x / R, 20);
        Sc.dot(c, 0.025, "frame");
      },
    });
    const update = () => {
      const r = canvas.getBoundingClientRect(), vh = window.innerHeight;
      progress = Math.min(1, Math.max(0, (vh - r.top) / (vh + r.height)));
      S.repaint();
    };
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    update();
  });
})();
