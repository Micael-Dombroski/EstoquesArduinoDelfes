"use client";

import { useState, useSyncExternalStore } from "react";
import { toast } from "sonner";

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: "accepted" | "dismissed";
    platform: string;
  }>;
  prompt(): Promise<void>;
}

// Armazena o evento no escopo do módulo para não perder ao navegar entre /login e /
let promptDiferidoGlobal: BeforeInstallPromptEvent | null = null;
let instaladoGlobal = false;
const ouvintes = new Set<() => void>();

function notificarOuvintes() {
  for (const cb of ouvintes) cb();
}

if (typeof window !== "undefined") {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    promptDiferidoGlobal = e as BeforeInstallPromptEvent;
    notificarOuvintes();
  });

  window.addEventListener("appinstalled", () => {
    promptDiferidoGlobal = null;
    instaladoGlobal = true;
    notificarOuvintes();
    toast.success("Aplicativo Estoque Delfes instalado com sucesso!");
  });
}

function inscreverPwa(cb: () => void) {
  ouvintes.add(cb);
  return () => {
    ouvintes.delete(cb);
  };
}

function lerSnapshotPwa() {
  if (typeof window === "undefined") return "web";
  const emStandalone =
    instaladoGlobal ||
    window.matchMedia("(display-mode: standalone)").matches ||
    window.matchMedia("(display-mode: window-controls-overlay)").matches;
  if (emStandalone) return "standalone";
  if (promptDiferidoGlobal) return "pronto";
  return "web";
}

function lerSnapshotServidor() {
  return "web";
}

/**
 * Ícone vetorial chamativo do Sistema de Estoque (Cubo 3D isométrico de caixa de estoque
 * com código de barras, trilhas de circuito eletrônico e selo verde de verificação).
 */
