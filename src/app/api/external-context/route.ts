import { NextResponse } from "next/server";
import { fetchExternalContext } from "@/lib/external-context";
export const dynamic = "force-dynamic";
export const maxDuration = 30;
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const symbol = (q.get("symbol") || "").toUpperCase();
  const currency = (q.get("currency") || "").toUpperCase();
  if (!/^[A-Z0-9.\-]{1,24}$/.test(symbol) || !/^[A-Z]{3,4}$/.test(currency)) return NextResponse.json({ error: "Parâmetros inválidos" }, { status: 400 });
  try { return NextResponse.json(await fetchExternalContext(symbol, currency), { headers: { "Cache-Control": "public, s-maxage=900" } }); }
  catch { return NextResponse.json({ error: "Fonte oficial indisponível" }, { status: 503 }); }
}
