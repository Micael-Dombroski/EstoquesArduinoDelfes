"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Icone } from "@/components/icones";
import { api, unwrapList, unwrapOne, unwrapPage } from "@/lib/api";
import { podeSolicitarCompra, useSessao } from "@/lib/auth";
import type { PedidoEntrada, Produto, RecebimentoEntrada, Retirada } from "@/lib/types";

type Conjunto = "estoque" | "saidas" | "compras" | "recebimentos";
const OPCOES: { id: Conjunto; titulo: string; descricao: string; detalhe: string }[] = [
  { id: "estoque", titulo: "Posição de estoque", descricao: "Saldo atual, estoque mínimo e situação de cada produto.", detalhe: "Fotografia do estoque no momento da exportação; não depende do período." },
  { id: "saidas", titulo: "Consumo e retiradas", descricao: "Uma linha por produto retirado, com solicitante, setor e status do pedido.", detalhe: "Permite analisar consumo por produto, setor e período." },
  { id: "compras", titulo: "Pedidos de compra", descricao: "Itens solicitados, fornecedor, quantidades, preços e situação da OC.", detalhe: "Uma linha por item do pedido, adequada para tabelas dinâmicas." },
  { id: "recebimentos", titulo: "Recebimentos", descricao: "Itens conferidos, nota fiscal, fornecedor e datas de recebimento.", detalhe: "Uma linha por item recebido." },
];

const hoje = () => new Date().toLocaleDateString("en-CA");
const primeiroDiaMes = () => { const d = new Date(); d.setDate(1); return d.toLocaleDateString("en-CA"); };
const numero = (v: unknown) => v == null || v === "" ? "" : Number(v);
const dataIso = (v?: string | null) => v ? new Date(v).toISOString() : "";
const dentroPeriodo = (v: string | null | undefined, de: string, ate: string) => {
  if (!v) return false;
  const t = new Date(v).getTime();
  return t >= new Date(`${de}T00:00:00`).getTime() && t <= new Date(`${ate}T23:59:59.999`).getTime();
};
function csvCell(value: unknown): string {
  let s = value == null ? "" : String(value);
  // Preserva números como números e neutraliza fórmulas somente em campos textuais.
  if (typeof value !== "number" && (/^[\s]*[=+@]/.test(s) || /^[\s]*-/.test(s))) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}
function baixarCsv(nome: string, colunas: string[], linhas: Record<string, unknown>[]) {
  const conteudo = "\uFEFF" + [colunas, ...linhas.map((l) => colunas.map((c) => l[c] ?? ""))]
    .map((linha) => linha.map(csvCell).join(";"))
    .join("\r\n");
  const url = URL.createObjectURL(new Blob([conteudo], { type: "text/csv;charset=utf-8;" }));
  const a = document.createElement("a"); a.href = url; a.download = nome; a.click(); URL.revokeObjectURL(url);
}

