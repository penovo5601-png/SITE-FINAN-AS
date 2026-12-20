import { getCandles, type OhlcCandle } from "./tactical-candles";
import { fetchEuroUniverse, type UniverseRow } from "./peers";
import { buildGuideAnalysis } from "./guide";

const DAY = 86400000;
const BASELINE_DATE = "2026-11-23";
const FIRST_PICKS = ["NOS.LS", "LHA.DE", "HNR1.DE", "DEC.PA", "RED.MC", "CS.PA", "PHIA.AS"];
const LATER_MENTIONS = ["AF.PA", "HEI.DE", "FRE.DE", "TLX.DE"];
const r = (n: number) => Math.round(n * 100) / 100;
const dateOf = (t: number) => new Date(t).toISOString().slice(0, 10);
const mean = (a: number[]) => a.length ? a.reduce((x,y)=>x+y,0)/a.length : 0;
const sma = (a: number[], k: number) => a.slice(-k).reduce((x,y)=>x+y,0)/k;

export interface AuditedPick { symbol: string; entryDate: string | null; lastDate: string | null; entryClose: number | null; lastClose: number | null; returnPct: number | null; worstLowPct: number | null; bestHighPct: number | null; source: string; note: string }
export interface HistoricAudit { publishedReferenceDate: string; method: string; firstList: AuditedPick[]; laterList: AuditedPick[]; equalWeightFirstListPct: number | null; lossCount: number; dataAsOf: string | null; limitations: string[] }

export async function auditEarlierPicks(): Promise<HistoricAudit> {
  const collect = async (symbol: string): Promise<AuditedPick> => {
    const response = await getCandles(symbol, "1y").catch(() => null);
    const candles = response?.candles || [];
    const from = candles.find(c => dateOf(c.t) >= BASELINE_DATE);
    const latest = candles.at(-1);
    const after = from ? candles.filter(c => c.t >= from.t) : [];
    const ok = !!from && !!latest && from.t < latest.t && dateOf(from.t) <= "2026-11-27";
    return {
      symbol, entryDate: from ? dateOf(from.t) : null, lastDate: latest ? dateOf(latest.t) : null,
      entryClose: ok ? r(from.c) : null, lastClose: latest ? r(latest.c) : null,
      returnPct: ok ? r((latest.c/from.c-1)*100) : null,
      worstLowPct: ok ? r((Math.min(...after.map(c=>c.l))/from.c-1)*100) : null,
      bestHighPct: ok ? r((Math.max(...after.map(c=>c.h))/from.c-1)*100) : null,
      source: response?.source || "nenhuma", note: ok ? "Variação entre fechos de referência; não é a operação efetiva do utilizador." : "Não foi possível verificar os dois fechos na fonte."
    };
  };
  const [firstList, laterList] = await Promise.all([Promise.all(FIRST_PICKS.map(collect)), Promise.all(LATER_MENTIONS.map(collect))]);
  const verified = firstList.map(x=>x.returnPct).filter((x): x is number => x !== null);
  return {
    publishedReferenceDate: BASELINE_DATE,
    method: "Proxy retrospetiva: fechos OHLC não ajustados da primeira sessão em/apos 23/11/2026 até ao último fecho disponível; 7 ações da lista inicial com pesos IGUAIS. Sem reconstituir compras reais nem incluir dividendos.",
    firstList, laterList, equalWeightFirstListPct: verified.length === FIRST_PICKS.length ? r(mean(verified)) : null,
    lossCount: verified.filter(x=>x<0).length,
    dataAsOf: firstList.map(x=>x.lastDate).filter((x): x is string=>!!x).sort().at(0) || null,
    limitations: ["Não há snapshot imutável das ponderações originais nem preços/horas das ordens: esta NÃO é a rentabilidade real do investidor.", "Não inclui dividendos, comissões, impostos, slippage ou reequilíbrio. Máximos/mínimos intradiários não provam que um stop ou alvo tenha sido executado.", "As ações mencionadas mais tarde são mostradas separadamente; substituí-las retroativamente na lista inicial esconderia perdas (viés de sobrevivência)."]
  };
}

