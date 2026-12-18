import {NextResponse} from "next/server";
import {runTacticalAudit} from "@/lib/tactical-audit";
export const runtime="nodejs";export const dynamic="force-dynamic";export const maxDuration=60;
export async function GET(){
 try{const audit=await runTacticalAudit();return NextResponse.json({audit,status:"EM CAIXA",recommendation:"Não abrir posições sem confirmação atual; meta de +6% em 1–2 meses não fundamentada."},{headers:{"Cache-Control":"no-store"}});}
 catch(e){console.error("tactical audit",e);return NextResponse.json({error:"Auditoria temporariamente indisponível; não apresentamos uma carteira sem confirmação."},{status:503});}
}
