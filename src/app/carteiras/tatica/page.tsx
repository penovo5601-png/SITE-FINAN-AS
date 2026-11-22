import type { Metadata } from "next";
import PortfolioBuilder from "@/components/PortfolioBuilder";
export const metadata: Metadata = { title: "Carteira Tática · objetivo +6% em 2 meses · só ações", description: "Carteira concentrada em ações da Zona Euro com tendência confirmada, catalisadores no prazo, probabilidade de atingir o objetivo e tese por ação." };
export const dynamic = "force-dynamic";
export default function TaticaPage() { return <PortfolioBuilder />; }
