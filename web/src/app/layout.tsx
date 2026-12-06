import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: "Estoque Delfes — Controle & Reposição Inteligente",
  description:
    "Sistema de controle de estoque, separação de materiais, ordens de compra e reposição inteligente.",
  applicationName: "Estoque Delfes",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Estoque Delfes",
  },
  other: {
    "mobile-web-app-capable": "yes",
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover", // libera as áreas seguras (notch, barra de gestos) via env(safe-area-inset-*)
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#1D4ED8" },
    { media: "(prefers-color-scheme: dark)", color: "#0F172A" },
  ],
};

const scriptTema = `
(function() {
  try {
    var salvo = localStorage.getItem("estoque:tema");
    var escuro = salvo === "escuro" || (!salvo && window.matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.classList.toggle("dark", escuro);
  } catch (e) {}
})();
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: scriptTema }} />
      </head>
      <body className="bg-slate-50 text-slate-900 antialiased transition-colors dark:bg-slate-950 dark:text-slate-100">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
