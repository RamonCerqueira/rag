import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "#050505",
        surface: {
          DEFAULT: "#0A0A0A",
          elevated: "#111111",
          hover: "#151515",
        },
        border: {
          DEFAULT: "#1C1C1C",
          subtle: "rgba(255, 255, 255, 0.04)",
          strong: "rgba(255, 255, 255, 0.12)",
        },
        text: {
          primary: "#F5F5F5",
          secondary: "#8A8A8A",
          muted: "#555555",
        },
        accent: {
          DEFAULT: "#7C3AED",
          hover: "#6D28D9",
          subtle: "rgba(124, 58, 237, 0.12)",
          glow: "rgba(124, 58, 237, 0.25)",
        },
        tech: {
          emerald: "#10B981",
          amber: "#F59E0B",
          rose: "#EF4444",
          cyan: "#06B6D4",
          purple: "#7C3AED",
        }
      },
      fontFamily: {
        sans: [
          "Inter",
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "Roboto",
          "sans-serif",
        ],
        mono: [
          "JetBrains Mono",
          "ui-monospace",
          "SFMono-Regular",
          "Menlo",
          "Monaco",
          "Consolas",
          "monospace",
        ],
      },
      boxShadow: {
        "tech-sm": "0 1px 2px rgba(0, 0, 0, 0.8)",
        "accent-glow": "0 0 20px -2px rgba(124, 58, 237, 0.25)",
        "emerald-glow": "0 0 15px -2px rgba(16, 185, 129, 0.3)",
      },
      letterSpacing: {
        mono: "0.05em",
      },
    },
  },
  plugins: [],
};

export default config;
