"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { useTema, type Tema } from "@/app/providers";
import { Icone, type NomeIcone } from "@/components/icones";
import { BotaoInstalarApp, LogoEstoque } from "@/components/instalar-app";
import {
  ROTULO_PERFIL,
  podeBaixarRetirada,
  podeGerenciarUsuarios,
  podeSolicitarCompra,
  podeVerFornecedores,
  useSessao,
} from "@/lib/auth";
import type { Usuario } from "@/lib/types";
import { usePedidosEntrada, useRecebimentos, useSaidasPendentes, useSugestoes } from "@/lib/hooks";

type Badge = "saida" | "reposicao" | "rascunho" | "nf";

type LinkNav = {
  href: string;
  rotulo: string;
  curto: string; // rótulo da barra inferior (cabe em ~70px)
  icone: NomeIcone;
  badge?: Badge;
  apenasCompras?: boolean;
  ocultoSolicitante?: boolean;
  apenasSupervisor?: boolean;
};

const LINKS: LinkNav[] = [
  { href: "/saida", rotulo: "Retirar material", curto: "Retirar", icone: "caixa", badge: "saida" },
  { href: "/", rotulo: "Reposição", curto: "Reposição", icone: "reposicao", badge: "reposicao", apenasCompras: true },
  { href: "/pedidos", rotulo: "Pedidos e OC", curto: "Pedidos", icone: "documento", badge: "rascunho", apenasCompras: true },
  { href: "/recebimento", rotulo: "Recebimento (OC / NF)", curto: "Recebimento", icone: "caminhao", badge: "nf", apenasCompras: true },
  { href: "/produtos", rotulo: "Produtos", curto: "Produtos", icone: "lista" },
  { href: "/fornecedores", rotulo: "Fornecedores", curto: "Fornecedores", icone: "predio", ocultoSolicitante: true },
  { href: "/exportar", rotulo: "Exportar planilhas", curto: "Exportar", icone: "baixar", ocultoSolicitante: true },
  { href: "/usuarios", rotulo: "Usuários", curto: "Usuários", icone: "usuarios", apenasSupervisor: true },
];

const TOM_BADGE: Record<Badge, string> = {
  saida: "bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300",
  reposicao: "bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300",
  rascunho: "bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300",
  nf: "bg-blue-100 text-blue-800 dark:bg-blue-950/80 dark:text-blue-300",
};

const FOCO =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 dark:focus-visible:outline-blue-400";

const ATIVO_LATERAL = "bg-blue-50 font-semibold text-blue-800 dark:bg-blue-950/50 dark:text-blue-200";
const INATIVO_LATERAL =
  "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200";

function IconeSol() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" className="size-4">
      <path d="M10 2a.75.75 0 0 1 .75.75v1.5a.75.75 0 0 1-1.5 0v-1.5A.75.75 0 0 1 10 2ZM10 15a.75.75 0 0 1 .75.75v1.5a.75.75 0 0 1-1.5 0v-1.5A.75.75 0 0 1 10 15ZM10 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM15.657 5.404a.75.75 0 1 0-1.06-1.06l-1.061 1.06a.75.75 0 0 0 1.06 1.06l1.06-1.06ZM6.464 14.596a.75.75 0 1 0-1.06-1.06l-1.06 1.06a.75.75 0 0 0 1.06 1.06l1.06-1.06ZM18 10a.75.75 0 0 1-.75.75h-1.5a.75.75 0 0 1 0-1.5h1.5A.75.75 0 0 1 18 10ZM5 10a.75.75 0 0 1-.75.75h-1.5a.75.75 0 0 1 0-1.5h1.5A.75.75 0 0 1 5 10ZM14.596 15.657a.75.75 0 0 0 1.06-1.06l-1.06-1.061a.75.75 0 1 0-1.06 1.06l1.06 1.06ZM5.404 6.464a.75.75 0 0 0 1.06-1.06l-1.06-1.06a.75.75 0 1 0-1.061 1.06l1.06 1.06Z" />
    </svg>
  );
}

