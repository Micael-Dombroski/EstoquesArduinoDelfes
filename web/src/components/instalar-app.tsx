"use client";

import { useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { Icone } from "@/components/icones";

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: "accepted" | "dismissed";
    platform: string;
  }>;
  prompt(): Promise<void>;
}

type Plataforma = "android" | "ios" | "desktop";

// Armazena o evento no escopo do módulo para não perder ao navegar entre /login e /
let promptDiferidoGlobal: BeforeInstallPromptEvent | null = null;
let instaladoGlobal = false;
const CHAVE_OCULTAR_PWA = "estoque:pwa_ocultar_instalacao";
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

function semInscricao() {
  return () => {};
}

// "standalone": rodando como app. "oculto": o usuário pediu para não ver mais o convite.
// "pronto": o navegador liberou a instalação em 1 clique. "web": aba comum do navegador.
function lerSnapshotPwa() {
  if (typeof window === "undefined") return "web";
  // Atalhos criados com --app (Linux) e PWAs no iOS nem sempre reportam "standalone".
  const modos = ["standalone", "minimal-ui", "fullscreen", "window-controls-overlay"];
  const emModoApp =
    instaladoGlobal ||
    modos.some((m) => window.matchMedia(`(display-mode: ${m})`).matches) ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (emModoApp) return "standalone";
  try {
    if (window.localStorage.getItem(CHAVE_OCULTAR_PWA) === "true") return "oculto";
  } catch {}
  if (promptDiferidoGlobal) return "pronto";
  return "web";
}

function detectarPlataformaCliente(): Plataforma {
  if (typeof navigator === "undefined") return "desktop";
  const ua = navigator.userAgent || "";
  const ehIos =
    /iPad|iPhone|iPod/i.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (ehIos) return "ios";
  if (/Android/i.test(ua)) return "android";
  return "desktop";
}

function lerContextoSeguroCliente(): boolean {
  if (typeof window === "undefined") return true;
  return window.isSecureContext;
}

function ocultarConviteInstalacao() {
  try {
    window.localStorage.setItem(CHAVE_OCULTAR_PWA, "true");
  } catch {}
  notificarOuvintes();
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

function IconeCompartilharIos() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="inline-block size-4 align-text-bottom text-blue-600 dark:text-blue-400"
    >
      <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
      <polyline points="16 6 12 2 8 6" />
      <line x1="12" y1="2" x2="12" y2="15" />
    </svg>
  );
}

