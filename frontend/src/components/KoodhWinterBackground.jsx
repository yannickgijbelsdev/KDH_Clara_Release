/**
 * KoodhWinterBackground.jsx
 * Geanimeerde winterachtergrond (Koodh-billboard) met lichtflitsen op de natte weg,
 * twinkelende sterren en lichte sneeuw. Naadloze lus van 8 seconden.
 *
 * Gebruik:
 *   1. Zet koodh-bg.jpg in /public (of geef een andere URL mee via de prop "src").
 *   2. import KoodhWinterBackground from "./components/KoodhWinterBackground";
 *   3. Plaats <KoodhWinterBackground /> één keer bovenaan je layout/pagina.
 *      De achtergrond staat vast achter alle inhoud (position: fixed, z-index: -1).
 *
 * Props:
 *   src       – URL van de foto (standaard "/koodh-bg.jpg")
 *   overlay   – extra donkere laag voor leesbaarheid van tekst, 0–1 (standaard 0)
 */
import { useEffect, useRef } from "react";

export default function KoodhWinterBackground({ src = "/koodh-bg.jpg", overlay = 0 }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const ctx = cv.getContext("2d");
    const IW = 1671, IH = 941;   // originele afmetingen van de foto
    const T = 8;                 // lusduur in seconden
    const img = new Image();
    img.src = src;

      // deterministische random zodat alles elke keer hetzelfde loopt
      let seed = 7;
      const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

      // Rijstroken langs de bestaande lichtsporen op de weg (fotocoördinaten)
      // dir: 1 = naar rechts, -1 = naar links
      const lanes = [
        { p0:[-150,742], c:[820,728], p1:[1850,758], w:2.2, dir:-1, cols:["#ffffff","#7fb4ff"] },
        { p0:[-150,760], c:[760,752], p1:[1850,800], w:3.0, dir: 1, cols:["#ff2a4d","#ff6a3d"] },
        { p0:[-150,778], c:[780,768], p1:[1850,880], w:3.6, dir: 1, cols:["#2f7bff","#7fd4ff"] },
        { p0:[-150,795], c:[880,782], p1:[1850,862], w:3.2, dir:-1, cols:["#ff2a6a","#ff4d4d"] },
        { p0:[-250,830], c:[700,790], p1:[1850,930], w:5.0, dir: 1, cols:["#4f8dff","#b5e2ff"] },
      ];

      // Flitsen per rijstrook: k = aantal doorgangen per lus (geheel getal => naadloze lus)
      const streaks = [];
      lanes.forEach((ln, i) => {
        const n = 2 + (i % 2);
        for (let j = 0; j < n; j++) {
          streaks.push({
            ln,
            k: [1, 2, 2, 3][(i + j) % 4],
            ph: rnd(),
            len: 0.18 + rnd() * 0.25,
            col: ln.cols[j % ln.cols.length],
            a: 0.65 + rnd() * 0.35,
          });
        }
      });

      // Twinkelende sterren in de lucht (buiten het billboard)
      const stars = [];
      while (stars.length < 70) {
        const x = rnd() * IW, y = rnd() * 330;
        const inBoard = x > 470 && x < 1270 && y > 120;
        if (!inBoard) stars.push({ x, y, r: 0.6 + rnd() * 1.6, k: 1 + Math.floor(rnd() * 3), ph: rnd() });
      }

      // Lichte sneeuw (valt naadloos in een lus)
      const flakes = Array.from({ length: 140 }, () => ({
        x: rnd() * IW, y0: rnd() * IH, r: 0.6 + rnd() * 1.9,
        m: 1 + Math.floor(rnd() * 2), sway: 4 + rnd() * 10, ph: rnd(), a: 0.35 + rnd() * 0.5,
      }));

      const qb = (ln, s) => {
        const u = 1 - s;
        return [
          u*u*ln.p0[0] + 2*u*s*ln.c[0] + s*s*ln.p1[0],
          u*u*ln.p0[1] + 2*u*s*ln.c[1] + s*s*ln.p1[1],
        ];
      };

      let W = 0, H = 0, sc = 1, ox = 0, oy = 0;
      function resize() {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        W = cv.clientWidth; H = cv.clientHeight;
        cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        sc = Math.max(W / IW, H / IH);          // "cover"
        ox = (W - IW * sc) / 2; oy = (H - IH * sc) / 2;
      }

      function drawStreak(st, t) {
        const { ln, len } = st;
        const span = 1 + len + 0.35;            // incl. pauze tussen flitsen
        let head = ((t / T) * st.k + st.ph) % 1 * span - 0.15;
        if (ln.dir < 0) head = 1 - head + len;  // andere richting
        const tail = ln.dir > 0 ? head - len : head + len;
        const N = 40;
        const pts = [];
        for (let i = 0; i <= N; i++) {
          const s = tail + (head - tail) * (i / N);
          if (s < -0.1 || s > 1.1) continue;
          pts.push([qb(ln, s), i / N]);
        }
        if (pts.length < 2) return;

        // perspectief: lager in beeld = dichterbij = dikker
        const [tx, ty] = pts[0][0];
        const [hx, hy] = pts[pts.length - 1][0];
        const depth = 0.8 + (hy - 720) / 180;
        const w = ln.w * depth;
        const path = () => {
          ctx.beginPath(); ctx.moveTo(pts[0][0][0], pts[0][0][1]);
          for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0][0], pts[i][0][1]);
        };
        const grad = (c, a) => {
          const g = ctx.createLinearGradient(tx, ty, hx, hy);
          g.addColorStop(0, "rgba(0,0,0,0)");
          g.addColorStop(0.55, hexA(c, a * 0.35));
          g.addColorStop(1, hexA(c, a));
          return g;
        };
        ctx.globalAlpha = 1;
        // brede gloed, middengloed, kern, witte hete kern
        path(); ctx.strokeStyle = grad(st.col, st.a * 0.28); ctx.lineWidth = w * 7; ctx.stroke();
        path(); ctx.strokeStyle = grad(st.col, st.a * 0.6);  ctx.lineWidth = w * 2.4; ctx.stroke();
        path(); ctx.strokeStyle = grad(st.col, st.a);        ctx.lineWidth = w; ctx.stroke();
        path(); ctx.strokeStyle = grad("#ffffff", st.a * 0.9); ctx.lineWidth = w * 0.4; ctx.stroke();

        // weerspiegeling op het natte wegdek: zachte verticale ovaal onder de kop
        ctx.save();
        ctx.translate(hx, hy + 30 * depth); ctx.scale(1, 4);
        const rg = ctx.createRadialGradient(0, 0, 0, 0, 0, 12 * depth);
        rg.addColorStop(0, hexA(st.col, st.a * 0.45)); rg.addColorStop(1, hexA(st.col, 0));
        ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(0, 0, 12 * depth, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        // lichtvlek rond de kop
        const hg = ctx.createRadialGradient(hx, hy, 0, hx, hy, 34 * depth);
        hg.addColorStop(0, hexA(st.col, st.a * 0.55)); hg.addColorStop(1, hexA(st.col, 0));
        ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(hx, hy, 34 * depth, 0, Math.PI * 2); ctx.fill();
      }

      function hexA(hex, a) {
        const n = parseInt(hex.slice(1), 16);
        return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${Math.max(0, Math.min(1, a))})`;
      }

      function render(t) {
        if (!img.complete || !img.naturalWidth) return;
        ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
        ctx.clearRect(0, 0, W, H);
        ctx.save();
        ctx.translate(ox, oy); ctx.scale(sc, sc);
        ctx.drawImage(img, 0, 0, IW, IH);

        ctx.globalCompositeOperation = "lighter";
        ctx.lineCap = "round";

        // sterren
        for (const s of stars) {
          const tw = 0.5 + 0.5 * Math.sin(2 * Math.PI * ((t / T) * s.k + s.ph));
          ctx.globalAlpha = 0.15 + tw * 0.6;
          ctx.fillStyle = "#ffffff";
          ctx.beginPath(); ctx.arc(s.x, s.y, s.r * (0.7 + tw * 0.6), 0, Math.PI * 2); ctx.fill();
          if (s.r > 1.6 && tw > 0.8) {          // kleine glinster-kruisjes
            ctx.globalAlpha = (tw - 0.8) * 2.5; ctx.strokeStyle = "#cfe3ff"; ctx.lineWidth = 0.6;
            ctx.beginPath();
            ctx.moveTo(s.x - 7, s.y); ctx.lineTo(s.x + 7, s.y);
            ctx.moveTo(s.x, s.y - 7); ctx.lineTo(s.x, s.y + 7); ctx.stroke();
          }
        }

        // flitsen op de weg
        for (const st of streaks) drawStreak(st, t);

        // sneeuw
        ctx.globalCompositeOperation = "source-over";
        ctx.fillStyle = "#ffffff";
        for (const f of flakes) {
          const y = (f.y0 + (t / T) * f.m * IH) % IH;
          const x = f.x + Math.sin(2 * Math.PI * ((t / T) * 2 + f.ph)) * f.sway;
          ctx.globalAlpha = f.a;
          ctx.beginPath(); ctx.arc(x, y, f.r, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }

    // ---- animatielus ----
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let running = true;
    const start = performance.now();
    const loop = (now) => {
      render(((now - start) / 1000) % T);
      if (running && !reduce && !document.hidden) raf = requestAnimationFrame(loop);
    };
    const kick = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); };
    const onResize = () => { resize(); render(0); kick(); };
    const onVisibility = () => { if (!document.hidden) kick(); };

    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", onVisibility);
    resize();
    img.onload = () => { resize(); kick(); };
    if (img.complete) kick();

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [src]);

  return (
    <div
      aria-hidden="true"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: -1,
        pointerEvents: "none",
        background: `#070B24 url(${src}) center / cover no-repeat`,
      }}
    >
      <canvas ref={canvasRef} style={{ width: "100%", height: "100%", display: "block" }} />
      {overlay > 0 && (
        <div style={{ position: "absolute", inset: 0, background: `rgba(7,11,36,${overlay})` }} />
      )}
    </div>
  );
}