function IconeLua() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" className="size-4">
      <path
        fillRule="evenodd"
        d="M7.455 2.004a.75.75 0 0 1 .26.77 7 7 0 0 0 9.958 7.967.75.75 0 0 1 1.067.853A8.5 8.5 0 1 1 6.647 1.921a.75.75 0 0 1 .808.083Z"
        clipRule="evenodd"
      />
    </svg>
  );
}

function iniciais(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return "?";
  const primeira = partes[0][0];
  const ultima = partes.length > 1 ? partes[partes.length - 1][0] : "";
  return (primeira + ultima).toUpperCase();
}

function Avatar({ nome }: { nome: string }) {
  return (
    <span
      aria-hidden="true"
      className="grid size-9 shrink-0 place-items-center rounded-full bg-blue-100 text-xs font-bold text-blue-800 dark:bg-blue-950 dark:text-blue-200"
    >
      {iniciais(nome)}
    </span>
  );
}

function rotuloDe(l: LinkNav, perfil?: Usuario["perfil"]) {
  return l.rotulo === "Retirar material" && perfil === "SOLICITANTE" ? "Solicitar material" : l.rotulo;
}

function curtoDe(l: LinkNav, perfil?: Usuario["perfil"]) {
  return l.curto === "Retirar" && perfil === "SOLICITANTE" ? "Solicitar" : l.curto;
}

function descreverQtd(rotulo: string, qtd: number) {
  return qtd > 0 ? `${rotulo}, ${qtd} pendente${qtd > 1 ? "s" : ""}` : rotulo;
}

function ItemLateral({ link, rotulo, ativo, qtd }: { link: LinkNav; rotulo: string; ativo: boolean; qtd: number }) {
  const tom = link.badge ? TOM_BADGE[link.badge] : "";
  return (
    <Link
      href={link.href}
      title={rotulo}
      aria-label={descreverQtd(rotulo, qtd)}
      aria-current={ativo ? "page" : undefined}
      className={`relative flex h-11 items-center justify-center gap-3 rounded-lg text-sm font-medium lg:justify-start lg:px-3 ${FOCO} ${
        ativo ? ATIVO_LATERAL : INATIVO_LATERAL
      }`}
    >
      {ativo && (
        <span aria-hidden="true" className="absolute inset-y-2 left-0 w-[3px] rounded-r bg-blue-700 dark:bg-blue-400" />
      )}
      <span className="relative">
        <Icone nome={link.icone} className="size-5" />
        {/* Trilho de ícones: o contador vira uma bolinha sobre o ícone */}
        {qtd > 0 && (
          <span
            aria-hidden="true"
            className={`absolute -top-2 -right-2.5 min-w-4 rounded-full px-1 text-center text-[10px] leading-4 font-semibold lg:hidden ${tom}`}
          >
            {qtd}
          </span>
        )}
      </span>
      <span className="hidden min-w-0 flex-1 truncate lg:block">{rotulo}</span>
      {qtd > 0 && (
        <span aria-hidden="true" className={`hidden rounded-full px-2 py-0.5 text-xs font-semibold lg:inline ${tom}`}>
          {qtd}
        </span>
      )}
    </Link>
  );
}

function ItemBarra({
  link,
  rotulo,
  curto,
  ativo,
  qtd,
}: {
  link: LinkNav;
  rotulo: string;
  curto: string;
  ativo: boolean;
  qtd: number;
}) {
  const tom = link.badge ? TOM_BADGE[link.badge] : "";
  return (
    <Link
      href={link.href}
      aria-label={descreverQtd(rotulo, qtd)}
      aria-current={ativo ? "page" : undefined}
      className={`relative flex h-16 min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium ${FOCO} ${
        ativo ? "text-blue-700 dark:text-blue-400" : "text-slate-600 dark:text-slate-400"
      }`}
    >
      {ativo && (
        <span aria-hidden="true" className="absolute inset-x-6 top-0 h-0.5 rounded-b bg-blue-700 dark:bg-blue-400" />
      )}
      <span className="relative">
        <Icone nome={link.icone} className="size-6" />
        {qtd > 0 && (
          <span
            aria-hidden="true"
            className={`absolute -top-1.5 -right-3 min-w-[18px] rounded-full px-1 text-center text-[10px] leading-[18px] font-semibold ${tom}`}
          >
            {qtd}
          </span>
        )}
      </span>
      <span className="max-w-full truncate px-1">{curto}</span>
    </Link>
  );
}

