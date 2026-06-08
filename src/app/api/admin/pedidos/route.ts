import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET(req: NextRequest) {
  const token = req.headers.get("authorization")?.replace("Bearer ", "");
  if (!process.env.ADMIN_TOKEN || token?.trim() !== process.env.ADMIN_TOKEN?.trim()) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const sql = getDb();
  const { searchParams } = new URL(req.url);
  const offset = Number(searchParams.get("offset") || "0");
  const limit = Number(searchParams.get("limit") || "100");
  const search = searchParams.get("search") || "";

  let pedidos;
  let totalFiltered;

  if (search.trim()) {
    const s = `%${search.trim()}%`;
    pedidos = await sql`
      SELECT id, nome, clube, jogador_favorito, sticker_url, preview_url, sticker_id,
        status, email, telefone, pdf_url, pdf_url_2, sticker_url_2, a2_url, a2_url_2, neymar_pdf_url, data_nascimento, peso_estimado, altura_estimada,
        COALESCE(dados_editados, FALSE) as dados_editados,
        COALESCE(whats_enviado, FALSE) as whats_enviado,
        COALESCE(has_a2, FALSE) as has_a2,
        COALESCE(has_todas, FALSE) as has_todas,
        COALESCE(has_pacote, FALSE) as has_pacote,
        COALESCE(rifa_entries, 0) as rifa_entries,
        COALESCE(recovery_sent, FALSE) as recovery_sent,
        recovery_sent_at,
        created_at, paid_at, delivered_at
      FROM pedidos
      WHERE nome ILIKE ${s} OR email ILIKE ${s} OR clube ILIKE ${s}
      ORDER BY id DESC LIMIT ${limit} OFFSET ${offset}
    `;
    const c = await sql`SELECT COUNT(*)::int as total FROM pedidos WHERE nome ILIKE ${s} OR email ILIKE ${s} OR clube ILIKE ${s}`;
    totalFiltered = c[0].total;
  } else {
    pedidos = await sql`
      SELECT id, nome, clube, jogador_favorito, sticker_url, preview_url, sticker_id,
        status, email, telefone, pdf_url, pdf_url_2, sticker_url_2, a2_url, a2_url_2, neymar_pdf_url, data_nascimento, peso_estimado, altura_estimada,
        COALESCE(dados_editados, FALSE) as dados_editados,
        COALESCE(whats_enviado, FALSE) as whats_enviado,
        COALESCE(has_a2, FALSE) as has_a2,
        COALESCE(has_todas, FALSE) as has_todas,
        COALESCE(has_pacote, FALSE) as has_pacote,
        COALESCE(rifa_entries, 0) as rifa_entries,
        COALESCE(recovery_sent, FALSE) as recovery_sent,
        recovery_sent_at,
        created_at, paid_at, delivered_at
      FROM pedidos
      ORDER BY id DESC LIMIT ${limit} OFFSET ${offset}
    `;
    const c = await sql`SELECT COUNT(*)::int as total FROM pedidos`;
    totalFiltered = c[0].total;
  }

  const stats = await sql`
    SELECT
      COUNT(*)::int AS total,
      COUNT(*) FILTER (WHERE status = 'pendente')::int AS pendentes,
      COUNT(*) FILTER (WHERE status IN ('pago', 'entregado'))::int AS pagos,
      COUNT(*) FILTER (WHERE status = 'entregado')::int AS entregues
    FROM pedidos
  `;

  return NextResponse.json({
    pedidos,
    stats: stats[0],
    totalFiltered,
    offset,
    limit,
    hasMore: offset + pedidos.length < totalFiltered,
  });
}

