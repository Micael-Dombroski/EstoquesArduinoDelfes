"use client";

import { useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Icone } from "@/components/icones";
import { api } from "@/lib/api";
import { podeEditarEstoqueMinimo, useSessao } from "@/lib/auth";
import { mensagemDeErro } from "@/lib/errors";
import { casaBusca, fmt, semaforo, type Semaforo } from "@/lib/format";
import { useAnaliseReposicaoCompleta, useProdutos } from "@/lib/hooks";
import type { Produto } from "@/lib/types";

const ROTULO: Record<Semaforo, { texto: string; classe: string; barra: string }> = {
  critico: {
    texto: "Crítico",
    classe: "bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300",
    barra: "bg-red-500",
  },
  atencao: {
    texto: "Atenção",
    classe: "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
    barra: "bg-amber-500",
  },
  ok: {
    texto: "Ok",
    classe: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
    barra: "bg-emerald-500",
  },
};

const ORDEM_SITUACAO: Record<Semaforo, number> = { critico: 0, atencao: 1, ok: 2 };

type Filtro = "todos" | Semaforo;
type Ordem = "situacao" | "nome" | "codigo";
type Linha = { p: Produto; sit: Semaforo };

const FILTROS: { id: Filtro; rotulo: string; ponto?: string }[] = [
  { id: "todos", rotulo: "Todos" },
  { id: "critico", rotulo: "Crítico", ponto: "bg-red-500" },
  { id: "atencao", rotulo: "Atenção", ponto: "bg-amber-500" },
  { id: "ok", rotulo: "Ok", ponto: "bg-emerald-500" },
];

const COLATOR = { sensitivity: "base" } as const;

// Quanto do estoque mínimo o saldo cobre (menor = mais perto de faltar). Sem mínimo, nunca "falta".
function cobertura(p: Produto): number {
  const minimo = Number(p.pontoReposicao);
  return minimo > 0 ? Number(p.saldoAtual) / minimo : Infinity;
}

function fmtDias(n: number): string {
  if (n < 1) return "menos de 1 dia";
  const r = Math.round(n);
  return `${r.toLocaleString("pt-BR")} ${r === 1 ? "dia" : "dias"}`;
}

// A barra vai de 0 a 2x o estoque mínimo; o traço no meio marca o mínimo.
function BarraCobertura({ p, sit }: { p: Produto; sit: Semaforo }) {
  const saldo = Number(p.saldoAtual);
  const minimo = Number(p.pontoReposicao);
  const pct = minimo > 0 ? Math.min(saldo / (minimo * 2), 1) * 100 : saldo > 0 ? 100 : 0;
  return (
    <div
      aria-hidden="true"
      title={`Saldo ${fmt(p.saldoAtual)} ${p.unidade}, estoque mínimo ${fmt(p.pontoReposicao)} ${p.unidade}`}
      className="relative h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"
    >
      <div className={`h-full rounded-full ${ROTULO[sit].barra}`} style={{ width: `${saldo > 0 ? Math.max(pct, 4) : 0}%` }} />
      {minimo > 0 && <div className="absolute inset-y-0 left-1/2 w-px bg-slate-600/70 dark:bg-slate-200/70" />}
    </div>
  );
}