function SeletorTema({ tema, definirTema }: { tema: Tema; definirTema: (t: Tema) => void }) {
  const opcoes: { id: Tema; rotulo: string; icone: ReactNode }[] = [
    { id: "claro", rotulo: "Claro", icone: <IconeSol /> },
    { id: "escuro", rotulo: "Escuro", icone: <IconeLua /> },
  ];
  return (
    <div
      role="group"
      aria-label="Escolher tema"
      className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800"
    >
      {opcoes.map((o) => (
        <button
          key={o.id}
          type="button"
          onClick={() => definirTema(o.id)}
          aria-pressed={tema === o.id}
          className={`flex h-10 items-center justify-center gap-1.5 rounded-md text-sm font-medium transition-colors ${FOCO} ${
            tema === o.id
              ? "bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-slate-100"
              : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
          }`}
        >
          {o.icone}
          {o.rotulo}
        </button>
      ))}
    </div>
  );
}

type PainelContaProps = {
  usuario: Usuario;
  info: { nome: string; cor: string };
  tema: Tema;
  definirTema: (t: Tema) => void;
  onSair: () => void;
  children?: ReactNode; // telas extras (só na folha do celular)
};

// Conteúdo do menu da conta: perfil, tema, instalação e saída. Usado no popover (tablet/desktop) e na folha (celular).
function PainelConta({ usuario, info, tema, definirTema, onSair, children }: PainelContaProps) {
  return (
    <div className="divide-y divide-slate-200 dark:divide-slate-800">
      {children}
      <div className="flex items-start gap-3 px-3 py-3">
        <Avatar nome={usuario.nome} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{usuario.nome}</p>
          <p className="truncate text-xs text-slate-500 dark:text-slate-400">{usuario.email}</p>
          <span className={`mt-1.5 inline-block rounded-full px-2 py-0.5 text-[11px] font-medium ${info.cor}`}>
            {info.nome}
          </span>
        </div>
      </div>
      <div className="px-3 py-3">
        <p className="mb-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">Tema</p>
        <SeletorTema tema={tema} definirTema={definirTema} />
      </div>
      <div className="space-y-1 pt-2">
        <BotaoInstalarApp variante="menu" />
        <button
          type="button"
          onClick={onSair}
          className={`flex h-11 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40 ${FOCO}`}
        >
          <Icone nome="sair" className="size-5" />
          Trocar perfil / Sair
        </button>
      </div>
    </div>
  );
}

