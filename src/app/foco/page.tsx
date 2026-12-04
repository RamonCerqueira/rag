"use client";

import { useState, useEffect, useRef, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { RAGStore, subscribeToStore } from "@/lib/storage";
import { Task, Project } from "@/types/rag.types";
import { 
  Play, 
  Pause, 
  CheckCircle2, 
  RotateCcw, 
  ArrowLeft,
  Volume2,
  VolumeX
} from "lucide-react";
import { triggerTaskCelebration } from "@/components/ui/Confetti";

// Web Audio API Focus Chime
function playFocusChime() {
  if (typeof window === "undefined") return;
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(587.33, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.3);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.5);
  } catch (err) {
    console.warn("Audio chime disabled", err);
  }
}

function FocusContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const initialTaskId = searchParams.get("taskId");
  const initialTitle = searchParams.get("title");

  const [targetMinutes, setTargetMinutes] = useState<number>(25);
  const [secondsRemaining, setSecondsRemaining] = useState<number>(25 * 60);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);

  const [focusTitle, setFocusTitle] = useState<string>(initialTitle ? decodeURIComponent(initialTitle) : "Sessão de Foco Livre");
  const [projectName, setProjectName] = useState<string>("GERAL");
  const [taskCode, setTaskCode] = useState<string>("FOCUS_0001");
  const [selectedTaskId, setSelectedTaskId] = useState<string>(initialTaskId || "");

  const [isFinished, setIsFinished] = useState<boolean>(false);
  const [completedMinutes, setCompletedMinutes] = useState<number>(0);

  const timerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    const allTasks = RAGStore.getTasks();
    const allProjects = RAGStore.getProjects();

    if (initialTaskId) {
      const found = allTasks.find((t) => t.id === initialTaskId);
      if (found) {
        setFocusTitle(found.title);
        setSelectedTaskId(found.id);
        const codeNum = found.id.replace(/[^0-9]/g, "").slice(-4) || "0842";
        setTaskCode(`TASK_${codeNum}`);
        if (found.projectId) {
          const p = allProjects.find((proj) => proj.id === found.projectId);
          if (p) setProjectName(p.name.toUpperCase());
        }
      }
    } else if (initialTitle) {
      setFocusTitle(decodeURIComponent(initialTitle));
    }
  }, [initialTaskId, initialTitle]);

  // Timer Tick
  useEffect(() => {
    if (isRunning) {
      timerRef.current = setInterval(() => {
        setSecondsRemaining((prev) => {
          if (prev <= 1) {
            clearInterval(timerRef.current!);
            handleComplete(true);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else if (timerRef.current) {
      clearInterval(timerRef.current);
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isRunning]);

  const handleStart = () => setIsRunning(true);
  const handlePause = () => setIsRunning(false);
  const handleReset = () => {
    setIsRunning(false);
    setSecondsRemaining(targetMinutes * 60);
  };

  const handleComplete = (reachedEnd = false) => {
    setIsRunning(false);
    if (timerRef.current) clearInterval(timerRef.current);

    const elapsedSeconds = targetMinutes * 60 - secondsRemaining;
    const elapsedMinutes = Math.max(1, Math.round(elapsedSeconds / 60));

    if (soundEnabled) playFocusChime();
    triggerTaskCelebration();

    RAGStore.saveFocusSession({
      title: focusTitle,
      durationMin: elapsedMinutes,
      startedAt: new Date().toISOString(),
      endedAt: new Date().toISOString(),
      presetType: targetMinutes === 25 ? "pomodoro" : "deep_work",
      isCompleted: true,
      taskId: selectedTaskId || undefined,
    });

    setCompletedMinutes(elapsedMinutes);
    setIsFinished(true);
  };

  // Format MM:SS
  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60).toString().padStart(2, "0");
    const s = (secs % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  };

  // Block progress meter calculation
  const totalBlocks = 20;
  const elapsedRatio = (targetMinutes * 60 - secondsRemaining) / (targetMinutes * 60);
  const filledBlocks = Math.min(totalBlocks, Math.round(elapsedRatio * totalBlocks));
  const blockMeter = "█".repeat(filledBlocks) + "░".repeat(Math.max(0, totalBlocks - filledBlocks));

  // 1. Finished State
  if (isFinished) {
    return (
      <div className="max-w-md mx-auto py-20 text-center space-y-6 font-mono select-none">
        <div className="text-emerald-400 text-sm tracking-widest uppercase">
          R.A.G. // FOCUS COMPLETE
        </div>
        <div className="py-4 border-y border-[#1C1C1C] space-y-2">
          <span className="text-4xl font-extrabold text-[#F5F5F5] block">
            {completedMinutes} MINUTOS
          </span>
          <p className="text-xs text-[#8A8A8A]">
            ✓ {taskCode} · {focusTitle}
          </p>
        </div>
        <div className="flex justify-center gap-3 pt-2">
          <button
            onClick={() => {
              setIsFinished(false);
              setSecondsRemaining(targetMinutes * 60);
            }}
            className="px-5 py-2 rounded-lg bg-[#111111] hover:bg-[#161616] text-[#F5F5F5] text-xs font-semibold border border-[#1C1C1C]"
          >
            [ REPEAT SESSION ]
          </button>
          <button
            onClick={() => router.push("/dashboard")}
            className="px-5 py-2 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-semibold"
          >
            [ RETURN TO DASHBOARD ]
          </button>
        </div>
      </div>
    );
  }

  // 2. Immersive Tech Focus Cockpit (Section 12 Layout)
  return (
    <div className="max-w-xl mx-auto py-10 space-y-8 font-mono select-none">
      {/* Top Cockpit Header */}
      <div className="flex items-center justify-between text-xs text-[#555555]">
        <button
          onClick={() => router.back()}
          className="inline-flex items-center gap-1 hover:text-[#F5F5F5] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          VOLTAR
        </button>

        <span className="text-[11px] tracking-widest uppercase text-[#8A8A8A]">
          R.A.G. // MODO FOCO
        </span>

        <button
          onClick={() => setSoundEnabled(!soundEnabled)}
          className="hover:text-[#F5F5F5] transition-colors"
          title="Ativar/Desativar Som"
        >
          {soundEnabled ? <Volume2 className="w-4 h-4 text-[#7C3AED]" /> : <VolumeX className="w-4 h-4 text-[#555555]" />}
        </button>
      </div>

      {/* Seletor rápido das minhas tasks atribuídas */}
      {!isRunning && (
        <div className="rounded-xl border border-[#1C1C1C] bg-[#0A0A0A] p-3">
          <select
            value={selectedTaskId}
            onChange={(e) => {
              const id = e.target.value;
              setSelectedTaskId(id);
              if (!id) {
                setFocusTitle("Sessão de Foco Livre");
                setProjectName("GERAL");
                setTaskCode("FOCUS_0001");
                return;
              }
              const found = RAGStore.getTasks().find((t) => t.id === id);
              if (found) {
                setFocusTitle(found.title);
                const codeNum = found.id.replace(/[^0-9]/g, "").slice(-4) || "0842";
                setTaskCode(`TASK_${codeNum}`);
                const proj = RAGStore.getProjects().find((p) => p.id === found.projectId);
                setProjectName(proj ? proj.name.toUpperCase() : "GERAL");
              }
            }}
            className="w-full bg-[#050505] border border-[#1C1C1C] rounded-lg px-3 py-2 text-xs text-zinc-200 focus:outline-none focus:border-[#7C3AED]"
          >
            <option value="">Sessão de Foco Livre (ou escolha uma task atribuída a você)</option>
            {RAGStore.getTasks()
              .filter(
                (t) =>
                  t.status !== "CONCLUIDO" &&
                  t.status !== "ARQUIVADO" &&
                  (!t.assigneeId || t.assigneeId === RAGStore.getUser().id)
              )
              .map((t) => (
                <option key={t.id} value={t.id}>
                  [{t.priority}] {t.title}
                </option>
              ))}
          </select>
        </div>
      )}

      {/* Main Focus Panel */}
      <div className="rounded-2xl border border-[#1C1C1C] bg-[#0A0A0A] p-8 sm:p-12 text-center space-y-8 shadow-tech-sm relative overflow-hidden">
        {/* Project Tag */}
        <div className="space-y-1">
          <span className="text-[11px] font-bold tracking-widest uppercase text-[#7C3AED] block">
            {projectName}
          </span>
          <h2 className="text-base sm:text-lg font-bold text-[#F5F5F5]">
            {focusTitle}
          </h2>
          <span className="text-[10px] text-[#555555] block">
            ID: {taskCode}
          </span>
        </div>

        {/* Big Monospace Timer */}
        <div className="py-2 border-y border-[#1C1C1C]">
          <div className="text-6xl sm:text-7xl font-extrabold text-[#F5F5F5] tracking-tight">
            {formatTime(secondsRemaining)}
          </div>
        </div>

        {/* Monospace Block Meter (Requested: ██████████████████░░) */}
        <div className="space-y-1">
          <div className="text-sm tracking-widest text-[#7C3AED]">
            {blockMeter}
          </div>
          <div className="flex justify-between text-[10px] text-[#555555] pt-1">
            <span>DECORRIDO: {Math.round(elapsedRatio * 100)}%</span>
            <span>META: {targetMinutes}M</span>
          </div>
        </div>

        {/* Controles [ PAUSAR ] [ FINALIZAR ] */}
        <div className="flex items-center justify-center gap-3 pt-2">
          {!isRunning ? (
            <button
              onClick={handleStart}
              className="px-6 py-2.5 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold tracking-wider transition-all"
            >
              [ INICIAR FOCO ]
            </button>
          ) : (
            <button
              onClick={handlePause}
              className="px-6 py-2.5 rounded-lg bg-[#111111] hover:bg-[#161616] text-amber-400 border border-amber-500/30 text-xs font-bold tracking-wider transition-all"
            >
              [ PAUSAR ]
            </button>
          )}

          <button
            onClick={() => handleComplete(false)}
            className="px-6 py-2.5 rounded-lg bg-[#111111] hover:bg-[#161616] text-[#F5F5F5] hover:text-emerald-400 border border-[#1C1C1C] hover:border-emerald-500/40 text-xs font-bold tracking-wider transition-all"
          >
            [ FINALIZAR ]
          </button>

          <button
            onClick={handleReset}
            className="p-2.5 rounded-lg bg-[#111111] hover:bg-[#161616] text-[#555555] hover:text-white border border-[#1C1C1C] transition-colors"
            title="Resetar"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Seletor de Duração */}
      {!isRunning && (
        <div className="flex items-center justify-center gap-2 text-xs">
          <button
            onClick={() => {
              setTargetMinutes(25);
              setSecondsRemaining(25 * 60);
            }}
            className={`px-3 py-1.5 rounded-lg border transition-colors ${
              targetMinutes === 25
                ? "bg-[#111111] border-[#7C3AED] text-white"
                : "border-[#1C1C1C] text-[#555555] hover:text-[#8A8A8A]"
            }`}
          >
            25M POMODORO
          </button>
          <button
            onClick={() => {
              setTargetMinutes(50);
              setSecondsRemaining(50 * 60);
            }}
            className={`px-3 py-1.5 rounded-lg border transition-colors ${
              targetMinutes === 50
                ? "bg-[#111111] border-[#7C3AED] text-white"
                : "border-[#1C1C1C] text-[#555555] hover:text-[#8A8A8A]"
            }`}
          >
            50M DEEP WORK
          </button>
        </div>
      )}
    </div>
  );
}

export default function FocoPage() {
  return (
    <Suspense fallback={<div className="text-center py-20 font-mono text-xs text-[#555555]">CARREGANDO MODO FOCO...</div>}>
      <FocusContent />
    </Suspense>
  );
}
