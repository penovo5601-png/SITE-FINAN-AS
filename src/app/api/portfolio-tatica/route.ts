import {NextResponse} from "next/server";
export const dynamic="force-dynamic";
export function GET(){return NextResponse.json({error:"O objetivo de +6% em 1–2 meses foi retirado: retornos de curto prazo não são previsíveis com rigor. Usa /carteiras com horizontes de 6–24 meses e hipóteses explícitas.",canonical:"/carteiras"},{status:410,headers:{"Cache-Control":"no-store"}});}
