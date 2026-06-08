import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function POST(req: NextRequest) {
  const token = req.headers.get("authorization")?.replace("Bearer ", "");
  if (!process.env.ADMIN_TOKEN || token?.trim() !== process.env.ADMIN_TOKEN?.trim()) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const { pedidoId } = await req.json();
  if (!pedidoId) return NextResponse.json({ error: "pedidoId obrigatório" }, { status: 400 });

  const sql = getDb();
  await sql`UPDATE pedidos SET recovery_sent = TRUE, recovery_sent_at = NOW() WHERE id = ${pedidoId}`;
  return NextResponse.json({ ok: true });
}

