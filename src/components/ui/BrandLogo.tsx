"use client";

interface BrandLogoProps {
  size?: "sm" | "md" | "lg";
  showWordmark?: boolean;
  subtitle?: string;
}

const SIZE_MAP = {
  sm: "w-8 h-8",
  md: "w-11 h-11",
  lg: "w-14 h-14",
};

export function BrandLogo({ size = "md", showWordmark = false, subtitle }: BrandLogoProps) {
  return (
    <div className="inline-flex items-center gap-2.5 group select-none">
      <div
        className={`relative ${SIZE_MAP[size]} rounded-full bg-[#04080f] border border-cyan-400/35 flex items-center justify-center overflow-hidden shadow-[0_0_22px_rgba(34,211,238,0.25)] group-hover:border-cyan-300/70 group-hover:shadow-[0_0_32px_rgba(34,211,238,0.45)] transition-all duration-300`}
      >
        <img
          src={size === "lg" ? "/icon-512.png" : "/icon-192.png"}
          alt="R.A.G. Logo"
          className="w-full h-full object-cover scale-110 transition-transform duration-300 group-hover:scale-115"
        />
      </div>

      {showWordmark && (
        <div className="leading-tight">
          <div className="flex items-baseline gap-1.5">
            <span className="font-mono font-bold text-sm text-[#F5F5F5] tracking-wider group-hover:text-cyan-200 transition-colors">
              R.A.G.
            </span>
            <span className="font-mono text-[10px] text-cyan-400/70">v3.0</span>
          </div>
          {subtitle && (
            <span className="block font-mono text-[10px] text-zinc-500 tracking-wide">
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
