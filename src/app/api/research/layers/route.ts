import {NextResponse} from "next/server";
import {getPriceHistory} from "@/lib/price-history";
import {getPeerComparison} from "@/lib/peer-comparison";
import {fetchStockNews,applyNewsWindow} from "@/lib/news";
import {analyzeNewsLayer} from "@/lib/news-materiality";
import {getSecEvidence,secLayerInput} from "@/lib/sec-edgar";
import {buildLayeredResearch} from "@/lib/research-layers";
import {valuationVerdict} from "@/lib/verdict-framework";
import {HORIZON_WARNING,INSTITUTIONAL_SOURCES} from "@/lib/institutional-research";
export const runtime="nodejs";export const dynamic="force-dynamic";export const maxDuration=60;
export async function GET(req:Request){
 const symbol=(new URL(req.url).searchParams.get("symbol")??"").trim().toUpperCase();
 if(!/^[A-Z0-9][A-Z0-9.\-]{0,23}$/.test(symbol))return NextResponse.json({error:"Ticker inválido."},{status:400});
 const [history,peers,feed]=await Promise.all([
  getPriceHistory(symbol),getPeerComparison(symbol),
  fetchStockNews({symbol}).catch(()=>null),
 ]);
 if(!history)return NextResponse.json({error:"Sem histórico real; não emitimos camada de preço fictícia."},{status:404});
 const [sec,news]=await Promise.all([getSecEvidence(symbol),Promise.resolve(analyzeNewsLayer(applyNewsWindow(feed??{articles:[]} as never,72).articles))]);
 const verdict=valuationVerdict(symbol,history.candles,Date.now(),{per:peers.target?.per??null,roe:peers.target?.roe??null,peersPerMedian:peers.medians.per});
 const layers=buildLayeredResearch({
  symbol,marketAsOf:history.lastBarAt,bars:history.candles.length,trend:verdict.answer,
  indicators:[`RSI/MACD/ADX e médias 20/50/200 usados no veredicto ${verdict.answer}`,`${verdict.support} argumentos a favor · ${verdict.opposition} contra · ${verdict.missing} sem dados`],
  valuation:{per:peers.target?.per??null,pbv:peers.target?.pbv??null,roe:peers.target?.roe??null,peers:peers.peers.length,quality:null,intrinsic:"Valor intrínseco da app, quando disponível, separado da decisão."},
  ...secLayerInput(symbol,sec),news:{count:news.count,publishers:news.publishers,newest:news.newestAt??undefined},
  macro:[`${INSTITUTIONAL_SOURCES.length} fontes públicas com horizonte e limites identificados.`,HORIZON_WARNING],
  decision:verdict.thesis,verdict:verdict.answer,
 });
 return NextResponse.json({symbol,layers,verdict,news,sec,sources:INSTITUTIONAL_SOURCES,horizonWarning:HORIZON_WARNING},{headers:{"Cache-Control":"no-store"}});
}
