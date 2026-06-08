import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function POST(req: NextRequest) {
  const { stickerId } = await req.json();
  if (!stickerId) return NextResponse.json({ error: "stickerId obrigatório" }, { status: 400 });

  const sql = getDb();

  const existing = await sql`SELECT raffle_number FROM pedidos WHERE sticker_id = ${stickerId} LIMIT 1`;
  if (!existing.length) return NextResponse.json({ error: "Pedido não encontrado" }, { status: 404 });

  if (existing[0].raffle_number !== null && existing[0].raffle_number !== undefined) {
    return NextResponse.json({ number: existing[0].raffle_number });
  }

  const result = await sql`
    UPDATE pedidos SET raffle_number = (
      SELECT n FROM generate_series(0, 9999) AS t(n)
      WHERE n NOT IN (SELECT raffle_number FROM pedidos WHERE raffle_number IS NOT NULL)
      ORDER BY RANDOM()
      LIMIT 1
    )
    WHERE sticker_id = ${stickerId} AND raffle_number IS NULL
    RETURNING raffle_number
  `;

  if (!result.length || result[0].raffle_number === null) {
    return NextResponse.json({ error: "Todos os números já foram atribuídos" }, { status: 409 });
  }

  return NextResponse.json({ number: result[0].raffle_number });
}
