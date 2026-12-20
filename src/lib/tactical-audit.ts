import {createHash} from "node:crypto";
import { getPriceHistory } from "./price-history";
import { baseTicker } from "./providers/tradingview";

export type AuditedPick={symbol:string;entryDate:string|null;lastDate:string|null;entryClose:number|null;lastClose:number|null;liveClose:number|null;quoteGapPct:number|null;dataHash:string|null;returnPct:number|null;worstLowPct:number|null;bestHighPct:number|null;source:string;ok:boolean};
export type TacticalAudit={version:string;referenceDate:string;firstList:AuditedPick[];laterList:AuditedPick[];equalWeightFirstPct:number|null;lossCount:number;winCount:number;dataAsOf:string|null;method:string;findings:string[];limitations:string[]};
const BASE="2026-11-23";
const FIRST=["NOS.LS","LHA.DE","HNR1.DE","DEC.PA","RED.MC","CS.PA","PHIA.AS"];
const LATER=["AF.PA","HEI.DE","FRE.DE","TLX.DE"];
const date=(t:number)=>new Date(t).toISOString().slice(0,10);
const r=(n:number)=>Math.round(n*100)/100;
const mean=(a:number[])=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0;

async function auditSymbol(symbol:string):Promise<AuditedPick>{
 const h=await getPriceHistory(symbol,true).catch(()=>null);const candles=h?.candles??[];
 const first=candles.find(c=>date(c.t)>=BASE),last=candles.at(-1),after=first?candles.filter(c=>c.t>=first.t):[];
 const ok=!!first&&!!last&&first.t<last.t&&date(first.t)<="2026-11-27";
 const liveClose=last?.c??null;const quoteGapPct=null;const hash=createHash("sha256").update(JSON.stringify({symbol,candles:candles.map(c=>[c.t,c.c])})).digest("hex").slice(0,12);
 return{symbol,entryDate:first?date(first.t):null,lastDate:last?date(last.t):null,entryClose:ok?r(first.c):null,lastClose:last?r(last.c):null,liveClose,quoteGapPct,dataHash:hash,
  returnPct:ok?r((last.c/first.c-1)*100):null,worstLowPct:ok?r((Math.min(...after.map(c=>c.l))/first.c-1)*100):null,
  bestHighPct:ok?r((Math.max(...after.map(c=>c.h))/first.c-1)*100):null,source:h?.provider??"nenhuma",ok};
}
export async function runTacticalAudit():Promise<TacticalAudit>{
 const [firstList,laterList]=await Promise.all([Promise.all(FIRST.map(auditSymbol)),Promise.all(LATER.map(auditSymbol))]);
 const valid=firstList.map(x=>x.returnPct).filter((x):x is number=>x!==null);
 const lossCount=valid.filter(x=>x<0).length,winCount=valid.filter(x=>x>0).length,average=valid.length?mean(valid):null;
 const findings=[
  `Das ${valid.length} ações verificadas da lista original, ${lossCount} terminaram abaixo do preço de referência e ${winCount} acima.`,
  `Resultado médio ponderado igualitário: ${average==null?"não verificável":`${average>0?"+":""}${average.toFixed(2)}%`}. A meta +6% em 1–2 meses não foi atingida por esta seleção.`,
  "Substituir retroativamente as perdas por nomes mencionados mais tarde esconderia o resultado real; esses nomes ficam numa lista separada.",
 ];
 return{version:"2026.11-tactical-audit-v1",referenceDate:BASE,firstList,laterList,equalWeightFirstPct:average==null?null:r(average),lossCount,winCount,
  dataAsOf:firstList.map(x=>x.lastDate).filter((x):x is string=>!!x).sort().at(-1)??null,
  method:"Proxy retrospetivo com velas reais: fecho da primeira sessão em/após 23/11/2026 até ao último fecho disponível. Pesos iguais na lista original; sem reconstruir ordens reais.",
  findings,
  limitations:["Não há snapshot imutável das ponderações originais nem dos preços/horas de compra: não é a rentabilidade real de nenhum investidor.","Não inclui dividendos, comissões, impostos, slippage ou rebalanceamento. Máximos/mínimos intradiários não provam execução de stop ou alvo.","Resultado retrospetivo não é uma probabilidade futura nem uma previsão calibrada."]};
}