export interface Diagnostic { samples: number; wins: number; winRatePct: number | null; avgNetPct: number | null; note: string }
export interface CandidateReview {
  symbol: string; name: string; sector: string; country: string;
  status: "APROVADA PARA ESTUDO" | "EM OBSERVAÇÃO" | "REJEITADA" | "SEM DADOS";
  checks: { name: string; passed: boolean; detail: string }[];
  close: number | null; asOf: string | null; source: string;
  oneMonthPct: number | null; threeMonthPct: number | null;
  stop: number | null; riskPerSharePct: number | null;
  diagnostic: Diagnostic | null;
  evidence: string[];
  invalidation: string;
}
export interface TacticalHolding { symbol: string; name: string; sector: string; country: string; close: number; shares: number; allocated: number; weightPct: number; stop: number; maxPlannedLoss: number; asOf: string; evidence: string[]; invalidation: string }
export interface TacticalReview {
  asOf: string; budget: number; horizonMonths: number; targetPct: number;
  status: "EM CAIXA" | "EXPOSIÇÃO PARCIAL PARA ESTUDO";
  strategy: string; holdings: TacticalHolding[]; cash: number; invested: number; cashPct: number; requiredEquityMovePct: number | null;
  candidates: CandidateReview[]; audit: HistoricAudit; limitations: string[]; dataStatus: string;
}

/** Teste DIAGNÓSTICO: janelas não sobrepostas, usa só fechos conhecidos até cada instante. Não valida o universo/estratégia fora da amostra. */
function diagnostic(c: OhlcCandle[], horizon: number): Diagnostic {
  let samples=0, wins=0, total=0;
  const closes=c.map(x=>x.c);
  for(let i=150;i+horizon<c.length;i+=horizon){
    const prior=closes.slice(0,i+1); const p=prior.at(-1)!;
    if (!(p>sma(prior,20) && sma(prior,20)>sma(prior,50) && p>prior[i-20])) continue;
    const entry=c[i+1].o, exit=c[i+horizon].c;
    if (!(entry>0 && exit>0)) continue;
    const net=(exit/entry-1)*100-0.3; // 0.3% round-trip cost illustrative, not broker-specific
    samples++; if(net>0)wins++; total+=net;
  }
  return { samples, wins, winRatePct:samples?r(wins/samples*100):null, avgNetPct:samples?r(total/samples):null,
    note:"Amostra diagnóstica de sinal simples (preço>MM20>MM50 e momentum 20d), entrada na abertura seguinte, saída no fecho após o horizonte, 0,3% custos ilustrativos. Usa só títulos hoje listados: viés de sobrevivência; NÃO é um backtest ponto-no-tempo da carteira nem probabilidade futura." };
}

function shortlist(u: UniverseRow[]): UniverseRow[] {
  const supported = new Set(["EURONEXT", "BME", "XETR", "MIL", "VIE", "FWB"]);
  return u.filter(x=>supported.has(x.tv.split(":")[0]) && x.currency==="EUR" && !!x.price && x.price>0 && (x.marketCap??0)>2e9 && (x.avgVol??0)*x.price>1e6 && x.rsi!==null && x.sma20!==null && x.sma50!==null && x.macd!==null && x.macdSignal!==null && (x.perf1m??-99)>0 && (x.perf1m??99)<=15 && (x.perf3m??-99)>0 && x.rsi>=45 && x.rsi<=70)
    // Momentum com teto: não recompensar indefinidamente quem já subiu muito.
    .sort((a,b)=>Math.min(12,b.perf1m??0)+Math.min(18,(b.perf3m??0)*0.55)+Math.min(20,(b.roe??0)*0.25)-Math.min(12,(a.perf1m??0))-Math.min(18,(a.perf3m??0)*0.55)-Math.min(20,(a.roe??0)*0.25))
    .slice(0,30);
}

