"use client";

import { useEffect, useRef } from "react";

interface CircuitTrace {
  points: { x: number; y: number }[];
  pulseOffset: number;
  pulseSpeed: number;
  width: number;
  hasArrow: boolean;
  hue: "cyan" | "indigo";
}

interface TechCircuitCanvasProps {
  subtle?: boolean;
}

/**
 * Animação procedural leve (Canvas 2D) com núcleo HUD centralizado
 * e trilhas de circuito irradiando filetes de energia para todos os lados (360°).
 */
export function TechCircuitCanvas({ subtle = false }: TechCircuitCanvasProps = {}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId = 0;
    let width = 0;
    let height = 0;
    let mouseX = 0;
    let mouseY = 0;
    let traces: CircuitTrace[] = [];

    const getCoreMetrics = (w: number, h: number) => {
      const cx = w * 0.5;
      // Centro absoluto da viewport — encaixe perfeito no núcleo circular do login (520px)
      const cy = h * 0.5;
      const coreR = w < 640 ? Math.min(w, h) * 0.44 : 282;
      return { cx, cy, coreR };
    };

    const buildTraces = (w: number, h: number) => {
      const { cx, cy, coreR } = getCoreMetrics(w, h);
      const maxReach = Math.hypot(w * 0.55, h * 0.55);
      const list: CircuitTrace[] = [];

      // 20 trilhas irradiando em 360° a partir do núcleo central
      const count = 20;
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 + (i % 2 === 0 ? 0.04 : -0.04);
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);

        // Direção ortogonal para dobra PCB em 45°
        const perpX = -sin;
        const perpY = cos;
        const bendSign = i % 2 === 0 ? 1 : -1;

        const r0 = coreR * 0.96;
        const seg1 = 36 + ((i * 19) % 52);
        const bend = 22 + ((i * 13) % 34);
        const seg2 = 70 + ((i * 37) % 130);
        const endDist = Math.min(maxReach, r0 + seg1 + bend + seg2 + 90 + ((i * 29) % 120));

        const p0 = { x: cx + cos * r0, y: cy + sin * r0 };
        const p1 = { x: cx + cos * (r0 + seg1), y: cy + sin * (r0 + seg1) };
        const p2 = {
          x: p1.x + cos * bend + perpX * bend * 0.55 * bendSign,
          y: p1.y + sin * bend + perpY * bend * 0.55 * bendSign,
        };
        const p3 = {
          x: p2.x + cos * seg2,
          y: p2.y + sin * seg2,
        };
        const remaining = Math.max(40, endDist - (r0 + seg1 + bend + seg2));
        const p4 = {
          x: p3.x + cos * (bend * 0.6) - perpX * (bend * 0.35) * bendSign,
          y: p3.y + sin * (bend * 0.6) - perpY * (bend * 0.35) * bendSign,
        };
        const p5 = {
          x: p4.x + cos * remaining,
          y: p4.y + sin * remaining,
        };

        list.push({
          points: [p0, p1, p2, p3, p4, p5],
          pulseOffset: (i * 0.13) % 1,
          pulseSpeed: 0.14 + (i % 4) * 0.04,
          width: i % 4 === 0 ? 1.4 : 1.0,
          hasArrow: i % 2 === 0,
          hue: i % 5 === 0 ? "indigo" : "cyan",
        });
      }

      traces = list;
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      width = rect.width || document.documentElement.clientWidth;
      height = rect.height || document.documentElement.clientHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildTraces(width, height);
    };

    const onMouseMove = (e: MouseEvent) => {
      mouseX = (e.clientX / Math.max(1, width) - 0.5) * 12;
      mouseY = (e.clientY / Math.max(1, height) - 0.5) * 12;
    };

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("mousemove", onMouseMove);

    const drawGrid = (t: number) => {
      ctx.save();
      ctx.strokeStyle = "rgba(56, 189, 248, 0.04)";
      ctx.lineWidth = 1;
      const step = 52;
      for (let x = 0; x < width; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let y = 0; y < height; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      for (let i = 0; i < 20; i++) {
        const px = ((i * 211 + 60) % Math.max(1, width - 80)) + 40;
        const py = ((i * 127 + 40) % Math.max(1, height - 80)) + 40;
        const alpha = 0.08 + 0.18 * (0.5 + 0.5 * Math.sin(t * 1.4 + i));
        ctx.fillStyle = `rgba(56, 189, 248, ${alpha})`;
        ctx.beginPath();
        ctx.arc(px, py, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    const drawCoreHUD = (cx: number, cy: number, coreR: number, t: number) => {
      ctx.save();
      ctx.translate(cx, cy);

      // Halo radial central suave em volta do card circular
      const glow = ctx.createRadialGradient(0, 0, coreR * 0.55, 0, 0, coreR * 1.75);
      glow.addColorStop(0, "rgba(6, 182, 212, 0.2)");
      glow.addColorStop(0.5, "rgba(6, 182, 212, 0.12)");
      glow.addColorStop(0.8, "rgba(99, 102, 241, 0.05)");
      glow.addColorStop(1, "rgba(4, 8, 15, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, coreR * 1.75, 0, Math.PI * 2);
      ctx.fill();

      // Anel rotativo segmentado orbitando rente à borda circular do login
      ctx.save();
      ctx.rotate(t * 0.2);
      const segments = 32;
      for (let i = 0; i < segments; i++) {
        const a0 = (i / segments) * Math.PI * 2;
        const a1 = a0 + ((Math.PI * 2) / segments) * 0.52;
        ctx.strokeStyle =
          i % 4 === 0 ? "rgba(56, 189, 248, 0.65)" : "rgba(6, 182, 212, 0.25)";
        ctx.lineWidth = i % 4 === 0 ? 4.5 : 2;
        ctx.beginPath();
        ctx.arc(0, 0, coreR * 0.96, a0, a1);
        ctx.stroke();
      }
      ctx.restore();

      // Anel externo tracejado (sentido anti-horário)
      ctx.save();
      ctx.rotate(-t * 0.14);
      ctx.setLineDash([16, 10, 4, 10]);
      ctx.strokeStyle = "rgba(56, 189, 248, 0.38)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, coreR * 1.05, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Arcos de destaque índigo/ciano
      ctx.strokeStyle = "rgba(124, 58, 237, 0.55)";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, coreR * 1.13, 0.3, 1.3);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, coreR * 1.13, 3.4, 4.4);
      ctx.stroke();
      ctx.restore();

      ctx.restore();
    };

    const drawTraces = (t: number) => {
      ctx.save();
      ctx.translate(mouseX * 0.06, mouseY * 0.06);

      for (const tr of traces) {
        const pts = tr.points;
        if (pts.length < 2) continue;

        const baseRGB = tr.hue === "indigo" ? "139, 92, 246" : "56, 189, 248";

        // Trilha base saindo do centro e suavizando nas bordas
        const lineGrad = ctx.createLinearGradient(
          pts[0].x,
          pts[0].y,
          pts[pts.length - 1].x,
          pts[pts.length - 1].y
        );
        lineGrad.addColorStop(0, `rgba(${baseRGB}, 0.38)`);
        lineGrad.addColorStop(0.6, `rgba(${baseRGB}, 0.18)`);
        lineGrad.addColorStop(1, `rgba(${baseRGB}, 0.03)`);

        ctx.strokeStyle = lineGrad;
        ctx.lineWidth = tr.width;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) {
          ctx.lineTo(pts[i].x, pts[i].y);
        }
        ctx.stroke();

        // Pequenos nós luminosos nos vértices
        for (const idx of [1, 2, 3]) {
          const p = pts[idx];
          ctx.fillStyle = `rgba(${baseRGB}, 0.45)`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 2, 0, Math.PI * 2);
          ctx.fill();
        }

        // Filete fino de energia irradiando do centro para fora
        const segLengths: number[] = [];
        let totalLen = 0;
        for (let i = 1; i < pts.length; i++) {
          const d = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
          segLengths.push(d);
          totalLen += d;
        }

        const pointAtDist = (targetDist: number) => {
          let rem = Math.max(0, Math.min(totalLen, targetDist));
          for (let i = 0; i < segLengths.length; i++) {
            if (rem <= segLengths[i] || i === segLengths.length - 1) {
              const ratio = segLengths[i] > 0 ? rem / segLengths[i] : 0;
              return {
                x: pts[i].x + (pts[i + 1].x - pts[i].x) * ratio,
                y: pts[i].y + (pts[i + 1].y - pts[i].y) * ratio,
              };
            }
            rem -= segLengths[i];
          }
          return pts[0];
        };

        const progress = (t * tr.pulseSpeed + tr.pulseOffset) % 1;
        const headDist = progress * totalLen;
        const streakLen = 48;
        const tailDist = Math.max(0, headDist - streakLen);

        if (headDist - tailDist > 2) {
          const steps = 10;
          const streakPts: { x: number; y: number }[] = [];
          for (let s = 0; s <= steps; s++) {
            const d = tailDist + ((headDist - tailDist) * s) / steps;
            streakPts.push(pointAtDist(d));
          }

          const tailPt = streakPts[0];
          const headPt = streakPts[streakPts.length - 1];

          ctx.save();
          ctx.lineCap = "round";
          ctx.lineJoin = "round";

          // Halo fino externo
          const outerGrad = ctx.createLinearGradient(tailPt.x, tailPt.y, headPt.x, headPt.y);
          outerGrad.addColorStop(0, `rgba(${baseRGB}, 0)`);
          outerGrad.addColorStop(0.65, `rgba(${baseRGB}, 0.42)`);
          outerGrad.addColorStop(1, `rgba(${baseRGB}, 0.85)`);

          ctx.strokeStyle = outerGrad;
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.moveTo(streakPts[0].x, streakPts[0].y);
          for (let i = 1; i < streakPts.length; i++) {
            ctx.lineTo(streakPts[i].x, streakPts[i].y);
          }
          ctx.stroke();

          // Núcleo fino branco-ciano
          const coreGrad = ctx.createLinearGradient(tailPt.x, tailPt.y, headPt.x, headPt.y);
          coreGrad.addColorStop(0, "rgba(255, 255, 255, 0)");
          coreGrad.addColorStop(0.7, "rgba(186, 230, 253, 0.8)");
          coreGrad.addColorStop(1, "rgba(255, 255, 255, 1)");

          ctx.strokeStyle = coreGrad;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(streakPts[0].x, streakPts[0].y);
          for (let i = 1; i < streakPts.length; i++) {
            ctx.lineTo(streakPts[i].x, streakPts[i].y);
          }
          ctx.stroke();
          ctx.restore();
        }
      }

      ctx.restore();
    };

    const render = (now: number) => {
      const t = now * 0.001;

      const { cx, cy, coreR } = getCoreMetrics(width, height);

      // Fundo radial profundo centrado exatamente no núcleo
      const bg = ctx.createRadialGradient(
        cx,
        cy,
        30,
        cx,
        cy,
        Math.max(width, height) * 0.72
      );
      bg.addColorStop(0, "#051926");
      bg.addColorStop(0.45, "#040c14");
      bg.addColorStop(1, "#04060a");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      drawGrid(t);

      drawTraces(t);
      drawCoreHUD(cx, cy, coreR, t);

      animId = window.requestAnimationFrame(render);
    };

    animId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(animId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("mousemove", onMouseMove);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className={`fixed inset-0 w-full h-full pointer-events-none z-0 transition-opacity ${
        subtle ? "opacity-45" : "opacity-100"
      }`}
      aria-hidden="true"
    />
  );
}