export function Nav() {
  const pathname = usePathname();
  const router = useRouter();
  const { tema, definirTema } = useTema();
  const { usuario, limparSessao } = useSessao();
  const temAcessoCompras = podeSolicitarCompra(usuario?.perfil);
  const temAcessoBaixaSaida = podeBaixarRetirada(usuario?.perfil);
  const { data: gruposSugestao = [] } = useSugestoes(temAcessoCompras);
  const { data: rascunhos = [] } = usePedidosEntrada("RASCUNHO", temAcessoCompras);
  const { data: pendentesNf = [] } = useRecebimentos("AGUARDANDO_NF", temAcessoCompras);
  const { data: saidasPendentes = [] } = useSaidasPendentes(temAcessoBaixaSaida);
  const [menuAberto, setMenuAberto] = useState(false);

  // Fecha com Esc; no celular trava a rolagem da página enquanto a folha está aberta.
  useEffect(() => {
    if (!menuAberto) return;
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuAberto(false);
    };
    window.addEventListener("keydown", aoTeclar);
    const anterior = document.body.style.overflow;
    if (window.matchMedia("(max-width: 767px)").matches) document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", aoTeclar);
      document.body.style.overflow = anterior;
    };
  }, [menuAberto]);

  const ativo = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));
  const linksVisiveis = LINKS.filter(
    (l) =>
      (!l.apenasCompras || podeSolicitarCompra(usuario?.perfil)) &&
      (!l.ocultoSolicitante || podeVerFornecedores(usuario?.perfil)) &&
      (!l.apenasSupervisor || podeGerenciarUsuarios(usuario?.perfil)),
  );
  const infoPerfil = usuario ? ROTULO_PERFIL[usuario.perfil] : null;

  const contagens: Record<Badge, number> = {
    saida: temAcessoBaixaSaida ? saidasPendentes.length : 0,
    reposicao: temAcessoCompras ? gruposSugestao.reduce((acc, g) => acc + g.itens.length, 0) : 0,
    rascunho: temAcessoCompras ? rascunhos.length : 0,
    nf: temAcessoCompras ? pendentesNf.length : 0,
  };
  const qtdDe = (l: LinkNav) => (l.badge ? contagens[l.badge] : 0);

  // Celular: 4 telas na barra + "Mais" (demais telas, perfil, tema e sair).
  const naBarra = linksVisiveis.slice(0, 4);
  const noMais = linksVisiveis.slice(4);
  const maisAtivo = menuAberto || noMais.some((l) => ativo(l.href));

  function sair() {
    setMenuAberto(false);
    limparSessao();
    router.push("/login");
  }

  return (
    <>
      {/* Tablet: trilho de ícones (64px). Desktop: barra lateral completa (256px). */}
      <aside
        aria-label="Menu lateral"
        className="fixed inset-y-0 left-0 z-30 hidden w-16 flex-col border-r border-slate-200 bg-white p-2 md:flex lg:w-64 lg:p-4 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="mb-3 flex items-center justify-center gap-2.5 py-1 lg:mb-4 lg:justify-start lg:px-2">
          <LogoEstoque className="size-9 lg:size-8" />
          <div className="hidden min-w-0 lg:block">
            <p className="truncate text-base leading-tight font-bold">Estoque Delfes</p>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">Controle & Reposição</p>
          </div>
        </div>

        <nav aria-label="Principal" className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto">
          {linksVisiveis.map((l) => (
            <ItemLateral key={l.href} link={l} rotulo={rotuloDe(l, usuario?.perfil)} ativo={ativo(l.href)} qtd={qtdDe(l)} />
          ))}
        </nav>

        {usuario && infoPerfil && (
          <div className="relative mt-3 border-t border-slate-200 pt-3 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setMenuAberto((v) => !v)}
              aria-haspopup="dialog"
              aria-expanded={menuAberto}
              title={`${usuario.nome} (${infoPerfil.nome})`}
              className={`flex w-full items-center justify-center gap-3 rounded-lg p-1.5 text-left hover:bg-slate-100 lg:justify-start lg:p-2 dark:hover:bg-slate-800 ${FOCO}`}
            >
              <Avatar nome={usuario.nome} />
              <span className="hidden min-w-0 flex-1 lg:block">
                <span className="block truncate text-sm font-semibold">{usuario.nome}</span>
                <span className="block truncate text-xs text-slate-500 dark:text-slate-400">{infoPerfil.nome}</span>
              </span>
              <Icone nome="chevron" className="hidden size-4 rotate-180 text-slate-400 lg:block" />
            </button>

            {menuAberto && (
              <>
                {/* O fundo transparente fecha o menu ao clicar fora (fica dentro do aside para respeitar o empilhamento) */}
                <button
                  type="button"
                  aria-label="Fechar menu da conta"
                  tabIndex={-1}
                  onClick={() => setMenuAberto(false)}
                  className="fixed inset-0 z-10 cursor-default"
                />
                <div
                  role="dialog"
                  aria-label="Conta e preferências"
                  className="absolute bottom-0 left-full z-20 ml-2 w-72 rounded-xl border border-slate-200 bg-white p-2 shadow-xl lg:ml-6 dark:border-slate-700 dark:bg-slate-900"
                >
                  <PainelConta
                    usuario={usuario}
                    info={infoPerfil}
                    tema={tema}
                    definirTema={definirTema}
                    onSair={sair}
                  />
                </div>
              </>
            )}
          </div>
        )}
      </aside>

      {/* Celular: barra inferior */}
      <nav
        aria-label="Principal"
        className="fixed inset-x-0 bottom-0 z-20 flex border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden dark:border-slate-800 dark:bg-slate-900"
      >
        {naBarra.map((l) => (
          <ItemBarra
            key={l.href}
            link={l}
            rotulo={rotuloDe(l, usuario?.perfil)}
            curto={curtoDe(l, usuario?.perfil)}
            ativo={ativo(l.href)}
            qtd={qtdDe(l)}
          />
        ))}
        <button
          type="button"
          onClick={() => setMenuAberto(true)}
          aria-haspopup="dialog"
          aria-expanded={menuAberto}
          className={`relative flex h-16 min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium ${FOCO} ${
            maisAtivo ? "text-blue-700 dark:text-blue-400" : "text-slate-600 dark:text-slate-400"
          }`}
        >
          {maisAtivo && (
            <span aria-hidden="true" className="absolute inset-x-6 top-0 h-0.5 rounded-b bg-blue-700 dark:bg-blue-400" />
          )}
          <Icone nome="mais" className="size-6" />
          <span>Mais</span>
        </button>
      </nav>

      {/* Celular: folha "Mais". A animação de entrada usa keyframes (sem transform fixo), para o
          modal de instalação aninhado continuar posicionado em relação à tela inteira. */}
      {menuAberto && usuario && infoPerfil && (
        <div className="md:hidden">
          <button
            type="button"
            aria-label="Fechar menu"
            tabIndex={-1}
            onClick={() => setMenuAberto(false)}
            className="fixed inset-0 z-40 bg-slate-950/50"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            className="animar-subir fixed inset-x-0 bottom-0 z-50 max-h-[85dvh] overflow-y-auto rounded-t-2xl border-t border-slate-200 bg-white px-2 pt-3 pb-[calc(0.5rem_+_env(safe-area-inset-bottom))] shadow-2xl dark:border-slate-800 dark:bg-slate-900"
          >
            <div aria-hidden="true" className="mx-auto mb-2 h-1 w-10 rounded-full bg-slate-300 dark:bg-slate-700" />
            <div className="mb-1 flex items-center justify-between pl-3">
              <p className="text-base font-semibold">Menu</p>
              <button
                type="button"
                autoFocus
                onClick={() => setMenuAberto(false)}
                aria-label="Fechar menu"
                className={`grid size-11 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 ${FOCO}`}
              >
                <Icone nome="fechar" className="size-5" />
              </button>
            </div>
            <PainelConta usuario={usuario} info={infoPerfil} tema={tema} definirTema={definirTema} onSair={sair}>
              {noMais.length > 0 && (
                <div className="space-y-1 pb-2">
                  {noMais.map((l) => {
                    const a = ativo(l.href);
                    return (
                      <Link
                        key={l.href}
                        href={l.href}
                        onClick={() => setMenuAberto(false)}
                        aria-current={a ? "page" : undefined}
                        className={`flex h-12 items-center gap-3 rounded-lg px-3 text-sm font-medium ${FOCO} ${
                          a ? ATIVO_LATERAL : INATIVO_LATERAL
                        }`}
                      >
                        <Icone nome={l.icone} className="size-5" />
                        {rotuloDe(l, usuario.perfil)}
                      </Link>
                    );
                  })}
                </div>
              )}
            </PainelConta>
          </div>
        </div>
      )}
    </>
  );
}
