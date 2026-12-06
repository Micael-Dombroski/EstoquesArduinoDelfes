"use client";

import { useEffect, useSyncExternalStore } from "react";
import { usePathname, useRouter } from "next/navigation";
import { BotaoInstalarApp } from "@/components/instalar-app";
import { Nav } from "@/components/nav";
import { podeGerenciarUsuarios, useSessao } from "@/lib/auth";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { autenticado, usuario } = useSessao();
  // Na hidratação a sessão ainda aparece como vazia (o servidor não lê o localStorage).
  // Sem esperar, um F5 ou a abertura do app instalado cairia sempre em /login.
  const hidratado = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  const rotaPermitidaSolicitante = pathname.startsWith("/saida") || pathname.startsWith("/produtos");
  const rotaExportacaoBloqueada = pathname.startsWith("/exportar") && !["ALMOXARIFADO", "COMPRAS", "SUPERVISOR"].includes(usuario?.perfil ?? "");
  const bloqueadoSolicitante = usuario?.perfil === "SOLICITANTE" && !rotaPermitidaSolicitante;
  const bloqueadoSupervisor = pathname.startsWith("/usuarios") && !podeGerenciarUsuarios(usuario?.perfil);
  const bloqueadoPorPerfil = bloqueadoSolicitante || bloqueadoSupervisor || rotaExportacaoBloqueada;

  useEffect(() => {
    if (!hidratado) return;
    if (!autenticado) {
      router.replace("/login");
    } else if (bloqueadoSolicitante) {
      router.replace("/saida");
    } else if (bloqueadoSupervisor) {
      router.replace("/");
    } else if (rotaExportacaoBloqueada) {
      router.replace("/saida");
    }
  }, [hidratado, autenticado, bloqueadoSolicitante, bloqueadoSupervisor, rotaExportacaoBloqueada, router]);

  if (!hidratado || !autenticado || bloqueadoPorPerfil) {
    return null;
  }

  // Menu lateral: 64px (só ícones) em tablet, 256px em telas largas. No celular a navegação é a barra inferior.
  // Cada tela escolhe a própria largura máxima (max-w-*); aqui o limite só impede linhas gigantes em monitores ultrawide.
  return (
    <div className="min-h-dvh md:pl-16 lg:pl-64">
      <Nav />
      <main className="mx-auto w-full max-w-7xl px-4 pt-5 pb-[calc(5.5rem_+_env(safe-area-inset-bottom))] md:px-8 md:pt-8 md:pb-10">
        <BotaoInstalarApp variante="banner-mobile" />
        {children}
      </main>
    </div>
  );
}
