"use client";

import { useEffect, useRef } from "react";

interface GridBeam {
  axis: "x" | "y";
  lineIndex: number;
  pos: number;
  speed: number;
  length: number;
  dir: 1 | -1;
  hue: "cyan" | "indigo";
}

/**
 * Animação discreta em Canvas 2D para a tela de cadastro:
 * grade tech sutil com filetes finos de energia deslizando nos eixos e nós pulsantes.
 */
export function TechGridBeamsCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId = 0;
    let width = 0;
    let height = 0;
    const gridStep = 56;
    let beams: GridBeam[] = [];

    const buildBeams = (w: number, h: number) => {
      const cols = Math.max(4, Math.floor(w / gridStep));
      const rows = Math.max(4, Math.floor(h / gridStep));
      const list: GridBeam[] = [];

      for (let i = 0; i < 10; i++) {
        const axis: "x" | "y" = i % 2 === 0 ? "x" : "y";
        const maxLines = axis === "x" ? rows : cols;
        const lineIndex = Math.max(1, Math.floor(((i * 37 + 7) % (maxLines - 1)) + 1));
        const span = axis === "x" ? w : h;

        list.push({
          axis,
          lineIndex,
          pos: ((i * 173) % Math.max(1, span)),
          speed: 38 + (i % 4) * 16,
          length: 55 + (i % 3) * 25,
          dir: i % 3 === 0 ? -1 : 1,
          hue: i % 4 === 0 ? "indigo" : "cyan",
        });
      }

      beams = list;
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildBeams(width, height);
    };

    resize();
    window.addEventListener("resize", resize);

    let lastTime = performance.now();

    const render = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const t = now * 0.001;

      // Fundo escuro com halo ambiente sutil no centro
      ctx.fillStyle = "#04080f";
      ctx.fillRect(0, 0, width, height);

      const ambient = ctx.createRadialGradient(
        width * 0.5,
        height * 0.45,
        40,
        width * 0.5,
        height * 0.45,
        Math.max(width, height) * 0.65
      );
      ambient.addColorStop(0, "rgba(6, 182, 212, 0.09)");
      ambient.addColorStop(0.45, "rgba(99, 102, 241, 0.045)");
      ambient.addColorStop(1, "rgba(4, 8, 15, 0)");
      ctx.fillStyle = ambient;
      ctx.fillRect(0, 0, width, height);

      // Grade tech bem discreta
      ctx.strokeStyle = "rgba(56, 189, 248, 0.045)";
      ctx.lineWidth = 1;
      for (let x = gridStep; x < width; x += gridStep) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let y = gridStep; y < height; y += gridStep) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      // Cruzamentos discretos pulsando suavemente
      for (let i = 0; i < 14; i++) {
        const col = ((i * 5 + 2) % Math.max(2, Math.floor(width / gridStep))) * gridStep;
        const row = ((i * 3 + 1) % Math.max(2, Math.floor(height / gridStep))) * gridStep;
        const alpha = 0.08 + 0.16 * (0.5 + 0.5 * Math.sin(t * 1.3 + i * 1.1));
        ctx.fillStyle = `rgba(56, 189, 248, ${alpha})`;
        ctx.beginPath();
        ctx.arc(col, row, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Filetes de energia deslizando sobre as linhas da grade
      for (const b of beams) {
        const span = b.axis === "x" ? width : height;
        b.pos += b.speed * b.dir * dt;
        if (b.dir === 1 && b.pos - b.length > span) b.pos = -20;
        if (b.dir === -1 && b.pos + b.length < 0) b.pos = span + 20;

        const fixed = b.lineIndex * gridStep;
        const x1 = b.axis === "x" ? b.pos - b.length * b.dir : fixed;
        const y1 = b.axis === "x" ? fixed : b.pos - b.length * b.dir;
        const x2 = b.axis === "x" ? b.pos : fixed;
        const y2 = b.axis === "x" ? fixed : b.pos;

        const baseRGB = b.hue === "indigo" ? "139, 92, 246" : "56, 189, 248";

        const grad = ctx.createLinearGradient(x1, y1, x2, y2);
        grad.addColorStop(0, `rgba(${baseRGB}, 0)`);
        grad.addColorStop(0.7, `rgba(${baseRGB}, 0.35)`);
        grad.addColorStop(1, "rgba(224, 242, 254, 0.85)");

        ctx.save();
        ctx.lineCap = "round";
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.restore();
      }

      animId = window.requestAnimationFrame(render);
    };

    animId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(animId);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-full h-full pointer-events-none z-0"
      aria-hidden="true"
    />
  );
}