function Situacao({ sit }: { sit: Semaforo }) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap ${ROTULO[sit].classe}`}>
      {ROTULO[sit].texto}
    </span>
  );
}

type Edicao = {
  editandoId: number | null;
  valor: string;
  setValor: (v: string) => void;
  iniciar: (id: number, atual: string) => void;
  cancelar: () => void;
  salvar: (id: number) => void;
  salvando: boolean;
};

// Estoque mínimo: texto (só leitura) ou botão que vira campo de edição. O mesmo componente serve à tabela e aos cards.
function MinimoCampo({
  p,
  podeEditar,
  ed,
  sugerido,
  alinhar,
}: {
  p: Produto;
  podeEditar: boolean;
  ed: Edicao;
  sugerido?: string;
  alinhar: "direita" | "esquerda";
}) {
  const atual = `${fmt(p.pontoReposicao)} ${p.unidade}`;

  if (!podeEditar) {
    return <span className="text-slate-600 dark:text-slate-400">{atual}</span>;
  }

  if (ed.editandoId === p.id) {
    return (
      <div className={`flex flex-col gap-1.5 ${alinhar === "direita" ? "items-end" : "items-start"}`}>
        <div className="flex flex-wrap items-center gap-2">
          <input
            inputMode="decimal"
            autoFocus
            aria-label={`Novo estoque mínimo de ${p.nome}`}
            value={ed.valor}
            onChange={(e) => ed.setValor(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") ed.salvar(p.id);
              else if (e.key === "Escape") ed.cancelar();
            }}
            className="h-10 w-24 rounded-md border border-blue-500 bg-white px-2 text-right text-sm tabular-nums dark:bg-slate-950 dark:text-slate-100"
          />
          <span className="text-sm text-slate-500 dark:text-slate-400">{p.unidade}</span>
          <button
            type="button"
            disabled={ed.salvando}
            onClick={() => ed.salvar(p.id)}
            className="h-10 rounded-md bg-blue-700 px-3 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            Salvar
          </button>
          <button
            type="button"
            onClick={ed.cancelar}
            className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
          >
            Cancelar
          </button>
        </div>
        {sugerido && Number(sugerido) !== Number(ed.valor) && (
          <button
            type="button"
            onClick={() => ed.setValor(String(Number(sugerido)))}
            className="min-h-8 text-xs text-blue-700 hover:underline dark:text-blue-400"
          >
            Usar sugerido pelo consumo ({fmt(sugerido)} {p.unidade})
          </button>
        )}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => ed.iniciar(p.id, p.pontoReposicao)}
      aria-label={`Editar estoque mínimo de ${p.nome}. Atual: ${atual}`}
      title="Clique para editar o estoque mínimo"
      className="group inline-flex h-10 items-center gap-2 rounded-md border border-dashed border-slate-300 px-2.5 text-sm text-slate-800 tabular-nums hover:border-blue-500 hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-blue-700 dark:border-slate-600 dark:text-slate-200 dark:hover:border-blue-400 dark:hover:bg-blue-950/40 dark:focus-visible:outline-blue-400"
    >
      <span>{atual}</span>
      <Icone nome="lapis" className="size-4 text-slate-400 group-hover:text-blue-600 dark:group-hover:text-blue-400" />
    </button>
  );
}

const CAMPO =
  "h-12 w-full rounded-lg border border-slate-300 bg-white text-base focus-visible:outline-2 focus-visible:outline-blue-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus-visible:outline-blue-400 md:text-sm";

export default function ProdutosPage() {
  const qc = useQueryClient();
  const { usuario } = useSessao();
  const podeEditarMinimo = podeEditarEstoqueMinimo(usuario?.perfil);

  const { data: produtos = [], isLoading, isError, error } = useProdutos();
  const { data: gruposAnalise = [] } = useAnaliseReposicaoCompleta(podeEditarMinimo);
  const [termo, setTermo] = useState("");
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [ordem, setOrdem] = useState<Ordem>("situacao");

  // Estado de edição inline do estoque mínimo (pontoReposicao)
  const [editandoId, setEditandoId] = useState<number | null>(null);
  const [valorMinimo, setValorMinimo] = useState("");

  const analise = useMemo(() => {
    const sugeridos = new Map<number, string>();
    const dias = new Map<number, number>();
    for (const g of gruposAnalise) {
      for (const item of g.itens) {
        if (item.pontoSugerido && Number(item.pontoSugerido) > 0) {
          sugeridos.set(item.produtoId, String(item.pontoSugerido));
        }
        if (item.diasRestantes != null && item.diasRestantes !== "" && Number.isFinite(Number(item.diasRestantes))) {
          dias.set(item.produtoId, Number(item.diasRestantes));
        }
      }
    }
    return { sugeridos, dias };
  }, [gruposAnalise]);
  const temDias = analise.dias.size > 0;

  // Produtos ativos que batem com a busca; os contadores dos filtros partem daqui.
  const base = useMemo<Linha[]>(
    () =>
      produtos
        .filter((p) => p.ativo && casaBusca(termo, p.nome, p.codigo, p.marca))
        .map((p) => ({ p, sit: semaforo(p.saldoAtual, p.pontoReposicao) })),
    [produtos, termo],
  );

  const contagens = useMemo(() => {
    const c: Record<Filtro, number> = { todos: base.length, critico: 0, atencao: 0, ok: 0 };
    for (const l of base) c[l.sit] += 1;
    return c;
  }, [base]);

  const lista = useMemo(() => {
    const filtrados = filtro === "todos" ? base : base.filter((l) => l.sit === filtro);
    const porNome = (a: Linha, b: Linha) => a.p.nome.localeCompare(b.p.nome, "pt-BR", COLATOR);
    const porCodigo = (a: Linha, b: Linha) =>
      a.p.codigo.localeCompare(b.p.codigo, "pt-BR", { ...COLATOR, numeric: true });
    // Mais urgentes primeiro: crítico, atenção, ok; dentro de cada grupo, o que está mais perto de faltar.
    const porSituacao = (a: Linha, b: Linha) =>
      ORDEM_SITUACAO[a.sit] - ORDEM_SITUACAO[b.sit] || cobertura(a.p) - cobertura(b.p) || porNome(a, b);
    return [...filtrados].sort(ordem === "nome" ? porNome : ordem === "codigo" ? porCodigo : porSituacao);
  }, [base, filtro, ordem]);

  const totalAtivos = useMemo(() => produtos.filter((p) => p.ativo).length, [produtos]);

  const salvarMinimo = useMutation({
    mutationFn: async ({ id, pontoReposicao }: { id: number; pontoReposicao: string }) => {
      const limpo = pontoReposicao.replace(",", ".").trim();
      if (!limpo || Number.isNaN(Number(limpo)) || Number(limpo) < 0) {
        throw new Error("Informe um estoque mínimo válido (maior ou igual a zero).");
      }
      return api(`/produtos/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ pontoReposicao: limpo }),
      });
    },
    onSuccess: () => {
      setEditandoId(null);
      qc.invalidateQueries({ queryKey: ["produtos"] });
      qc.invalidateQueries({ queryKey: ["reposicao"] });
      toast.success("Estoque mínimo atualizado com sucesso!");
    },
    onError: (e) => toast.error(mensagemDeErro(e)),
  });

  const edicao: Edicao = {
    editandoId,
    valor: valorMinimo,
    setValor: setValorMinimo,
    iniciar: (id, atual) => {
      setEditandoId(id);
      setValorMinimo(String(Number(atual)));
    },
    cancelar: () => setEditandoId(null),
    salvar: (id) => salvarMinimo.mutate({ id, pontoReposicao: valorMinimo }),
    salvando: salvarMinimo.isPending,
  };

  const filtrando = termo.trim() !== "" || filtro !== "todos";

  return (
    <>
      <div className="mb-5">
        <h1 className="text-2xl font-semibold">Produtos</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          {podeEditarMinimo
            ? "Consulte o saldo atual e clique no estoque mínimo para ajustá-lo."
            : "Consulte o saldo atual, o estoque mínimo e a situação de cada item."}
        </p>
      </div>

      {/* Resumo e filtro por situação: os mesmos números servem de atalho */}
      <div role="group" aria-label="Filtrar por situação" className="mb-4 grid grid-cols-4 gap-2 lg:max-w-xl">
        {FILTROS.map((f) => {
          const ativo = filtro === f.id;
          return (
            <button
              key={f.id}
              type="button"
              aria-pressed={ativo}
              onClick={() => setFiltro(f.id)}
              className={`flex h-16 flex-col items-start justify-center rounded-lg border px-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 dark:focus-visible:outline-blue-400 ${
                ativo
                  ? "border-blue-700 bg-blue-50 ring-1 ring-blue-700 dark:border-blue-500 dark:bg-blue-950/40 dark:ring-blue-500"
                  : "border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
              }`}
            >
              <span className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
                {f.ponto && <span aria-hidden="true" className={`size-2 rounded-full ${f.ponto}`} />}
                {f.rotulo}
              </span>
              <span className="text-xl font-semibold tabular-nums">{contagens[f.id]}</span>
            </button>
          );
        })}
      </div>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <label htmlFor="filtro" className="sr-only">
            Filtrar produtos
          </label>
          <Icone
            nome="busca"
            className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-slate-400"
          />
          <input
            id="filtro"
            type="search"
            autoComplete="off"
            enterKeyHint="search"
            value={termo}
            onChange={(e) => setTermo(e.target.value)}
            placeholder="Filtrar por nome, código ou marca"
            className={`${CAMPO} pr-4 pl-11`}
          />
        </div>
        <div className="sm:w-60">
          <label htmlFor="ordem" className="sr-only">
            Ordenar por
          </label>
          <select id="ordem" value={ordem} onChange={(e) => setOrdem(e.target.value as Ordem)} className={`${CAMPO} px-3`}>
            <option value="situacao">Mais urgentes primeiro</option>
            <option value="nome">Nome (A a Z)</option>
            <option value="codigo">Código</option>
          </select>
        </div>
      </div>

      {isLoading && <div className="h-40 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-800" />}
      {isError && <p className="text-red-700 dark:text-red-400">{mensagemDeErro(error)}</p>}
      {!isLoading && !isError && lista.length === 0 && (
        <p className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-slate-600 dark:border-slate-700 dark:text-slate-400">
          Nenhum produto encontrado. Ajuste o filtro ou cadastre um produto.
        </p>
      )}

      {lista.length > 0 && (
        <>
          <p aria-live="polite" className="mb-2 text-sm text-slate-600 dark:text-slate-400">
            {filtrando ? `Mostrando ${lista.length} de ${totalAtivos} produtos` : `${totalAtivos} produtos`}
          </p>

          {/* Celular: um card por produto */}
          <ul className="space-y-3 md:hidden">
            {lista.map(({ p, sit }) => {
              const dias = analise.dias.get(p.id);
              return (
                <li
                  key={p.id}
                  className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="leading-snug font-semibold">{p.nome}</p>
                      <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
                        {p.codigo}
                        {p.marca ? ` · ${p.marca}` : ""}
                      </p>
                    </div>
                    <Situacao sit={sit} />
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-3">
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">Saldo</p>
                      <p className="text-xl font-semibold tabular-nums">
                        {fmt(p.saldoAtual)}{" "}
                        <span className="text-sm font-normal text-slate-500 dark:text-slate-400">{p.unidade}</span>
                      </p>
                    </div>
                    <div className={editandoId === p.id ? "col-span-2" : ""}>
                      <p className="mb-0.5 text-xs text-slate-500 dark:text-slate-400">Estoque mínimo</p>
                      <MinimoCampo
                        p={p}
                        podeEditar={podeEditarMinimo}
                        ed={edicao}
                        sugerido={analise.sugeridos.get(p.id)}
                        alinhar="esquerda"
                      />
                    </div>
                  </div>

                  <div className="mt-3">
                    <BarraCobertura p={p} sit={sit} />
                    {dias != null && (
                      <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                        Estoque dura {dias < 1 ? "" : "cerca de "}
                        {fmtDias(dias)}, pelo consumo recente
                      </p>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>

          {/* Tablet e desktop: tabela */}
          <div className="hidden overflow-x-auto rounded-lg border border-slate-200 bg-white md:block dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                <tr>
                  <th scope="col" className="hidden p-3 font-medium lg:table-cell">
                    Código
                  </th>
                  <th scope="col" className="p-3 font-medium">
                    Produto
                  </th>
                  <th scope="col" className="p-3 text-right font-medium">
                    Saldo
                  </th>
                  <th scope="col" className="hidden w-40 p-3 font-medium lg:table-cell">
                    Cobertura
                  </th>
                  <th scope="col" className="p-3 text-right font-medium">
                    Estoque mínimo
                  </th>
                  {temDias && (
                    <th
                      scope="col"
                      title="Estimativa pelo consumo médio dos últimos 30 dias"
                      className="hidden p-3 text-right font-medium xl:table-cell"
                    >
                      Dura cerca de
                    </th>
                  )}
                  <th scope="col" className="p-3 font-medium">
                    Situação
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {lista.map(({ p, sit }) => {
                  const dias = analise.dias.get(p.id);
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                      <td className="hidden p-3 text-slate-600 lg:table-cell dark:text-slate-400">{p.codigo}</td>
                      <td className="p-3">
                        <span className="font-medium">{p.nome}</span>
                        <span className="block text-xs text-slate-500 dark:text-slate-400">
                          <span className="lg:hidden">{p.codigo}</span>
                          {p.codigo && p.marca ? <span className="lg:hidden">{" · "}</span> : null}
                          {p.marca}
                        </span>
                      </td>
                      <td className="p-3 text-right whitespace-nowrap tabular-nums">
                        {fmt(p.saldoAtual)} {p.unidade}
                      </td>
                      <td className="hidden p-3 lg:table-cell">
                        <BarraCobertura p={p} sit={sit} />
                      </td>
                      <td className="p-3 text-right whitespace-nowrap tabular-nums">
                        <MinimoCampo
                          p={p}
                          podeEditar={podeEditarMinimo}
                          ed={edicao}
                          sugerido={analise.sugeridos.get(p.id)}
                          alinhar="direita"
                        />
                      </td>
                      {temDias && (
                        <td className="hidden p-3 text-right whitespace-nowrap text-slate-600 tabular-nums xl:table-cell dark:text-slate-400">
                          {dias != null ? fmtDias(dias) : "—"}
                        </td>
                      )}
                      <td className="p-3">
                        <Situacao sit={sit} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
