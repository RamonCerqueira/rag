"use client";

import { Terminal, Circle } from "lucide-react";

interface TechTerminalProps {
  endpoint?: string;
  lines: string[];
  status?: string;
}

export function TechTerminal({
  endpoint = "rag://sistema.telemetria",
  lines,
  status = "SISTEMA OK · TUDO RODANDO",
}: TechTerminalProps) {
  return (
    <div className="rounded-xl border border-[#1C1C1C] bg-[#0A0A0A]/95 p-3.5 font-mono text-[11px] leading-relaxed shadow-tech-sm overflow-hidden select-none">
      {/* Terminal Title Bar */}
      <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-[#1C1C1C] text-[#8A8A8A]">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[#333333]" />
            <span className="w-2 h-2 rounded-full bg-[#333333]" />
            <span className="w-2 h-2 rounded-full bg-[#333333]" />
          </div>
          <span className="text-[#F5F5F5] font-semibold text-[10px] tracking-wider uppercase ml-1">
            {endpoint}
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-[10px] text-emerald-400 font-medium">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          <span>AO VIVO</span>
        </div>
      </div>

      {/* Terminal Log Output */}
      <div className="space-y-1 text-[#8A8A8A]">
        {lines.map((line, idx) => (
          <div key={idx} className="flex items-start gap-1.5">
            <span className="text-[#7C3AED] select-none">{">"}</span>
            <span className={line.includes("[!]") || line.includes("ATRASADA") ? "text-rose-400" : line.includes("[OK]") ? "text-emerald-300" : "text-[#CCCCCC]"}>
              {line}
            </span>
          </div>
        ))}
      </div>

      {/* Status Footer */}
      <div className="pt-2.5 mt-2 border-t border-[#1C1C1C] flex items-center justify-between text-[10px]">
        <span className="text-[#555555]">STATUS:</span>
        <span className="text-emerald-400 font-semibold tracking-wider">{status}</span>
      </div>
    </div>
  );
}