export default function ExportarPage() {
  const { usuario } = useSessao();
  const [selecionados, setSelecionados] = useState<Conjunto[]>(["estoque", "saidas"]);
  const [de, setDe] = useState(primeiroDiaMes);
  const [ate, setAte] = useState(hoje);
  const [incluirInativos, setIncluirInativos] = useState(false);
  const [incluiCancelados, setIncluiCancelados] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [ultimoResumo, setUltimoResumo] = useState<string[]>([]);
  const podeAcessar = podeSolicitarCompra(usuario?.perfil);
  const quantidadeSelecionada = selecionados.length;
  const periodoValido = de <= ate;
  const resumoSelecao = useMemo(() => OPCOES.filter((o) => selecionados.includes(o.id)).map((o) => o.titulo), [selecionados]);
  const periodosRapidos = [
    { t: "Este mês", d: primeiroDiaMes(), a: hoje() },
    { t: "Últimos 30 dias", d: (() => { const x = new Date(); x.setDate(x.getDate() - 29); return x.toLocaleDateString("en-CA"); })(), a: hoje() },
    { t: "Este ano", d: `${new Date().getFullYear()}-01-01`, a: hoje() },
  ];
  const periodoRapidoAtivo = periodosRapidos.find((p) => p.d === de && p.a === ate);

  function alternar(id: Conjunto) { setSelecionados((atual) => atual.includes(id) ? atual.filter((x) => x !== id) : [...atual, id]); }

  async function exportar() {
    if (!periodoValido) { toast.error("A data inicial deve ser anterior à data final."); return; }
    if (!selecionados.length) { toast.error("Selecione pelo menos um conjunto de dados."); return; }
    setCarregando(true); setUltimoResumo([]);
    const resultados: string[] = [];
    const periodo = `${de}_${ate}`;
    try {
      if (selecionados.includes("estoque")) {
        const produtos = unwrapList<Produto>(await api("/produtos"))
          .filter((p) => incluirInativos || p.ativo)
          .sort((a, b) => a.codigo.localeCompare(b.codigo, "pt-BR", { numeric: true }));
        const linhas = produtos.map((p) => ({
          produto_id: p.id, codigo: p.codigo, produto: p.nome, marca: p.marca ?? "", unidade: p.unidade,
          saldo_atual: numero(p.saldoAtual), estoque_minimo: numero(p.pontoReposicao),
          diferenca_para_minimo: Number(p.saldoAtual) - Number(p.pontoReposicao),
          situacao_estoque: Number(p.saldoAtual) <= 0 ? "Sem estoque" : Number(p.saldoAtual) < Number(p.pontoReposicao) ? "Abaixo do mínimo" : "Normal",
          dias_seguranca: p.diasSeguranca ?? "", ativo: p.ativo ? "Sim" : "Não",
        }));
        baixarCsv(`estoque_${hoje()}.csv`, Object.keys(linhas[0] ?? { produto_id: "", codigo: "", produto: "", marca: "", unidade: "", saldo_atual: "", estoque_minimo: "", diferenca_para_minimo: "", situacao_estoque: "", dias_seguranca: "", ativo: "" }), linhas);
        resultados.push(`Estoque: ${linhas.length} produtos`);
      }

      if (selecionados.includes("saidas")) {
        const linhasRetirada: Record<string, unknown>[] = [];
        let pagina = 1; let total = Infinity;
        while ((pagina - 1) * 100 < total && pagina <= 100) {
          const q = new URLSearchParams({ pagina: String(pagina), limite: "100", de: new Date(`${de}T00:00:00`).toISOString(), ate: new Date(`${ate}T23:59:59.999`).toISOString() });
          const resp = unwrapPage<Retirada>(await api(`/pedidos-saida?${q}`)); total = resp.total;
          for (const resumo of resp.itens) {
            const pedido = resumo.itens ? resumo : unwrapOne<Retirada>(await api(`/pedidos-saida/${resumo.id}`));
            if (!incluiCancelados && pedido.status === "CANCELADO") continue;
            for (const item of pedido.itens ?? []) linhasRetirada.push({
              pedido_id: pedido.id, data_pedido: dataIso(pedido.dataPedido), status_pedido: pedido.status,
              requisitante: pedido.requisitante?.nome ?? "", setor: pedido.requisitante?.setor ?? "",
              produto_id: item.produtoId, codigo_produto: item.produto?.codigo ?? "", produto: item.produto?.nome ?? "",
              unidade: item.produto?.unidade ?? "", quantidade_solicitada: numero(item.quantidade),
              quantidade_separada: numero(item.quantidadeSeparada ?? "0"), separado: item.separado ? "Sim" : "Não",
              situacao_faltante: item.situacaoFaltante ?? "", observacao: pedido.observacao ?? "",
            });
          }
          if (resp.itens.length < 100) break;
          pagina++;
        }
        const cols = Object.keys(linhasRetirada[0] ?? { pedido_id: "", data_pedido: "", status_pedido: "", requisitante: "", setor: "", produto_id: "", codigo_produto: "", produto: "", unidade: "", quantidade_solicitada: "", quantidade_separada: "", separado: "", situacao_faltante: "", observacao: "" });
        baixarCsv(`retiradas_${periodo}.csv`, cols, linhasRetirada); resultados.push(`Retiradas: ${linhasRetirada.length} itens`);
      }

      if (selecionados.includes("compras")) {
        const pedidos = unwrapList<PedidoEntrada>(await api("/pedidos-entrada?limite=1000"))
          .filter((p) => dentroPeriodo(p.dataPedido, de, ate) && (incluiCancelados || p.status !== "CANCELADO"));
        const linhas = pedidos.flatMap((p) => (p.itens ?? []).map((i) => ({
          pedido_id: p.id, numero_oc: p.numeroOc ?? "", data_pedido: dataIso(p.dataPedido), previsao_entrega: p.previsaoEntrega ?? "",
          status: p.status, fornecedor_id: p.fornecedorId, fornecedor: p.fornecedor?.nome ?? "",
          produto_id: i.produtoId, codigo_produto: i.produto?.codigo ?? "", produto: i.produto?.nome ?? "",
          unidade: i.produto?.unidade ?? "", marca: i.marca ?? "", quantidade_pedida: numero(i.quantidade),
          quantidade_recebida: numero(i.quantidadeRecebida), quantidade_pendente: Number(i.quantidade) - Number(i.quantidadeRecebida),
          preco_unitario: numero(i.precoUnitario), valor_total: i.precoUnitario == null ? "" : Number(i.quantidade) * Number(i.precoUnitario),
          solicitante: p.solicitante?.nome ?? "", observacao: p.observacao ?? "",
        })));
        const cols = Object.keys(linhas[0] ?? { pedido_id: "", numero_oc: "", data_pedido: "", previsao_entrega: "", status: "", fornecedor_id: "", fornecedor: "", produto_id: "", codigo_produto: "", produto: "", unidade: "", marca: "", quantidade_pedida: "", quantidade_recebida: "", quantidade_pendente: "", preco_unitario: "", valor_total: "", solicitante: "", observacao: "" });
        baixarCsv(`pedidos_compra_${periodo}.csv`, cols, linhas); resultados.push(`Pedidos de compra: ${linhas.length} itens`);
      }

      if (selecionados.includes("recebimentos")) {
        const recebimentos = unwrapList<RecebimentoEntrada>(await api("/pedidos-entrada/recebimentos"))
          .filter((r) => dentroPeriodo(r.dataRecebimento, de, ate) && (incluiCancelados || r.pedido?.status !== "CANCELADO"));
        const linhas = recebimentos.flatMap((r) => r.itens.map((i) => ({
          recebimento_id: r.id, data_recebimento: dataIso(r.dataRecebimento), data_nf: r.dataNf ? dataIso(r.dataNf) : "",
          numero_nf: r.numeroNf ?? "", status_recebimento: r.status, pedido_id: r.pedidoId,
          numero_oc: r.pedido?.numeroOc ?? "", status_pedido: r.pedido?.status ?? "", fornecedor: r.pedido?.fornecedor?.nome ?? "",
          produto_id: i.produtoId, produto: i.itemPedido?.produto?.nome ?? "", codigo_produto: i.itemPedido?.produto?.codigo ?? "",
          unidade: i.itemPedido?.produto?.unidade ?? "", quantidade_recebida: numero(i.quantidade), recebido_por: r.recebidoPorNome ?? "",
          nf_lancada_por: r.nfLancadaPorNome ?? "", observacao: r.observacao ?? "",
        })));
        const cols = Object.keys(linhas[0] ?? { recebimento_id: "", data_recebimento: "", data_nf: "", numero_nf: "", status_recebimento: "", pedido_id: "", numero_oc: "", status_pedido: "", fornecedor: "", produto_id: "", produto: "", codigo_produto: "", unidade: "", quantidade_recebida: "", recebido_por: "", nf_lancada_por: "", observacao: "" });
        baixarCsv(`recebimentos_${periodo}.csv`, cols, linhas); resultados.push(`Recebimentos: ${linhas.length} itens`);
      }
      setUltimoResumo(resultados); toast.success("Exportação concluída.");
    } catch (e) {
      console.error("Falha ao exportar dados", e);
      toast.error(e instanceof Error ? e.message : "Não foi possível gerar os arquivos. Tente novamente.");
    } finally { setCarregando(false); }
  }

  if (!podeAcessar) return <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm dark:border-slate-800 dark:bg-slate-900">Seu perfil não possui acesso à exportação de dados.</div>;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm font-medium text-blue-700 dark:text-blue-400">Dados para análise</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">Exportar planilhas</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600 dark:text-slate-400">Gere bases organizadas para Excel, Power BI e outras ferramentas de análise. Cada arquivo contém dados tabulares, com uma linha por registro ou item.</p>
        </div>
        <span className="inline-flex w-fit items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"><Icone nome="baixar" className="size-4"/> CSV · UTF-8 · separador ;</span>
      </header>

      <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex items-center justify-between gap-3"><div><h2 className="font-semibold text-slate-900 dark:text-slate-100">1. Escolha os dados</h2><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Você receberá um arquivo separado para cada conjunto selecionado.</p></div><button type="button" onClick={() => setSelecionados(selecionados.length === OPCOES.length ? [] : OPCOES.map((o) => o.id))} className="text-sm font-medium text-blue-700 hover:underline dark:text-blue-400">{selecionados.length === OPCOES.length ? "Limpar" : "Selecionar todos"}</button></div>
        <div className="grid gap-3 sm:grid-cols-2">
          {OPCOES.map((o) => <label key={o.id} className={`flex cursor-pointer gap-3 rounded-xl border p-4 transition-colors ${selecionados.includes(o.id) ? "border-blue-500 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/20" : "border-slate-200 hover:border-slate-300 dark:border-slate-700 dark:hover:border-slate-600"}`}>
            <input type="checkbox" checked={selecionados.includes(o.id)} onChange={() => alternar(o.id)} className="mt-1 size-4 accent-blue-700"/>
            <span className="min-w-0"><span className="block text-sm font-semibold text-slate-900 dark:text-slate-100">{o.titulo}</span><span className="mt-1 block text-sm leading-5 text-slate-600 dark:text-slate-400">{o.descricao}</span><span className="mt-2 block text-xs text-slate-500 dark:text-slate-500">{o.detalhe}</span></span>
          </label>)}
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="font-semibold text-slate-900 dark:text-slate-100">2. Defina o período</h2><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Aplicado aos movimentos, retiradas, compras e recebimentos. A posição de estoque sempre representa o momento da exportação.</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2"><label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Data inicial<input type="date" value={de} max={ate} onChange={(e) => setDe(e.target.value)} className="mt-1.5 block h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"/></label><label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Data final<input type="date" value={ate} min={de} max={hoje()} onChange={(e) => setAte(e.target.value)} className="mt-1.5 block h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"/></label></div>
         <div className="mt-4 flex flex-wrap items-center gap-2" aria-label="Atalhos de período">
           {periodosRapidos.map((p) => {
             const ativo = periodoRapidoAtivo?.t === p.t;
             return (
               <button
                 key={p.t}
                 type="button"
                 aria-pressed={ativo}
                 onClick={() => { setDe(p.d); setAte(p.a); }}
                 className={`inline-flex min-h-9 items-center rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                   ativo
                     ? "border-blue-600 bg-blue-600 text-white shadow-sm dark:border-blue-500 dark:bg-blue-500 dark:text-white"
                     : "border-slate-200 bg-white text-slate-600 hover:border-blue-300 hover:bg-blue-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-blue-700 dark:hover:bg-slate-800"
                 }`}
               >
                 {p.t}
               </button>
             );
           })}
           {!periodoRapidoAtivo && (
             <span className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-amber-400 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 ring-2 ring-amber-200 dark:border-amber-500 dark:bg-amber-950/40 dark:text-amber-200 dark:ring-amber-900/70">
               <Icone nome="lapis" className="size-3.5" />
               Personalizado
             </span>
           )}
         </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="font-semibold text-slate-900 dark:text-slate-100">3. Ajustes adicionais</h2>
        <div className="mt-4 space-y-3"><label className="flex items-start gap-3 text-sm text-slate-700 dark:text-slate-300"><input type="checkbox" checked={incluirInativos} onChange={(e)=>setIncluirInativos(e.target.checked)} className="mt-0.5 size-4 accent-blue-700"/><span><b className="font-medium">Incluir produtos inativos</b><span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">Por padrão, a posição de estoque contém somente produtos ativos.</span></span></label><label className="flex items-start gap-3 text-sm text-slate-700 dark:text-slate-300"><input type="checkbox" checked={incluiCancelados} onChange={(e)=>setIncluiCancelados(e.target.checked)} className="mt-0.5 size-4 accent-blue-700"/><span><b className="font-medium">Incluir registros cancelados</b><span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">Inclui pedidos cancelados nas bases de retiradas, compras e recebimentos.</span></span></label></div>
      </section>

      <section className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 dark:border-blue-900 dark:bg-blue-950/20"><div className="flex gap-3"><Icone nome="documento" className="mt-0.5 size-5 text-blue-700 dark:text-blue-300"/><div className="min-w-0 flex-1"><h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Prévia da exportação</h2><p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{quantidadeSelecionada} conjunto(s): {resumoSelecao.join(", ") || "nenhum selecionado"}.</p><p className="mt-1 text-xs text-slate-500 dark:text-slate-500">Os arquivos CSV usam cabeçalhos estáveis e valores numéricos sem formatação visual, facilitando filtros, tabelas dinâmicas e importação em ferramentas de BI.</p></div></div></section>

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between"><p className="text-xs text-slate-500 dark:text-slate-400">A exportação respeita as permissões do seu usuário e os dados disponibilizados pela API.</p><button type="button" onClick={exportar} disabled={carregando || !quantidadeSelecionada || !periodoValido} className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-blue-700 px-5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500">{carregando ? <><span className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white"/>Gerando arquivos…</> : <><Icone nome="baixar" className="size-4"/>Exportar {quantidadeSelecionada ? `(${quantidadeSelecionada})` : "dados"}</>}</button></div>
      {ultimoResumo.length > 0 && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm dark:border-emerald-900 dark:bg-emerald-950/20"><p className="font-semibold text-emerald-900 dark:text-emerald-200">Arquivos gerados</p><ul className="mt-2 space-y-1 text-emerald-800 dark:text-emerald-300">{ultimoResumo.map((r)=><li key={r}>• {r}</li>)}</ul></div>}
    </div>
  );
}
