import type {LayerInput} from "./research-layers";
export type SecFiling={form:string;filedAt:string;periodOfReport:string|null;accession:string;url:string};
export type SecEvidence={available:boolean;cik?:string;company?:string;exchanges?:string[];filings:SecFiling[];source:string;message:string;limited:boolean};
const hosts=["https://data.sec.gov","https://www.sec.gov"];const cache=new Map<string,{at:number;data:SecEvidence}>();
let lastRequest=0;
async function secGet(url:string){const wait=110-(Date.now()-lastRequest);if(wait>0)await new Promise(r=>setTimeout(r,wait));lastRequest=Date.now();
 const response=await fetch(url,{headers:{"User-Agent":"TickerLab research contact: research@example.invalid","Accept":"application/json"},signal:AbortSignal.timeout(6500),cache:"no-store"});if(!response.ok)throw new Error(`SEC ${response.status}`);return response.json();}
export async function getSecEvidence(ticker:string):Promise<SecEvidence>{
 const hit=cache.get(ticker);if(hit&&Date.now()-hit.at<3600000)return hit.data;
 try{
  const map=await secGet("https://www.sec.gov/files/company_tickers.json") as Record<string,{cik_str:number;ticker:string;title:string}>;
  const row=Object.values(map).find(r=>r.ticker?.toUpperCase()===ticker.toUpperCase());
  if(!row){const result={available:false,filings:[],source:"https://www.sec.gov/about/developer-resources",message:"Sem CIK para este ticker na lista oficial; emissores não americanos não são inferidos.",limited:true};cache.set(ticker,{at:Date.now(),data:result});return result;}
  const cik=String(row.cik_str).padStart(10,"0");
  const submissions=await secGet(`${hosts[0]}/submissions/CIK${cik}.json`) as {name?:string;exchanges?:string[];filings?:{recent?:{form:string[];filingDate:string[];reportDate:string[];accessionNumber:string[];primaryDocument:string[]}}};
  const recent=submissions.filings?.recent;
  const filings:SecFiling[]=[];
  if(recent)for(let i=0;i<recent.form.length&&filings.length<6;i++){
   const form=recent.form[i];if(!["10-K","10-Q","8-K","20-F","6-K"].includes(form))continue;
   const accession=recent.accessionNumber[i];filings.push({form,filedAt:recent.filingDate[i],periodOfReport:recent.reportDate[i]||null,accession,
    url:`https://www.sec.gov/Archives/edgar/data/${Number(cik)}/${accession.replaceAll("-","")}/${recent.primaryDocument[i]}`});
  }
  const result:SecEvidence={available:filings.length>0,cik,company:submissions.name,exchanges:submissions.exchanges,filings,source:`https://data.sec.gov/submissions/CIK${cik}.json`,message:filings.length?"Documentos oficiais encontrados; a data listada é a data de entrega, não o conteúdo verificado.":"Sem entregas recentes elegíveis.",limited:false};
  cache.set(ticker,{at:Date.now(),data:result});return result;
 }catch(e){return{available:false,filings:[],source:"https://www.sec.gov/about/developer-resources",message:`Serviço SEC temporariamente indisponível (${(e as Error).message}); não se inventou um documento.`,limited:true};}
}
export function secLayerInput(symbol:string,evidence:SecEvidence):Partial<LayerInput>{
 return{filings:{available:evidence.available,source:evidence.source,period:evidence.filings[0]?.periodOfReport??null,
  items:evidence.filings.slice(0,3).map(f=>`${f.form} entregue a ${f.filedAt}${f.periodOfReport?` (período ${f.periodOfReport})`:""}: abrir original`),
  limitations:[evidence.message,"Não interpretámos automaticamente o conteúdo integral do documento; ligações são para verificação humana."]}};
}
