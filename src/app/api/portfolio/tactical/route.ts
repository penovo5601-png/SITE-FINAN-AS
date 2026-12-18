import { NextRequest, NextResponse } from "next/server";
import { buildTacticalReview } from "@/lib/tactical-reality";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
export async function GET(req: NextRequest) {
  const q = new URL(req.url).searchParams;
  const budget = Number(q.get("budget") ?? 100000);
  const horizon = Number(q.get("horizon") ?? 2);
  const target = Number(q.get("target") ?? 6);
  if (![budget,horizon,target].every(Number.isFinite) || budget < 1000 || budget > 100000 || horizon < 1 || horizon > 3 || target < 1 || target > 15) return NextResponse.json({ error: "Capital: 1.000–100.000 €, prazo: 1–3 meses e meta: 1–15%." }, { status: 400 });
  try { return NextResponse.json(await buildTacticalReview(budget,horizon,target), { headers: { "Cache-Control": "no-store" } }); }
  catch (e) { console.error("Tactical review:",e); return NextResponse.json({ error: "Não foi possível verificar os dados atuais. Não apresentamos uma carteira sem confirmação." }, { status: 503 }); }
}
