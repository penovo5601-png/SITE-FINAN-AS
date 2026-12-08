import type {Candle} from "./yahoo";
import {adx,macd,rsi,sma} from "./indicators";

export type Evidence={id:string;label:string;state:"positive"|"negative"|"mixed"|"missing";fact:string;implication:string;source:string};
export type ValuationVerdict={symbol:string;status:"ok"|"insufficient";answer:"COMPRAR"|"AGUARDAR"|"NÃO COMPRAR";riskLevel:"elevado"|"moderado"|"indisponível";evidence:Evidence[];support:number;opposition:number;missing:number;thesis:string;invalidation:string;timeHorizon:string;rules:string[];limitations:string[]};
const n=(v:number|null|undefined,d=2)=>v==null||!Number.isFinite(v)?"—":v.toFixed(d);
/** Veredito sobre dados OHLCV completos e observados. Notícias não votam automaticamente. */
export function valuationVerdict(symbol:string,history:Candle[],now=Date.now(),company?:{per:number|null;roe:number|null;peersPerMedian:number|null}):ValuationVerdict{
 const closed=history.filter(c=>c.t<=now).slice(-252),closes=closed.map(c=>c.c),latest=closed.at(-1),price=latest?.c??0;
 const m20=sma(closes,20),m50=sma(closes,50),m200=sma(closes,200),mm20=m20.at(-1)??null,mm50=m50.at(-1)??null,mm200=m200.at(-1)??null;
 const r=rsi(closes).at(-1)??null,ad=adx(closed,14).adx.at(-1)??null,mm=macd(closes),line=mm.line.at(-1)??null,signal=mm.signal.at(-1)??null,hist=mm.hist.at(-1)??null;
 const year=closes.slice(-252),yearLow=year.length?Math.min(...year!):null,yearHigh=year.length?Math.max(...year!):null;
 const ret6=closes.length>=126?(price/closes[closes.length-126]-1)*100:null;
 const evidence:Evidence[]=[];
 const add=(id:string,label:string,state:Evidence["state"],fact:string,implication:string,source:string)=>evidence.push({id,label,state,fact,implication,source});
 add("trend","Estrutura de tendência",!price||mm20==null||mm50==null?"missing":price>mm20!&&mm20!>mm50!?"positive":price<mm20!&&mm20!<mm50!?"negative":"mixed",
  `Preço ${n(price)}, MM20 ${n(mm20!)}, MM50 ${n(mm50!)}.`,price>mm20!&&mm20!>mm50!?"Preço e médias alinhados a favor dos compradores.":price<mm20!&&mm20!<mm50!?"Médias alinhadas contra os compradores.":"Sem alinhamento claro: a compra exige mais confirmação.","OHLCV · 252 sessões");
 add("long","Tendência estrutural",mm200==null||!price?"missing":price>mm200!?"positive":"negative",`SMA200 ${n(mm200!)}; preço ${price>mm200!?"acima":"abaixo"}.`,price>mm200!?"Regime de longo prazo construtivo.":"Abaixo da média de referência de longo prazo.","OHLCV · SMA200");
 add("momentum","Momento",r==null?"missing":r!>=70?"negative":r!>=50?"positive":r! <=30?"mixed":"negative",`RSI(14) ${n(r!,1)}; retorno de 6 meses ${n(ret6,1)}%.`,r!>=70?"Extensão elevada: risco de retração e não de perseguir compra.":r!>=50?"Compradores no controlo, sem extremo de sobrecompra.":r! <=30?"Possível recuperação, mas sem confirmação de tendência.":"Momento fraco.","OHLCV · RSI de Wilder");
 add("regime","Força vs direção",ad==null||line==null||signal==null?"missing":ad!>=25&&line>signal?"positive":ad!>=25&&line<signal?"negative":ad!<20?"mixed":"mixed",`ADX ${n(ad!,1)}; MACD ${n(line,3)} vs sinal ${n(signal,3)}; histograma ${n(hist,3)}.`,ad!>=25?"Existe tendência; MACD fornece a direção, mas não garante continuação.":ad!<20?"Mercado lateral: MACD perde fiabilidade; não forçar compra.":"Tendência em transição.","OHLCV · ADX/MACD");
 add("levels","Risco/recompensa",yearLow==null||yearHigh==null||!price?"missing":price>=yearHigh*0.99?"mixed":price<=yearLow*1.05?"mixed":((yearHigh-price)/(price-yearLow)>=1.5?"positive":"negative"),`Máx ${n(yearHigh)} / mín ${n(yearLow)} do ano; distância ao máx ${yearHigh&&price?n((yearHigh/price-1)*100,1):"—"}%.`,yearHigh&&price&&price>=yearHigh*0.99?"Sem resistência acima, mas risco de extensão; exige gestão apertada.":"A distância aos extremos define o risco prático de entrada.","OHLCV · 52 semanas");
 const med=company?.peersPerMedian??null,per=company?.per??null,roe=company?.roe??null;
 add("relative","Valor relativo",per==null||med==null||med<=0?"missing":per<med*0.9&&(roe??0)>=10?"positive":per!>med*1.2||(roe??0)<6?"negative":"mixed",`PER ${n(per!)}; mediana de pares ${n(med)}; ROE ${n(roe,1)}%.`,per!=null&&med!=null&&per<med?"Preço mais baixo face a pares, se a qualidade se mantiver.":"Múltiplo relativo não apresenta vantagem.","TradingView · pares da indústria");
 const support=evidence.filter(e=>e.state==="positive").length,opposition=evidence.filter(e=>e.state==="negative").length,missing=evidence.filter(e=>e.state==="missing").length;
 const answer:ValuationVerdict["answer"]=missing>=3||evidence.length<5?"AGUARDAR":opposition>=2?"NÃO COMPRAR":support>=4&&opposition===0?"COMPRAR":"AGUARDAR";
 const riskLevel:ValuationVerdict["riskLevel"]=missing>=3?"indisponível":ad!=null&&ad!>=25?"elevado":"moderado";
 return{symbol,status:evidence.length>=4?"ok":"insufficient",answer,riskLevel,evidence,support,opposition,missing,
  thesis:`${symbol}: ${answer==="COMPRAR"?"há alinhamento entre tendência, momento, regime e/ou valor relativo":answer==="NÃO COMPRAR"?"existem sinais contrários suficientes para não iniciar uma compra nesta leitura":"a evidência não é suficiente ou é contraditória; esperar é uma decisão válida"}. ${support} apoios, ${opposition} objeções e ${missing} critérios sem dados. Veredito condicional sobre dados observados, não recomendação personalizada.`,
  invalidation:"Reavaliar se o preço fechar abaixo da MM20/MM50 relevante, se o MACD cruzar contra a tendência, se o RSI entrar em extensão ou se o PER/ROE deixarem de ser favoráveis face aos pares. Um gap ou evento de resultados pode tornar qualquer nível obsoleto.",
  timeHorizon:"Revisão técnica recomendada: semanal; decisões de curto prazo não têm base estatística sólida nestas fontes.",
  rules:["Preço > MM20 > MM50 é necessária, não suficiente, para compra.","Se ADX < 20, o mercado é lateral e MACD não deve ser a confirmação principal.","RSI ≥ 70 é alerta de extensão, não venda automática.","PER abaixo dos pares só é relevante com ROE e qualidade observada.","Notícias antigas (>72h) e manchetes isoladas não contam como voto."],
  limitations:["Regras técnicas são heurísticas, não probabilidades calibradas.","Sem previsão de lucros ou fluxo de caixa futuros, não é possível afirmar retorno-alvo financeiramente fundamentado.","Não inclui custos, impostos nem a situação financeira pessoal."]};
}
