import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AppShell } from "@/components/layout/AppShell";

export const metadata: Metadata = {
  title: "R.A.G. — Workspace para Equipes Dev & Freelancers",
  description:
    "Plataforma operacional multi-tenant para empresas, squads dev e freelancers: tasks, projetos, agenda, foco, portal do cliente e gestão de licenças.",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    title: "R.A.G. — Workspace para Equipes Dev & Freelancers",
    description:
      "Gerencie empresas, squads dev, tasks, foco, timesheet e portal público do cliente em um só lugar.",
    type: "website",
    locale: "pt_BR",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "R.A.G. Workspace" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "R.A.G. — Workspace para Equipes Dev & Freelancers",
    description: "Sistema operacional multi-tenant para squads dev e freelancers.",
    images: ["/og-image.png"],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "R.A.G.",
  },
};

export const viewport: Viewport = {
  themeColor: "#04080f",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR" className="dark">
      <body className="bg-[#050505] text-zinc-100 selection:bg-indigo-500 selection:text-white">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
