"use client";

import React, { useEffect, useState } from "react";
import type { TacticalReview } from "@/lib/tactical-reality";
const AlertTriangle = ({className=""}: {className?:string}) => <span className={className}>⚠</span>;
const CheckCircle2 = ({className=""}: {className?:string}) => <span className={className}>✓</span>;
const XCircle = ({className=""}: {className?:string}) => <span className={className}>✕</span>;
const RefreshCw = ({className=""}: {className?:string}) => <span className={className}>↻</span>;
const ShieldAlert = ({className=""}: {className?:string}) => <span className={className}>⚠</span>;
const ExternalLink = ({className=""}: {className?:string}) => <span className={className}>↗</span>;

const money = (v: number) => v.toLocaleString("pt-PT", { style: "currency", currency: "EUR", maximumFractionDigits: 2 });
const pct = (v: number | null) => v === null ? "N/D" : `${v > 0 ? "+" : ""}${v.toFixed(2)}%`;

export function TacticalRealityPanel() {
  const [budget, setBudget] = useState(100000);
  const [months, setMonths] = useState(2);
  const [target, setTarget] = useState(6);
  const [report, setReport] = useState<TacticalReview | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [entries, setEntries] = useState<Record<string,{quantity:string;entry:string}>>({});
  useEffect(() => { try { const raw = localStorage.getItem("tactical-actual-positions-v1"); if (raw) setEntries(JSON.parse(raw)); } catch {} }, []);
  const updateEntry = (symbol: string, field: "quantity"|"entry", value: string) => {
    setEntries(prev => { const next = {...prev, [symbol]: {...(prev[symbol] || {quantity:"", entry:""}), [field]: value}}; try { localStorage.setItem("tactical-actual-positions-v1", JSON.stringify(next)); } catch {} return next; });
  };
  const load = async (b: number, h: number, t: number, signal?: AbortSignal) => {
    setBusy(true); setError(null);
    try {
      const response = await fetch(`/api/portfolio/tactical?budget=${b}&horizon=${h}&target=${t}`, { signal, cache: "no-store" });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error || "Sem dados de mercado.");
      if (!signal?.aborted) setReport(json);
    } catch (e) { if (!signal?.aborted) setError(e instanceof Error ? e.message : "Erro ao analisar."); }
    finally { if (!signal?.aborted) setBusy(false); }
  };
  useEffect(() => { const c = new AbortController(); void load(100000,2,6,c.signal); return () => c.abort(); }, []);
  const audit = report?.audit;
  const personalRows = audit ? [...audit.firstList, ...audit.laterList].filter((x,i,a)=>a.findIndex(y=>y.symbol===x.symbol)===i) : [];
  const personal = personalRows.reduce((acc,x) => {
    const quantity = Number(entries[x.symbol]?.quantity), entry = Number(entries[x.symbol]?.entry);
    if (quantity>0 && entry>0 && x.lastClose !== null) { acc.count++; acc.cost+=quantity*entry; acc.value+=quantity*x.lastClose; }
    return acc;
  }, {count:0,cost:0,value:0});
  return <div className="mx-auto max-w-7xl space-y-6 px-4 py-7 text-slate-100 sm:px-6">
    <div className="rounded-3xl border border-rose-800/60 bg-gradient-to-br from-rose-950/40 via-slate-900 to-slate-950 p-6 sm:p-8">
      <div className="flex items-start gap-3"><ShieldAlert className="h-7 w-7 shrink-0 text-rose-400" /><div><p className="text-[11px] font-bold uppercase tracking-widest text-rose-300">Correção pública · objetivo tático</p><h1 className="mt-1 text-2xl font-black sm:text-3xl">+6% em 1–2 meses não é uma promessa</h1><p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-300">As sugestões anteriores não atingiram o objetivo. Retirámos a carteira que investia quase todo o capital e as “probabilidades de lucro” geradas por uma fórmula não calibrada. Aqui mostramos o que aconteceu à lista original e só autorizamos exposição parcial quando os dados passam verificações exigentes. Se não passam: <strong className="text-white">não investir é a decisão.</strong></p></div></div>
      <div className="mt-5 grid gap-3 sm:grid-cols-3"><label className="text-xs text-slate-400">Capital (€)<input type="number" min={1000} max={100000} value={budget} onChange={e=>setBudget(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 p-2 text-white" /></label><label className="text-xs text-slate-400">Prazo<select value={months} onChange={e=>setMonths(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 p-2 text-white">{[1,2,3].map(n=><option key={n} value={n}>{n} {n===1?"mês":"meses"}</option>)}</select></label><label className="text-xs text-slate-400">Meta de referência (%)<input type="number" min={1} max={15} value={target} onChange={e=>setTarget(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 p-2 text-white" /></label></div>
      <button disabled={busy} onClick={() => void load(budget,months,target)} className="mt-3 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2 text-sm font-bold text-white disabled:opacity-50">{busy && <RefreshCw className="h-4 w-4 animate-spin" />}{busy ? "A verificar dados e riscos…" : "Rever sinais com dados atuais"}</button>
      {error && <p role="alert" className="mt-3 rounded-xl border border-rose-800 bg-rose-950/40 p-3 text-xs text-rose-200">{error}. A lista anterior continua visível apenas quando os dados são obtidos; nenhuma ordem é inferida de dados em falta.</p>}
    </div>

    {report && <>
      <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
        <h2 className="text-lg font-bold text-white">1 · Auditoria da lista que foi sugerida</h2><p className="mt-1 text-xs text-slate-400">{audit!.method}</p>
        <div className="mt-4 grid gap-2 sm:grid-cols-3"><div className="rounded-lg bg-slate-950 p-3 text-xs">Resultado proxy · pesos iguais <strong className={`block text-xl ${audit!.equalWeightFirstListPct !== null && audit!.equalWeightFirstListPct < report.targetPct ? "text-rose-400" : "text-emerald-400"}`}>{pct(audit!.equalWeightFirstListPct)}</strong></div><div className="rounded-lg bg-slate-950 p-3 text-xs">Ações que caíram <strong className="block text-xl text-rose-400">{audit!.lossCount} / {audit!.firstList.length}</strong></div><div className="rounded-lg bg-slate-950 p-3 text-xs">Dados até <strong className="block text-xl text-white">{audit!.dataAsOf || "N/D"}</strong></div></div>
        <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[600px] text-left text-xs"><thead className="border-b border-slate-700 text-slate-400"><tr><th className="p-2">Primeira lista (não substituída)</th><th className="p-2">Fecho de ref.</th><th className="p-2">Último fecho</th><th className="p-2">Variação</th><th className="p-2">Pior mínimo</th><th className="p-2">Fonte</th></tr></thead><tbody>{audit!.firstList.map(x=><tr key={x.symbol} className="border-b border-slate-800"><td className="p-2 font-bold">{x.symbol}</td><td className="p-2">{x.entryClose ?? "N/D"} · {x.entryDate ?? "—"}</td><td className="p-2">{x.lastClose ?? "N/D"} · {x.lastDate ?? "—"}</td><td className={`p-2 font-bold ${x.returnPct === null ? "text-slate-400" : x.returnPct < 0 ? "text-rose-400" : "text-emerald-400"}`}>{pct(x.returnPct)}</td><td className="p-2 text-rose-300">{pct(x.worstLowPct)}</td><td className="p-2"><a href={`https://finance.yahoo.com/quote/${encodeURIComponent(x.symbol)}/history/`} target="_blank" rel="noopener noreferrer" className="text-blue-300 underline">{x.source} ↗</a></td></tr>)}</tbody></table></div>
        <details className="mt-3 text-xs text-slate-400"><summary className="cursor-pointer text-slate-300">Outras ações mencionadas depois (separadas, não alteram o resultado inicial)</summary><div className="mt-2 grid gap-1 sm:grid-cols-2">{audit!.laterList.map(x=><p key={x.symbol}>{x.symbol}: {pct(x.returnPct)} · {x.entryDate ?? "—"} a {x.lastDate ?? "—"}</p>)}</div></details>
        <div className="mt-5 rounded-xl border border-blue-800/60 bg-blue-950/20 p-4">
          <h3 className="text-sm font-bold text-white">A tua posição (opcional) · usa os teus preços de execução</h3><p className="mt-1 text-[11px] text-slate-400">Preenche apenas as ações que realmente compraste e ainda deténs. Guardado localmente neste navegador; não enviado ao servidor. Se já vendeste ou fizeste várias operações, este cálculo NÃO representa o P/L realizado.</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{personalRows.map(x=><div key={x.symbol} className="rounded-lg border border-slate-800 bg-slate-950 p-2"><div className="flex items-center justify-between text-xs font-bold"><span>{x.symbol}</span><span className="text-slate-500">fecho {x.lastClose ?? "N/D"} €</span></div><div className="mt-2 flex gap-2"><label className="w-1/2 text-[10px] text-slate-400">Qtd<input type="number" min="0" step="1" inputMode="numeric" aria-label={`Quantidade ${x.symbol}`} value={entries[x.symbol]?.quantity ?? ""} onChange={e=>updateEntry(x.symbol,"quantity",e.target.value)} className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-white" /></label><label className="w-1/2 text-[10px] text-slate-400">Preço médio pago (€)<input type="number" min="0" step="0.0001" inputMode="decimal" aria-label={`Preço médio pago ${x.symbol}`} value={entries[x.symbol]?.entry ?? ""} onChange={e=>updateEntry(x.symbol,"entry",e.target.value)} className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-white" /></label></div></div>)}</div>
          {personal.count>0 && <>
            <div className="mt-3 rounded-lg border border-slate-700 bg-slate-900 p-3 text-xs"><b>Estimativa de marcação ao último fecho das {personal.count} posições preenchidas:</b> custo {money(personal.cost)} · valor {money(personal.value)} · <strong className={personal.value-personal.cost>=0?"text-emerald-400":"text-rose-400"}>{money(personal.value-personal.cost)} ({pct((personal.value/personal.cost-1)*100)})</strong>. Sem comissões/dividendos/impostos/execuções de venda.</div>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">{personalRows.filter(x=>Number(entries[x.symbol]?.quantity)>0 && Number(entries[x.symbol]?.entry)>0 && x.lastClose!==null).map(x=>{
              const entry=Number(entries[x.symbol]!.entry), qty=Number(entries[x.symbol]!.quantity);
              const change=(x.lastClose!/entry-1)*100;
              return <div key={x.symbol} className={`rounded-lg border p-2 text-xs ${change<=-6?"border-rose-700 bg-rose-950/30 text-rose-200":"border-slate-700 bg-slate-900 text-slate-200"}`}><b>{x.symbol}</b> · {qty} ações · {pct(change)} ({money(qty*(x.lastClose!-entry))}){change<=-6?<p className="mt-1 font-semibold">⚠ Último fecho abaixo da referência de −6% da tua entrada. Rever o plano de risco e a posição com dados atuais; o site não sabe se vendeste nem executa stops.</p>:<p className="mt-1 text-slate-400">Referência de alerta: {money(entry*0.94)} por ação (−6% da tua entrada); não é ordem automática.</p>}</div>;
            })}</div>
          </>}
        </div>
        <ul className="mt-3 list-disc space-y-1 pl-4 text-[11px] text-amber-200">{audit!.limitations.map((x,i)=><li key={i}>{x}</li>)}</ul>
      </section>

      <section className={`rounded-2xl border p-5 ${report.status === "EM CAIXA" ? "border-amber-700 bg-amber-950/25" : "border-emerald-700 bg-emerald-950/20"}`}>
        <h2 className="text-lg font-bold text-white">2 · Decisão hoje: {report.status}</h2><p className="mt-2 text-sm text-slate-300">{report.dataStatus} {report.strategy}</p>
        <div className="mt-4 grid gap-2 sm:grid-cols-4"><div className="rounded-xl bg-slate-950 p-3 text-xs">Capital em caixa<strong className="block text-xl text-amber-300">{money(report.cash)}</strong></div><div className="rounded-xl bg-slate-950 p-3 text-xs">Exposição condicional<strong className="block text-xl text-white">{money(report.invested)}</strong></div><div className="rounded-xl bg-slate-950 p-3 text-xs">Caixa sobre o capital<strong className="block text-xl text-white">{pct(report.cashPct)}</strong></div><div className="rounded-xl bg-slate-950 p-3 text-xs">Para atingir +{report.targetPct}% no total, ações teriam de ganhar<strong className="block text-xl text-white">{pct(report.requiredEquityMovePct)}</strong></div></div>
        {!report.holdings.length && <p className="mt-3 flex gap-2 rounded-lg border border-amber-800 p-3 text-xs text-amber-100"><AlertTriangle className="h-4 w-4 shrink-0" /> Nenhuma candidata passou todos os filtros. Não fabricamos uma carteira só para mostrar um rendimento esperado.</p>}
        {!!report.holdings.length && <div className="mt-4 grid gap-2 md:grid-cols-2">{report.holdings.map(x=><article key={x.symbol} className="rounded-xl border border-emerald-800/60 bg-slate-950 p-3 text-xs"><h3 className="font-bold text-white">{x.symbol} · {x.name}</h3><p className="mt-1 text-slate-400">{x.country} · {x.sector} · fecho {x.close} € em {x.asOf}</p><p className="mt-1 text-slate-200">Tamanho máximo ilustrativo: {x.shares} ações · {money(x.allocated)} ({x.weightPct}% do capital). Stop condicional {x.stop} €; risco planeado {money(x.maxPlannedLoss)} antes de gaps/custos.</p><ul className="mt-2 list-disc pl-4 text-slate-300">{x.evidence.map((v,i)=><li key={i}>{v}</li>)}</ul><p className="mt-1 text-rose-300">Invalidação: {x.invalidation}</p></article>)}</div>}
      </section>
      <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5"><h2 className="text-lg font-bold text-white">3 · Candidatas estudadas (incluindo as rejeitadas)</h2><p className="mt-1 text-xs text-slate-400">Os filtros não foram afinados depois de observar estas perdas. O diagnóstico passado é limitado ao universo atual e nunca constitui garantia.</p><div className="mt-3 grid gap-2 md:grid-cols-2">{report.candidates.map(x=><details key={x.symbol} className="rounded-xl border border-slate-800 bg-slate-950 p-3 text-xs"><summary className="cursor-pointer font-bold text-white">{x.symbol} · {x.name.slice(0,28)} <span className={`float-right ${x.status === "APROVADA PARA ESTUDO" ? "text-emerald-400" : "text-rose-400"}`}>{x.status}</span></summary><p className="mt-2 text-slate-400">Fecho {x.close ?? "N/D"} € em {x.asOf ?? "N/D"} · {x.source} · 1M {pct(x.oneMonthPct)} / 3M {pct(x.threeMonthPct)}</p><ul className="mt-2 space-y-1">{x.checks.map(c=><li key={c.name} className="flex gap-2">{c.passed ? <CheckCircle2 className="h-3 w-3 shrink-0 text-emerald-400" /> : <XCircle className="h-3 w-3 shrink-0 text-rose-400" />}<span><b>{c.name}</b>: {c.detail}</span></li>)}</ul>{x.diagnostic && <p className="mt-2 text-[11px] text-amber-200">{x.diagnostic.note}</p>}<a href={`https://finance.yahoo.com/quote/${encodeURIComponent(x.symbol)}/history/`} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-blue-300 underline">Consultar preços <ExternalLink className="h-3 w-3" /></a></details>)}</div></section>
      <section className="rounded-xl border border-amber-800/50 bg-amber-950/20 p-4 text-xs text-amber-100"><b>Limites e risco:</b><ul className="mt-2 list-disc space-y-1 pl-4">{report.limitations.map((x,i)=><li key={i}>{x}</li>)}</ul></section>
    </>}
  </div>;
}