export function BotaoInstalarApp({
  variante = "compacto",
}: {
  variante?: "compacto" | "menu" | "banner-mobile";
}) {
  const estadoPwa = useSyncExternalStore(inscreverPwa, lerSnapshotPwa, lerSnapshotServidor);
  const plataformaDetectada = useSyncExternalStore(
    semInscricao,
    detectarPlataformaCliente,
    () => "desktop" as Plataforma,
  );
  const contextoSeguro = useSyncExternalStore(semInscricao, lerContextoSeguroCliente, () => true);

  const [modalAberto, setModalAberto] = useState(false);
  const [abaPlataforma, setAbaPlataforma] = useState<Plataforma | null>(null);

  const plataformaAtiva: Plataforma = abaPlataforma ?? plataformaDetectada;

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
    setAbaPlataforma(null);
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

  // Já está usando como app (ou pediu para não ver o convite): não mostra nada.
  if (estadoPwa === "standalone" || estadoPwa === "oculto") return null;

  const modal =
    modalAberto && typeof document !== "undefined"
      ? createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-modal-pwa"
            className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-950/65 p-3 backdrop-blur-xs sm:items-center sm:p-4"
          >
            <div className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl sm:p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <LogoEstoque className="size-14" />
                  <div>
                    <span className="inline-block rounded-full bg-blue-100 px-2.5 py-0.5 text-[11px] font-semibold text-blue-800 dark:bg-blue-950/80 dark:text-blue-300">
                      Aplicativo (PWA)
                    </span>
                    <h3 id="titulo-modal-pwa" className="mt-0.5 text-lg font-bold">
                      Instalar Estoque Delfes
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Crie um atalho com ícone oficial na tela inicial e abra como aplicativo.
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

              {/* Seletor de dispositivo (auto-selecionado pela plataforma atual) */}
              <div
                role="tablist"
                aria-label="Escolher dispositivo"
                className="mt-4 grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800/80"
              >
                {(
                  [
                    { id: "android", rotulo: "Android" },
                    { id: "ios", rotulo: "iPhone / iPad" },
                    { id: "desktop", rotulo: "Computador" },
                  ] as const
                ).map((aba) => {
                  const ativa = plataformaAtiva === aba.id;
                  return (
                    <button
                      key={aba.id}
                      type="button"
                      role="tab"
                      aria-selected={ativa}
                      onClick={() => setAbaPlataforma(aba.id)}
                      className={`h-9 rounded-lg text-xs font-semibold transition-colors ${
                        ativa
                          ? "bg-white text-blue-700 shadow-xs dark:bg-slate-900 dark:text-blue-400"
                          : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                      }`}
                    >
                      {aba.rotulo}
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 space-y-3 text-sm">
                {plataformaAtiva === "android" && (
                  <>
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/50">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">
                        Adicionar atalho na Tela Inicial (Android)
                      </p>
                      <ol className="mt-2.5 space-y-2 text-xs text-slate-600 dark:text-slate-300">
                        <li className="flex gap-2">
                          <span className="grid size-5 shrink-0 place-items-center rounded-full bg-blue-100 font-bold text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                            1
                          </span>
                          <span>
                            Toque no menu{" "}
                            <strong className="rounded bg-slate-200 px-1.5 py-0.5 text-slate-900 dark:bg-slate-700 dark:text-white">
                              ⋮
                            </strong>{" "}
                            (três pontinhos) no canto superior direito do navegador (Chrome, Brave, Edge ou Samsung Internet).
                          </span>
                        </li>
                        <li className="flex gap-2">
                          <span className="grid size-5 shrink-0 place-items-center rounded-full bg-blue-100 font-bold text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                            2
                          </span>
                          <span>
                            Toque em{" "}
                            <strong className="text-blue-700 dark:text-blue-400">
                              Adicionar à tela inicial
                            </strong>{" "}
                            ou{" "}
                            <strong className="text-blue-700 dark:text-blue-400">
                              Instalar aplicativo
                            </strong>
                            .
                          </span>
                        </li>
                        <li className="flex gap-2">
                          <span className="grid size-5 shrink-0 place-items-center rounded-full bg-blue-100 font-bold text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                            3
                          </span>
                          <span>
                            Confirme tocando em <strong>Instalar</strong> ou <strong>Adicionar</strong>. O ícone do{" "}
                            <strong>Estoque Delfes</strong> aparecerá junto aos seus aplicativos!
                          </span>
                        </li>
                      </ol>
                    </div>

                    {!contextoSeguro && (
                      <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
                        <strong>Acesso via Wi-Fi local (HTTP):</strong> o Android libera o botão de 1 clique apenas em endereços{" "}
                        <code>https://</code>, mas usando{" "}
                        <strong>⋮ → Adicionar à tela inicial</strong> o atalho já é criado com o ícone oficial do Estoque Delfes.
                      </div>
                    )}
                  </>
                )}

                {plataformaAtiva === "ios" && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/50">
                    <p className="font-semibold text-slate-900 dark:text-slate-100">
                      Adicionar à Tela de Início (iPhone e iPad)
                    </p>
                    <ol className="mt-2.5 space-y-2.5 text-xs text-slate-600 dark:text-slate-300">
                      <li className="flex gap-2">
                        <span className="grid size-5 shrink-0 place-items-center rounded-full bg-blue-100 font-bold text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                          1
                        </span>
                        <span>
                          Abra esta página no <strong>Safari</strong> (ou toque em Compartilhar no Chrome) e toque no botão{" "}
                          <strong className="text-blue-700 dark:text-blue-400">
                            Compartilhar <IconeCompartilharIos />
                          </strong>{" "}
                          na barra do navegador.
                        </span>
                      </li>
                      <li className="flex gap-2">
                        <span className="grid size-5 shrink-0 place-items-center rounded-full bg-blue-100 font-bold text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                          2
                        </span>
                        <span>
                          Role a lista de opções para baixo e toque em{" "}
                          <strong className="text-blue-700 dark:text-blue-400">
                            Adicionar à Tela de Início
                          </strong>
                          .
                        </span>
                      </li>
                      <li className="flex gap-2">
                        <span className="grid size-5 shrink-0 place-items-center rounded-full bg-blue-100 font-bold text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                          3
                        </span>
                        <span>
                          Toque em <strong>Adicionar</strong> no canto superior direito. Ao abrir pelo ícone, o sistema roda em tela cheia como um aplicativo!
                        </span>
                      </li>
                    </ol>
                  </div>
                )}

                {plataformaAtiva === "desktop" && (
                  <>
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
                  </>
                )}
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    ocultarConviteInstalacao();
                    setModalAberto(false);
                  }}
                  className="h-10 rounded-lg px-3 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                >
                  Já uso como app, não mostrar mais
                </button>
                <button
                  type="button"
                  onClick={() => setModalAberto(false)}
                  className="h-10 rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  Entendi
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )
      : null;

  return (
    <>
      {variante === "banner-mobile" ? (
        <div className="mb-4 flex items-center gap-3 rounded-xl border border-blue-200/80 bg-blue-50/80 p-3 md:hidden dark:border-blue-900/60 dark:bg-blue-950/35">
          <LogoEstoque className="size-10" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
              Atalho na tela inicial
            </p>
            <p className="truncate text-xs text-slate-600 dark:text-slate-400">
              {estadoPwa === "pronto"
                ? "Instale com 1 toque como app"
                : "Abra o Estoque Delfes como aplicativo"}
            </p>
          </div>
          <button
            type="button"
            onClick={acionarInstalacao}
            className="h-9 shrink-0 rounded-lg bg-blue-700 px-3 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            {estadoPwa === "pronto" ? "Instalar" : "Criar atalho"}
          </button>
          <button
            type="button"
            onClick={ocultarConviteInstalacao}
            aria-label="Fechar convite de instalação"
            className="grid size-8 shrink-0 place-items-center rounded-lg text-slate-400 hover:bg-blue-100 hover:text-slate-700 dark:hover:bg-blue-900/50 dark:hover:text-slate-200"
          >
            ✕
          </button>
        </div>
      ) : variante === "menu" ? (
        <button
          type="button"
          onClick={acionarInstalacao}
          className="flex h-11 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-blue-700 dark:text-slate-200 dark:hover:bg-slate-800 dark:focus-visible:outline-blue-400"
        >
          <Icone nome="baixar" className="size-5 text-blue-700 dark:text-blue-400" />
          {plataformaDetectada === "desktop" ? "Instalar como aplicativo" : "Criar atalho no celular"}
        </button>
      ) : (
        <button
          type="button"
          onClick={acionarInstalacao}
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-blue-300 bg-blue-50 px-3 text-xs font-semibold text-blue-800 transition-colors hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300 dark:hover:bg-blue-900/60"
        >
          <LogoEstoque className="size-5" />
          <span>{estadoPwa === "pronto" ? "Instalar App (1 clique)" : "Instalar App"}</span>
        </button>
      )}
      {modal}
    </>
  );
}
