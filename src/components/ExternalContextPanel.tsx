"use client";
import { useEffect, useState } from "react";
import type { ExternalContext } from "@/lib/external-context";

export default function ExternalContextPanel({ symbol, currency }: { symbol: string; currency: string }) {
  const [data, setData] = useState<ExternalContext | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    setData(null); setError(false);
    fetch(`/api/external-context?symbol=${encodeURIComponent(symbol)}&currency=${encodeURIComponent(currency)}`, { signal: controller.signal })
      .then(async r => { if (!r.ok) throw new Error("Provider unavailable"); return r.json(); })
      .then(x => { if (!controller.signal.aborted) setData(x); })
      .catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => controller.abort();
  }, [symbol, currency]);
  return <section className="space-y-4 rounded-2xl border border-slate-700 bg-slate-900/80 p-5 sm:p-6" aria-label="Fontes primárias e contexto macroeconómico">
    <div><p className="text-[10px] font-bold uppercase tracking-widest text-sky-300">Outra camada de verificação</p><h2 className="mt-1 text-xl font-bold text-slate-100">Documentos da emitente e taxas oficiais</h2><p className="mt-1 text-xs text-slate-400">Consulta autónoma: não altera a decisão sem leitura dos documentos.</p></div>
    {!data ? <p className="text-xs text-amber-300">{error ? "Fonte primária indisponível nesta consulta; não inferimos dados." : "A consultar SEC/BCE/FRED…"}</p> : <div className="grid gap-3 md:grid-cols-2">
      <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4"><h3 className="text-sm font-semibold text-white">SEC / EDGAR</h3><p className="mt-1 text-xs text-slate-400">{data.primaryStatus}{data.issuer ? ` · ${data.issuer}` : ""}</p>{data.filings.length ? <ul className="mt-2 space-y-1.5">{data.filings.map((f,i) => <li key={i}><a href={f.documentUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-sky-300 hover:underline">{f.form} · {f.filedAt} · documento original ↗</a></li>)}</ul> : <p className="mt-2 text-xs text-amber-200">{data.primaryStatus === "NÃO APLICÁVEL" ? "Confirmar comunicados e contas no site da emitente ou da bolsa." : "Não foram confirmados filings nesta consulta."}</p>}<p className="mt-2 text-[11px] text-slate-500">Um filing é um documento para ler, não um sinal de compra ou venda.</p></div>
      <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4"><h3 className="text-sm font-semibold text-white">Contexto macroeconómico</h3>{data.macro ? <p className="mt-2 text-xs text-slate-300"><a href={data.macro.url} target="_blank" rel="noopener noreferrer" className="text-sky-300 underline">{data.macro.source} ↗</a> · {data.macro.label}: <b>{data.macro.value.toFixed(2)}{data.macro.unit}</b> em {data.macro.asOf}.</p> : <p className="mt-2 text-xs text-amber-200">Não disponível para esta moeda nesta consulta.</p>}<p className="mt-2 text-[11px] text-slate-500">A taxa ajuda a avaliar custo do capital e risco; não prevê a direção da ação.</p></div>
    </div>}
    {data && data.warnings.length > 0 && <ul className="list-disc pl-5 text-[11px] text-amber-200">{data.warnings.map((x,i) => <li key={i}>{x}</li>)}</ul>}
  </section>;
}
