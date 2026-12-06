// Quantidades são strings decimais; formate só na exibição.
export function fmt(valor: string | number): string {
  return Number(valor).toLocaleString("pt-BR", { maximumFractionDigits: 3 });
}

// Minúsculas e sem acento, para busca tolerante.
export function normaliza(texto: string): string {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

// Busca tolerante: todas as palavras digitadas precisam aparecer em algum dos campos (em qualquer ordem).
// Ex.: "inox parafuso" acha "Parafuso inox 5 mm".
export function casaBusca(termo: string, ...campos: (string | null | undefined)[]): boolean {
  const palavras = normaliza(termo).split(/\s+/).filter(Boolean);
  if (palavras.length === 0) return true;
  const alvo = normaliza(campos.filter(Boolean).join(" "));
  return palavras.every((palavra) => alvo.includes(palavra));
}

export type Semaforo = "critico" | "atencao" | "ok";

export function semaforo(saldo: string, ponto: string): Semaforo {
  const s = Number(saldo);
  const p = Number(ponto);
  if (s <= p) return "critico";
  if (s <= p * 1.5) return "atencao";
  return "ok";
}

// "2026-11-05" no horário local (não usa toISOString, que converte para UTC).
export function dataLocal(d: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function fmtDataHora(iso: string): string {
  return new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}

export function codigoOc(pedido: { id: number; numeroOc?: string | null }): string {
  return pedido.numeroOc?.trim() || `OC-${String(pedido.id).padStart(4, "0")}`;
}

export function fmtMoeda(valor: string | number): string {
  return Number(valor).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
