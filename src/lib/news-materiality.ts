import type {NewsArticle} from "./news";
import {filterRecentNews} from "./news-policy";

export type ArticleSignal={id:string;title:string;publishedAt:string;source:string;via:string;url:string;hoursAgo:number;score:number;tags:string[];recencyWeight:number;material:boolean;reason:string};
export type NewsLayer={count:number;materialCount:number;newestAt:string|null;publishers:number;fresh24h:number;fresh48h:number;fresh72h:number;score:number;directionHint:"favorable"|"unfavorable"|"mixed"|"unknown";signalArticles:ArticleSignal[];notes:string[]};
const RULES:[string,RegExp,number][]=[
 ["resultados",/\b(resultados?|earnings?|lucro|preju[ií]zo|receita|revenue|margem|guidance|orienta[cç][aã]o|previs[aã]o)\b/i,2],
 ["orientação",/\b(guidance|forecast|outlook|upgrade|downgrade|revis[aã]o|analista|price target)\b/i,2],
 ["operação",/\b(fus[aã]o|aquisi[cç][aã]o|merger|acquisition|contrato|contrato|pedido|licen[cç]a|aprova[cç][aã]o|regulat[oó]rio)\b/i,1.5],
 ["risco",/\b(lit[ií]gio|processo|investiga[cç][aã]o|multa|fraude|fal[eê]ncia|bankruptcy|recall|alerta|risco|queda|perda|preju[ií]zo)\b/i,-2],
 ["capital",/\b(dividendo|dividend|buyback|recompra|emisso|capital|obliga[cç][oõ]es|d[ií]vida)\b/i,1],
 ["catalisador",/\b(contrato|lan[cç]amento|produto|inova[cç][aã]o|parceria|nova f[aá]brica|expans[aã]o|recorde)\b/i,1],
];
export function analyzeNewsLayer(articles:NewsArticle[]|null|undefined,now=Date.now()):NewsLayer{
 const fresh=filterRecentNews(articles??[],72,now);
 const signalArticles:ArticleSignal[]=fresh.map(a=>{
  const hoursAgo=(now-Date.parse(a.publishedAt))/3600000;const tags:string[]=[];let score=0;
  for(const [tag,re,weight] of RULES)if(re.test(a.title)){tags.push(tag);score+=weight;}
  const recency=Math.pow(0.5,hoursAgo/24);
  const material=tags.length>0&&hoursAgo<=48;
  return{id:a.id,title:a.title,publishedAt:a.publishedAt,source:a.source,via:a.via,url:a.url,hoursAgo:Math.round(hoursAgo*10)/10,score:Math.round(score*recency*100)/100,tags,material,recencyWeight:Number(recency.toFixed(3)),reason:material?"Critério explícito: título com termo material da lista pública e publicação nas últimas 48h.":tags.length===0?"Sem termo material reconhecido; não altera o veredicto.":"Fora da janela de 48h da camada de materialidade; continua visível como contexto de 72h."};
 }).sort((a,b)=>b.score-a.score||Date.parse(b.publishedAt)-Date.parse(a.publishedAt));
 const material=signalArticles.filter(a=>a.material);
 const score=Number(material.reduce((n,a)=>n+a.score,0).toFixed(2));
 const directionHint=score>=2?"favorable":score<=-2?"unfavorable":material.length>0?"mixed":"unknown";
 return{count:fresh.length,materialCount:material.length,newestAt:fresh.map(a=>a.publishedAt).sort().at(-1)??null,publishers:new Set(fresh.map(a=>a.source.toLowerCase())).size,
  fresh24h:fresh.filter(a=>(now-Date.parse(a.publishedAt))/3600000<=24).length,fresh48h:fresh.filter(a=>(now-Date.parse(a.publishedAt))/3600000<=48).length,fresh72h:fresh.length,
  score,directionHint,signalArticles:signalArticles.slice(0,12),notes:["Atualidade não é impacto nem surpresa. A pontuação é apenas uma heurística de materialidade sobre o título.","Notícia material não se traduz automaticamente em compra ou venda: o preço pode já tê-la incorporado.","Nenhuma manchete é usada como voto direto do veredicto técnico."]};
}
