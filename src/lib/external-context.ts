export interface PrimaryFiling { form: string; filedAt: string; documentUrl: string; issuer: string }
export interface MacroObservation { label: string; value: number; unit: string; asOf: string; source: string; url: string }
export interface ExternalContext {
  filings: PrimaryFiling[];
  issuer: string | null;
  primaryStatus: "VERIFICADO" | "NÃO DISPONÍVEL" | "NÃO APLICÁVEL";
  primaryUrl: string | null;
  macro: MacroObservation | null;
  warnings: string[];
}
const UA = process.env.SEC_USER_AGENT || "StockResearchDemo research-contact@example.com";
const cache = new Map<string, { at: number; value: unknown }>();
async function getCachedJson(url: string, ttl: number): Promise<any> {
  const hit = cache.get(url);
  if (hit && Date.now() - hit.at < ttl) return hit.value;
  const r = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/json" }, signal: AbortSignal.timeout(7000), next: { revalidate: Math.ceil(ttl / 1000) } });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const j = await r.json(); cache.set(url, { at: Date.now(), value: j }); return j;
}

async function getSecFilings(symbol: string): Promise<Pick<ExternalContext,"filings"|"issuer"|"primaryStatus"|"primaryUrl">> {
  const browse = `https://www.sec.gov/edgar/search/#/q=${encodeURIComponent(symbol)}`;
  const mapping = await getCachedJson("https://www.sec.gov/files/company_tickers.json", 24 * 3600_000);
  const entry: { cik_str: number; ticker: string; title: string } | undefined = Object.values(mapping).find((row: any) => String(row.ticker).toUpperCase() === symbol) as any;
  if (!entry) return { filings: [], issuer: null, primaryStatus: "NÃO DISPONÍVEL", primaryUrl: browse };
  const cik = String(entry.cik_str).padStart(10, "0");
  const j = await getCachedJson(`https://data.sec.gov/submissions/CIK${cik}.json`, 30 * 60_000);
  const recent = j?.filings?.recent;
  const filings: PrimaryFiling[] = [];
  if (recent?.form && recent?.filingDate && recent?.accessionNumber) {
    for (let i = 0; i < recent.form.length && filings.length < 6; i++) {
      const form = String(recent.form[i]);
      if (!["10-K", "10-Q", "20-F", "6-K", "8-K", "40-F"].includes(form)) continue;
      const accession = String(recent.accessionNumber[i]).replace(/-/g, "");
      const filename = String(recent.primaryDocument?.[i] || "");
      if (!filename || !/^[-.\w]+$/.test(filename)) continue;
      filings.push({ form, filedAt: String(recent.filingDate[i]), documentUrl: `https://www.sec.gov/Archives/edgar/data/${entry.cik_str}/${accession}/${filename}`, issuer: entry.title });
    }
  }
  return { filings, issuer: entry.title, primaryStatus: filings.length ? "VERIFICADO" : "NÃO DISPONÍVEL", primaryUrl: `https://www.sec.gov/edgar/browse/?CIK=${entry.cik_str}` };
}

async function getMacro(currency: string): Promise<MacroObservation | null> {
  if (currency === "EUR") {
    const url = "https://data-api.ecb.europa.eu/service/data/FM/B.U2.EUR.4F.KR.MRR_FR.LEV?format=csvdata&lastNObservations=1";
    const r = await fetch(url, { signal: AbortSignal.timeout(6000), next: { revalidate: 24 * 3600 } });
    if (!r.ok) return null;
    const lines = (await r.text()).trim().split(/\r?\n/);
    const header = lines[0]?.split(",") || [];
    const row = lines.at(-1)?.split(",") || [];
    const date = row[header.indexOf("TIME_PERIOD")]; const value = Number(row[header.indexOf("OBS_VALUE")]);
    if (!date || !Number.isFinite(value)) return null;
    return { label: "Taxa de refinanciamento principal do BCE", value, unit: "%", asOf: date, source: "Banco Central Europeu (BCE)", url };
  }
  if (currency === "USD") {
    const url = "https://fred.stlouisfed.org/graph/fredgraph.csv?id=DGS10";
    const r = await fetch(url, { signal: AbortSignal.timeout(6000), next: { revalidate: 24 * 3600 } });
    if (!r.ok) return null;
    const rows = (await r.text()).trim().split(/\r?\n/).slice(-30).reverse();
    const found = rows.map(x => x.split(",")).find(x => x.length === 2 && x[1] !== "." && Number.isFinite(Number(x[1])));
    if (!found) return null;
    return { label: "Yield das Treasuries a 10 anos", value: Number(found[1]), unit: "%", asOf: found[0], source: "FRED / Federal Reserve Bank of St. Louis (DGS10)", url };
  }
  return null;
}

export async function fetchExternalContext(symbol: string, currency: string): Promise<ExternalContext> {
  const us = /^[A-Z][A-Z0-9-]{0,9}$/.test(symbol) && currency === "USD";
  const [primary, macro] = await Promise.allSettled([us ? getSecFilings(symbol) : Promise.resolve(null), getMacro(currency)]);
  const p = primary.status === "fulfilled" ? primary.value : null;
  const m = macro.status === "fulfilled" ? macro.value : null;
  const warnings: string[] = [];
  if (us && !p) warnings.push("SEC/EDGAR indisponível: os resultados e comunicados não foram confirmados em fonte primária nesta consulta.");
  if (!us) warnings.push("Fonte primária da emitente não ligada automaticamente a este ticker: confirmar o relatório de contas no sítio oficial da empresa/bolsa.");
  if (!m) warnings.push("Taxa macro oficial não disponível nesta consulta: o contexto macroeconómico não entra no sinal.");
  return { filings: p?.filings ?? [], issuer: p?.issuer ?? null, primaryStatus: us ? p?.primaryStatus ?? "NÃO DISPONÍVEL" : "NÃO APLICÁVEL", primaryUrl: p?.primaryUrl ?? null, macro: m, warnings };
}

