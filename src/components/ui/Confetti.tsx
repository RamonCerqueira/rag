"use client";

import confetti from "canvas-confetti";

export function triggerTaskCelebration() {
  confetti({
    particleCount: 50,
    spread: 60,
    origin: { y: 0.8 },
    colors: ["#6366f1", "#06b6d4", "#10b981", "#8b5cf6"],
    disableForReducedMotion: true,
  });
}
