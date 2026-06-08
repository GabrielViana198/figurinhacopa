import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

const CUSTO_POR_GERACAO_USD = 0.022; // 2 imagens × $0.011 (gpt-image-2 low quality)
const PRECO_VENDA_BRL = 12.90;

export async function GET(req: NextRequest) {
  const token = req.headers.get("authorization")?.replace("Bearer ", "");
  if (token?.trim() !== process.env.ADMIN_TOKEN?.trim()) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const sql = getDb();
  const { searchParams } = new URL(req.url);
  const dias = Number(searchParams.get("dias") || "7");

  const rows = await sql`
    SELECT
      DATE(created_at AT TIME ZONE 'America/Sao_Paulo') as dia,
      COUNT(*)::int as geradas,
      COUNT(*) FILTER (WHERE status IN ('pago', 'entregado'))::int as pagas,
      COUNT(*) FILTER (WHERE status = 'entregado')::int as entregues
    FROM pedidos
    WHERE created_at >= NOW() - (${dias} || ' days')::interval
    GROUP BY dia
    ORDER BY dia DESC
  `;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const report = rows.map((r: any) => {
    const custoUSD = r.geradas * CUSTO_POR_GERACAO_USD;
    const receitaBRL = r.pagas * PRECO_VENDA_BRL;
    const diaRaw = r.dia;
    const diaStr = diaRaw instanceof Date
      ? diaRaw.toISOString().slice(0, 10)
      : String(diaRaw).slice(0, 10);
    return {
      dia: diaStr,
      geradas: r.geradas,
      pagas: r.pagas,
      entregues: r.entregues,
      custo_usd: parseFloat(custoUSD.toFixed(3)),
      receita_brl: parseFloat(receitaBRL.toFixed(2)),
      conversao_pct: r.geradas > 0 ? parseFloat(((r.pagas / r.geradas) * 100).toFixed(1)) : 0,
    };
  });

  return NextResponse.json({ report, dias });
}