export async function buildTacticalReview(budget=100000, horizonMonths=2, targetPct=6): Promise<TacticalReview> {
  const b=Math.max(1000,Math.min(100000,Math.round(budget)));
  const h=Math.max(1,Math.min(3,Math.round(horizonMonths)));
  const t=Math.max(1,Math.min(15,Number(targetPct)||6));
  const [universe, audit]=await Promise.all([fetchEuroUniverse().catch(()=>[] as UniverseRow[]),auditEarlierPicks()]);
  const scan=shortlist(universe);
  // A janela de avaliação é de 10–20 sessões; 40+ sessões em 2 anos não produziria amostra suficiente.
  // Isto é apenas diagnóstico histórico, NÃO valida a carteira fora da amostra.
  const diagnosticHorizon = h === 1 ? 10 : 20;
  const candidates=await Promise.all(scan.map(async (x: UniverseRow): Promise<CandidateReview> => {
    const result=await getCandles(x.symbol,"2y").catch(()=>null);
    const candles=result?.candles||[];const last=candles.at(-1);const close=last?.c??null;
    const age=last?(Date.now()-last.t)/DAY:Infinity;
    const recent1=close&&candles.length>22?r((close/candles.at(-22)!.c-1)*100):null;
    const recent3=close&&candles.length>65?r((close/candles.at(-65)!.c-1)*100):null;
    const gap=close&&x.price?r(Math.abs(close/x.price-1)*100):null;
    const guide=close&&candles.length>=150?buildGuideAnalysis({symbol:x.symbol,name:x.name,price:close,currency:"EUR",candles,fundamentals:{per:x.per,pbv:x.pbv,roe:x.roe,dy:x.dy,payout:x.payout},peers:[]}):null;
    const diag=candles.length>=200?diagnostic(candles,diagnosticHorizon):null;
    const daysToEarnings=x.nextEarnings?Math.round((x.nextEarnings*1000-Date.now())/DAY):null;
    const checks=[
      {name:"Velas OHLCV completas e recentes",passed:candles.length>=200&&age<=5&&result?.source!=="nenhuma"&&candles.slice(-20).filter(c=>c.v>0&&c.h>c.l).length>=16,detail:`${candles.length} velas; último fecho ${last?dateOf(last.t):"N/D"} (${result?.source||"N/D"}); OHLCV completo ${candles.slice(-20).filter(c=>c.v>0&&c.h>c.l).length}/20.`},
      {name:"Cotação consistente entre fontes",passed:gap!==null&&gap<=2,detail:`Diferença scanner/fecho: ${gap??"N/D"}% (limite 2%).`},
      {name:"Momentum positivo sem comprar extensão",passed:recent1!==null&&recent3!==null&&recent1>0&&recent1<=15&&recent3>0&&!!close&&!!guide&&close<=guide.movingAverages.mm20*1.08,detail:`1M ${recent1??"N/D"}% (limite +15%); 3M ${recent3??"N/D"}%; preço até 8% acima da MM20.`},
      {name:"Tendência confirmada no histórico",passed:guide?.trend.kind==="BULLISH"&&guide?.trend.confirmed===true&&guide?.movingAverages.light==="VERDE",detail:guide?`${guide.trend.label}, ${guide.trend.contacts} contactos; MM20 ${guide.movingAverages.mm20}, MM50 ${guide.movingAverages.mm50}.`:"Sem velas suficientes."},
      {name:"Semáforo sem sinais contrários",passed:!!guide&&guide.semaforo.greens>=4&&guide.semaforo.reds===0,detail:guide?`${guide.semaforo.greens} verdes, ${guide.semaforo.reds} vermelhos.`:"Não observável."},
      {name:"Qualidade fundamental mínima",passed:x.per!==null&&x.per>0&&x.per<=30&&x.roe!==null&&x.roe>=8,detail:`PER ${x.per?.toFixed(1)??"N/D"} (0–30); ROE ${x.roe?.toFixed(1)??"N/D"}% (mínimo 8%). Dados do scanner, a confirmar no relatório da emitente.`},
      {name:"Sem resultados iminentes não analisados",passed:daysToEarnings===null||daysToEarnings<0||daysToEarnings>7,detail:daysToEarnings===null?"Data de resultados não disponível; confirmar no site da emitente.":`Resultados em ${daysToEarnings} dias. Janela de 0–7 dias exige análise específica antes de entrar.`},
      {name:"Diagnóstico histórico não contradiz",passed:!!diag&&diag.samples>=(diagnosticHorizon===10?8:5)&&(diag.winRatePct??0)>=55&&(diag.avgNetPct??0)>0,detail:diag?`${diag.samples} sinais não sobrepostos de ${diagnosticHorizon} sessões; acerto observado ${diag.winRatePct??"N/D"}%, retorno líquido médio ${diag.avgNetPct??"N/D"}%. Exige ≥${diagnosticHorizon===10?8:5} sinais, ≥55% e média >0; NÃO é probabilidade futura.`:"Amostra indisponível."},
    ];
    const approved=checks.every(z=>z.passed);
    const observation=checks[0].passed&&checks[1].passed&&!!guide&&guide.trend.kind==="BULLISH"&&guide.semaforo.greens>=3&&guide.semaforo.reds<=1;
    const stop=close? r(Math.min(close*0.98,Math.max(close*0.94, (guide?.levels.support??close*0.94)*0.995))):null;
    return {symbol:x.symbol,name:x.name,sector:x.sector??"N/D",country:x.country,status:!close?"SEM DADOS":approved?"APROVADA PARA ESTUDO":observation?"EM OBSERVAÇÃO":"REJEITADA",checks,close:close?r(close):null,asOf:last?dateOf(last.t):null,source:result?.source||"nenhuma",oneMonthPct:recent1,threeMonthPct:recent3,stop,riskPerSharePct:close&&stop?r((1-stop/close)*100):null,diagnostic:diag,evidence:approved?[`Preço ${close?.toFixed(2)} acima de MM20 ${guide?.movingAverages.mm20} e MM50 ${guide?.movingAverages.mm50} em ${dateOf(last!.t)}.`,`Tendência ${guide?.trend.label.toLowerCase()} com ${guide?.trend.contacts} contactos e ${guide?.semaforo.greens} sinais verdes/0 vermelhos.`,`1M ${recent1}%; 3M ${recent3}%; teste histórico: ${diag!.wins}/${diag!.samples} sinais positivos (não calibra futuro).`]:[],invalidation:guide?`Perda do suporte ${guide.levels.support} € ou fecho abaixo da MM50 ${guide.movingAverages.mm50} € invalida a tese.`:"Sem informação suficiente para um plano."};
  }));
  const holdings:TacticalHolding[]=[];let invested=0;
  const bySector=new Map<string,number>(),byCountry=new Map<string,number>();
  for(const x of candidates.filter(x=>x.status==="APROVADA PARA ESTUDO")){
    if(holdings.length>=7)break;
    if((bySector.get(x.sector)??0)>=2 || (byCountry.get(x.country)??0)>=3)continue;
    const maxPerName=b*0.08; const shares=Math.floor(maxPerName/(x.close||Infinity));
    if(shares<1 || !x.stop || !x.close || !x.asOf)continue;
    const allocated=r(shares*x.close);
    holdings.push({symbol:x.symbol,name:x.name,sector:x.sector,country:x.country,close:x.close,shares,allocated,weightPct:r(allocated/b*100),stop:x.stop,maxPlannedLoss:r(shares*(x.close-x.stop)),asOf:x.asOf,evidence:x.evidence,invalidation:x.invalidation});invested+=allocated;
    bySector.set(x.sector,(bySector.get(x.sector)??0)+1);byCountry.set(x.country,(byCountry.get(x.country)??0)+1);
  }
  invested=r(invested);const cash=r(b-invested);
  return {asOf:new Date().toISOString(),budget:b,horizonMonths:h,targetPct:t,status:holdings.length?"EXPOSIÇÃO PARCIAL PARA ESTUDO":"EM CAIXA",strategy:"Sem objetivo garantido: filtrar velas reais e recentes, confirmar a tendência, rejeitar divergência entre fornecedores e exigir um diagnóstico histórico minimamente não adverso. Se nenhum título passar, não investir. Exposição máxima 8% por ação, sete posições, 2 por setor, 3 por país; restante em caixa (não é ação).",holdings,invested,cash,cashPct:r(cash/b*100),requiredEquityMovePct:invested>0?r((t/100*b)/invested*100):null,candidates,audit,dataStatus:universe.length?`${universe.length} ações no universo atual; ${scan.length} candidatas estudadas, ${candidates.filter(x=>x.status==="APROVADA PARA ESTUDO").length} passaram todos os filtros.`:"Scanner indisponível: não investir sem dados atuais.",limitations:["A carteira original falhou o objetivo; não se esconde a lista inicial escolhendo apenas vencedores a posteriori.","O teste de sinais em títulos hoje listados sofre viés de sobrevivência e seleção; não demonstra uma vantagem estatística fora da amostra. Não calculamos probabilidades de sucesso nem rentabilidade esperada de +6%.","Sem ordens reais não se calcula P/L do utilizador. Stops não garantem preço de saída: gaps, custos e liquidez podem causar perdas maiores.","Uma exposição parcial torna +6% sobre o CAPITAL TOTAL ainda mais exigente; o cálculo mostra a subida que a parte investida teria de atingir.","Não substitui aconselhamento adequado ao teu perfil, diversificação, prazos e capacidade de suportar perdas."]};
}
