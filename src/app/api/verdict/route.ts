import {NextResponse} from "next/server";
import {getPriceHistory} from "@/lib/price-history";
import {getPeerComparison} from "@/lib/peer-comparison";
import {valuationVerdict} from "@/lib/verdict-framework";
import {HORIZON_WARNING,INSTITUTIONAL_SOURCES} from "@/lib/institutional-research";
export const runtime="nodejs";export const dynamic="force-dynamic";export const maxDuration=60;
export async function GET(req:Request){
 const symbol=(new URL(req.url).searchParams.get("symbol")??"").trim().toUpperCase();
 if(!/^[A-Z0-9][A-Z0-9.\-]{0,23}$/.test(symbol))return NextResponse.json({error:"Ticker inválido."},{status:400});
 const [history,peers]=await Promise.all([getPriceHistory(symbol),getPeerComparison(symbol)]);
 if(!history)return NextResponse.json({error:"Sem histórico real disponível; não emitimos veredito sem dados."},{status:404});
 const verdict=valuationVerdict(symbol,history.candles,Date.now(),{per:peers.target?.per??null,roe:peers.target?.roe??null,peersPerMedian:peers.medians.per});
 return NextResponse.json({symbol,verdict,marketAsOf:history.lastBarAt,provider:history.provider,sources:INSTITUTIONAL_SOURCES,horizonWarning:HORIZON_WARNING},{headers:{"Cache-Control":"no-store"}});
}