export function LogoEstoque({ className = "size-9" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 512 512"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 drop-shadow-xs ${className}`}
    >
      <defs>
        <linearGradient id="logoBg" x1="0" y1="0" x2="512" y2="512" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1E40AF" />
          <stop offset="55%" stopColor="#1D4ED8" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>
        <linearGradient id="logoTop" x1="128" y1="110" x2="384" y2="250" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FBBF24" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
        <linearGradient id="logoLeft" x1="112" y1="190" x2="256" y2="410" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
        <linearGradient id="logoRight" x1="256" y1="190" x2="400" y2="410" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#D97706" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
      </defs>

      <rect width="512" height="512" rx="116" fill="url(#logoBg)" />
      <rect
        x="14"
        y="14"
        width="484"
        height="484"
        rx="104"
        stroke="#60A5FA"
        strokeOpacity="0.32"
        strokeWidth="8"
      />

      {/* Trilhas de circuito */}
      <g stroke="#38BDF8" strokeOpacity="0.45" strokeWidth="8" strokeLinecap="round">
        <path d="M74 140 H122 L146 164" />
        <circle cx="70" cy="140" r="12" fill="#38BDF8" fillOpacity="0.6" stroke="none" />
        <path d="M438 140 H390 L366 164" />
        <circle cx="442" cy="140" r="12" fill="#38BDF8" fillOpacity="0.6" stroke="none" />
      </g>

      {/* Caixa 3D Isométrica */}
      <polygon points="256,96 410,178 256,260 102,178" fill="url(#logoTop)" />
      <path
        d="M179 137 L333 219"
        stroke="#FEF3C7"
        strokeWidth="28"
        strokeLinecap="round"
        strokeOpacity="0.9"
      />
      <polygon points="102,178 256,260 256,424 102,342" fill="url(#logoLeft)" />
      <polygon points="410,178 256,260 256,424 410,342" fill="url(#logoRight)" />

      {/* Etiqueta de código de barras */}
      <g transform="translate(138, 258) skewY(27)">
        <rect x="0" y="0" width="78" height="50" rx="8" fill="#FFFBEB" />
        <rect x="12" y="10" width="7" height="30" fill="#1E293B" />
        <rect x="25" y="10" width="11" height="30" fill="#1E293B" />
        <rect x="42" y="10" width="6" height="30" fill="#1E293B" />
        <rect x="54" y="10" width="12" height="30" fill="#1E293B" />
      </g>

      <path
        d="M102 178 L256 260 L410 178"
        stroke="#FEF3C7"
        strokeWidth="7"
        strokeLinejoin="round"
        strokeOpacity="0.75"
      />
      <path d="M256 260 V424" stroke="#FEF3C7" strokeWidth="7" strokeLinecap="round" strokeOpacity="0.65" />

      {/* Badge Check Esmeralda */}
      <circle cx="390" cy="382" r="72" fill="#0F172A" />
      <circle cx="390" cy="382" r="58" fill="#10B981" />
      <path
        d="M362 382 L381 401 L419 363"
        stroke="#FFFFFF"
        strokeWidth="16"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function BotaoInstalarApp({ variante = "sidebar" }: { variante?: "sidebar" | "compacto" }) {
  const estadoPwa = useSyncExternalStore(inscreverPwa, lerSnapshotPwa, lerSnapshotServidor);
  const [modalAberto, setModalAberto] = useState(false);

  async function acionarInstalacao() {
    if (promptDiferidoGlobal) {
      try {
        await promptDiferidoGlobal.prompt();
        const escolha = await promptDiferidoGlobal.userChoice;
        if (escolha.outcome === "accepted") {
          promptDiferidoGlobal = null;
          notificarOuvintes();
        }
        return;
      } catch {
        // Se falhar, abre o modal explicativo
      }
    }
    setModalAberto(true);
  }

  function copiarComandoAtalhoLinux() {
    const origemUrl = typeof window !== "undefined" ? window.location.origin : "http://localhost:3001";
    const comando = `mkdir -p ~/.local/share/applications ~/.local/share/icons && curl -s ${origemUrl}/icon.svg -o ~/.local/share/icons/estoque-delfes.svg && cat << 'EOF' > ~/.local/share/applications/estoque-delfes.desktop
[Desktop Entry]
Version=1.0
Type=Application
Name=Estoque Delfes
Comment=Controle de Estoque e Reposição Inteligente
Exec=sh -c 'for b in google-chrome brave-browser chromium microsoft-edge xdg-open; do command -v $b >/dev/null && exec $b --app=${origemUrl}; done'
Icon=estoque-delfes
Terminal=false
Categories=Office;Utility;
StartupWMClass=localhost
EOF
chmod +x ~/.local/share/applications/estoque-delfes.desktop && cp ~/.local/share/applications/estoque-delfes.desktop ~/Área\\ de\\ Trabalho/ 2>/dev/null || cp ~/.local/share/applications/estoque-delfes.desktop ~/Desktop/ 2>/dev/null || true`;

    navigator.clipboard.writeText(comando);
    toast.success("Comando copiado! Cole no terminal para criar o ícone na Área de Trabalho e no Menu.");
  }

  if (estadoPwa === "standalone") {
    if (variante === "compacto") {
      return (
        <span className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 text-xs font-medium text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
          <span className="size-2 rounded-full bg-emerald-500" />
          Modo App
        </span>
      );
    }
    return (
      <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">
        <span className="size-2 shrink-0 rounded-full bg-emerald-500" />
        <span className="font-medium">App Desktop Ativo</span>
      </div>
    );
  }

  return (
    <>
      {variante === "compacto" ? (
        <button
          type="button"
          onClick={acionarInstalacao}
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-blue-300 bg-blue-50 px-3 text-xs font-semibold text-blue-800 transition-colors hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300 dark:hover:bg-blue-900/60"
        >
          <LogoEstoque className="size-5" />
          <span>{estadoPwa === "pronto" ? "Instalar App (1 clique)" : "Instalar App"}</span>
        </button>
      ) : (
        <div className="rounded-lg border border-blue-200/80 bg-gradient-to-br from-blue-50/90 to-slate-50 p-2.5 dark:border-blue-900/50 dark:from-blue-950/40 dark:to-slate-900">
          <div className="flex items-center gap-2.5">
            <LogoEstoque className="size-9" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                App Estoque Delfes
              </p>
              <p className="truncate text-[11px] text-slate-600 dark:text-slate-400">
                {estadoPwa === "pronto"
                  ? "Pronto para instalar com 1 clique"
                  : "Acesso rápido na área de trabalho"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={acionarInstalacao}
            className="mt-2 flex h-8 w-full items-center justify-center gap-1.5 rounded-md bg-blue-700 px-3 text-xs font-semibold text-white transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            <svg viewBox="0 0 20 20" fill="currentColor" className="size-3.5">
              <path d="M10.75 2.75a.75.75 0 0 0-1.5 0v8.614L6.295 8.235a.75.75 0 1 0-1.09 1.03l4.25 4.5a.75.75 0 0 0 1.09 0l4.25-4.5a.75.75 0 0 0-1.09-1.03l-2.955 3.129V2.75Z" />
              <path d="M3.5 12.75a.75.75 0 0 0-1.5 0v2.5A2.75 2.75 0 0 0 4.75 18h10.5A2.75 2.75 0 0 0 18 15.25v-2.5a.75.75 0 0 0-1.5 0v2.5c0 .69-.56 1.25-1.25 1.25H4.75c-.69 0-1.25-.56-1.25-1.25v-2.5Z" />
            </svg>
            <span>Instalar como Aplicativo</span>
          </button>
        </div>
      )}

      {/* Modal de instalação guiada com preview do ícone */}
      {modalAberto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="titulo-modal-pwa"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <LogoEstoque className="size-14" />
                <div>
                  <span className="inline-block rounded-full bg-blue-100 px-2.5 py-0.5 text-[11px] font-semibold text-blue-800 dark:bg-blue-950/80 dark:text-blue-300">
                    Web App Desktop (PWA)
                  </span>
                  <h3 id="titulo-modal-pwa" className="mt-0.5 text-lg font-bold">
                    Instalar Estoque Delfes
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Abra direto da Área de Trabalho em janela exclusiva, sem barra de endereço.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalAberto(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                aria-label="Fechar"
              >
                ✕
              </button>
            </div>

            <div className="mt-5 space-y-3 text-sm">
              {/* Opção 1: Pelo Navegador (Chrome / Brave / Edge) */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/50">
                <p className="font-semibold text-slate-900 dark:text-slate-100">
                  Opção 1 — Instalar pelo navegador (Chrome, Brave ou Edge)
                </p>
                <ol className="mt-2 list-inside list-decimal space-y-1 text-xs text-slate-600 dark:text-slate-300">
                  <li>
                    Olhe no canto direito da <strong>barra de endereço</strong> (ao lado da estrela de favoritos) e clique no ícone{" "}
                    <strong className="text-blue-700 dark:text-blue-400">Instalar Estoque Delfes</strong> (computador com setinha).
                  </li>
                  <li>
                    Ou abra o menu do navegador (<strong>⋮</strong> ou <strong>☰</strong>) →{" "}
                    <strong>Salvar e compartilhar</strong> → <strong>Instalar página como app...</strong>
                  </li>
                </ol>
              </div>

              {/* Opção 2: Criar Atalho Nativo no Linux (Área de Trabalho e Menu de Aplicativos) */}
              <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-4 dark:border-blue-900/50 dark:bg-blue-950/25">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-slate-900 dark:text-slate-100">
                    Opção 2 — Criar ícone direto na Área de Trabalho (Linux)
                  </p>
                  <button
                    type="button"
                    onClick={copiarComandoAtalhoLinux}
                    className="h-8 rounded-lg bg-blue-700 px-3 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                  >
                    Copiar comando de atalho
                  </button>
                </div>
                <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
                  Cria automaticamente o aplicativo <strong>Estoque Delfes</strong> com o ícone oficial na sua Área de Trabalho e no Menu de Aplicativos do sistema, abrindo em modo janela dedicada (<code>--app</code>).
                </p>
              </div>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setModalAberto(false)}
                className="h-10 rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                Concluído
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
