import {NextResponse} from "next/server";
export const dynamic="force-dynamic";
export function GET(){return NextResponse.json({error:"Endpoint histórico. Usa /api/research/guide.",canonical:"/guia"},{status:410,headers:{"Cache-Control":"no-store"}});}
